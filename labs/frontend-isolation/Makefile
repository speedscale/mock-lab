.PHONY: install build store frontend test record perf-config replay replay-perf \
	test-cart record-cart replay-cart replay-review \
	bug heal mock-real replay-real k8s-up browser-mocks staging-replay-local \
	cluster-replay cluster-replay-gateway cluster-replay-cloud clean

PROXYMOCK ?= proxymock
RECORDING ?= proxymock/recorded
FRONTEND ?= http://localhost:4173
KUBE_CONTEXT ?= minikube
# BUGS for `make bug`: rename-checkout, search-param, slow-render, layout-shift, a11y,
# total-off-by-a-cent, missing-add-button, and the ones only a page review sees:
# typo, wrong-review, mixed-language, covered-total, wrong-price, raw-template
BUGS ?= search-param
# The model `make replay-review` asks; it must read images. Leave it empty to run
# only the plain checks. REVIEW_FLAGS takes more flags, such as another provider.
REVIEW_MODEL ?=
REVIEW_FLAGS ?=

# Playwright, axe-core and Chromium for the journeys, and the frontend's packages.
install:
	npm ci
	npx playwright install chromium
	cd web && npm ci

build:
	cd web && npm run build

# The whole store on this machine: web :4173, gateway :8080, catalog :8081,
# orders :8082, payments :8083. Leave it running in its own terminal.
store: build
	node scripts/dev.mjs

# The frontend alone, which is all an isolation test needs.
frontend: build
	ONLY=web node scripts/dev.mjs

# The frontend with one or more regressions switched on, for example
# make bug BUGS=rename-checkout,slow-render
bug: build
	BUGS=$(BUGS) ONLY=web node scripts/dev.mjs

# The journeys as plain Playwright tests against the running store.
test:
	npx playwright test --config journeys/playwright.config.ts

# Runs the journeys against the running store and records every API call they make.
record:
	$(PROXYMOCK) journeys record --browser journeys --url $(FRONTEND) --out $(RECORDING)

# Derives recorded-perf (web vitals and accessibility budgets) from recorded-isolation.
perf-config:
	node scripts/perf-config.mjs

# The isolation test: journeys pass with only the frontend running.
replay:
	$(PROXYMOCK) replay --in $(RECORDING) --test-config recorded-isolation

replay-perf:
	$(PROXYMOCK) replay --in $(RECORDING) --test-config recorded-perf

# The cart journey, once for each row of cart-scenarios/cart.csv: against the
# running store, recorded from it, and as an isolation test.
test-cart:
	npx playwright test --config cart-scenarios/playwright.config.ts

record-cart:
	$(PROXYMOCK) journeys record --browser cart-scenarios --url $(FRONTEND) --out proxymock/cart

replay-cart:
	$(PROXYMOCK) replay --in proxymock/cart --test-config cart-isolation

# The isolation test, and a look for mistakes on every page the journeys show.
replay-review:
	$(PROXYMOCK) replay --in $(RECORDING) --test-config recorded-isolation --browser-review \
		--browser-review-note "Product pictures are emoji" \
		$(if $(REVIEW_MODEL),--browser-review-model $(REVIEW_MODEL)) $(REVIEW_FLAGS)

# Proposes new locators for journeys that broke on a UI change. Add --write or --pr.
heal:
	$(PROXYMOCK) journeys heal --in $(RECORDING) --browser journeys --url $(FRONTEND)

# The store's real APIs, compared with the recording. Run the store with
# API_CHANGE=price-cents to see a backend change break the frontend.
mock-real:
	$(PROXYMOCK) mock --in $(RECORDING) --observe-real-apis

replay-real:
	$(PROXYMOCK) replay --in $(RECORDING) --browser $(RECORDING)/journeys \
		--test-against $(FRONTEND) --browser-proxy http://localhost:4140

# Staging (the whole store, recorded by the sidecar) and dev (frontend and
# gateway only) in a cluster with the Speedscale operator, then the shoppers.
k8s-up:
	KUBE_CONTEXT=$(KUBE_CONTEXT) ./scripts/k8s-up.sh

# Turns a pulled staging snapshot (SNAPSHOT=proxymock/snapshot-<id>) into
# mocks for the browser, and writes staging-isolation with its clock.
browser-mocks:
	node scripts/browser-mocks.mjs $(SNAPSHOT)

# The staging recording against the frontend on this machine. Start the
# frontend with API_BASE=http://gateway:8080 first, as it runs in the cluster.
staging-replay-local:
	$(PROXYMOCK) replay --in proxymock/staging-browser-mocks --browser journeys \
		--test-against $(FRONTEND) --test-config staging-isolation

# The staging recording against the frontend in swag-dev, with no backend
# but the recording.
cluster-replay:
	$(PROXYMOCK) cluster replay start --kube-context $(KUBE_CONTEXT) -n swag-dev \
		--in proxymock/staging-browser-mocks --browser journeys \
		--target http://web.swag-dev:8080 --test-config staging-isolation --wait -o pretty

# The same replay with the snapshot and report in Speedscale cloud.
cluster-replay-gateway:
	$(PROXYMOCK) cluster replay start --kube-context $(KUBE_CONTEXT) -n swag-dev --workload gateway \
		--in $(SNAPSHOT) --test-config regression --wait -o pretty

cluster-replay-cloud:
	$(PROXYMOCK) cluster replay start --kube-context $(KUBE_CONTEXT) -n swag-dev \
		--in proxymock/staging-browser-mocks --browser journeys \
		--target http://web.swag-dev:8080 --test-config staging-isolation \
		--snapshot-source cloud --name swag-store-isolation --wait -o pretty

clean:
	rm -rf proxymock/results proxymock/my-recording proxymock/recorded/.replay \
		proxymock/snapshot-* proxymock/staging-browser-mocks proxymock/testconfigs/staging-isolation.json \
		test-results browser-artifacts web/dist services/orders/orders.db
