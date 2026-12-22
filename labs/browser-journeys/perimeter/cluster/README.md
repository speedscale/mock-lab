# Break one server-side dependency in a cluster

Playwright drives the live storefront and order API in Kubernetes. The order API calls inventory, pricing and delivery. Speedscale answers only the delivery call, and a chaos rule breaks that answer. Inventory and pricing stay live, and nothing intercepts requests in the browser.

```text
Playwright -> storefront and order API -> inventory (live)
                                       -> pricing (live)
                                       -> delivery (Speedscale responder and chaos rule)
```

The replay runs in responder-only mode, so Speedscale sends no traffic. Playwright, or one API call, is the only source of order previews.

| Scenario | Chaos effect on delivery | What the order API sees | What the shopper sees |
| --- | --- | --- | --- |
| `healthy` | none | HTTP 200 | 24 in stock, $129.00, 2 business days, checkout enabled |
| `http-500` | status 500 | HTTP 500 | stock and price, **Delivery unavailable**, checkout disabled |
| `no-response` | no response | connection closed (`ECONNRESET`) | the same |
| `latency-4s` | 4 seconds of latency | its own 2.5-second timeout | the same |

The expected fallback is to pause checkout. The demo shows that one dependency can fail alone and that the page handles it. It places no order.

## Before you start

You need Node 22 or later, `jq`, `kubectl`, `proxymock`, `speedctl`, and a development cluster that runs the Speedscale operator with eBPF capture. The lab creates and deletes its own namespace, `order-preview-lab`. From the `perimeter` directory:

```sh
npm ci --prefix ..
../node_modules/.bin/playwright install chromium
export KUBE_CONTEXT=your-kubeconfig-context
export CLUSTER=your-speedscale-cluster-name
export SPEEDSCALE_CONFIG=/absolute/path/to/dev.yaml
```

## Run it

Deploy the four services, then record healthy traffic from the order API:

```sh
bash cluster/run.sh up
bash cluster/run.sh record
```

Check the fault at the API level first, then through the browser. Run one at a time, because each run attaches a responder to the same order API. Add `PERIMETER_HEADED=1` to show the browser.

```sh
bash cluster/run.sh api healthy
bash cluster/run.sh api http-500
bash cluster/run.sh browser healthy
bash cluster/run.sh browser http-500
bash cluster/run.sh browser no-response
bash cluster/run.sh browser latency-4s
```

Each run takes about a minute. It starts the responder, sends one order preview, stops the responder, and repeats the preview against the live services. A passing run ends like this:

```text
Chaos rule      effect=status code;status=500;rule=delivery-http-500
Order API saw   /delivery-options: HTTP 500
Responder       1 delivery match, 0 misses, 0 passthroughs
Live origins    inventory 1, pricing 1, delivery 0
After stopping  live delivery answered and checkout was available
```

The run fails if any of those lines is not true, so a mock miss or a 404 cannot pass as an outage. The evidence directory it prints holds the service logs, the Speedscale report and, for browser runs, a Playwright trace, video and screenshot. Open the trace with `../node_modules/.bin/playwright show-trace <trace.zip>`.

The Speedscale report ends as **Canceled**. A responder-only replay has no end of its own, so stopping it is the normal finish. The mock counts appear in the report shortly after.

Remove everything:

```sh
bash cluster/run.sh down
```

## How delivery is isolated

- The mock selector is `order-preview:delivery.order-preview-lab.svc.cluster.local:43173`. The recording holds all three dependencies, and the replay mocks only this one.
- Only the order API pod is changed. Its host aliases point the delivery hostname at the responder. Each dependency has its own hostname, so inventory and pricing keep their normal route.
- Each chaos rule in `config/` applies to 100% of requests where `networkaddr IS "delivery.order-preview-lab.svc.cluster.local:43173"`.
- `passthroughMode` is off, so the responder never forwards an unmatched request to live delivery.
