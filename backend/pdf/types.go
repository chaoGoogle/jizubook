package pdf

import "fmt"

// Object represents any PDF syntax object.
type Object interface{}

// Name represents a PDF name object (without leading '/').
type Name string

// String represents a PDF string object (raw bytes).
type String string

// Int represents a PDF integer object.
type Int int64

// Float represents a PDF real number object.
type Float float64

// Bool represents a PDF boolean object.
type Bool bool

// Null represents the PDF null object.
type Null struct{}

// Array represents a PDF array object.
type Array []Object

// Dict represents a PDF dictionary object.
type Dict map[Name]Object

// Ref represents a PDF indirect object reference (objNum genNum R).
type Ref struct {
	Num int
	Gen int
}

func (r Ref) String() string {
	return fmt.Sprintf("%d %d R", r.Num, r.Gen)
}

// Stream represents a PDF stream object (dictionary + raw stream bytes).
type Stream struct {
	Dict Dict
	Data []byte
}

// PageMeta holds metadata for a single PDF page.
type PageMeta struct {
	Index  int     `json:"index"`  // 0-based page index
	Page   int     `json:"page"`   // 1-based page number
	Width  float64 `json:"width"`  // MediaBox/CropBox width in points
	Height float64 `json:"height"` // MediaBox/CropBox height in points
	Rotate int     `json:"rotate"` // Rotation in degrees (0, 90, 180, 270)
}

// OutlineItem represents a bookmark / table of contents entry in the PDF.
type OutlineItem struct {
	Title string `json:"title"`
	Page  int    `json:"page"`  // 0-based page index (-1 if unresolved)
	Level int    `json:"level"` // 0 = top-level
}

// DocumentMeta holds high-level metadata about the parsed PDF document.
type DocumentMeta struct {
	Title         string        `json:"title"`
	Filename      string        `json:"filename"`
	PageCount     int           `json:"pageCount"`
	DefaultWidth  float64       `json:"defaultWidth"`
	DefaultHeight float64       `json:"defaultHeight"`
	Outlines      []OutlineItem `json:"outlines"`
	Pages         []PageMeta    `json:"pages"`
}

// PageImage holds the rendered image bytes and MIME type for a PDF page.
type PageImage struct {
	Data        []byte
	ContentType string // "image/jpeg" or "image/png"
	Width       int
	Height      int
}

func asInt(o Object) (int64, bool) {
	switch v := o.(type) {
	case Int:
		return int64(v), true
	case Float:
		return int64(v), true
	default:
		return 0, false
	}
}

func asFloat(o Object) (float64, bool) {
	switch v := o.(type) {
	case Float:
		return float64(v), true
	case Int:
		return float64(v), true
	default:
		return 0, false
	}
}

func asName(o Object) (Name, bool) {
	n, ok := o.(Name)
	return n, ok
}

func asDict(o Object) (Dict, bool) {
	switch v := o.(type) {
	case Dict:
		return v, true
	case *Stream:
		return v.Dict, true
	default:
		return nil, false
	}
}

func asArray(o Object) (Array, bool) {
	a, ok := o.(Array)
	return a, ok
}
