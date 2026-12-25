# Frontend isolation lab

A small online store, Swag Store, with a React frontend and four backend services in Go, Node and Python. Its Playwright journeys run as an **isolation test**: only the frontend runs, and every API call the browser makes is answered from a recording. That makes a regression test and a performance test you can run on a laptop, in CI, or in a cluster where the backend was never deployed.

The store is the companion app for the frontend testing video series. Each section below is one or more episodes.

| Question | Where the lab answers it |
| --- | --- |
| Can I test the frontend with no backend running? | [2. Run the isolation test](#2-run-the-isolation-test) |
| Which change broke the journey, the frontend's or the API's? | [3. Catch a frontend regression](#3-catch-a-frontend-regression) |
| A button was renamed. Do I rewrite the test? | [4. Heal a journey](#4-heal-a-journey) |
| Did a backend change break the frontend? | [5. Compare with the real APIs](#5-compare-with-the-real-apis) |
| Is the page fast, stable and accessible? | [6. Performance and accessibility budgets](#6-performance-and-accessibility-budgets) |
| Is the total right for every product, quantity and discount? | [8. Check prices for many products](#8-check-prices-for-many-products) |
| Is anything on the page wrong that no test checks? | [9. Find mistakes no test checks](#9-find-mistakes-no-test-checks) |
| Can I record in staging and replay in dev? | [7. Record in one cluster namespace, replay in another](#7-record-in-one-cluster-namespace-replay-in-another) |

The docs cover every flag and setting: [Browser Journeys](https://docs.speedscale.com/guides/browser-journeys/).

## What is here

| Path | What it is |
| --- | --- |
| `web/` | The frontend: React 19, Vite and React Router. `serve.mjs` serves the build and writes `/config.js` from `API_BASE` and `BUGS` at start, so one image runs in every environment. |
| `services/gateway/` | Node. Sign-in (HS256 JWT), cart totals, and the only API the browser calls. Three or more of one item take 10% off it. It sends a custom `x-client-version` header, so the browser makes a CORS preflight first, as a real cross-origin frontend does. |
| `services/catalog/` | Go. 18 products in four categories, with search, filters and pages. The Istio Sail Desk Lamp is sold out. `API_CHANGE=price-cents` renames `price` to `priceCents`. |
| `services/orders/` | Python and SQLite. Places orders and charges the card through payments. |
| `services/payments/` | Node. A stand-in for a third-party card processor. `tok_declined` is declined. |
| `journeys/` | Five Playwright journeys: browse and search, a product page with a delivery estimate, cart totals, a checkout that places an order, and a declined card. |
| `cart-scenarios/` | One cart journey that runs once per row of `cart.csv`: product, quantity, expected total, and whether the product can be bought. |
| `proxymock/cart/` | A committed recording of the cart journey, with its own test config, `cart-isolation`. |
| `proxymock/recorded/` | A committed recording of the journeys: 35 API calls and the journeys themselves. |
| `proxymock/testconfigs/` | `recorded-isolation`, written by `proxymock journeys record`, and `recorded-perf`, which adds web vitals and accessibility budgets. |
| `k8s/` | Kustomize: a `staging` namespace with the whole store and a `dev` namespace with only the frontend and gateway. |

The store has things that make frontend tests flaky on purpose: a deal that counts down to midnight UTC, an "arrives by" date that depends on today, and a shuffled "Picked for you" row. The isolation test pins the browser's clock and random seed to the recording's, so they render the same on every run.

Lab users are `alice@example.com` and `bob@example.com`, password `swag-demo-pass`. They exist only in this app.

## Before you start

You need Node 22 or newer, Go 1.24 or newer, Python 3.10 or newer, make, and [proxymock](https://docs.speedscale.com/proxymock/getting-started/quickstart/quickstart-cli/) v2.5.1553 or newer. Local use needs no account. If proxymock asks you to run `proxymock init`, upgrade to the latest version.

Section 7 adds a Kubernetes cluster with the Speedscale operator installed (minikube works), kubectl, and Docker.

```bash
cd labs/frontend-isolation
```

```bash
make install
```

This installs `@playwright/test`, `@axe-core/playwright` and Chromium in this directory, where proxymock finds them, and the frontend's packages. The versions match the `generator-browser` image the cluster replay uses.

## 1. Record the journeys

You can skip this step, because the committed recording is its result. To make your own, start the store in one terminal:

```bash
make store
```

The frontend is at http://localhost:4173. In a second terminal, run the journeys as ordinary Playwright tests first, to see them pass against the real backend:

```bash
make test
```

Then record them:

```bash
make record
```

This runs the journeys once against the store and writes every API call they make under `proxymock/recorded/`, the journeys under `proxymock/recorded/journeys/`, and the test config `proxymock/testconfigs/recorded-isolation.json`. The test config holds the clock time and random seed the recording was made with, and two goals: every journey passes, and no call is missing from the recording.

```bash
make perf-config
```

This writes `recorded-perf.json` from it. Stop the store before step 2.

## 2. Run the isolation test

Start only the frontend:

```bash
make frontend
```

In a second terminal:

```bash
make replay
```

All five journeys pass. The gateway, catalog, orders and payments are not running: proxymock answered each call from the recording, including the sign-in, the order and the card charge.

## 3. Catch a frontend regression

The frontend has regressions you switch on with `BUGS`. Stop the frontend and start it with the search bug:

```bash
make bug BUGS=search-param
```

```bash
make replay
```

Four journeys fail. The search now sends `query=` instead of `q=`, and the result names each call that is not in the recording. A test against a real backend would have shown every product and passed, because the API ignores a parameter it does not know.

The other regressions:

| `BUGS` | What changes | What fails |
| --- | --- | --- |
| `search-param` | Search sends `query` instead of `q` | Journeys that search: calls not in the recording |
| `rename-checkout` | **Place order** becomes **Complete purchase** | The two checkout journeys: a locator times out |
| `slow-render` | Pages render 2.5 seconds late | `recorded-perf`: LCP over budget |
| `layout-shift` | A banner pushes the page down after load | `recorded-perf`: CLS over budget |
| `a11y` | Low-contrast prices and a badge image without alt text | `recorded-perf`: critical accessibility violations |
| `total-off-by-a-cent` | The page shows one cent less than the API's total | The journeys that check a total, and [section 8](#8-check-prices-for-many-products) |
| `missing-add-button` | The etcd Consensus Mug loses its button in the shop list | [Section 8](#8-check-prices-for-many-products) |

Six more change what a page says and fail no journey. They are in [section 9](#9-find-mistakes-no-test-checks).

## 4. Heal a journey

Start the frontend with `BUGS=rename-checkout`. The checkout journeys fail because the button they click was renamed, not because anything broke. Heal finds the new button:

```bash
make heal
```

It proposes a new locator only when the journey, with that locator, makes the same API calls as it did when it passed. Add `--write` to the command to change the spec files, or `--pr` to open a pull request.

## 5. Compare with the real APIs

The isolation test cannot see a backend change, because the recording answers every call. To check one, run the real store with the catalog change:

```bash
API_CHANGE=price-cents make store
```

In a second terminal, start the mock server in observe mode, which sends each call to the real API and compares the answer with the recording:

```bash
make mock-real
```

In a third:

```bash
make replay-real
```

All five journeys fail, and each names the calls that were "answered differently from the recording", with the JSON field that changed.

## 6. Performance and accessibility budgets

`recorded-perf` runs the same isolation test with three more goals: LCP p95 at or under 2,500 ms, CLS p95 at or under 0.1, and no critical accessibility violations. It also runs an axe-core scan on every full page load and at the end of each journey.

```bash
make replay-perf
```

It passes on the clean frontend. Start the frontend with `BUGS=slow-render`, `layout-shift` or `a11y` and run it again to see each goal fail. With `a11y`, the journeys still pass: the page works, but the replay fails its accessibility goal.

Because the backend is a recording, the numbers measure the frontend alone. A slow API in a shared environment cannot move them.

## 7. Record in one cluster namespace, replay in another

The store deploys twice in one cluster:

- **swag-staging** runs the whole store. The Speedscale sidecar on the gateway records every call the browser makes and every call the gateway makes behind it. A Job, `shoppers`, runs the journeys three times with the same Playwright image the replay uses, standing in for real users.
- **swag-dev** runs the frontend and the gateway from the same images, and no catalog, orders or payments. During a replay, Speedscale answers for them from the staging recording.

The frontend calls `http://gateway:8080`, a Service name that resolves in either namespace, so a call recorded in staging has the same host in dev.

```bash
make k8s-up
```

This builds the images into minikube, deploys both namespaces, waits for the rollouts and runs the shoppers. The shoppers run every journey three times; all of them should pass.

Then:

1. **Make a snapshot of staging.** In the dashboard, open the gateway in swag-staging and create a snapshot of the shoppers' traffic, or:

   ```bash
   speedctl create snapshot --name swag-staging --service gateway --start 10m \
     --filter '(service IS "gateway") AND (cluster IS "<cluster>") AND (namespace IS "swag-staging")'
   ```

   The filter keeps out any other service named `gateway`. Newer speedctl builds also take `--cluster` and `--namespace`.

2. **Pull it.**

   ```bash
   proxymock cloud pull snapshot <id>
   ```

   It lands in `proxymock/snapshot-<id>/`: the browser's calls to the gateway, recorded inbound with `Host: gateway:8080`, and the gateway's own calls to catalog and orders.

3. **Turn the browser's calls into mocks.**

   ```bash
   make browser-mocks SNAPSHOT=proxymock/snapshot-<id>
   ```

   A browser replay answers the frontend only from outbound calls, and the sidecar recorded the browser's calls as the gateway's inbound traffic. The script writes each one again as outbound under `proxymock/staging-browser-mocks/`, and writes `staging-isolation`, a test config with the browser's clock pinned to the snapshot's first call. `proxymock journeys explore` and `heal` already do this conversion themselves; `replay --browser` does not yet.

4. **Check it on your machine.** Start the frontend as it runs in the cluster, then replay:

   ```bash
   cd web && API_BASE=http://gateway:8080 node serve.mjs
   ```

   ```bash
   make staging-replay-local
   ```

   All five journeys pass, answered from what staging recorded.

5. **Run it in dev.**

   ```bash
   make cluster-replay
   ```

   This runs the journeys in a generator pod in swag-dev against `http://web.swag-dev:8080`, with a responder in the same pod answering the browser's calls. Nothing behind the frontend is called. `make cluster-replay-cloud` does the same with the snapshot and report in Speedscale cloud.

6. **Replay the gateway in dev.** This tests the backend side. The generator sends the browser's recorded calls to the gateway in swag-dev, and Speedscale answers the gateway's calls to catalog and orders from the recording:

   ```bash
   make cluster-replay-gateway SNAPSHOT=proxymock/snapshot-<id>
   ```

   `proxymock cluster replay prepare --workload gateway -n swag-dev --in <snapshot>` lists what it routes and mocks first: the inbound calls to `gateway:8080`, and `catalog:8081` and `orders:8082`.

The journeys run one browser at a time (`workers: 1` in `journeys/playwright.config.ts`). In a pod, Playwright counts the node's CPUs, not the pod's limit, and starts that many browsers.

Status, Dec 8: all six steps verified on minikube. The cluster frontend replay passed 5 of 5 with no calls missing from the recording, and the gateway replay passed 201 of 201 assertions with catalog and orders answered from the recording. On a single node, give the replay room: with other demos running, the journeys timed out while Chromium loaded pages.

## 8. Check prices for many products

`cart-scenarios/cart.csv` has one row per case:

```csv
Scenario,Product ID,Product,Category,Quantity,Expected total,Checkout
One hoodie with shipping,kube-hoodie,Kubernetes Hoodie,Apparel,1,$64.32,enabled
Three mugs get 10% off,etcd-mug,etcd Consensus Mug,Drinkware,3,$52.66,enabled
Three bottles ship free after 10% off,cilium-bottle,Cilium Water Bottle,Drinkware,3,$81.65,enabled
Two zip hoodies ship free,otel-zip,OpenTelemetry Zip Hoodie,Apparel,2,$133.92,enabled
Sold-out lamp,istio-lamp,Istio Sail Desk Lamp,Desk,1,,disabled
```

`cart.spec.ts` runs once for each row, and each row is a test of its own. `scenarios.ts` reads the file and compares amounts to the cent. It needs only Playwright, so the journey also runs without proxymock.

This section needs proxymock newer than v2.5.1696, which explains a failed total. With only the frontend running (`make frontend`):

```bash
make replay-cart
```

All five pass. Now try each way it can fail:

- **The page shows the wrong total.** Start the frontend with `make bug BUGS=total-off-by-a-cent` and replay. The four rows with a total fail, and each names the API call that returned the right one: a frontend defect.
- **The recording holds the wrong total.** In a file under `proxymock/cart/`, change the hoodie's `64.32` to `63.32` and replay with the normal frontend. The hoodie fails, and the output says the recording is wrong, not the frontend. Undo it with `git checkout proxymock/cart`.
- **A product's button is gone.** Start the frontend with `make bug BUGS=missing-add-button`. The mug fails and the bottle, on the same page, passes. `proxymock journeys heal` does not use the bottle's button in its place, because that would buy another product.
- **A product was never recorded.** Add this row to `proxymock/cart/journeys/cart.csv` and replay. The notebook fails, and the output says its call is not in the recording:

  ```csv
  Notebook nobody recorded,grpc-notebook,gRPC Dot-grid Notebook,Desk,2,$38.40,enabled
  ```

To add a product for good, add its row to `cart-scenarios/cart.csv`, start the store with `make store`, and run `make record-cart`. The spec does not change.

## 9. Find mistakes no test checks

A journey checks what its author thought of. It does not notice a misspelled headline, or a hoodie's review on a mug. The page review looks at every page the journeys show and reports mistakes like these.

This section needs a proxymock that has `--browser-review`. If `proxymock replay --help` does not list it, upgrade.

Start the frontend with a mistake:

```bash
make bug BUGS=covered-total
```

In a second terminal:

```bash
make replay-review
```

All five journeys pass, because the total is still in the page for a test to read. The review reports that a label is drawn over it. This check and the ones for template text and broken images need no model. The output says the pages were not reviewed, since no model was named.

The other mistakes need a model that reads images. Name one:

```bash
make replay-review REVIEW_MODEL=openai.gpt-5.6-luna
```

This asks Amazon Bedrock with your AWS credentials. For another provider, add its flags, for example `REVIEW_FLAGS="--browser-review-provider openai --browser-review-api-key-env OPENAI_API_KEY"`. The model gets each page's screenshot, its text and the API responses behind it.

| `BUGS` | What changes | What the review reports | Needs a model |
| --- | --- | --- | --- |
| `covered-total` | A label covers the cart total | Layout, on the cart | No |
| `raw-template` | A product page shows `{{stock}} in stock` | Template text, on the product pages | No |
| `typo` | The home page says "shiped fast" | A typo, on the home page | Yes |
| `wrong-review` | The mug has a review about its sleeves | Wrong content, on the mug's page | Yes |
| `mixed-language` | One checkout heading is in German | Language, on the checkout | Yes |
| `wrong-price` | The cart shows the $16.00 mug at $61.00 | An amount, on the cart | Yes |

Then try these:

- **The shop with no mistakes.** With `make frontend`, the review reports nothing.
- **The same wrong price, from the API.** In the file under `proxymock/recorded/` whose request is `POST /cart/quote` for the mug, change `"price": 16` to `"price": 61` and use the normal frontend. The review reports the same amount and adds "the API returned it", so the page is not at fault. Undo it with `git checkout proxymock/recorded`.
- **Nothing changed.** Run the same review twice. The second run asks the model nothing: the output says how many pages are unchanged.
- **Fail the run.** Findings are warnings until you add `REVIEW_FLAGS="--browser-review-fail-on high"`. Then a new finding fails its journeys. One that an earlier run already reported does not, so delete `proxymock/results` first if you have just seen it as a warning.
- **Accept a finding.** Each finding has an ID. To say that one is right as it is:

  ```bash
  proxymock journeys findings accept <id> --reason "Spelled this way on purpose"
  ```

  It no longer counts. A different mistake in the same place is a new finding. Accepted findings are in `proxymock/browser-accepted-findings.json`, which you would commit in your own project. Delete the file here when you are done.

A model can miss a mistake or report one that is not there. Keep the review as a warning until you have seen what it reports on your own pages.

## Clean up

```bash
make clean
```

```bash
kubectl delete namespace swag-staging swag-dev
```
