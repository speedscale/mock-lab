#!/usr/bin/env bash
# Runs the lab's cloud-free cluster steps and checks each result. Run make up first.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
source scripts/lib-verify.sh
export PROXYMOCK KUBE_CONTEXT
restore() { make --no-print-directory deploy >/dev/null 2>&1 || true; }
trap restore EXIT

make --no-print-directory deploy >/dev/null
check cluster-chaos 0 "result: Passed" "PASS browserJourneyPassPct" -- make --no-print-directory cluster
make --no-print-directory deploy-fragile >/dev/null
check cluster-fragile 2 "result: Missed Goals" \
  "browserJourneyFailed: shopper gets the items after one failed attempt" \
  "browserJourneyFailed: shopper still gets the items when recommendations hang" -- make --no-print-directory cluster

finish
