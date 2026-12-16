# Benchmarks

Smoke-safe benchmarks for `xnest-kit`. The scripts use `tinybench` with a short
time budget and perform no external network calls, so they can run in CI without
timing thresholds or flaky assertions.

## Commands

```bash
npm run bench:smoke    # short, deterministic CPU-only smoke run
npm run bench:compare  # validate the committed baseline format
```

Each benchmark prints one JSON object on stdout:

```json
{
  "name": "bootstrap",
  "mode": "smoke",
  "metrics": { "bootstrap": 9576061 }
}
```

## Baseline format

`bench/baseline.json` stores the reference numbers:

```json
{
  "formatVersion": 1,
  "generatedAt": "2026-12-17T00:00:00.000Z",
  "node": "24.x",
  "metrics": {
    "bootstrap": 9576061,
    "http-overhead": 11385534
  }
}
```

`formatVersion` must be `1` and `metrics` must contain named numeric values.
Numbers are throughput in operations per second; comparison uses a relative
regression threshold, not fixed micro-thresholds.

## Full local HTTP mode

For an optional end-to-end measurement, `scripts/bench/http-overhead.bench.ts`
can run `autocannon` against a short-lived in-process HTTP server bound to
`127.0.0.1`. This mode is opt-in, never used by CI, and still makes no external
network calls.
