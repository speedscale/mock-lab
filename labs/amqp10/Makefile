.PHONY: build build-go build-java build-node build-python up down reset run drive check check-all

APP ?= go
APPS := go java node python

build: build-go build-java build-node build-python

build-go:
	cd apps/go && go build -buildvcs=false -o bin/orders .

build-java:
	cd apps/java && mvn -q -B package

build-node:
	cd apps/node && npm ci --no-audit --no-fund

build-python:
	cd apps/python && python3 -m venv .venv && .venv/bin/pip install -q -r requirements.txt

# Artemis on 127.0.0.1:5672, with the orders and exports queues
up:
	docker compose up -d --wait artemis

down:
	docker compose down -v

# a fresh broker with empty queues, for after a run that stopped partway
reset: down up

run:
	./scripts/app.sh $(APP)

drive:
	./scripts/drive.sh

check:
	./scripts/check.sh $(APP)

check-all:
	@for app in $(APPS); do ./scripts/check.sh $$app || exit 1; done
