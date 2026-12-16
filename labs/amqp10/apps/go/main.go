// Command orders is the Go version of the amqp10 lab's order service, on go-amqp.
package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"sync"
	"syscall"

	"github.com/Azure/go-amqp"
)

const (
	source        = "orders-go"
	ordersQueue   = "orders"
	exportsQueue  = "exports"
	deadLetters   = "DLQ"
	credit        = 10
	maxExportRows = 100000
)

type order struct {
	ID       string `json:"id"`
	SKU      string `json:"sku"`
	Quantity int    `json:"quantity"`
}

type export struct {
	ID     string `json:"id"`
	Rows   int    `json:"rows"`
	Bytes  int    `json:"bytes"`
	SHA256 string `json:"sha256"`
}

type service struct {
	orders  *amqp.Sender
	exports *amqp.Sender

	mu          sync.Mutex
	processed   []order
	deadLetters []string
	exported    []export
}

func env(name, def string) string {
	if v := os.Getenv(name); v != "" {
		return v
	}
	return def
}

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	addr := "amqp://" + env("AMQP_HOST", "localhost") + ":" + env("AMQP_PORT", "5672")
	conn, err := amqp.Dial(ctx, addr, &amqp.ConnOptions{
		ContainerID: source,
		SASLType:    amqp.SASLTypePlain(env("AMQP_USER", "artemis"), env("AMQP_PASSWORD", "artemis")),
	})
	if err != nil {
		log.Fatalf("failed to connect to %s: %v", addr, err)
	}
	session, err := conn.NewSession(ctx, nil)
	if err != nil {
		log.Fatalf("failed to begin session: %v", err)
	}

	s := &service{}
	if s.orders, err = session.NewSender(ctx, ordersQueue, nil); err != nil {
		log.Fatalf("failed to attach sender to %s: %v", ordersQueue, err)
	}
	if s.exports, err = session.NewSender(ctx, exportsQueue, nil); err != nil {
		log.Fatalf("failed to attach sender to %s: %v", exportsQueue, err)
	}
	for _, c := range []struct {
		queue  string
		handle func(*amqp.Message) bool
	}{
		{queue: ordersQueue, handle: s.handleOrder},
		{queue: exportsQueue, handle: s.handleExport},
		{queue: deadLetters, handle: s.handleDeadLetter},
	} {
		r, err := session.NewReceiver(ctx, c.queue, &amqp.ReceiverOptions{Credit: credit})
		if err != nil {
			log.Fatalf("failed to attach receiver to %s: %v", c.queue, err)
		}
		go consume(ctx, r, c.handle)
	}

	mux := http.NewServeMux()
	mux.HandleFunc("POST /orders", s.postOrder)
	mux.HandleFunc("POST /exports", s.postExport)
	mux.HandleFunc("GET /processed", s.getProcessed)

	srv := &http.Server{Addr: ":" + env("PORT", "8080"), Handler: mux}
	go func() {
		<-ctx.Done()
		_ = srv.Shutdown(context.Background())
	}()
	log.Printf("%s listening on %s, broker %s", source, srv.Addr, addr)
	if err := srv.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}

	// close the connection, so the broker drops this app's consumers before the next app attaches its own
	if err := conn.Close(); err != nil {
		log.Printf("failed to close the connection: %v", err)
	}
}

// consume accepts what handle returns true for and rejects the rest, which the broker moves to the DLQ.
func consume(ctx context.Context, r *amqp.Receiver, handle func(*amqp.Message) bool) {
	for {
		msg, err := r.Receive(ctx, nil)
		if ctx.Err() != nil {
			return
		}
		if err != nil {
			log.Fatalf("failed to receive from %s: %v", r.Address(), err)
		}
		if handle(msg) {
			err = r.AcceptMessage(ctx, msg)
		} else {
			err = r.RejectMessage(ctx, msg, nil)
		}
		if err != nil && ctx.Err() == nil {
			log.Fatalf("failed to settle message from %s: %v", r.Address(), err)
		}
	}
}

func (s *service) postOrder(w http.ResponseWriter, r *http.Request) {
	var o order
	if err := json.NewDecoder(r.Body).Decode(&o); err != nil || o.ID == "" {
		reply(w, http.StatusBadRequest, map[string]string{"error": "bad request"})
		return
	}
	body, err := json.Marshal(o)
	if err != nil {
		reply(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	msg := message(o.ID, "order.created", "application/json", body)
	if err := s.orders.Send(r.Context(), msg, nil); err != nil {
		reply(w, http.StatusBadGateway, map[string]string{"error": "broker: " + err.Error()})
		return
	}
	reply(w, http.StatusAccepted, map[string]string{"id": o.ID, "queue": ordersQueue})
}

func (s *service) postExport(w http.ResponseWriter, r *http.Request) {
	var in struct {
		ID   string `json:"id"`
		Rows int    `json:"rows"`
	}
	err := json.NewDecoder(r.Body).Decode(&in)
	if err != nil || in.ID == "" || in.Rows <= 0 || in.Rows > maxExportRows {
		reply(w, http.StatusBadRequest, map[string]string{"error": "bad request"})
		return
	}
	body := exportCSV(in.Rows)
	if err := s.exports.Send(r.Context(), message(in.ID, "export.ready", "text/csv", body), nil); err != nil {
		reply(w, http.StatusBadGateway, map[string]string{"error": "broker: " + err.Error()})
		return
	}
	reply(w, http.StatusAccepted, export{ID: in.ID, Rows: in.Rows, Bytes: len(body), SHA256: digest(body)})
}

func (s *service) getProcessed(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	defer s.mu.Unlock()
	reply(w, http.StatusOK, struct {
		Orders      []order  `json:"orders"`
		DeadLetters []string `json:"dead_letters"`
		Exports     []export `json:"exports"`
	}{
		Orders:      nonNil(s.processed),
		DeadLetters: nonNil(s.deadLetters),
		Exports:     nonNil(s.exported),
	})
}

// handleOrder takes an order with a positive quantity and refuses the rest.
func (s *service) handleOrder(msg *amqp.Message) bool {
	var o order
	if err := json.Unmarshal(msg.GetData(), &o); err != nil || o.Quantity <= 0 {
		return false
	}
	s.mu.Lock()
	s.processed = append(s.processed, o)
	s.mu.Unlock()
	return true
}

func (s *service) handleExport(msg *amqp.Message) bool {
	body := msg.GetData()
	e := export{
		ID:     idProperty(msg),
		Rows:   bytes.Count(body, []byte("\n")) - 1,
		Bytes:  len(body),
		SHA256: digest(body),
	}
	s.mu.Lock()
	s.exported = append(s.exported, e)
	s.mu.Unlock()
	return true
}

func (s *service) handleDeadLetter(msg *amqp.Message) bool {
	s.mu.Lock()
	s.deadLetters = append(s.deadLetters, idProperty(msg))
	s.mu.Unlock()
	return true
}

func message(id, subject, contentType string, body []byte) *amqp.Message {
	return &amqp.Message{
		Header: &amqp.MessageHeader{Durable: true},
		Properties: &amqp.MessageProperties{
			MessageID:   id,
			Subject:     &subject,
			ContentType: &contentType,
		},
		ApplicationProperties: map[string]any{"id": id, "source": source},
		Data:                  [][]byte{body},
	}
}

// idProperty reads the id application property. Qpid JMS can't set the AMQP message-id, so every app carries
// the id here.
func idProperty(msg *amqp.Message) string {
	id, _ := msg.ApplicationProperties["id"].(string)
	return id
}

// exportCSV builds the export every app builds for the same row count, byte for byte.
func exportCSV(rows int) []byte {
	var b bytes.Buffer
	b.WriteString("order_id,sku,quantity\n")
	for i := range rows {
		n := i + 1
		fmt.Fprintf(&b, "ord-%06d,SKU-%02d,%d\n", n, n%50, n%9+1)
	}
	return b.Bytes()
}

func digest(b []byte) string {
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:])
}

func nonNil[T any](s []T) []T {
	if s == nil {
		return []T{}
	}
	return s
}

func reply(w http.ResponseWriter, status int, body any) {
	b, err := json.Marshal(body)
	if err != nil {
		status, b = http.StatusInternalServerError, []byte(`{"error":"internal"}`)
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_, _ = w.Write(b)
}
