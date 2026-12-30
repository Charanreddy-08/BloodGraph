#!/bin/bash
# End-to-end demo of the BloodGraph CLI on examples/sample-typescript-app.
# Usage (from the repository root): scripts/demo.sh [path/to/bloodgraph]
# Exits non-zero if any command fails with exit code 2 or 3 (1 is an expected failed check).
set -u
BG="${1:-./build/bloodgraph}"
export BLOODGRAPH_HOME="$(mktemp -d)"
TMPW="$(mktemp -d)"
trap 'rm -rf "$BLOODGRAPH_HOME" "$TMPW"' EXIT
W="$TMPW/sample-shop"
cp -r examples/sample-typescript-app "$W"
FAILED=0
run() {
  echo; echo "\$ bloodgraph $*"; "$BG" "$@"; local rc=$?; echo "[exit $rc]"
  if [ "$rc" -gt 1 ]; then FAILED=1; fi
}
run index "$W"
run stats "$W"
run -C "$W" search processOrder
run -C "$W" deps src/controllers/orderController.ts
run -C "$W" dependents src/shared/money.ts --transitive
run -C "$W" path src/gateway/server.ts src/database/connection.ts
run cycles "$W"
run validate "$W"
( cd "$W" && git init -q && git -c user.email=demo@example.invalid -c user.name=demo add -A && git -c user.email=demo@example.invalid -c user.name=demo commit -qm init )
echo "export const ROUNDING = 2;" >> "$W/src/shared/money.ts"
run -C "$W" impact --working-tree
run -C "$W" export --format mermaid
run -C "$W" --json cycles
exit $FAILED
