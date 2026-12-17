package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"

	"openleaf/backend/pdf"
)

func TestPDFServerEndpoints(t *testing.T) {
	rootDir := filepath.Join("..", "..", "..")
	pdfPath, err := findDefaultPDF(rootDir, "")
	if err != nil {
		t.Fatalf("findDefaultPDF failed: %v", err)
	}
	doc, err := pdf.Open(pdfPath)
	if err != nil {
		t.Fatalf("pdf.Open failed: %v", err)
	}
	defer doc.Close()

	webDir := findDefaultWebDir(rootDir, "")
	srv, err := newPDFServer(doc, webDir)
	if err != nil {
		t.Fatalf("newPDFServer failed: %v", err)
	}
	handler := srv.routes()

	// 1. /api/pdf/meta
	req := httptest.NewRequest(http.MethodGet, "/api/pdf/meta", nil)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("/api/pdf/meta status = %d, want 200", rec.Code)
	}
	var meta pdf.DocumentMeta
	if err := json.Unmarshal(rec.Body.Bytes(), &meta); err != nil {
		t.Fatalf("unmarshal meta: %v", err)
	}
	if meta.PageCount != 342 {
		t.Fatalf("pageCount = %d, want 342", meta.PageCount)
	}

	// 2. /api/pdf/page/1 (full page JPEG) + ETag 304
	req = httptest.NewRequest(http.MethodGet, "/api/pdf/page/1", nil)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("/api/pdf/page/1 status = %d, want 200", rec.Code)
	}
	if ct := rec.Header().Get("Content-Type"); ct != "image/jpeg" {
		t.Fatalf("page 1 Content-Type = %q, want image/jpeg", ct)
	}
	etag := rec.Header().Get("ETag")
	if etag == "" {
		t.Fatalf("expected ETag header")
	}

	req304 := httptest.NewRequest(http.MethodGet, "/api/pdf/page/1", nil)
	req304.Header.Set("If-None-Match", etag)
	rec304 := httptest.NewRecorder()
	handler.ServeHTTP(rec304, req304)
	if rec304.Code != http.StatusNotModified {
		t.Fatalf("conditional GET status = %d, want 304", rec304.Code)
	}

	// 3. /api/pdf/page/1?w=120 (thumbnail)
	req = httptest.NewRequest(http.MethodGet, "/api/pdf/page/1?w=120", nil)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || rec.Body.Len() == 0 {
		t.Fatalf("thumbnail failed: status=%d len=%d", rec.Code, rec.Body.Len())
	}

	// 4. Out-of-range page returns 400
	req = httptest.NewRequest(http.MethodGet, "/api/pdf/page/9999", nil)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("invalid page status = %d, want 400", rec.Code)
	}

	// 5. Static index.html
	req = httptest.NewRequest(http.MethodGet, "/", nil)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET / status = %d, want 200", rec.Code)
	}
}
