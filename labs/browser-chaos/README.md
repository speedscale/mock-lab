# Browser chaos lab

Test how a frontend behaves when its API misbehaves. Ordinary Playwright journeys run as a replay. The frontend's API calls are answered from a recording, and chaos rules in the test config change chosen answers: a 503, a slow response, a garbled body, a missing field, a hung side panel. Each journey checks that the page copes. The same journeys and test config run on your machine with `proxymock mock`, and in a cluster with the responder that runs beside the browser.

| Question | Where the lab answers it |
| --- | --- |
| Does the page retry, wait and fall back the way we designed it? | [Run the chaos journeys](#2-run-the-chaos-journeys) |
| Did the rules really fire, or do the journeys pass anyway? | [Run them with no chaos](#3-run-them-with-no-chaos) |
| Would the journeys catch someone removing the failure handling? | [Run them against a fragile build](#4-run-them-against-a-fragile-build) |
| Does it work in Kubernetes? | [Run it in a cluster](#5-run-it-in-a-cluster) |

The docs cover chaos rules in [Chaos Engineering](https://docs.speedscale.com/concepts/chaos/) and journeys in [Browser Journeys](https://docs.speedscale.com/guides/browser-journeys/).

## What is here

- `app/site/index.html` is the frontend, a one-page shop. **Load items** calls `GET /items`, which the page needs, and `GET /recommendations`, a side panel it can do without. Both are on `http://api.localtest.me:8081`, a separate origin. The page retries `/items` once on a 5xx, says so when it is slow, shows a readable error with a **Try again** button, shows **Price unavailable** for a missing price, and gives the side panel two seconds before giving up on it.
- `app/api/server.js` is the API. Only recording needs it.
- `journeys/` holds seven journeys. Each one names its chaos scenario in an `X-Chaos-Scenario` header, set with Playwright's `extraHTTPHeaders`, so the browser sends it on every call.
- `config/browser-chaos.json` is the test config. Its `chaos.rules` match on that header, so each rule perturbs only its own journey's calls and all seven run together in one replay. Its `chaosFired` assertion requires every rule to fire, which a Speedscale cloud report checks.
- `proxymock/recording/` is a committed recording of the two API calls behind the baseline journey, made with `make record`.

| Journey | Rule | What the rule does | What the journey expects |
| --- | --- | --- | --- |
| `baseline.spec.ts` | none | nothing | the items, prices and the side panel |
| `slow-items.spec.ts` | `slow-items` | `GET /items` takes 3 seconds longer | the slow notice, then the items |
| `items-flaky.spec.ts` | `items-flaky` | the first attempt at `GET /items` answers 503 | the items, "after 2 attempts", no error |
| `items-down.spec.ts` | `items-down` | every `GET /items` answers 503 | the error and **Try again**, and the side panel still loads |
| `bad-body.spec.ts` | `bad-body` | `GET /items` answers 200 with a corrupt body | a readable error |
| `null-price.spec.ts` | `null-price` | the first item's `price` is `null` | **Price unavailable** for that item |
| `recs-hang.spec.ts` | `recs-hang` | `GET /recommendations` stalls for 8 seconds, then the connection closes | the items, and the side panel gives up |

The flaky rule matches only the request with `X-Attempt: 1`, a header the page sends with each attempt, so the retry gets the recorded answer every time.

A rule's scope is the same filter query as `--chaos` and the Filters dialog. The `items-down` rule, for example, is `(header[X-Chaos-Scenario] IS "items-down") AND (location IS "/items") AND (command IS "GET")`. The `command IS "GET"` part keeps a rule off the browser's CORS preflights.

`api.localtest.me` is a public DNS name that resolves to `127.0.0.1`. If your network blocks that, add `127.0.0.1 api.localtest.me` to `/etc/hosts`.

## Before you start

You need Node 22 or newer and make, plus [proxymock](https://docs.speedscale.com/proxymock/getting-started/quickstart/quickstart-cli/) v2.5.1598 or newer. Local use needs no account. If proxymock asks you to run `proxymock init`, upgrade to the latest version. Step 5 adds a Speedscale API key, minikube, a container runtime with about 6 GB free, kubectl and helm.

From the repository root:

```bash
cd labs/browser-chaos
```

```bash
make install
```

This installs `@playwright/test` and Chromium in this directory, where proxymock finds them.

## 1. Record the API calls

You can skip this step, because the committed recording is the result of it.

```bash
make record
```

This starts the frontend and the API, runs the baseline journey through proxymock's recording proxy, and keeps the two API calls in `proxymock/my-recording/`. Add `RECORDING=proxymock/my-recording` to the make commands below to use it.

## 2. Run the chaos journeys

No API runs in this step. Start the frontend and the mock server in two terminals:

```bash
make site
```

```bash
make mock-chaos
```

`make mock-chaos` runs `proxymock mock --in proxymock/recording --no-passthrough --test-config config/browser-chaos.json`. The mock server reads the rules from the test config. In a third terminal:

```bash
make replay
```

Every journey passes:

```text
  ✓ shopper loads the items and recommendations (baseline.spec.ts:6) 175ms
  ✓ shopper sees a readable error when the item list is garbled (bad-body.spec.ts:6) 175ms
  ✓ shopper gets the items after one failed attempt (items-flaky.spec.ts:6) 898ms
  ✓ shopper sees an error and a way to retry when the items are down (items-down.spec.ts:6) 914ms
  ✓ shopper sees "Price unavailable" for an item with no price (null-price.spec.ts:6) 182ms
  ✓ shopper still gets the items when recommendations hang (recs-hang.spec.ts:6) 2.48s
  ✓ shopper is told when the item list is slow (slow-items.spec.ts:6) 3.191s

Browser journeys: 7 passed, 0 failed, 0 skipped
```

Each perturbed answer is marked. Open the run with `proxymock web --in proxymock/results/journeys`, or read a response file there: the tag `X-Speedscale-Chaos` names the rule and the effect, such as `effect=status code;status=503;rule=items-down`. The browser sees the same value as a response header.

For a quick experiment you can skip the test config and pass a rule on the command line. The rule then applies to every journey:

```bash
proxymock mock --in proxymock/recording --no-passthrough \
  --chaos '(location IS "/items") AND (command IS "GET"): status=503'
```

## 3. Run them with no chaos

Stop `make mock-chaos` and start the mock server with no rules:

```bash
make mock
```

```bash
make replay
```

Only the baseline passes. Each of the other six journeys expects a failure that no longer happens, so a passing chaos run means the rules fired:

```text
Browser journeys: 1 passed, 6 failed, 0 skipped
```

## 4. Run them against a fragile build

Stop `make site` and `make mock`, then start the frontend with its failure handling taken out, and the chaos mock again:

```bash
make site-fragile
```

```bash
make mock-chaos
```

```bash
make replay
```

The fragile build has no retry, no slow notice, no guard on a missing price, no timeout on the side panel, and it waits for both calls before it renders anything. Six journeys fail, each on the behavior that went missing:

```text
  ✓ shopper loads the items and recommendations (baseline.spec.ts:6) 184ms
  ✗ shopper sees a readable error when the item list is garbled (bad-body.spec.ts:6) 5.193s
  ✗ shopper sees an error and a way to retry when the items are down (items-down.spec.ts:6) 5.121s
  ✗ shopper gets the items after one failed attempt (items-flaky.spec.ts:6) 5.183s
  ✗ shopper sees "Price unavailable" for an item with no price (null-price.spec.ts:6) 5.151s
  ✗ shopper still gets the items when recommendations hang (recs-hang.spec.ts:6) 5.172s
  ✗ shopper is told when the item list is slow (slow-items.spec.ts:6) 5.139s

Browser journeys: 1 passed, 6 failed, 0 skipped
```

The happy path still passes, which is all a test run against a healthy API would have checked. `make verify-local` runs steps 2 to 4 in one go and checks each result.

## 5. Run it in a cluster

This creates a disposable minikube profile called `browser-chaos` with the released Speedscale operator, and deploys only the frontend. The API is not deployed: the responder answers every call. To use a cluster you already have, set `KUBE_CONTEXT` and run `make deploy` instead of `make up`.

```bash
export SPEEDSCALE_API_KEY=<key>
```

```bash
make up
```

```bash
make cluster
```

This runs `proxymock cluster replay start --browser journeys --test-config config/browser-chaos.json` against `http://shop-spa.browser-chaos:80`. The operator starts a generator pod with Chromium and a responder beside it. The responder reads the same `chaos.rules` and answers the frontend's calls with them:

```text
  mocks:     the browser's API calls, by a responder in the generator pod
result: Passed (success rate 100.0%)
goals (0 of 1 missed):
  PASS browserJourneyPassPct: expected >= 100, actual 100
7 passed, 0 failed, 0 skipped
```

Deploy the fragile build and run it again:

```bash
make deploy-fragile
```

```bash
make cluster
```

The replay misses its goal, and each failed journey's screenshot, trace and error context are downloaded to `browser-artifacts/<report id>/`. Put the resilient build back with `make deploy`. `make verify-cluster` runs both replays and checks each result.

`make cloud` runs the same replay with the snapshot and report in Speedscale cloud. The report's **Journeys** tab shows each journey's steps and calls, and the responder's traffic in the report carries the `X-Speedscale-Chaos` tag on each perturbed call. The report also scores the `chaosFired` assertion: its **Mocked Responses** tab lists each rule under **Chaos rules** with the calls it matched and the responses it perturbed, and a rule that never fired ends the report in Missed Goals. Local and cloud-free cluster replays don't score `chaosFired`, which is why step 3 checks the rules by running the journeys with no chaos.

## Clean up

```bash
make down
```

```bash
make clean
```

## If something looks wrong

- **Every chaos journey fails, and the calls show no `X-Speedscale-Chaos` tag.** The mock server has no rules. Start it with `make mock-chaos`, not `make mock`.
- **A rule never fires.** Check its scope first. Each group needs its own parentheses, and the header name and value must match what the journey sends.
- **A journey that expects a failure gets a CORS error instead.** A rule without `command IS "GET"` also perturbs the browser's `OPTIONS` preflight, and the browser then never sends the real request.
- **The result lists a plain request count and no journeys.** The replay ran as a request replay. Check `proxymock version` and the operator's image are v2.5.1598 or newer.
