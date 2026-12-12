.PHONY: install site site-fragile api record mock mock-chaos replay verify-local \
	up deploy deploy-fragile cluster cloud verify-cluster down clean

PROXYMOCK ?= proxymock
KUBE_CONTEXT ?= browser-chaos
RECORDING ?= proxymock/recording
RECORD_TO ?= proxymock/my-recording
FRONTEND ?= http://localhost:3000
CLUSTER_FRONTEND ?= http://shop-spa.browser-chaos:80
CHAOS_CONFIG ?= config/browser-chaos.json

CLUSTER_REPLAY = $(PROXYMOCK) cluster replay start --kube-context $(KUBE_CONTEXT) \
	--target $(CLUSTER_FRONTEND) --in $(RECORDING) --browser journeys \
	--test-config $(CHAOS_CONFIG) --wait -o pretty

# Playwright and Chromium, in this directory, where proxymock finds them.
install:
	npm ci
	npx playwright install chromium

# The frontend on http://localhost:3000. Leave it running in its own terminal.
site:
	node app/serve-site.js

# The same frontend with its failure handling taken out.
site-fragile:
	FRAGILE=1 node app/serve-site.js

# The real API on http://api.localtest.me:8081. Only recording needs it.
api:
	node app/api/server.js

# Runs the baseline journey against the real API and keeps its API calls.
record:
	PROXYMOCK="$(PROXYMOCK)" RECORD_TO="$(RECORD_TO)" ./scripts/record.sh

# The recording, with no chaos. Every chaos journey but the baseline fails here.
mock:
	$(PROXYMOCK) mock --in $(RECORDING) --no-passthrough

# The recording, with the test config's chaos rules applied to the answers.
mock-chaos:
	$(PROXYMOCK) mock --in $(RECORDING) --no-passthrough --test-config $(CHAOS_CONFIG)

replay:
	$(PROXYMOCK) replay --in $(RECORDING) --browser journeys \
		--test-against $(FRONTEND) --browser-proxy http://localhost:4140 --browser-workers 2 \
		--out proxymock/results/journeys

# Runs every local step and checks each result.
verify-local:
	PROXYMOCK="$(PROXYMOCK)" ./scripts/verify-local.sh

# A disposable cluster with the released operator and the shop. Needs SPEEDSCALE_API_KEY.
up:
	KUBE_CONTEXT="$(KUBE_CONTEXT)" ./scripts/up.sh

deploy:
	KUBE_CONTEXT="$(KUBE_CONTEXT)" ./scripts/deploy.sh

deploy-fragile:
	FRAGILE=1 KUBE_CONTEXT="$(KUBE_CONTEXT)" ./scripts/deploy.sh

# The journeys in the generator pod, with the responder beside the browser
# answering the API calls and applying the chaos rules. Nothing leaves the cluster.
cluster:
	$(CLUSTER_REPLAY)

# The same replay with the snapshot and report in Speedscale cloud.
cloud:
	$(CLUSTER_REPLAY) --snapshot-source cloud --name browser-chaos-lab

# Runs the cloud-free cluster steps and checks each result.
verify-cluster:
	PROXYMOCK="$(PROXYMOCK)" KUBE_CONTEXT="$(KUBE_CONTEXT)" ./scripts/verify-cluster.sh

down:
	minikube delete -p "$${MINIKUBE_PROFILE:-browser-chaos}"

clean:
	rm -rf proxymock/my-recording proxymock/results browser-artifacts test-results
