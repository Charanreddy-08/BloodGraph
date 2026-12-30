#!/bin/bash
# Extra screenshots; run via bgw.sh from the workspace root.
export BLOODGRAPH_HOME=/tmp/bgd-home
B=./build/bloodgraph-desktop
S=examples/sample-typescript-app
timeout 6 $B $S >/dev/null 2>&1; echo "window rc=$?"
$B $S --layout grouped --headless-render build/grouped.png --frames 3 >/dev/null 2>&1
$B $S --select src/services/orders/orderService.ts --focus --headless-render build/focus.png --frames 3 >/dev/null 2>&1
$B $S --view settings --headless-render build/settings.png --frames 3 >/dev/null 2>&1
# git impact on a throwaway copy (the original sample is never modified)
rm -rf /tmp/bgd-git && cp -r $S /tmp/bgd-git && cd /tmp/bgd-git && git init -q && git add -A && git -c user.email=t@t -c user.name=t commit -qm init && echo "// touched" >> src/shared/money.ts && cd - >/dev/null
$B /tmp/bgd-git --view dashboard --headless-render build/impact.png --frames 3 >/dev/null 2>&1
ls -la build/*.png
