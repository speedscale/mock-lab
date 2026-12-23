# Would you merge this dashboard fix?

The dashboard used to return HTTP 404 when its URL included a tracking parameter. The fix passes the dashboard test. What happens to customers who place an order?

We tested with Node.js 24.19.0 and 22.24.0. The tests run the example and a mock catalog on loopback. You can work offline without npm packages, proxymock, an account or an API key.

## Check the dashboard

Use a checkout of this revision or extract the matching ZIP linked with the exercise. Start in the repository root that contains `languages/node/order-check/check.mjs`. Run the dashboard test first.

```sh
cd languages/node/order-check
node --no-use-env-proxy --test --test-name-pattern=dashboard check.mjs
```

Both dashboard URLs return the same breakdown of 24 projects. The proxy flag keeps local requests off any proxy configured in your shell.

## Include the order from the recording

Run both tests from the same directory.

```sh
node --no-use-env-proxy --test check.mjs
```

**Expect one failure.** We deliberately changed the order status in [the exercise app](app.mjs). The test creates an order and uses the new ID to read it back. Both HTTP codes still match.

| Request | HTTP | Recorded status | Current status |
| --- | --- | --- | --- |
| Create order | 201 | created | pending |
| Read it back | 200 | created | pending |

## Fix the app

In `app.mjs`, change `status: "pending"` to `status: "created"`. Keep `check.mjs` and `recorded.json` unchanged. Rerun both tests.

```sh
node --no-use-env-proxy --test check.mjs
```

Both tests should pass. To repeat the exercise, change the status back to `"pending"`.

The dashboard query came from the bug report. The recording had only a plain stats request, so replaying it would miss the original bug. The recording also had an order that the dashboard test never placed.

## Where the data came from

This exercise adapts the [Node demo](../index.js) for local tests. We kept the routes used by the tests and fixed the dashboard query. The app creates a fresh demo token and order ID on each run.

[The fixture](recorded.json) contains the expected stats, order values and two catalog responses from the [public demo recording](https://github.com/speedscale/mock-lab/tree/0bec818497353a0696dbf15b7407a22aa5ea578d/languages/node/proxymock/recording). The [full comparison with proxymock](../order-regression.md) replays eight requests against a separate copy of the original app. It ignores edits to this exercise.

For your own change, pick a transaction customers rely on outside the edited endpoint. Find a reviewed production example, remove sensitive data and check the value that decides what happens next.
