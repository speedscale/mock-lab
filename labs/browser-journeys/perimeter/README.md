# Browser journey with a mocked service perimeter

Playwright opens the storefront and reviews an order. The live order service calls three separate HTTP services for inventory, pricing, and delivery. proxymock answers those calls from recordings, with all three origin processes stopped. The browser talks to the storefront directly, so server-side calls are visible in the responder output.

```text
Playwright -> storefront and order API -> proxymock -> inventory, pricing, delivery recordings
```

## Run the demo

Use Node 22 or later, proxymock with browser replay and HTTP fault injection, and a Speedscale dev CLI config. From this directory, install the lab's pinned Playwright and Chromium once:

```sh
npm ci --prefix ..
../node_modules/.bin/playwright install chromium
export PROXYMOCK_CONFIG=/absolute/path/to/dev.yaml
```

Run the healthy scenario, then inject a delivery-only HTTP 503. Set `PERIMETER_HEADED=1` to open Chromium visibly and slow down its actions for screen sharing.

```sh
PERIMETER_HEADED=1 bash run.sh pass
PERIMETER_HEADED=1 bash run.sh outage
```

The healthy run displays 24 in stock, $129.00, and two business days, then enables checkout. The outage run keeps inventory and price visible, displays **Delivery unavailable**, and leaves checkout disabled. Both journeys should pass their respective assertions. Checkout is a preview action and places no order.

The runner checks that the downstream ports are closed before starting. The proxy refuses unmatched traffic. It prints an evidence directory containing the browser journey summary, browser screenshot, and the responder's observed HTTP results. The browser summary follows the storefront requests. The responder records all three server-side mock matches. The order service log shows the status it actually received after fault injection.

To capture fresh synthetic responses, run `bash run.sh record`. That mode starts all three origins and captures the order service's outbound calls. Use `PERIMETER_RECORDING=/absolute/path/to/capture bash run.sh pass` to replay a fresh capture. Each invocation stops the processes it started.

To keep inventory and pricing live and break only delivery in Kubernetes, see [Break one server-side dependency in a cluster](cluster/README.md).
