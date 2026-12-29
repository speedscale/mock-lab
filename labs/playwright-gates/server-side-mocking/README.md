# Playwright server-side mocking with Node.js

A product page moves its stock lookup to the server so shoppers can see availability on the first render. A Playwright test still sees 99 units when the browser refreshes the stock count. What did the server show before that refresh?

The [example page](app.cjs) keeps both values visible. Node fetches stock before sending the HTML. A script in the browser fetches the same URL. Playwright's `page.route()` intercepts the browser request. The Node process makes its own request outside the browser.

## Run the three checks

Use Node.js 24.19 or later, npm, Make and [proxymock](https://docs.speedscale.com/proxymock/getting-started/installation/) on your PATH. The local example was tested with proxymock 2.5.1695. It needs no account or API key. Leave ports 3011, 3012 and 4140 free. Stop any other lab mock first.

From the repository root, install the lab's pinned Playwright version and Chromium, then run the test.

```sh
cd labs/playwright-gates
make install
make server-side-mocking
```

If you already ran `make install` in this lab, run only `make server-side-mocking` from this directory. The target starts both copies of the page and the mock, then stops them when the tests finish.

| Check | Server HTML | Browser refresh |
| --- | --- | --- |
| Browser mock only, blue item | HTTP 503 | 99 |
| Server uses the recording, blue item | 7 | 99 |
| Server asks for an unrecorded red item | HTTP 404 | 99 |

All three tests should pass. The [test](stock.spec.ts) checks both values and verifies that the browser route saw exactly one request on each visit. A check of the browser value alone would pass in all three cases.

## Where each response comes from

The local inventory endpoint on port 3011 always returns HTTP 503 to simulate an outage. The first copy of the page calls it directly. The [Playwright configuration](playwright.config.ts) starts a second copy with `node --use-env-proxy` and points its HTTP proxy at proxymock on port 4140.

The Make target imports [a synthetic Playwright HAR](inventory.har) with `proxymock import har --mocks-only`. The recording contains one response for `GET /stock/blue`, with the URL set to the local endpoint. The response body is `{"available":7}`. With `--no-passthrough`, proxymock returns 404 for the missing red item instead of sending it to inventory.

To see a regression, change the recorded quantity from 7 to 8 and rerun the target. Only the recorded server response check should fail. Change it back to 7 and run again.

This example covers Node's built-in HTTP fetch. If your framework caches a server response or uses its own HTTP client, check whether it sends a request through the proxy.
