// orders-loop publishes an event to a Pub/Sub topic for every order it takes,
// and reads the same topic back through a subscription, the way a service
// that queues its own work does. POST /orders publishes; a worker on the
// subscription processes each event and acknowledges it; GET /processed
// lists what the worker has processed.
package main

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"slices"
	"sync"
	"syscall"
	"time"

	"cloud.google.com/go/pubsub/v2"
)

type order struct {
	OrderID string  `json:"orderId"`
	Amount  float64 `json:"amount"`
}

type processed struct {
	mu     sync.Mutex
	orders []string
}

func (p *processed) add(id string) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.orders = append(p.orders, id)
}

func (p *processed) list() []string {
	p.mu.Lock()
	defer p.mu.Unlock()
	return slices.Clone(p.orders)
}

func env(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func main() {
	project := env("PROJECT", "shop")
	topic := env("TOPIC", "orders")
	subscription := env("SUBSCRIPTION", "orders-worker")
	port := env("PORT", "8080")
	// EVENT_TYPE lets the lab simulate a change in what the service publishes.
	eventType := env("EVENT_TYPE", "order.created")

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	client, err := pubsub.NewClient(ctx, project)
	if err != nil {
		log.Fatalf("pubsub client: %v", err)
	}
	defer client.Close()

	publisher := client.Publisher(topic)
	defer publisher.Stop()

	done := &processed{}
	var worker sync.WaitGroup
	if env("SUBSCRIBE", "true") == "true" {
		sub := client.Subscriber(subscription)
		sub.ReceiveSettings.NumGoroutines = 1
		worker.Add(1)
		go func() {
			defer worker.Done()
			err := sub.Receive(ctx, func(_ context.Context, m *pubsub.Message) {
				var o order
				if err := json.Unmarshal(m.Data, &o); err != nil || o.OrderID == "" {
					log.Printf("worker: unreadable event %s, nacking", m.ID)
					m.Nack()
					return
				}
				done.add(o.OrderID)
				log.Printf("worker: processed %s (message %s, attempt %v)", o.OrderID, m.ID, deliveryAttempt(m))
				m.Ack()
			})
			if err != nil && !errors.Is(err, context.Canceled) {
				log.Printf("worker: receive ended: %v", err)
			}
		}()
	}

	mux := http.NewServeMux()
	mux.HandleFunc("POST /orders", func(w http.ResponseWriter, r *http.Request) {
		var o order
		if err := json.NewDecoder(r.Body).Decode(&o); err != nil || o.OrderID == "" {
			http.Error(w, `{"error":"orderId is required"}`, http.StatusBadRequest)
			return
		}
		data, _ := json.Marshal(o)
		res := publisher.Publish(r.Context(), &pubsub.Message{Data: data, Attributes: map[string]string{"eventType": eventType}})
		if _, err := res.Get(r.Context()); err != nil {
			log.Printf("publish %s: %v", o.OrderID, err)
			http.Error(w, `{"error":"publish failed"}`, http.StatusBadGateway)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusAccepted)
		_ = json.NewEncoder(w).Encode(map[string]string{"orderId": o.OrderID, "status": "queued"})
	})
	mux.HandleFunc("GET /processed", func(w http.ResponseWriter, _ *http.Request) {
		ids := done.list()
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"count": len(ids), "orderIds": ids})
	})

	srv := &http.Server{Addr: ":" + port, Handler: mux, ReadHeaderTimeout: 5 * time.Second}
	go func() {
		<-ctx.Done()
		shutdown, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = srv.Shutdown(shutdown)
	}()
	log.Printf("orders-loop on :%s, topic %s, subscription %s", port, topic, subscription)
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
	worker.Wait()
}

func deliveryAttempt(m *pubsub.Message) any {
	if m.DeliveryAttempt == nil {
		return "-"
	}
	return *m.DeliveryAttempt
}
