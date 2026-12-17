package main

import (
	"container/list"
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"

	"openleaf/backend/pdf"
)

type cacheEntry struct {
	key         string
	data        []byte
	contentType string
}

// lruCache is a simple concurrency-safe LRU cache for resized page thumbnails.
type lruCache struct {
	mu       sync.Mutex
	capacity int
	ll       *list.List
	items    map[string]*list.Element
}

func newLRUCache(capacity int) *lruCache {
	return &lruCache{
		capacity: capacity,
		ll:       list.New(),
		items:    make(map[string]*list.Element, capacity),
	}
}

func (c *lruCache) get(key string) (cacheEntry, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if el, ok := c.items[key]; ok {
		c.ll.MoveToFront(el)
		return el.Value.(cacheEntry), true
	}
	return cacheEntry{}, false
}

func (c *lruCache) put(entry cacheEntry) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if el, ok := c.items[entry.key]; ok {
		el.Value = entry
		c.ll.MoveToFront(el)
		return
	}
	el := c.ll.PushFront(entry)
	c.items[entry.key] = el
	if c.ll.Len() > c.capacity {
		oldest := c.ll.Back()
		if oldest != nil {
			c.ll.Remove(oldest)
			delete(c.items, oldest.Value.(cacheEntry).key)
		}
	}
}

type pdfServer struct {
	doc      *pdf.Document
	metaJSON []byte
	etagBase string
	webDir   string
	thumbs   *lruCache
}

func newPDFServer(doc *pdf.Document, webDir string) (*pdfServer, error) {
	meta := doc.Meta()
	metaJSON, err := json.Marshal(meta)
	if err != nil {
		return nil, err
	}
	absWeb, err := filepath.Abs(webDir)
	if err != nil {
		return nil, err
	}
	return &pdfServer{
		doc:      doc,
		metaJSON: metaJSON,
		etagBase: fmt.Sprintf("pdf-%d", meta.PageCount),
		webDir:   absWeb,
		thumbs:   newLRUCache(256),
	}, nil
}

func (s *pdfServer) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/api/pdf/meta", s.handleMeta)
	mux.HandleFunc("/api/pdf/page/", s.handlePage)
	mux.HandleFunc("/", s.handleStatic)
	return mux
}

func (s *pdfServer) handleMeta(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		http.Error(w, "Method Not Allowed", http.StatusMethodNotAllowed)
		return
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-cache")
	_, _ = w.Write(s.metaJSON)
}

func (s *pdfServer) handlePage(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		http.Error(w, "Method Not Allowed", http.StatusMethodNotAllowed)
		return
	}

	rawNum := strings.TrimPrefix(r.URL.Path, "/api/pdf/page/")
	rawNum = strings.TrimSuffix(rawNum, ".jpg")
	rawNum = strings.TrimSuffix(rawNum, ".png")
	pageNum, err := strconv.Atoi(rawNum)
	if err != nil || pageNum < 1 || pageNum > s.doc.PageCount() {
		http.Error(w, "Invalid page number", http.StatusBadRequest)
		return
	}

	maxW := 0
	if wStr := r.URL.Query().Get("w"); wStr != "" {
		if v, err := strconv.Atoi(wStr); err == nil && v >= 32 && v <= 2400 {
			maxW = v
		}
	}

	etag := fmt.Sprintf(`"%s-p%d-w%d"`, s.etagBase, pageNum, maxW)
	if r.Header.Get("If-None-Match") == etag {
		w.WriteHeader(http.StatusNotModified)
		return
	}

	var data []byte
	var contentType string

	if maxW > 0 {
		cacheKey := fmt.Sprintf("%d:%d", pageNum, maxW)
		if cached, ok := s.thumbs.get(cacheKey); ok {
			data = cached.data
			contentType = cached.contentType
		} else {
			pageImg, err := s.doc.RenderPage(pageNum - 1)
			if err != nil {
				http.Error(w, fmt.Sprintf("Failed to render page %d: %v", pageNum, err), http.StatusInternalServerError)
				return
			}
			resized, ct, err := pdf.ResizeImageBytes(pageImg.Data, maxW)
			if err != nil {
				// Fallback to original image on resize error
				data = pageImg.Data
				contentType = pageImg.ContentType
			} else {
				data = resized
				contentType = ct
				s.thumbs.put(cacheEntry{key: cacheKey, data: data, contentType: contentType})
			}
		}
	} else {
		pageImg, err := s.doc.RenderPage(pageNum - 1)
		if err != nil {
			http.Error(w, fmt.Sprintf("Failed to render page %d: %v", pageNum, err), http.StatusInternalServerError)
			return
		}
		data = pageImg.Data
		contentType = pageImg.ContentType
	}

	w.Header().Set("Content-Type", contentType)
	w.Header().Set("Content-Length", strconv.Itoa(len(data)))
	w.Header().Set("ETag", etag)
	w.Header().Set("Cache-Control", "public, max-age=86400")
	if r.Method == http.MethodHead {
		w.WriteHeader(http.StatusOK)
		return
	}
	_, _ = w.Write(data)
}

func (s *pdfServer) handleStatic(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		http.Error(w, "Method Not Allowed", http.StatusMethodNotAllowed)
		return
	}
	reqPath := r.URL.Path
	if reqPath == "/" {
		reqPath = "/index.html"
	}
	if strings.Contains(reqPath, "\x00") {
		http.Error(w, "Bad Request", http.StatusBadRequest)
		return
	}

	cleaned := filepath.Clean(strings.TrimPrefix(reqPath, "/"))
	target := filepath.Join(s.webDir, cleaned)
	rel, err := filepath.Rel(s.webDir, target)
	if err != nil || strings.HasPrefix(rel, "..") || strings.HasPrefix(rel, ".") && rel != "." {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}

	info, err := os.Stat(target)
	if err != nil || info.IsDir() {
		http.NotFound(w, r)
		return
	}

	http.ServeFile(w, r, target)
}

func findDefaultWebDir(rootDir, webFlag string) string {
	if webFlag != "" {
		return webFlag
	}
	webDist := filepath.Join(rootDir, "frontend", "dist")
	if info, err := os.Stat(filepath.Join(webDist, "index.html")); err == nil && !info.IsDir() {
		return webDist
	}
	return rootDir
}

func findDefaultRoot(rootFlag string) string {
	if rootFlag != "" {
		return rootFlag
	}
	if _, err := os.Stat("assets"); err == nil {
		return "."
	}
	if _, err := os.Stat(filepath.Join("..", "assets")); err == nil {
		return ".."
	}
	if _, err := os.Stat("frontend"); err == nil {
		return "."
	}
	if _, err := os.Stat(filepath.Join("..", "frontend")); err == nil {
		return ".."
	}
	return "."
}

func findDefaultPDF(rootDir, pdfFlag string) (string, error) {
	if pdfFlag != "" {
		return pdfFlag, nil
	}
	searchDirs := []string{
		filepath.Join(rootDir, "assets"),
		rootDir,
	}
	for _, dir := range searchDirs {
		entries, err := os.ReadDir(dir)
		if err != nil {
			continue
		}
		for _, e := range entries {
			if !e.IsDir() && strings.HasSuffix(strings.ToLower(e.Name()), ".pdf") {
				return filepath.Join(dir, e.Name()), nil
			}
		}
	}
	return "", fmt.Errorf("no .pdf file found in %q or its assets/ directory; specify one with -pdf", rootDir)
}

func main() {
	defaultAddr := ":3000"
	if p := os.Getenv("PORT"); p != "" {
		defaultAddr = ":" + p
	}

	addrFlag := flag.String("addr", defaultAddr, "HTTP listen address (e.g. :3000)")
	rootFlag := flag.String("root", "", "Project root directory containing the PDF file")
	webFlag := flag.String("web", "", "Static frontend directory (defaults to frontend/dist if built)")
	pdfFlag := flag.String("pdf", "", "Path to PDF file (defaults to first .pdf in project root)")
	flag.Parse()

	rootDir := findDefaultRoot(*rootFlag)
	webDir := findDefaultWebDir(rootDir, *webFlag)
	pdfPath, err := findDefaultPDF(rootDir, *pdfFlag)
	if err != nil {
		log.Fatalf("PDF discovery error: %v", err)
	}

	log.Printf("Parsing PDF: %s", pdfPath)
	doc, err := pdf.Open(pdfPath)
	if err != nil {
		log.Fatalf("Failed to parse PDF %q: %v", pdfPath, err)
	}
	defer doc.Close()

	srv, err := newPDFServer(doc, webDir)
	if err != nil {
		log.Fatalf("Failed to initialize server: %v", err)
	}

	meta := doc.Meta()
	log.Printf("Parsed %q: %d pages (%.0fx%.0f pt), %d outlines",
		meta.Title, meta.PageCount, meta.DefaultWidth, meta.DefaultHeight, len(meta.Outlines))
	log.Printf("Serving frontend from: %s", srv.webDir)
	log.Printf("OpenLeaf Go PDF server running at http://localhost%s", *addrFlag)

	if err := http.ListenAndServe(*addrFlag, srv.routes()); err != nil {
		log.Fatalf("Server error: %v", err)
	}
}
