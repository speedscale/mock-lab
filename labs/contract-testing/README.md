# Contract testing

Validate a captured dependency response against its OpenAPI contract. This exercise contains five downstream RRPairs copied from the clean baseline. Two responses were deliberately modified: a category count is a string, and one Kubernetes project response omits the required maturity field.

You need only the proxymock CLI and the files in this repository. We tested these checks with proxymock v2.5.1695 on Linux without an account, API key or network connection. No server needs to run.

If `proxymock --help` works, keep your installation. On a new machine with npm, run `npm install -g @speedscale/proxymock` or use the [installation guide](https://docs.speedscale.com/proxymock/getting-started/installation/). Downloading the CLI requires internet access.

From the repository root, run `cd labs/contract-testing`. Run the two checks separately. The first one should fail.

```shell
proxymock validate --spec ../../shared/openapi.yaml --in proxymock/recording/demo-api.trafficreplay.com
```

Expect exit code 2. Three responses pass and two fail, even though all five returned HTTP 200. Compare with the clean baseline.

```shell
proxymock validate --spec ../../shared/openapi.yaml --in ../../proxymock/recording/demo-api.trafficreplay.com
```

Expect exit code 0 and five conformant pairs. Inspect the violations, then ask your agent to explain what a caller would need to handle if the vendor shipped those changes. Keep this invalid capture separate from the baseline used for mocking and replay.

This exercise only reads the committed captures; no services need cleanup.
