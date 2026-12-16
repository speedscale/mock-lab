#!/usr/bin/env bash
# Run the order service in the language given as $1 (go, java, node or python) in the foreground. AMQP_HOST,
# AMQP_PORT, AMQP_USER, AMQP_PASSWORD and PORT pass through.
set -euo pipefail
root_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
lang=${1:?usage: app.sh go|java|node|python}
cd "$root_dir/apps/$lang"
case $lang in
  go) exec ./bin/orders ;;
  java) exec java -cp "target/classes:target/lib/*" lab.Orders ;;
  node) exec node server.js ;;
  python) exec .venv/bin/python server.py ;;
  *) echo "unknown language $lang; use go, java, node or python" >&2; exit 2 ;;
esac
