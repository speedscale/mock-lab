.PHONY: build test record replay check regression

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

# Replay, and also compare what the service published with the recording.
check:
	TEST_CONFIG=publish-check PROXYMOCK="$(PROXYMOCK)" ./scripts/roundtrip.sh replay

# Make the service publish order.placed instead of order.created: the check
# must fail. Succeeds only when the replay catches the change.
regression:
	@if EVENT_TYPE=order.placed TEST_CONFIG=publish-check PROXYMOCK="$(PROXYMOCK)" ./scripts/roundtrip.sh replay; then \
		echo "the check missed the change in eventType"; exit 1; \
	else echo "the check caught the change in eventType"; fi
