// Catalog service: products, categories and stock for the swag store.
//
// Knobs, all read at start:
//
//	PORT          listen port (default 8081)
//	API_CHANGE    "price-cents" returns priceCents (an integer) instead of price,
//	              the backend change the frontend is not ready for
//	LATENCY_MS    added to every response
package main

import (
	_ "embed"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"sort"
	"strconv"
	"strings"
	"time"
)

//go:embed products.json
var productsJSON []byte

type Review struct {
	Author string `json:"author"`
	Rating int    `json:"rating"`
	Text   string `json:"text"`
}

type Product struct {
	ID          string   `json:"id"`
	Name        string   `json:"name"`
	Category    string   `json:"category"`
	Price       float64  `json:"price"`
	Image       string   `json:"image"`
	Rating      float64  `json:"rating"`
	Featured    bool     `json:"featured"`
	Description string   `json:"description"`
	Stock       int      `json:"stock"`
	Reviews     []Review `json:"reviews"`
}

type Category struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

var categories = []Category{
	{ID: "apparel", Name: "Apparel"},
	{ID: "drinkware", Name: "Drinkware"},
	{ID: "stickers", Name: "Stickers"},
	{ID: "desk", Name: "Desk"},
}

var (
	products   []Product
	priceCents = os.Getenv("API_CHANGE") == "price-cents"
	latency    time.Duration
)

// summary is a product as a list shows it. With API_CHANGE=price-cents the
// price field is renamed, which is the change a frontend test should catch.
func summary(p Product, full bool) map[string]any {
	m := map[string]any{
		"id":       p.ID,
		"name":     p.Name,
		"category": p.Category,
		"image":    p.Image,
		"rating":   p.Rating,
		"featured": p.Featured,
	}
	if priceCents {
		m["priceCents"] = int(p.Price*100 + 0.5)
	} else {
		m["price"] = p.Price
	}
	if full {
		m["description"] = p.Description
		m["stock"] = p.Stock
		m["reviews"] = p.Reviews
	}
	return m
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func listProducts(w http.ResponseWriter, r *http.Request) {
	q := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("q")))
	category := r.URL.Query().Get("category")
	featured := r.URL.Query().Get("featured") == "true"
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	if page < 1 {
		page = 1
	}
	size, _ := strconv.Atoi(r.URL.Query().Get("pageSize"))
	if size < 1 || size > 50 {
		size = 8
	}

	var match []Product
	for _, p := range products {
		if q != "" && !strings.Contains(strings.ToLower(p.Name+" "+p.Description), q) {
			continue
		}
		if category != "" && p.Category != category {
			continue
		}
		if featured && !p.Featured {
			continue
		}
		match = append(match, p)
	}
	sort.SliceStable(match, func(i, j int) bool { return match[i].Name < match[j].Name })

	total := len(match)
	pages := (total + size - 1) / size
	if pages == 0 {
		pages = 1
	}
	start := (page - 1) * size
	end := start + size
	if start > total {
		start = total
	}
	if end > total {
		end = total
	}
	items := make([]map[string]any, 0, end-start)
	for _, p := range match[start:end] {
		items = append(items, summary(p, false))
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"items":      items,
		"page":       page,
		"pageSize":   size,
		"total":      total,
		"totalPages": pages,
	})
}

func getProduct(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	for _, p := range products {
		if p.ID == id {
			writeJSON(w, http.StatusOK, summary(p, true))
			return
		}
	}
	writeJSON(w, http.StatusNotFound, map[string]string{"error": "product not found"})
}

func withLatency(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if latency > 0 {
			time.Sleep(latency)
		}
		log.Printf("%s %s", r.Method, r.URL.RequestURI())
		h.ServeHTTP(w, r)
	})
}

func main() {
	if err := json.Unmarshal(productsJSON, &products); err != nil {
		log.Fatalf("products.json: %v", err)
	}
	if ms, err := strconv.Atoi(os.Getenv("LATENCY_MS")); err == nil {
		latency = time.Duration(ms) * time.Millisecond
	}
	port := os.Getenv("PORT")
	if port == "" {
		port = "8081"
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /products", listProducts)
	mux.HandleFunc("GET /products/{id}", getProduct)
	mux.HandleFunc("GET /categories", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, categories)
	})
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})

	log.Printf("catalog listening on :%s (price-cents=%v, latency=%s)", port, priceCents, latency)
	log.Fatal(http.ListenAndServe(":"+port, withLatency(mux)))
}
