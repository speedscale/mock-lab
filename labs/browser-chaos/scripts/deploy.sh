#!/usr/bin/env bash
# Deploys the frontend from app/site. FRAGILE=1 deploys the build without its failure handling.
set -euo pipefail

root_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
context=${KUBE_CONTEXT:-browser-chaos}
namespace=browser-chaos
kc() { kubectl --context "$context" "$@"; }

page=$(mktemp -d)/index.html
trap 'rm -rf "$(dirname "$page")"' EXIT
if [[ "${FRAGILE:-}" == 1 ]]; then
  sed 's/const RESILIENT = true;/const RESILIENT = false;/' "$root_dir/app/site/index.html" >"$page"
else
  cp "$root_dir/app/site/index.html" "$page"
fi

kc create namespace "$namespace" --dry-run=client -o yaml | kc apply -f - >/dev/null
kc -n "$namespace" create configmap shop-spa --from-file="$page" --dry-run=client -o yaml | kc apply -f - >/dev/null
kc -n "$namespace" apply -f "$root_dir/config/k8s/shop.yaml" >/dev/null
kc -n "$namespace" rollout restart deployment/shop-spa >/dev/null
kc -n "$namespace" rollout status deployment/shop-spa --timeout=5m
echo "deployed the ${FRAGILE:+fragile }frontend to $namespace in context $context"
