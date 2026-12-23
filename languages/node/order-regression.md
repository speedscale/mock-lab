# How to catch a Node.js API regression when HTTP status codes still match

A dashboard fix passes its tests. An order still returns HTTP 201 when you create it and 200 when you read it back. How do you check whether checkout changed?

Start with the [offline exercise](order-check/README.md) if you have Node.js. It lets you catch the change and verify a fix before installing proxymock. The full replay below uses the [original Node app](index.js) and runs independently of the exercise.

## Inspect the order without installing anything

Open the recorded [POST](proxymock/recording/localhost/2026-07-29_17-12-58.60047Z.md) and [GET](proxymock/recording/localhost/2026-07-29_17-12-58.621563Z.md) on GitHub. Both response bodies say `"status": "created"`. The GET uses the order ID from the POST. The [recorded dashboard request](proxymock/recording/localhost/2026-07-29_17-12-58.566175Z.md) has no query string.

From the repository root, you can also inspect the order with Git.

```bash
git grep -hE '^(POST .*/api/orders |GET .*/api/orders/|HTTP/1.1 |  "status")' -- \
  languages/node/proxymock/recording/localhost/2026-07-29_17-12-58.60047Z.md \
  languages/node/proxymock/recording/localhost/2026-07-29_17-12-58.621563Z.md
```

## Run the comparison

Run this from the root of a [Git checkout](../../README.md). The script reads the current commit, so it cannot run from a ZIP. You need Git, tar, Bash, Node.js with `--use-env-proxy` support and [proxymock](https://docs.speedscale.com/proxymock/getting-started/installation/). Leave ports 8080 and 4140 free.

We tested with Node.js 22.24.0 and proxymock v2.5.1695 on Linux arm64. The CLI created its local certificate on the first run. The comparison ran without an account, an API key or internet access.

```bash
bash languages/node/check-order.sh
```

If an older CLI asks you to initialize, check `proxymock version` and upgrade before retrying. Keep credentials out of source files and prompts. Unattended CI still requires an API key.

The [script](check-order.sh) creates a temporary copy of the app and its workspace from the current Git commit. It ignores uncommitted changes. It fixes the dashboard query in the copy, checks both dashboard URLs and replays eight requests against localhost. proxymock serves the recorded dependency responses with passthrough disabled. Each run checks for seven dependency hits, two from the dashboard checks and five from replay. The script prints the temporary directory containing both verdicts. Remove that directory when you finish inspecting the results.

| App behavior | Dashboard checks | Matching HTTP codes | Changed bodies | Replay exit |
| --- | --- | --- | --- | --- |
| Order starts as `pending` | Pass | 8 of 8 | 2 | 1 |
| Order starts as `created` | Pass | 8 of 8 | 0 | 0 |

One defect changes two responses. In `pending/replay/replay-verdict.json`, look for `http.res.bodyBase64.status` on the create and lookup requests. The recorded value is `created` and the observed value is `pending`. The script succeeds only if it detects the expected regression and verifies the restored behavior.

## What to keep in your own suite

Keep the dashboard query from the bug report. The recording can't catch a 404 on a URL it never sends. Keep the order sequence too. A dashboard test can call the same dependency as checkout without placing an order.

[How we chose the regression test data](https://speedscale.com/blog/choose-api-regression-test-data/?utm_source=github&utm_medium=referral&utm_campaign=order_regression) explains what happened when we ran ten independently written test suites against this change.
