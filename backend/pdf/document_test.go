package pdf

import (
	"bytes"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"path/filepath"
	"testing"
)

func TestOpenAndRenderProjectPDF(t *testing.T) {
	pdfPath := filepath.Join("..", "..", "assets", "《计算机组成与结构 第5版》.pdf")
	doc, err := Open(pdfPath)
	if err != nil {
		t.Fatalf("Open(%q) failed: %v", pdfPath, err)
	}
	defer doc.Close()

	meta := doc.Meta()
	t.Logf("Title: %q | Pages: %d | Default: %.1fx%.1f | Outlines: %d",
		meta.Title, meta.PageCount, meta.DefaultWidth, meta.DefaultHeight, len(meta.Outlines))

	if meta.PageCount == 0 {
		t.Fatalf("expected non-zero page count")
	}

	if len(meta.Outlines) > 0 {
		limit := len(meta.Outlines)
		if limit > 10 {
			limit = 10
		}
		for i := 0; i < limit; i++ {
			o := meta.Outlines[i]
			t.Logf("  Outline[%d]: level=%d page=%d title=%q", i, o.Level, o.Page+1, o.Title)
		}
	}

	// Verify every page extracts a valid image
	for i := 0; i < doc.PageCount(); i++ {
		img, err := doc.RenderPage(i)
		if err != nil {
			t.Fatalf("RenderPage(%d) failed: %v", i, err)
		}
		if len(img.Data) == 0 {
			t.Fatalf("RenderPage(%d) returned empty data", i)
		}
		// Spot-check image decoding on first 5, middle, and last 3 pages
		if i < 5 || i == doc.PageCount()/2 || i >= doc.PageCount()-3 {
			cfg, format, err := image.DecodeConfig(bytes.NewReader(img.Data))
			if err != nil {
				t.Fatalf("Page %d image decode failed (%s): %v", i+1, img.ContentType, err)
			}
			if cfg.Width <= 0 || cfg.Height <= 0 {
				t.Fatalf("Page %d invalid dimensions %dx%d", i+1, cfg.Width, cfg.Height)
			}
			if i == 0 {
				t.Logf("Page 1 decoded: format=%s %dx%d (%d bytes)", format, cfg.Width, cfg.Height, len(img.Data))
			}
		}
	}

	// Verify thumbnail resizing on page 0
	p0, err := doc.RenderPage(0)
	if err != nil {
		t.Fatalf("RenderPage(0) failed: %v", err)
	}
	thumbData, ct, err := ResizeImageBytes(p0.Data, 140)
	if err != nil {
		t.Fatalf("ResizeImageBytes failed: %v", err)
	}
	cfg, _, err := image.DecodeConfig(bytes.NewReader(thumbData))
	if err != nil {
		t.Fatalf("DecodeConfig on thumb failed: %v", err)
	}
	t.Logf("Thumb decoded: %s %dx%d (%d bytes)", ct, cfg.Width, cfg.Height, len(thumbData))
	if cfg.Width != 140 {
		t.Fatalf("expected thumb width 140, got %d", cfg.Width)
	}
}
