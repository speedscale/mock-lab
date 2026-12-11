.PHONY: build test record replay

PROXYMOCK ?= proxymock

build:
	mkdir -p bin
	go build -buildvcs=false -o bin/ ./cmd/...

test:
	go vet ./...

# Record orders-loop publishing to the emulator and reading the topic back.
# Needs Docker. Replaces the checked-in recording.
record:
	PROXYMOCK="$(PROXYMOCK)" ./scripts/roundtrip.sh record

# Replay the recorded orders with no broker: the mock answers the publishes
# and feeds the recorded deliveries back on the subscription.
replay:
	PROXYMOCK="$(PROXYMOCK)" ./scripts/roundtrip.sh replay
