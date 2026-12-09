#!/usr/bin/env bash
# Builds the store's images into minikube, deploys staging (the whole store,
# gateway recorded by the Speedscale sidecar) and dev (frontend and gateway
# only), then runs the simulated shoppers against staging.
#
#   KUBE_CONTEXT   kubectl context (default minikube)
#   SKIP_BUILD=1   reuse the images already in minikube
#   SHOPPERS=0     deploy without running the shoppers
set -euo pipefail
cd "$(dirname "$0")/.."
ctx="${KUBE_CONTEXT:-minikube}"
k() { kubectl --context "$ctx" "$@"; }

if [[ "${SKIP_BUILD:-0}" != 1 ]]; then
  eval "$(minikube docker-env)"
  docker build -q -t swag-web:lab web
  for s in gateway catalog orders payments; do docker build -q -t "swag-$s:lab" "services/$s"; done
fi

k apply -k k8s/staging
k apply -k k8s/dev
k -n swag-staging rollout status deploy --timeout=180s
k -n swag-dev rollout status deploy --timeout=180s

if [[ "${SHOPPERS:-1}" != 0 ]]; then
  k -n swag-staging create configmap swag-journeys \
    --from-file=journeys/browse.spec.ts --from-file=journeys/product.spec.ts \
    --from-file=journeys/checkout.spec.ts --from-file=journeys/playwright.config.ts \
    --from-file=journeys/_support/account.ts \
    --dry-run=client -o yaml | k apply -f -
  k -n swag-staging delete job shoppers --ignore-not-found
  k apply -f k8s/staging/shoppers.yaml
  k -n swag-staging wait --for=condition=complete job/shoppers --timeout=600s
  k -n swag-staging logs job/shoppers | tail -5
fi
