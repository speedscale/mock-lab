# WireMock header matching in Java

Two operations use the same URL. Both return HTTP 200. How do you catch a mock that returns the list of users when your code asked for roles?

This exercise imports three synthetic [WireMock mappings](stubs/mappings) into proxymock. A Java client sends the same request twice in a row to catch a mock that simply alternates between responses. It also checks what happens when the operation is unknown or missing.

Use JDK 11 or later and [install proxymock](https://docs.speedscale.com/proxymock/getting-started/installation/). The example was tested with proxymock 2.5.1695. After installation, it runs locally without a WireMock server, a cloud account or an API key.

## Run the working example

In one terminal, start from the repository root. Keep the mock server running.

```sh
cd languages/java/wiremock-header-matching
proxymock import wiremock ./stubs --target-host 127.0.0.1 --target-port 19973 --out converted
proxymock mock --in converted --no-passthrough --map 19974=http://127.0.0.1:19973 --proxy-out-port 19975
```

The client connects to port 19974. Port 19973 identifies the simulated service. Nothing needs to listen there. The outbound proxy uses port 19975. With `--no-passthrough`, an unmatched request stays local.

In a second terminal, start from the repository root and run the [Java check](CheckActions.java).

```sh
cd languages/java/wiremock-header-matching
java CheckActions.java
```

All seven checks should pass. The client exits with an error on the first unexpected status or response body.

| Request | `x-acs-action` | Expected response |
| --- | --- | --- |
| `POST /iam` twice | `ListRoles` | 200 with `roles` both times |
| `POST /iam` twice | `ListUsers` | 200 with `users` both times |
| `POST /iam` | `DeleteRole` | 404 |
| `POST /iam` | No header | 404 |
| `GET /health` | No header | 200 with `ok` |

## See what fails without header matching

Stop the mock with Ctrl+C. In the same directory, import the same stubs into a separate workspace. This puts the recording outside the scope of [the header rule](blueprints/action.json).

```sh
proxymock import wiremock ./stubs --target-host 127.0.0.1 --target-port 19973 --out baseline/converted
proxymock mock --in baseline/converted --no-passthrough --map 19974=http://127.0.0.1:19973 --proxy-out-port 19975
```

Run `java CheckActions.java` again in the second terminal. On 2.5.1695 the request for roles gets `200 users` on one of the first two calls. Stop the server with Ctrl+C. To restore the working example, restart the first mock command with `--in converted`.

## Why the header matters

The two WireMock stubs use `equalTo` to match the header. On import, proxymock 2.5.1695 keeps those header values, but both requests have the same default [matching signature](https://docs.speedscale.com/proxymock/how-it-works/signature/). The mock cycles through responses that share a signature.

The [blueprint](blueprints/action.json) reads `x-acs-action` and adds its value to the signature under `action`. The filter `^/iam$` limits this rule to the endpoint that needs it. The health check verifies that unrelated routes still work without the header.

## Compare with WireMock (optional)

The same Java file also checks the original stubs. Stop proxymock first so port 19974 is free. From this directory, run [WireMock Standalone](https://wiremock.org/docs/standalone/java-jar/) with the path to your JAR. This comparison used WireMock 3.13.3 and JDK 17.

```sh
java -jar /path/to/wiremock-standalone-3.13.3.jar --bind-address 127.0.0.1 --port 19974 --root-dir stubs --disable-banner
```

Run `java CheckActions.java` in the second terminal. The same seven checks should pass. The two servers can return different error messages, so the client checks only the status for the two 404 responses.
