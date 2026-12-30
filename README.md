# mock-lab

Runnable apps and exercises for learning [proxymock](https://docs.speedscale.com/proxymock/). Try these three exercises locally without a fork, a Speedscale account or an API key.

[Try the offline Node.js exercise](languages/node/order-check/README.md). The dashboard test passes while checkout returns the wrong order status. Catch the change with a recorded order, then fix it. You only need Node.js.

[Replay all eight requests with proxymock](languages/node/order-regression.md) to see why HTTP 201 and 200 can still hide the same regression.

[Check five saved responses against OpenAPI](labs/contract-testing/README.md). All five returned HTTP 200. Find the two that break the contract without starting a server.

Clone the repository for all three exercises. The [ZIP](https://github.com/speedscale/mock-lab/archive/refs/heads/main.zip) also works for the Node.js exercise and the OpenAPI check. The replay script needs a Git checkout.

```shell
git clone https://github.com/speedscale/mock-lab.git
cd mock-lab
```

## WireMock header matching in Java

[Import WireMock mappings into proxymock](languages/java/wiremock-header-matching/README.md) and test two operations that use the same URL. A Java client catches the wrong response even when both calls return HTTP 200.

## Playwright API mocking

[Run Playwright with the backend stopped](labs/playwright-gates/README.md#before-you-start). After setup, [use the saved recording](labs/playwright-gates/README.md#3-regression-gate) to catch a search request that sends `?query=` instead of `?q=`.

[Try Playwright server-side mocking with Node.js](labs/playwright-gates/server-side-mocking/README.md). A browser test sees 99 units in stock while the server gets HTTP 503 from the same URL. See why `page.route()` misses a server-side fetch and use a recorded response to test the first render.

## Start with a small app

Pick a language. Each app runs on port 8080 and calls the same CNCF projects API. Its README walks through running, recording, mocking, and replaying it. Each app includes a complete proxymock workspace for trying the recorded examples offline.

| Language | Example |
| --- | --- |
| Go | [languages/go](languages/go/README.md) |
| Node.js | [languages/node](languages/node/README.md) |
| Python | [languages/python](languages/python/README.md) |
| Java | [languages/java](languages/java/README.md) |
| Kotlin | [languages/kotlin](languages/kotlin/README.md) |
| Ruby | [languages/ruby](languages/ruby/README.md) |
| .NET | [languages/dotnet](languages/dotnet/README.md) |
| C++ | [languages/cpp](languages/cpp/README.md) |
| PHP | [languages/php](languages/php/README.md) |
| Rust | [languages/rust](languages/rust/README.md) |

Start with the [Node app](languages/node/README.md), which needs only Node and proxymock. From the repository root, enter the app directory.

```shell
cd languages/node
```

[Install proxymock](https://docs.speedscale.com/proxymock/getting-started/installation/) first. Local use needs no account. If proxymock asks you to run `proxymock init`, upgrade to the latest version. In CI, run `proxymock init --api-key <key>`. Follow the app README for runtime and proxy setup. Record a small session or use the committed recording, then ask the installed skills to create the tests. Start your editor or coding agent in the app directory; new recordings and results stay in that app's `proxymock/` workspace.

### GitHub Codespaces

[![Open in GitHub Codespaces](.github/codespaces-badge.svg)](https://codespaces.new/speedscale/mock-lab)

The runtimes and proxymock CLI are preinstalled. Enter `languages/node` or another language directory. To work in your own fork, create a Codespace from that fork.

## Work through the agent tutorial

The [tutorial app](tutorial/README.md) is a CNCF swag shop with an HTTP dependency and Postgres. Go, Java, Python, and Node implementations let an agent record traffic, tune mocks and tests, and run regression and performance tests. Start with the tutorial README for prerequisites and database setup.

## Try a specific lab

The [lab catalog](labs/README.md) has exercises for profiles, metrics, traces, logs, SQL query attribution, network policy, eBPF instrumentation, chaos, contract testing, and browser journeys. Each lab has its own setup and working directory.

## Shared tools and recordings

The [shared tools](shared/README.md) provide a reference downstream API, a dashboard, and a traffic driver for the language apps. Their downstream contract is [shared/openapi.yaml](shared/openapi.yaml).

The root [proxymock workspace](proxymock/README.md) holds the reusable baseline recording, app contract, smart-replace blueprint, and schema-coverage test configuration. Run its examples from the repository root. Each language directory has its own `proxymock/` workspace with the same layout: a capture from that runtime, the app contract at `proxymock/applications/my-app.openapi.yaml`, a blueprint and the schema-coverage test configuration. Open a language directory in your editor and use its workspace.

## Agent skills

Install the [Speedscale agent skills](https://github.com/speedscale/skills) with the proxymock MCP server. Preview with `--dry-run`, then run it without that flag, replacing `claude-code` with your agent:

```shell
proxymock mcp install --client claude-code --skills --dry-run
```

Bundled skills are supported for Claude Code, Codex, Kiro, Kilo Code and Hermes Agent. For another agent, use `npx skills add speedscale/skills`. See [MCP setup](https://docs.speedscale.com/proxymock/how-it-works/mcp/) for client names and scope.

From the app directory, ask your agent: "Use this recording to create and run regression, contract, load and chaos tests. Show proposed expectations and budgets for review before saving them." Then ask it to use the results and OpenAPI schema to improve coverage and nonfunctional checks. The skills choose the scenarios and native commands from the app and traffic; this repository supplies their inputs.

The skills' proof scripts use this repository's root recording:

```shell
MOCK_LAB_DIR="$PWD" /path/to/skills/skills/quality-loop/scripts/prove-quality-loop.sh
```

See [how runtime feedback improves AI coding](AI-CONTEXT.md) for using recordings as context and replay as a check on code changes.
