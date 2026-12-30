#!/bin/bash
# usage: bench/run.sh [BLOODGRAPH_BIN] [SIZES...]   e.g. bench/run.sh build/bloodgraph-release 1000 5000
# Generates synthetic repos under a temp dir and times CLI operations (wall clock, best of 1).
set -e
BIN=$(readlink -f "${1:-build/bloodgraph}"); shift || true
SIZES=${*:-1000 5000}
HERE=$(dirname "$(readlink -f "$0")")
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
export BLOODGRAPH_HOME="$TMP/home"
# Wall-clock seconds of one command. Exit 1 (a failed check) is fine; anything else aborts the run.
t() {
  local s e rc
  s=$(date +%s.%N); "$@" >/dev/null; rc=$?; e=$(date +%s.%N)
  if [ "$rc" -gt 1 ]; then echo "benchmark command failed (exit $rc): $*" >&2; exit 1; fi
  awk -v s="$s" -v e="$e" 'BEGIN { printf "%.2f", e - s }'
}
echo "| files | full index (s) | no-op refresh (s) | 1 file changed (s) | stats (s) | cycles (s) | impact (s) | index size |"
echo "|---|---|---|---|---|---|---|---|"
for n in $SIZES; do
  R="$TMP/r$n"; python3 "$HERE/gen_repo.py" "$R" "$n" >/dev/null
  full=$(t "$BIN" -C "$R" index --full)
  noop=$(t "$BIN" -C "$R" index)
  echo "// touched" >> "$R/src/m0/f0.ts"
  one=$(t "$BIN" -C "$R" index)
  st=$(t "$BIN" -C "$R" --no-refresh stats)
  cy=$(t "$BIN" -C "$R" --no-refresh cycles)
  im=$(t "$BIN" -C "$R" --no-refresh impact --file src/m0/f0.ts)
  sz=$(du -sh "$BLOODGRAPH_HOME" | cut -f1)
  echo "| $n | $full | $noop | $one | $st | $cy | $im | $sz |"
  rm -rf "$BLOODGRAPH_HOME"
done
