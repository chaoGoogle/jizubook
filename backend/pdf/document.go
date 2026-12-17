package pdf

import (
	"bytes"
	"encoding/binary"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"unicode/utf16"
	"unicode/utf8"
)

type pageNode struct {
	objNum    int
	dict      Dict
	mediaBox  [4]float64
	rotate    int
	resources Dict
}

// Document represents an opened PDF document backed by io.ReaderAt.
type Document struct {
	file     *os.File
	path     string
	size     int64
	xref     map[int]xrefEntry
	trailer  Dict
	pages    []pageNode
	pageIdx  map[int]int // page object number -> 0-based page index
	outlines []OutlineItem
	title    string

	mu       sync.RWMutex
	objCache map[int]Object
	stmCache map[int]map[int]Object // objStmNum -> (objNum -> Object)
}

// Open opens and indexes a PDF file from disk.
func Open(path string) (*Document, error) {
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	info, err := f.Stat()
	if err != nil {
		_ = f.Close()
		return nil, err
	}

	doc := &Document{
		file:     f,
		path:     path,
		size:     info.Size(),
		xref:     make(map[int]xrefEntry),
		pageIdx:  make(map[int]int),
		objCache: make(map[int]Object),
		stmCache: make(map[int]map[int]Object),
	}

	// Verify PDF header
	header := make([]byte, 16)
	n, _ := f.ReadAt(header, 0)
	if !bytes.Contains(header[:n], []byte("%PDF-")) {
		_ = f.Close()
		return nil, fmt.Errorf("file %q does not start with %%PDF- header", path)
	}

	if err := doc.loadXRef(); err != nil {
		_ = f.Close()
		return nil, err
	}

	if err := doc.loadStructure(); err != nil {
		_ = f.Close()
		return nil, err
	}

	return doc, nil
}

// Close closes the underlying PDF file.
func (d *Document) Close() error {
	if d.file != nil {
		return d.file.Close()
	}
	return nil
}

// PageCount returns the total number of pages in the PDF.
func (d *Document) PageCount() int {
	return len(d.pages)
}

// Meta returns high-level document metadata, outlines, and per-page dimensions.
func (d *Document) Meta() DocumentMeta {
	pages := make([]PageMeta, len(d.pages))
	for i, p := range d.pages {
		w := p.mediaBox[2] - p.mediaBox[0]
		h := p.mediaBox[3] - p.mediaBox[1]
		if p.rotate%180 != 0 {
			w, h = h, w
		}
		if w <= 0 {
			w = 500
		}
		if h <= 0 {
			h = 700
		}
		pages[i] = PageMeta{
			Index:  i,
			Page:   i + 1,
			Width:  w,
			Height: h,
			Rotate: p.rotate,
		}
	}

	defW, defH := 480.0, 680.0
	if len(pages) > 0 {
		defW = pages[0].Width
		defH = pages[0].Height
	}

	return DocumentMeta{
		Title:         d.title,
		Filename:      filepath.Base(d.path),
		PageCount:     len(d.pages),
		DefaultWidth:  defW,
		DefaultHeight: defH,
		Outlines:      d.outlines,
		Pages:         pages,
	}
}

func (d *Document) loadStructure() error {
	// Title from filename as default
	base := filepath.Base(d.path)
	d.title = strings.TrimSuffix(base, filepath.Ext(base))

	// Check /Info dictionary for /Title
	if infoObj := d.resolve(d.trailer["Info"]); infoObj != nil {
		if infoDict, ok := asDict(infoObj); ok {
			if titleObj, ok := infoDict["Title"].(String); ok {
				if decoded := decodePDFString(string(titleObj)); strings.TrimSpace(decoded) != "" {
					d.title = strings.TrimSpace(decoded)
				}
			}
		}
	}

	// Resolve /Root catalog
	rootObj := d.resolve(d.trailer["Root"])
	rootDict, ok := asDict(rootObj)
	if !ok {
		return fmt.Errorf("PDF /Root catalog not found")
	}

	// Traverse /Pages tree
	pagesRef := rootDict["Pages"]
	if pagesRef == nil {
		return fmt.Errorf("PDF /Pages root not found")
	}
	if err := d.walkPages(pagesRef, [4]float64{0, 0, 595, 842}, 0, nil, make(map[int]bool)); err != nil {
		return err
	}

	for i, p := range d.pages {
		d.pageIdx[p.objNum] = i
	}

	// Parse /Outlines (bookmarks / TOC) if present
	if outlinesRef, ok := rootDict["Outlines"]; ok && outlinesRef != nil {
		d.outlines = d.parseOutlines(outlinesRef)
	}

	return nil
}

func (d *Document) walkPages(ref Object, inheritedBox [4]float64, inheritedRotate int, inheritedRes Dict, visited map[int]bool) error {
	objNum := 0
	if r, ok := ref.(Ref); ok {
		if visited[r.Num] {
			return nil
		}
		visited[r.Num] = true
		objNum = r.Num
	}

	obj := d.resolve(ref)
	dict, ok := asDict(obj)
	if !ok {
		return nil
	}

	box := inheritedBox
	if mb, ok := d.parseBox(dict["MediaBox"]); ok {
		box = mb
	}
	if cb, ok := d.parseBox(dict["CropBox"]); ok {
		box = cb
	}

	rot := inheritedRotate
	if rVal, ok := asInt(d.resolve(dict["Rotate"])); ok {
		rot = int(rVal)
	}

	res := inheritedRes
	if rDict, ok := asDict(d.resolve(dict["Resources"])); ok {
		res = rDict
	}

	typ, _ := asName(d.resolve(dict["Type"]))
	if typ == "Pages" || dict["Kids"] != nil {
		kidsObj := d.resolve(dict["Kids"])
		kids, ok := asArray(kidsObj)
		if !ok {
			return nil
		}
		for _, kid := range kids {
			if err := d.walkPages(kid, box, rot, res, visited); err != nil {
				return err
			}
		}
		return nil
	}

	if typ == "Page" || objNum > 0 {
		d.pages = append(d.pages, pageNode{
			objNum:    objNum,
			dict:      dict,
			mediaBox:  box,
			rotate:    rot,
			resources: res,
		})
	}
	return nil
}

func (d *Document) parseBox(obj Object) ([4]float64, bool) {
	arr, ok := asArray(d.resolve(obj))
	if !ok || len(arr) < 4 {
		return [4]float64{}, false
	}
	var box [4]float64
	for i := 0; i < 4; i++ {
		v, ok := asFloat(d.resolve(arr[i]))
		if !ok {
			return [4]float64{}, false
		}
		box[i] = v
	}
	return box, true
}

func (d *Document) parseOutlines(outlinesRef Object) []OutlineItem {
	root, ok := asDict(d.resolve(outlinesRef))
	if !ok {
		return nil
	}
	var items []OutlineItem
	visited := make(map[int]bool)

	var walk func(ref Object, level int)
	walk = func(ref Object, level int) {
		for ref != nil {
			if r, ok := ref.(Ref); ok {
				if visited[r.Num] {
					return
				}
				visited[r.Num] = true
			}
			node, ok := asDict(d.resolve(ref))
			if !ok {
				return
			}

			title := ""
			if tObj, ok := d.resolve(node["Title"]).(String); ok {
				title = strings.TrimSpace(decodePDFString(string(tObj)))
			}
			page := d.resolveOutlineDest(node)

			if title != "" && page >= 0 {
				items = append(items, OutlineItem{
					Title: title,
					Page:  page,
					Level: level,
				})
			}

			if first := node["First"]; first != nil {
				walk(first, level+1)
			}
			ref = node["Next"]
		}
	}

	if first := root["First"]; first != nil {
		walk(first, 0)
	}
	return items
}

func (d *Document) resolveOutlineDest(node Dict) int {
	dest := d.resolve(node["Dest"])
	if dest == nil {
		if act, ok := asDict(d.resolve(node["A"])); ok {
			dest = d.resolve(act["D"])
		}
	}
	if arr, ok := asArray(dest); ok && len(arr) > 0 {
		if r, ok := arr[0].(Ref); ok {
			if idx, found := d.pageIdx[r.Num]; found {
				return idx
			}
		}
		if iv, ok := asInt(arr[0]); ok && iv >= 0 && int(iv) < len(d.pages) {
			return int(iv)
		}
	}
	return -1
}

// RenderPage extracts and renders a 0-based page index as a JPEG/PNG image.
func (d *Document) RenderPage(index int) (PageImage, error) {
	if index < 0 || index >= len(d.pages) {
		return PageImage{}, fmt.Errorf("page index %d out of range [0, %d)", index, len(d.pages))
	}
	p := d.pages[index]

	// Locate XObject dictionary from page resources
	xobjs := d.pageXObjects(p)
	if len(xobjs) > 0 {
		// Check content stream for the drawn image name (e.g. "/Im1 Do")
		if imgName := d.findPrimaryImageName(p); imgName != "" {
			if ref, ok := xobjs[imgName]; ok {
				if stm, ok := d.resolve(ref).(*Stream); ok {
					if sub, _ := asName(d.resolve(stm.Dict["Subtype"])); sub == "Image" {
						return d.extractImageFromXObject(stm, p.rotate)
					}
				}
			}
		}

		// Fallback: pick the largest Image XObject on the page
		var best *Stream
		bestArea := int64(-1)
		for _, ref := range xobjs {
			stm, ok := d.resolve(ref).(*Stream)
			if !ok {
				continue
			}
			if sub, _ := asName(d.resolve(stm.Dict["Subtype"])); sub != "Image" {
				continue
			}
			w, _ := asInt(d.resolve(stm.Dict["Width"]))
			h, _ := asInt(d.resolve(stm.Dict["Height"]))
			area := w * h
			if area > bestArea {
				bestArea = area
				best = stm
			}
		}
		if best != nil {
			return d.extractImageFromXObject(best, p.rotate)
		}
	}

	// Fallback blank page with matching aspect ratio
	w := int(p.mediaBox[2] - p.mediaBox[0])
	h := int(p.mediaBox[3] - p.mediaBox[1])
	return RenderBlankPage(w, h)
}

func (d *Document) pageXObjects(p pageNode) Dict {
	if p.resources == nil {
		return nil
	}
	xobj := d.resolve(p.resources["XObject"])
	dict, _ := asDict(xobj)
	return dict
}

func (d *Document) findPrimaryImageName(p pageNode) Name {
	contents := d.resolve(p.dict["Contents"])
	var streams []*Stream
	switch v := contents.(type) {
	case *Stream:
		streams = []*Stream{v}
	case Array:
		for _, item := range v {
			if s, ok := d.resolve(item).(*Stream); ok {
				streams = append(streams, s)
			}
		}
	}

	for _, s := range streams {
		raw, err := decodeStreamData(s)
		if err != nil {
			continue
		}
		l := newLexer(raw)
		var lastName Name
		for l.pos < len(raw) {
			obj, err := l.parseObject()
			if err != nil {
				break
			}
			if n, ok := obj.(Name); ok {
				if n == "Do" && lastName != "" {
					return lastName
				}
				lastName = n
			}
		}
	}
	return ""
}

func (d *Document) resolve(obj Object) Object {
	for i := 0; i < 8; i++ {
		r, ok := obj.(Ref)
		if !ok {
			return obj
		}
		resolved, err := d.getObject(r.Num)
		if err != nil {
			return nil
		}
		obj = resolved
	}
	return obj
}

func (d *Document) getObject(num int) (Object, error) {
	d.mu.RLock()
	if cached, ok := d.objCache[num]; ok {
		d.mu.RUnlock()
		return cached, nil
	}
	d.mu.RUnlock()

	entry, ok := d.xref[num]
	if !ok || entry.kind == xrefFree {
		return Null{}, nil
	}

	if entry.kind == xrefCompressed {
		return d.getCompressedObject(int(entry.offset), num)
	}

	obj, err := d.readIndirectObjectAt(entry.offset)
	if err != nil {
		return nil, err
	}

	// Cache structural (non-stream) objects so memory stays small
	if _, isStream := obj.(*Stream); !isStream {
		d.mu.Lock()
		d.objCache[num] = obj
		d.mu.Unlock()
	}
	return obj, nil
}

func (d *Document) getCompressedObject(objStmNum int, targetObjNum int) (Object, error) {
	d.mu.RLock()
	if objs, ok := d.stmCache[objStmNum]; ok {
		obj := objs[targetObjNum]
		d.mu.RUnlock()
		return obj, nil
	}
	d.mu.RUnlock()

	stmObj, err := d.getObject(objStmNum)
	if err != nil {
		return nil, err
	}
	stm, ok := stmObj.(*Stream)
	if !ok {
		return nil, fmt.Errorf("object %d is not an ObjStm", objStmNum)
	}
	raw, err := decodeStreamData(stm)
	if err != nil {
		return nil, err
	}

	n64, _ := asInt(d.resolve(stm.Dict["N"]))
	first64, _ := asInt(d.resolve(stm.Dict["First"]))
	n, first := int(n64), int(first64)

	headerLex := newLexer(raw[:first])
	parsed := make(map[int]Object, n)
	type pair struct {
		num int
		off int
	}
	pairs := make([]pair, 0, n)
	for i := 0; i < n; i++ {
		numTok := headerLex.readToken()
		offTok := headerLex.readToken()
		oNum, err1 := strconv.Atoi(numTok)
		oOff, err2 := strconv.Atoi(offTok)
		if err1 != nil || err2 != nil {
			break
		}
		pairs = append(pairs, pair{num: oNum, off: oOff})
	}

	for _, p := range pairs {
		start := first + p.off
		if start < len(raw) {
			l := newLexer(raw[start:])
			if obj, err := l.parseObject(); err == nil {
				parsed[p.num] = obj
			}
		}
	}

	d.mu.Lock()
	d.stmCache[objStmNum] = parsed
	d.mu.Unlock()

	if obj, ok := parsed[targetObjNum]; ok {
		return obj, nil
	}
	return Null{}, nil
}

func (d *Document) readIndirectObjectAt(offset int64) (Object, error) {
	if offset < 0 || offset >= d.size {
		return nil, fmt.Errorf("object offset %d out of range", offset)
	}

	// Read header chunk (64KB is plenty for any non-stream object or stream dictionary)
	chunkSize := int64(65536)
	if offset+chunkSize > d.size {
		chunkSize = d.size - offset
	}
	buf := make([]byte, chunkSize)
	n, err := d.file.ReadAt(buf, offset)
	if err != nil && err != io.EOF {
		return nil, err
	}
	buf = buf[:n]

	l := newLexer(buf)
	_ = l.readToken() // objNum
	_ = l.readToken() // genNum
	kw := l.readToken()
	if kw != "obj" {
		return nil, fmt.Errorf("expected 'obj' at offset %d, got %q", offset, kw)
	}

	obj, err := l.parseObject()
	if err != nil {
		return nil, fmt.Errorf("parse object at offset %d: %w", offset, err)
	}

	// Check if followed by 'stream'
	savedPos := l.pos
	nextTok := l.readToken()
	if nextTok != "stream" {
		return obj, nil
	}

	dict, ok := obj.(Dict)
	if !ok {
		return nil, fmt.Errorf("stream without dictionary at offset %d", offset)
	}

	// Per PDF spec, 'stream' is followed by CRLF or LF (some generators use CR)
	streamRelPos := l.pos
	if streamRelPos < len(buf) {
		if buf[streamRelPos] == '\r' {
			streamRelPos++
			if streamRelPos < len(buf) && buf[streamRelPos] == '\n' {
				streamRelPos++
			}
		} else if buf[streamRelPos] == '\n' {
			streamRelPos++
		}
	}
	_ = savedPos

	streamAbsStart := offset + int64(streamRelPos)

	// Determine stream length (may be direct Int or indirect Ref)
	var streamLen int64 = -1
	if lenObj, hasLen := dict["Length"]; hasLen {
		if iv, ok := asInt(d.resolve(lenObj)); ok && iv >= 0 {
			streamLen = iv
		}
	}

	if streamLen >= 0 && streamAbsStart+streamLen <= d.size {
		data := make([]byte, streamLen)
		if _, err := d.file.ReadAt(data, streamAbsStart); err != nil {
			return nil, fmt.Errorf("read stream bytes at %d (len %d): %w", streamAbsStart, streamLen, err)
		}
		return &Stream{Dict: dict, Data: data}, nil
	}

	// Fallback: scan for 'endstream'
	rem := d.size - streamAbsStart
	if rem > 32*1024*1024 {
		rem = 32 * 1024 * 1024
	}
	scanBuf := make([]byte, rem)
	rn, _ := d.file.ReadAt(scanBuf, streamAbsStart)
	scanBuf = scanBuf[:rn]
	endIdx := bytes.Index(scanBuf, []byte("endstream"))
	if endIdx < 0 {
		return nil, fmt.Errorf("endstream not found for stream at %d", streamAbsStart)
	}
	data := bytes.TrimRight(scanBuf[:endIdx], "\r\n")
	return &Stream{Dict: dict, Data: data}, nil
}

// decodePDFString decodes UTF-16BE (with BOM) or plain PDF strings into UTF-8.
func decodePDFString(s string) string {
	b := []byte(s)
	if len(b) >= 2 && b[0] == 0xFE && b[1] == 0xFF {
		u16 := make([]uint16, 0, (len(b)-2)/2)
		for i := 2; i+1 < len(b); i += 2 {
			u16 = append(u16, binary.BigEndian.Uint16(b[i:i+2]))
		}
		return string(utf16.Decode(u16))
	}
	if utf8.Valid(b) {
		return s
	}
	// Fallback: strip non-printable bytes
	var sb strings.Builder
	for _, c := range b {
		if c >= 0x20 && c < 0x7F {
			sb.WriteByte(c)
		}
	}
	return sb.String()
}
