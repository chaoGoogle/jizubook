package pdf

import (
	"bytes"
	"fmt"
	"strconv"
)

// lexer tokenizes PDF syntax from a byte slice.
type lexer struct {
	data []byte
	pos  int
}

func newLexer(data []byte) *lexer {
	return &lexer{data: data}
}

func isWhitespace(b byte) bool {
	return b == 0x00 || b == 0x09 || b == 0x0A || b == 0x0C || b == 0x0D || b == 0x20
}

func isDelimiter(b byte) bool {
	switch b {
	case '(', ')', '<', '>', '[', ']', '{', '}', '/', '%':
		return true
	default:
		return false
	}
}

func (l *lexer) skipSpaceAndComments() {
	for l.pos < len(l.data) {
		b := l.data[l.pos]
		if isWhitespace(b) {
			l.pos++
			continue
		}
		if b == '%' {
			l.pos++
			for l.pos < len(l.data) && l.data[l.pos] != '\n' && l.data[l.pos] != '\r' {
				l.pos++
			}
			continue
		}
		break
	}
}

func (l *lexer) readToken() string {
	l.skipSpaceAndComments()
	if l.pos >= len(l.data) {
		return ""
	}
	start := l.pos
	for l.pos < len(l.data) && !isWhitespace(l.data[l.pos]) && !isDelimiter(l.data[l.pos]) {
		l.pos++
	}
	return string(l.data[start:l.pos])
}

func (l *lexer) parseObject() (Object, error) {
	l.skipSpaceAndComments()
	if l.pos >= len(l.data) {
		return nil, fmt.Errorf("unexpected EOF while parsing PDF object")
	}

	b := l.data[l.pos]
	switch {
	case b == '/':
		return l.parseName()
	case b == '(':
		return l.parseLiteralString()
	case b == '<':
		if l.pos+1 < len(l.data) && l.data[l.pos+1] == '<' {
			return l.parseDict()
		}
		return l.parseHexString()
	case b == '[':
		return l.parseArray()
	default:
		return l.parsePrimitiveOrRef()
	}
}

func (l *lexer) parseName() (Name, error) {
	l.pos++ // skip '/'
	var buf bytes.Buffer
	for l.pos < len(l.data) {
		b := l.data[l.pos]
		if isWhitespace(b) || isDelimiter(b) {
			break
		}
		if b == '#' && l.pos+2 < len(l.data) {
			h, err := strconv.ParseUint(string(l.data[l.pos+1:l.pos+3]), 16, 8)
			if err == nil {
				buf.WriteByte(byte(h))
				l.pos += 3
				continue
			}
		}
		buf.WriteByte(b)
		l.pos++
	}
	return Name(buf.String()), nil
}

func (l *lexer) parseLiteralString() (String, error) {
	l.pos++ // skip '('
	var buf bytes.Buffer
	depth := 1
	for l.pos < len(l.data) && depth > 0 {
		b := l.data[l.pos]
		l.pos++
		switch b {
		case '(':
			depth++
			buf.WriteByte(b)
		case ')':
			depth--
			if depth > 0 {
				buf.WriteByte(b)
			}
		case '\\':
			if l.pos >= len(l.data) {
				break
			}
			esc := l.data[l.pos]
			l.pos++
			switch esc {
			case 'n':
				buf.WriteByte('\n')
			case 'r':
				buf.WriteByte('\r')
			case 't':
				buf.WriteByte('\t')
			case 'b':
				buf.WriteByte('\b')
			case 'f':
				buf.WriteByte('\f')
			case '(', ')', '\\':
				buf.WriteByte(esc)
			case '\r':
				if l.pos < len(l.data) && l.data[l.pos] == '\n' {
					l.pos++
				}
			case '\n':
				// line continuation
			default:
				if esc >= '0' && esc <= '7' {
					val := int(esc - '0')
					for i := 0; i < 2 && l.pos < len(l.data); i++ {
						c := l.data[l.pos]
						if c < '0' || c > '7' {
							break
						}
						val = val*8 + int(c-'0')
						l.pos++
					}
					buf.WriteByte(byte(val))
				} else {
					buf.WriteByte(esc)
				}
			}
		default:
			buf.WriteByte(b)
		}
	}
	return String(buf.Bytes()), nil
}

func (l *lexer) parseHexString() (String, error) {
	l.pos++ // skip '<'
	var hexDigits []byte
	for l.pos < len(l.data) {
		b := l.data[l.pos]
		l.pos++
		if b == '>' {
			break
		}
		if isWhitespace(b) {
			continue
		}
		hexDigits = append(hexDigits, b)
	}
	if len(hexDigits)%2 == 1 {
		hexDigits = append(hexDigits, '0')
	}
	out := make([]byte, len(hexDigits)/2)
	for i := 0; i < len(out); i++ {
		v, err := strconv.ParseUint(string(hexDigits[i*2:i*2+2]), 16, 8)
		if err != nil {
			out[i] = 0
		} else {
			out[i] = byte(v)
		}
	}
	return String(out), nil
}

func (l *lexer) parseArray() (Array, error) {
	l.pos++ // skip '['
	var arr Array
	for {
		l.skipSpaceAndComments()
		if l.pos >= len(l.data) {
			return arr, fmt.Errorf("unterminated PDF array")
		}
		if l.data[l.pos] == ']' {
			l.pos++
			return arr, nil
		}
		obj, err := l.parseObject()
		if err != nil {
			return arr, err
		}
		arr = append(arr, obj)
	}
}

func (l *lexer) parseDict() (Dict, error) {
	l.pos += 2 // skip '<<'
	d := make(Dict)
	for {
		l.skipSpaceAndComments()
		if l.pos >= len(l.data) {
			return d, fmt.Errorf("unterminated PDF dict")
		}
		if l.data[l.pos] == '>' && l.pos+1 < len(l.data) && l.data[l.pos+1] == '>' {
			l.pos += 2
			return d, nil
		}
		keyObj, err := l.parseObject()
		if err != nil {
			return d, err
		}
		key, ok := keyObj.(Name)
		if !ok {
			return d, fmt.Errorf("expected Name key in PDF dict, got %T", keyObj)
		}
		val, err := l.parseObject()
		if err != nil {
			return d, err
		}
		d[key] = val
	}
}

func (l *lexer) parsePrimitiveOrRef() (Object, error) {
	tok := l.readToken()
	if tok == "" {
		return nil, fmt.Errorf("unexpected byte %q at pos %d", l.data[l.pos], l.pos)
	}
	switch tok {
	case "true":
		return Bool(true), nil
	case "false":
		return Bool(false), nil
	case "null":
		return Null{}, nil
	}

	if iv, err := strconv.ParseInt(tok, 10, 64); err == nil {
		// Look ahead for indirect reference: "<int> <int> R"
		saved := l.pos
		t2 := l.readToken()
		if gen, err2 := strconv.ParseInt(t2, 10, 64); err2 == nil {
			t3 := l.readToken()
			if t3 == "R" {
				return Ref{Num: int(iv), Gen: int(gen)}, nil
			}
		}
		l.pos = saved
		return Int(iv), nil
	}

	if fv, err := strconv.ParseFloat(tok, 64); err == nil {
		return Float(fv), nil
	}

	// Keyword or operator (e.g., endobj, stream, etc.)
	return Name(tok), nil
}
