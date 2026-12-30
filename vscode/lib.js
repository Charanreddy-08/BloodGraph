'use strict';
// Pure helpers (no `vscode` import) so they run under `node --test`.

/**
 * Windows path -> path inside WSL: C:\Users\me\repo -> /mnt/c/Users/me/repo, and
 * \\wsl$\Ubuntu\home\me\repo or \\wsl.localhost\Ubuntu\home\me\repo -> /home/me/repo.
 */
function toWslPath(p) {
  const unc = /^[\\/]{2}(?:wsl\$|wsl\.localhost)[\\/][^\\/]+(.*)$/i.exec(p);
  if (unc) return unc[1].replace(/\\/g, '/').replace(/\/+$/, '') || '/';
  const m = /^([A-Za-z]):[\\/]*(.*)$/.exec(p);
  if (!m) return p.replace(/\\/g, '/');
  const rest = m[2].replace(/\\/g, '/');
  return `/mnt/${m[1].toLowerCase()}/${rest}`.replace(/\/+$/, '');
}

/** Repository-relative, forward-slash path, or null when `file` is outside `root`. */
function relPath(root, file) {
  const norm = (s) => s.replace(/\\/g, '/').replace(/\/+$/, '');
  const r = norm(root);
  const f = norm(file);
  const ci = /^[A-Za-z]:/.test(r); // Windows paths compare case-insensitively
  const eq = (a, b) => (ci ? a.toLowerCase() === b.toLowerCase() : a === b);
  if (!eq(f.slice(0, r.length), r) || f[r.length] !== '/') return null;
  return f.slice(r.length + 1);
}

/** argv for the CLI: configured command + `-C root --json <args>`. */
function buildArgv(command, root, args, wsl) {
  const [exe, ...pre] = command;
  return { exe, argv: [...pre, '-C', wsl ? toWslPath(root) : root, '--json', ...args] };
}

/** Strips an optional "  [external]" / "  [unresolved]" tag from a `deps` line. */
function parseItem(s) {
  const m = /^(.*?)\s+\[(external|unresolved)\]$/.exec(s);
  return m ? { path: m[1], tag: m[2] } : { path: s, tag: null };
}

/** bloodgraph-violations/1 JSON -> [{file, line, col, severity, message}] for diagnostics. */
function violationDiagnostics(json) {
  if (!json || json.format !== 'bloodgraph-violations/1') throw new Error('unexpected violations format');
  return json.violations.map((v) => ({
    file: v.from_path,
    line: Math.max(0, (v.line || 1) - 1),
    col: Math.max(0, (v.col || 1) - 1),
    severity: v.severity,
    message: `${v.rule}: ${v.detail}`, // detail already spells out any cycle path
  }));
}

/**
 * bloodgraph-graph/1 export + `cycles` items -> file-level graph for the explorer webview.
 * Keeps the CLI's file/external/unresolved nodes and collapses every other edge kind between
 * them (imports, re-exports) into one deduplicated link; symbol nodes are dropped. `dir` (first
 * two folder levels) only picks a colour.
 */
function fileGraph(json, cycleItems = []) {
  if (!json || json.format !== 'bloodgraph-graph/1') throw new Error('unexpected graph format');
  const keep = new Set(['file', 'external', 'unresolved']);
  const inCycle = new Set(cycleItems.flatMap((c) => c.split(' -> ')));
  const idx = new Map();
  const nodes = [];
  for (const n of json.nodes) {
    if (!keep.has(n.kind)) continue;
    idx.set(n.id, nodes.length);
    const label = n.kind === 'file' ? n.path : n.name;
    nodes.push({ label, kind: n.kind, dir: n.kind === 'file' ? n.path.split('/').slice(0, -1).slice(0, 2).join('/') || '.' : n.kind, cycle: inCycle.has(n.path), fanIn: 0, fanOut: 0 });
  }
  const seen = new Set();
  const links = [];
  for (const e of json.edges) {
    const a = idx.get(e.from);
    const b = idx.get(e.to);
    if (a === undefined || b === undefined || a === b || seen.has(`${a},${b}`)) continue;
    seen.add(`${a},${b}`);
    links.push([a, b]);
    nodes[a].fanOut++;
    nodes[b].fanIn++;
  }
  return { nodes, links };
}

module.exports = { toWslPath, relPath, buildArgv, parseItem, violationDiagnostics, fileGraph };
