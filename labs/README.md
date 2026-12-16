# labs/

Companion scenarios. Each directory has its own README and is independent of the ten-language CNCF-projects demo under [`languages/`](../languages/).

| Lab | What it demonstrates |
| --- | --- |
| [ai-refactor](ai-refactor/README.md) | Use an agent and proxymock replay to catch a typed-client refactor that returns HTTP 200 with an empty response field |
| [linked-sessions](linked-sessions/README.md) | See one shopper as one actor in proxymock web when their session ID changes from a user ID to a service token to a browser session, linked by identity, an ID sent back from an earlier response, or a trace ID |
| [differential-testing](differential-testing/README.md) | Replay the same recorded requests against two builds of a checkout service with its catalog and payment processor mocked, and fail the replay on a changed charge amount and a mishandled processor outage |
| [pyroscope](pyroscope/README.md) | CPU profile + proxymock replay to find a bottleneck, prove the response did not change, and measure again |
| [prometheus](prometheus/README.md) | p95 latency from connection queueing, not CPU |
| [tempo](tempo/README.md) | a serial dependency waterfall made visible in traces |
| [loki](loki/README.md) | a rare retry path that never fails the response contract — evidence is only in the logs |
| [hubble](hubble/README.md) | a request timeout caused by a Cilium network policy, not the application |
| [obi](obi/README.md) | eBPF instrumentation of an opaque service with no OpenTelemetry SDK |
| [dlp-field-discovery](dlp-field-discovery/README.md) | Find personal data in synthetic support notes with a local model, then preview a field redaction |
| [credentials](credentials/README.md) | Re-sign JWTs, refresh opaque bearer tokens and replay HTTP Basic credentials in an independent Node app |
| [contract-testing](contract-testing/README.md) | Compare a deliberately invalid vendor capture with the clean baseline using an OpenAPI contract |
| [sqlcommenter](sqlcommenter/README.md) | which inbound request ran each SQL query, exactly, from the trace id the app writes into a SQL comment |
| [chaos](chaos/README.md) | Verify a Node storefront against API and latency requirements using recorded inventory traffic |
| [browser-journeys](browser-journeys/README.md) | Run Playwright tests with a frontend's API calls answered from a recording, or compared with it, and see which call broke a journey |
| [browser-chaos](browser-chaos/README.md) | Run Playwright journeys with chaos rules on the frontend's mocked API calls, one scenario per journey, and catch a build that lost its retry, timeout and error handling |
| [playwright-gates](playwright-gates/README.md) | Use an agent and the browser-journey-tests skill to turn an ordinary Playwright suite into a regression gate and a web-vitals and API-load performance gate |
| [frontend-isolation](frontend-isolation/README.md) | Run a React store's Playwright journeys with only the frontend deployed, as a regression, web-vitals and accessibility test, and record in a staging namespace to replay in dev |
| [llm-streaming](llm-streaming/README.md) | Record streamed LLM chat traffic, replay it to measure time to first token and inter-token latency, and fail the replay when a model server is slower or when its tool calls and answers change |
| [grpc](grpc/README.md) | Read recorded gRPC and protobuf bodies as Protoscope and as named JSON from the service's `.proto`, with Pub/Sub, gRPC health and OTLP calls named by the built-in schemas and gRPC error details decoded |
| [pubsub-roundtrip](pubsub-roundtrip/README.md) | Run a service that publishes to a Pub/Sub topic and reads it back through a subscription with no broker: the mock accepts its publishes and sends the recorded messages to its subscriber |
| [sqlserver](sqlserver/README.md) | Record a shop API in Go, Java, Node.js and Python on SQL Server, run it with SQL Server mocked, and replay its recorded SQL against the database as a regression and a load test |
| [oracle](oracle/README.md) | Record a shop API in Go, Java, Node.js and Python on Oracle Database, run it with Oracle mocked, and replay its recorded SQL against the database as a regression and a load test |
| [amqp10](amqp10/README.md) | Publish and consume orders over AMQP 1.0 on ActiveMQ Artemis from Go, Java, Node.js and Python, with a rejected order moved to the dead letter queue and an export that spans several transfer frames |

The reference API and traffic tools live in [shared/](../shared/README.md). The reusable baseline lives in the root [proxymock workspace](../proxymock/README.md).
