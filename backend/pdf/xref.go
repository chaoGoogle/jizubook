package pdf

import (
	"bytes"
	"fmt"
	"strconv"
)

type xrefKind uint8

const (
	xrefFree xrefKind = iota
	xrefInUse
	xrefCompressed
)

type xrefEntry struct {
	kind   xrefKind
	offset int64 // byte offset for xrefInUse; ObjStm object number for xrefCompressed
	gen    int   // generation number for xrefInUse; index inside ObjStm for xrefCompressed
}

func (d *Document) loadXRef() error {
	startXRef, err := d.findStartXRef()
	if err != nil {
		return err
	}

	visited := make(map[int64]bool)
	offset := startXRef
	var primaryTrailer Dict

	for offset > 0 && !visited[offset] {
		visited[offset] = true
		trailer, err := d.parseXRefAt(offset)
		if err != nil {
			return fmt.Errorf("parse xref at %d: %w", offset, err)
		}
		if primaryTrailer == nil {
			primaryTrailer = trailer
		}
		if prevObj, ok := trailer["Prev"]; ok {
			if prevOff, ok := asInt(prevObj); ok {
				offset = prevOff
				continue
			}
		}
		break
	}

	if primaryTrailer == nil {
		return fmt.Errorf("PDF trailer not found")
	}
	d.trailer = primaryTrailer
	return nil
}

func (d *Document) findStartXRef() (int64, error) {
	tailSize := int64(4096)
	if d.size < tailSize {
		tailSize = d.size
	}
	buf := make([]byte, tailSize)
	if _, err := d.file.ReadAt(buf, d.size-tailSize); err != nil {
		return 0, err
	}

	idx := bytes.LastIndex(buf, []byte("startxref"))
	if idx < 0 {
		// Expand search window up to 64KB
		if d.size > tailSize {
			tailSize = int64(65536)
			if d.size < tailSize {
				tailSize = d.size
			}
			buf = make([]byte, tailSize)
			if _, err := d.file.ReadAt(buf, d.size-tailSize); err != nil {
				return 0, err
			}
			idx = bytes.LastIndex(buf, []byte("startxref"))
		}
	}
	if idx < 0 {
		return 0, fmt.Errorf("startxref not found in PDF")
	}

	l := newLexer(buf[idx+len("startxref"):])
	tok := l.readToken()
	off, err := strconv.ParseInt(tok, 10, 64)
	if err != nil {
		return 0, fmt.Errorf("invalid startxref offset %q: %w", tok, err)
	}
	return off, nil
}

func (d *Document) parseXRefAt(offset int64) (Dict, error) {
	// Peek first 32 bytes to distinguish classic "xref" table vs XRef stream
	peek := make([]byte, 32)
	n, _ := d.file.ReadAt(peek, offset)
	trimmed := bytes.TrimLeft(peek[:n], " \t\r\n")
	if bytes.HasPrefix(trimmed, []byte("xref")) {
		return d.parseClassicXRef(offset)
	}
	return d.parseXRefStream(offset)
}

func (d *Document) parseClassicXRef(offset int64) (Dict, error) {
	// Read from offset to EOF (xref tables are typically near the end and relatively small)
	readLen := d.size - offset
	if readLen > 16*1024*1024 {
		readLen = 16 * 1024 * 1024
	}
	buf := make([]byte, readLen)
	if _, err := d.file.ReadAt(buf, offset); err != nil {
		return nil, err
	}

	l := newLexer(buf)
	kw := l.readToken()
	if kw != "xref" {
		return nil, fmt.Errorf("expected 'xref', got %q", kw)
	}

	for {
		tok := l.readToken()
		if tok == "" {
			return nil, fmt.Errorf("unexpected EOF in xref table")
		}
		if tok == "trailer" {
			break
		}
		startObj, err := strconv.Atoi(tok)
		if err != nil {
			return nil, fmt.Errorf("invalid xref subsection start %q: %w", tok, err)
		}
		countTok := l.readToken()
		count, err := strconv.Atoi(countTok)
		if err != nil {
			return nil, fmt.Errorf("invalid xref subsection count %q: %w", countTok, err)
		}

		for i := 0; i < count; i++ {
			offTok := l.readToken()
			genTok := l.readToken()
			flagTok := l.readToken()

			objNum := startObj + i
			// Keep newer (already parsed) entries when following /Prev chains
			if _, exists := d.xref[objNum]; exists {
				continue
			}

			off, err1 := strconv.ParseInt(offTok, 10, 64)
			gen, err2 := strconv.Atoi(genTok)
			if err1 != nil || err2 != nil {
				return nil, fmt.Errorf("malformed xref entry for obj %d", objNum)
			}

			if flagTok == "n" {
				d.xref[objNum] = xrefEntry{kind: xrefInUse, offset: off, gen: gen}
			} else {
				d.xref[objNum] = xrefEntry{kind: xrefFree, offset: off, gen: gen}
			}
		}
	}

	trailerObj, err := l.parseObject()
	if err != nil {
		return nil, fmt.Errorf("parse trailer dict: %w", err)
	}
	trailer, ok := trailerObj.(Dict)
	if !ok {
		return nil, fmt.Errorf("trailer is not a dictionary")
	}

	// Handle hybrid-reference PDFs with /XRefStm
	if xrefStmObj, ok := trailer["XRefStm"]; ok {
		if stmOff, ok := asInt(xrefStmObj); ok && stmOff > 0 {
			_, _ = d.parseXRefStream(stmOff)
		}
	}

	return trailer, nil
}

func (d *Document) parseXRefStream(offset int64) (Dict, error) {
	obj, err := d.readIndirectObjectAt(offset)
	if err != nil {
		return nil, err
	}
	stm, ok := obj.(*Stream)
	if !ok {
		return nil, fmt.Errorf("xref object at %d is not a stream", offset)
	}

	raw, err := decodeStreamData(stm)
	if err != nil {
		return nil, fmt.Errorf("decode xref stream: %w", err)
	}

	wArr, ok := asArray(stm.Dict["W"])
	if !ok || len(wArr) != 3 {
		return nil, fmt.Errorf("invalid /W in xref stream")
	}
	var w [3]int
	for i := 0; i < 3; i++ {
		v, ok := asInt(wArr[i])
		if !ok {
			return nil, fmt.Errorf("invalid /W[%d] in xref stream", i)
		}
		w[i] = int(v)
	}
	rowSize := w[0] + w[1] + w[2]
	if rowSize <= 0 {
		return nil, fmt.Errorf("zero row size in xref stream")
	}

	sizeVal, _ := asInt(stm.Dict["Size"])
	var indexPairs []int
	if idxArr, ok := asArray(stm.Dict["Index"]); ok && len(idxArr) >= 2 {
		for _, item := range idxArr {
			v, _ := asInt(item)
			indexPairs = append(indexPairs, int(v))
		}
	} else {
		indexPairs = []int{0, int(sizeVal)}
	}

	readBE := func(b []byte) int64 {
		var v int64
		for _, c := range b {
			v = (v << 8) | int64(c)
		}
		return v
	}

	pos := 0
	for p := 0; p+1 < len(indexPairs); p += 2 {
		startObj := indexPairs[p]
		count := indexPairs[p+1]
		for i := 0; i < count && pos+rowSize <= len(raw); i++ {
			f0 := int64(1)
			if w[0] > 0 {
				f0 = readBE(raw[pos : pos+w[0]])
			}
			f1 := readBE(raw[pos+w[0] : pos+w[0]+w[1]])
			f2 := int64(0)
			if w[2] > 0 {
				f2 = readBE(raw[pos+w[0]+w[1] : pos+rowSize])
			}
			pos += rowSize

			objNum := startObj + i
			if _, exists := d.xref[objNum]; exists {
				continue
			}

			switch f0 {
			case 0:
				d.xref[objNum] = xrefEntry{kind: xrefFree, offset: f1, gen: int(f2)}
			case 1:
				d.xref[objNum] = xrefEntry{kind: xrefInUse, offset: f1, gen: int(f2)}
			case 2:
				d.xref[objNum] = xrefEntry{kind: xrefCompressed, offset: f1, gen: int(f2)}
			}
		}
	}

	return stm.Dict, nil
}
