package pdf

import (
	"bytes"
	"compress/zlib"
	"fmt"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"io"
	"math"
)

// decodeStreamData applies PDF stream filters (FlateDecode, ASCIIHexDecode, RunLengthDecode).
func decodeStreamData(stm *Stream) ([]byte, error) {
	filters := getFilterNames(stm.Dict["Filter"])
	if len(filters) == 0 {
		return stm.Data, nil
	}

	data := stm.Data
	for idx, f := range filters {
		switch f {
		case "FlateDecode", "Fl":
			zr, err := zlib.NewReader(bytes.NewReader(data))
			if err != nil {
				return nil, fmt.Errorf("zlib open: %w", err)
			}
			out, err := io.ReadAll(zr)
			_ = zr.Close()
			if err != nil && len(out) == 0 {
				return nil, fmt.Errorf("zlib read: %w", err)
			}
			data = out
			if parms := getDecodeParms(stm.Dict["DecodeParms"], idx); parms != nil {
				data, err = applyPredictor(data, parms)
				if err != nil {
					return nil, err
				}
			}
		case "ASCIIHexDecode", "AHx":
			data = decodeASCIIHex(data)
		case "RunLengthDecode", "RL":
			data = decodeRunLength(data)
		case "DCTDecode", "DCT":
			// JPEG data is kept as-is
			return data, nil
		default:
			return nil, fmt.Errorf("unsupported stream filter: /%s", f)
		}
	}
	return data, nil
}

func getFilterNames(obj Object) []Name {
	if obj == nil {
		return nil
	}
	if n, ok := asName(obj); ok {
		return []Name{n}
	}
	if arr, ok := asArray(obj); ok {
		out := make([]Name, 0, len(arr))
		for _, item := range arr {
			if n, ok := asName(item); ok {
				out = append(out, n)
			}
		}
		return out
	}
	return nil
}

func getDecodeParms(obj Object, idx int) Dict {
	if obj == nil {
		return nil
	}
	if d, ok := asDict(obj); ok {
		return d
	}
	if arr, ok := asArray(obj); ok && idx < len(arr) {
		if d, ok := asDict(arr[idx]); ok {
			return d
		}
	}
	return nil
}

func applyPredictor(data []byte, parms Dict) ([]byte, error) {
	predObj, ok := parms["Predictor"]
	if !ok {
		return data, nil
	}
	predictor, _ := asInt(predObj)
	if predictor <= 1 {
		return data, nil
	}

	columns := 1
	if v, ok := asInt(parms["Columns"]); ok && v > 0 {
		columns = int(v)
	}
	colors := 1
	if v, ok := asInt(parms["Colors"]); ok && v > 0 {
		colors = int(v)
	}
	bpc := 8
	if v, ok := asInt(parms["BitsPerComponent"]); ok && v > 0 {
		bpc = int(v)
	}

	bpp := (colors*bpc + 7) / 8
	rowBytes := (columns*colors*bpc + 7) / 8

	// PNG predictors (10..15)
	if predictor >= 10 && predictor <= 15 {
		stride := rowBytes + 1
		if stride <= 1 || len(data) < stride {
			return data, nil
		}
		rows := len(data) / stride
		out := make([]byte, rows*rowBytes)
		prev := make([]byte, rowBytes)

		for r := 0; r < rows; r++ {
			src := data[r*stride : (r+1)*stride]
			filterType := src[0]
			row := src[1:]
			dst := out[r*rowBytes : (r+1)*rowBytes]

			switch filterType {
			case 0: // None
				copy(dst, row)
			case 1: // Sub
				for i := 0; i < rowBytes; i++ {
					var left byte
					if i >= bpp {
						left = dst[i-bpp]
					}
					dst[i] = row[i] + left
				}
			case 2: // Up
				for i := 0; i < rowBytes; i++ {
					dst[i] = row[i] + prev[i]
				}
			case 3: // Average
				for i := 0; i < rowBytes; i++ {
					var left int
					if i >= bpp {
						left = int(dst[i-bpp])
					}
					up := int(prev[i])
					dst[i] = row[i] + byte((left+up)/2)
				}
			case 4: // Paeth
				for i := 0; i < rowBytes; i++ {
					var a, c int
					if i >= bpp {
						a = int(dst[i-bpp])
						c = int(prev[i-bpp])
					}
					b := int(prev[i])
					dst[i] = row[i] + byte(paeth(a, b, c))
				}
			default:
				copy(dst, row)
			}
			copy(prev, dst)
		}
		return out, nil
	}

	return data, nil
}

func paeth(a, b, c int) int {
	p := a + b - c
	pa := absInt(p - a)
	pb := absInt(p - b)
	pc := absInt(p - c)
	if pa <= pb && pa <= pc {
		return a
	}
	if pb <= pc {
		return b
	}
	return c
}

func absInt(x int) int {
	if x < 0 {
		return -x
	}
	return x
}

func decodeASCIIHex(data []byte) []byte {
	var hexDigits []byte
	for _, b := range data {
		if b == '>' {
			break
		}
		if (b >= '0' && b <= '9') || (b >= 'a' && b <= 'f') || (b >= 'A' && b <= 'F') {
			hexDigits = append(hexDigits, b)
		}
	}
	if len(hexDigits)%2 == 1 {
		hexDigits = append(hexDigits, '0')
	}
	out := make([]byte, len(hexDigits)/2)
	hexVal := func(c byte) byte {
		switch {
		case c >= '0' && c <= '9':
			return c - '0'
		case c >= 'a' && c <= 'f':
			return c - 'a' + 10
		default:
			return c - 'A' + 10
		}
	}
	for i := 0; i < len(out); i++ {
		out[i] = (hexVal(hexDigits[i*2]) << 4) | hexVal(hexDigits[i*2+1])
	}
	return out
}

func decodeRunLength(data []byte) []byte {
	var out bytes.Buffer
	for i := 0; i < len(data); {
		n := int(data[i])
		i++
		if n == 128 {
			break
		}
		if n < 128 {
			cnt := n + 1
			if i+cnt > len(data) {
				cnt = len(data) - i
			}
			out.Write(data[i : i+cnt])
			i += cnt
		} else {
			if i >= len(data) {
				break
			}
			cnt := 257 - n
			b := data[i]
			i++
			for j := 0; j < cnt; j++ {
				out.WriteByte(b)
			}
		}
	}
	return out.Bytes()
}

// extractImageFromXObject extracts a browser-ready JPEG or PNG image from an Image XObject stream.
func (d *Document) extractImageFromXObject(stm *Stream, rotate int) (PageImage, error) {
	w64, _ := asInt(d.resolve(stm.Dict["Width"]))
	h64, _ := asInt(d.resolve(stm.Dict["Height"]))
	w, h := int(w64), int(h64)

	filters := getFilterNames(d.resolve(stm.Dict["Filter"]))

	// Fast path: raw JPEG (/DCTDecode) with no rotation needed
	if len(filters) == 1 && (filters[0] == "DCTDecode" || filters[0] == "DCT") {
		if rotate%360 == 0 {
			return PageImage{
				Data:        stm.Data,
				ContentType: "image/jpeg",
				Width:       w,
				Height:      h,
			}, nil
		}
		// Decode, rotate, and re-encode JPEG
		img, err := jpeg.Decode(bytes.NewReader(stm.Data))
		if err != nil {
			return PageImage{
				Data:        stm.Data,
				ContentType: "image/jpeg",
				Width:       w,
				Height:      h,
			}, nil
		}
		rotated := rotateImage(img, rotate)
		var buf bytes.Buffer
		if err := jpeg.Encode(&buf, rotated, &jpeg.Options{Quality: 88}); err != nil {
			return PageImage{}, err
		}
		b := rotated.Bounds()
		return PageImage{
			Data:        buf.Bytes(),
			ContentType: "image/jpeg",
			Width:       b.Dx(),
			Height:      b.Dy(),
		}, nil
	}

	// General path: FlateDecode or uncompressed raw pixel buffer
	raw, err := decodeStreamData(stm)
	if err != nil {
		return PageImage{}, err
	}

	// If chained filter ended in DCTDecode (e.g. [/FlateDecode /DCTDecode])
	if len(filters) > 1 && (filters[len(filters)-1] == "DCTDecode" || filters[len(filters)-1] == "DCT") {
		return PageImage{
			Data:        raw,
			ContentType: "image/jpeg",
			Width:       w,
			Height:      h,
		}, nil
	}

	if w <= 0 || h <= 0 {
		return PageImage{}, fmt.Errorf("invalid image dimensions %dx%d", w, h)
	}

	bpc64, ok := asInt(d.resolve(stm.Dict["BitsPerComponent"]))
	bpc := int(bpc64)
	if !ok || bpc <= 0 {
		bpc = 8
	}

	csName := d.resolveColorSpaceName(stm.Dict["ColorSpace"])
	img, err := decodeRawPixels(raw, w, h, bpc, csName)
	if err != nil {
		return PageImage{}, err
	}
	if rotate%360 != 0 {
		img = rotateImage(img, rotate)
	}

	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		return PageImage{}, err
	}
	b := img.Bounds()
	return PageImage{
		Data:        buf.Bytes(),
		ContentType: "image/png",
		Width:       b.Dx(),
		Height:      b.Dy(),
	}, nil
}

func (d *Document) resolveColorSpaceName(obj Object) Name {
	obj = d.resolve(obj)
	if n, ok := asName(obj); ok {
		return n
	}
	if arr, ok := asArray(obj); ok && len(arr) > 0 {
		if n, ok := asName(d.resolve(arr[0])); ok {
			return n
		}
	}
	return "DeviceRGB"
}

func decodeRawPixels(raw []byte, w, h, bpc int, cs Name) (image.Image, error) {
	switch cs {
	case "DeviceGray", "G", "CalGray":
		dst := image.NewGray(image.Rect(0, 0, w, h))
		if bpc == 8 {
			for y := 0; y < h; y++ {
				rowOff := y * w
				for x := 0; x < w; x++ {
					idx := rowOff + x
					if idx < len(raw) {
						dst.SetGray(x, y, color.Gray{Y: raw[idx]})
					}
				}
			}
			return dst, nil
		}
		if bpc == 1 {
			rowBytes := (w + 7) / 8
			for y := 0; y < h; y++ {
				for x := 0; x < w; x++ {
					byteIdx := y*rowBytes + x/8
					if byteIdx < len(raw) {
						bit := (raw[byteIdx] >> (7 - uint(x%8))) & 1
						v := uint8(0)
						if bit != 0 {
							v = 255
						}
						dst.SetGray(x, y, color.Gray{Y: v})
					}
				}
			}
			return dst, nil
		}
		return dst, nil

	case "DeviceCMYK", "CMYK":
		dst := image.NewRGBA(image.Rect(0, 0, w, h))
		for y := 0; y < h; y++ {
			for x := 0; x < w; x++ {
				idx := (y*w + x) * 4
				if idx+3 < len(raw) {
					r, g, b := color.CMYKToRGB(raw[idx], raw[idx+1], raw[idx+2], raw[idx+3])
					dst.SetRGBA(x, y, color.RGBA{R: r, G: g, B: b, A: 255})
				}
			}
		}
		return dst, nil

	default: // DeviceRGB
		dst := image.NewRGBA(image.Rect(0, 0, w, h))
		for y := 0; y < h; y++ {
			for x := 0; x < w; x++ {
				idx := (y*w + x) * 3
				if idx+2 < len(raw) {
					dst.SetRGBA(x, y, color.RGBA{R: raw[idx], G: raw[idx+1], B: raw[idx+2], A: 255})
				}
			}
		}
		return dst, nil
	}
}

func rotateImage(src image.Image, deg int) image.Image {
	deg = ((deg % 360) + 360) % 360
	if deg == 0 {
		return src
	}
	b := src.Bounds()
	w, h := b.Dx(), b.Dy()
	switch deg {
	case 90:
		dst := image.NewRGBA(image.Rect(0, 0, h, w))
		for y := 0; y < h; y++ {
			for x := 0; x < w; x++ {
				dst.Set(h-1-y, x, src.At(b.Min.X+x, b.Min.Y+y))
			}
		}
		return dst
	case 180:
		dst := image.NewRGBA(image.Rect(0, 0, w, h))
		for y := 0; y < h; y++ {
			for x := 0; x < w; x++ {
				dst.Set(w-1-x, h-1-y, src.At(b.Min.X+x, b.Min.Y+y))
			}
		}
		return dst
	case 270:
		dst := image.NewRGBA(image.Rect(0, 0, h, w))
		for y := 0; y < h; y++ {
			for x := 0; x < w; x++ {
				dst.Set(y, w-1-x, src.At(b.Min.X+x, b.Min.Y+y))
			}
		}
		return dst
	default:
		return src
	}
}

// ResizeImageBytes downscales a JPEG or PNG image to maxWidth using fast bilinear sampling.
func ResizeImageBytes(data []byte, maxWidth int) ([]byte, string, error) {
	if maxWidth <= 0 {
		return data, "image/jpeg", nil
	}
	src, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return nil, "", err
	}
	sb := src.Bounds()
	sw, sh := sb.Dx(), sb.Dy()
	if sw <= maxWidth || sw <= 0 || sh <= 0 {
		return data, "image/jpeg", nil
	}

	dw := maxWidth
	dh := int(math.Round(float64(sh) * float64(dw) / float64(sw)))
	if dh < 1 {
		dh = 1
	}

	dst := image.NewRGBA(image.Rect(0, 0, dw, dh))
	xRatio := float64(sw) / float64(dw)
	yRatio := float64(sh) / float64(dh)

	for y := 0; y < dh; y++ {
		sy0 := int(float64(y) * yRatio)
		sy1 := int(float64(y+1) * yRatio)
		if sy1 <= sy0 {
			sy1 = sy0 + 1
		}
		if sy1 > sh {
			sy1 = sh
		}
		for x := 0; x < dw; x++ {
			sx0 := int(float64(x) * xRatio)
			sx1 := int(float64(x+1) * xRatio)
			if sx1 <= sx0 {
				sx1 = sx0 + 1
			}
			if sx1 > sw {
				sx1 = sw
			}
			// Box average over [sx0..sx1) x [sy0..sy1) (capped to 4x4 samples for speed)
			stepX := 1
			if sx1-sx0 > 4 {
				stepX = (sx1 - sx0) / 4
			}
			stepY := 1
			if sy1-sy0 > 4 {
				stepY = (sy1 - sy0) / 4
			}
			var rSum, gSum, bSum, cnt uint64
			for sy := sy0; sy < sy1; sy += stepY {
				for sx := sx0; sx < sx1; sx += stepX {
					r, g, b, _ := src.At(sb.Min.X+sx, sb.Min.Y+sy).RGBA()
					rSum += uint64(r >> 8)
					gSum += uint64(g >> 8)
					bSum += uint64(b >> 8)
					cnt++
				}
			}
			if cnt == 0 {
				cnt = 1
			}
			dst.SetRGBA(x, y, color.RGBA{
				R: uint8(rSum / cnt),
				G: uint8(gSum / cnt),
				B: uint8(bSum / cnt),
				A: 255,
			})
		}
	}

	var buf bytes.Buffer
	if err := jpeg.Encode(&buf, dst, &jpeg.Options{Quality: 78}); err != nil {
		return nil, "", err
	}
	return buf.Bytes(), "image/jpeg", nil
}

// RenderBlankPage creates a clean paper-colored fallback PNG when a page has no embedded image.
func RenderBlankPage(width, height int) (PageImage, error) {
	if width <= 0 {
		width = 480
	}
	if height <= 0 {
		height = 680
	}
	if width > 1200 {
		height = height * 1200 / width
		width = 1200
	}
	img := image.NewRGBA(image.Rect(0, 0, width, height))
	bg := color.RGBA{R: 251, G: 248, B: 241, A: 255}
	for y := 0; y < height; y++ {
		for x := 0; x < width; x++ {
			img.SetRGBA(x, y, bg)
		}
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		return PageImage{}, err
	}
	return PageImage{
		Data:        buf.Bytes(),
		ContentType: "image/png",
		Width:       width,
		Height:      height,
	}, nil
}
