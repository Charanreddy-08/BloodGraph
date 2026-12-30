'use strict';
// Thin VS Code front end over the `bloodgraph` CLI's --json output. No analysis happens here.
const vscode = require('vscode');
const cp = require('child_process');
const path = require('path');
const lib = require('./lib');

let out;
let diags;
// CLI calls run one at a time: each refreshes the same on-disk index, and two concurrent
// refreshes would race on it.
let queue = Promise.resolve();

function cfg() {
  const c = vscode.workspace.getConfiguration('bloodgraph');
  return { command: c.get('command', ['bloodgraph']), wsl: c.get('wslPaths', false) };
}

/** Workspace folder + repo-relative path of the active editor's file. */
function current() {
  const ed = vscode.window.activeTextEditor;
  const inFolder = ed && ed.document.uri.scheme === 'file' ? vscode.workspace.getWorkspaceFolder(ed.document.uri) : undefined;
  const folder = inFolder || vscode.workspace.workspaceFolders?.[0];
  if (!folder) throw new Error('Open a folder first.');
  const rel = inFolder ? lib.relPath(folder.uri.fsPath, ed.document.uri.fsPath) : null;
  return { root: folder.uri.fsPath, rel };
}

/** Runs the CLI (serialized); resolves {code, json}. Exit 1 = check failed, not an error; non-JSON output rejects. */
function run(root, args) {
  const p = queue.then(() => runNow(root, args));
  queue = p.catch(() => {});
  return p;
}

function runNow(root, args) {
  const { command, wsl } = cfg();
  const { exe, argv } = lib.buildArgv(command, root, args, wsl);
  out.appendLine(`$ ${exe} ${argv.join(' ')}`);
  return new Promise((resolve, reject) => {
    // execFile: no shell, arguments passed as-is
    cp.execFile(exe, argv, { maxBuffer: 64 * 1024 * 1024 }, (err, stdout, stderr) => {
      const code = err ? (typeof err.code === 'number' ? err.code : -1) : 0;
      if (stderr) out.appendLine(stderr.trim());
      if (code !== 0 && code !== 1) return reject(new Error(stderr.trim() || `bloodgraph exited with ${code}`));
      let json;
      try { json = JSON.parse(stdout); } catch {
        out.appendLine(stdout);
        return reject(new Error('bloodgraph printed no JSON (see the BloodGraph output channel)'));
      }
      resolve({ code, json });
    });
  });
}

function needFile(c) {
  if (!c.rel) throw new Error('Open a source file inside the workspace folder.');
  return c.rel;
}

async function pickAndOpen(root, title, items) {
  if (!items.length) return vscode.window.showInformationMessage(`${title}: none`);
  const picks = items.map(lib.parseItem).map((i) => ({ label: i.path, description: i.tag || '', path: i.path, tag: i.tag }));
  const sel = await vscode.window.showQuickPick(picks, { title, matchOnDescription: true });
  if (sel && !sel.tag) vscode.window.showTextDocument(vscode.Uri.file(path.join(root, sel.path)));
}

async function neighbours(reverse) {
  const c = current();
  const file = needFile(c);
  const r = await run(c.root, [reverse ? 'dependents' : 'deps', file]);
  await pickAndOpen(c.root, `${reverse ? 'Dependents of' : 'Dependencies of'} ${file}`, r.json.items);
}

async function impact() {
  const c = current();
  const args = c.rel ? ['impact', '--file', c.rel] : ['impact', '--working-tree'];
  const j = (await run(c.root, args)).json;
  out.appendLine(j.note);
  out.appendLine(`changed: ${j.changed.join(', ') || '-'}  missing: ${j.missing.join(', ') || '-'}`);
  for (const p of j.paths) out.appendLine(`  ${p.target}   via ${p.path.join(' -> ')}`);
  await pickAndOpen(c.root, `Potential static impact (${j.direct.length} direct, ${j.transitive.length} transitive)`, [...j.direct, ...j.transitive]);
}

async function cycles() {
  const c = current();
  const j = (await run(c.root, ['cycles'])).json;
  out.show(true);
  out.appendLine(j.items.length ? `${j.items.length} circular dependency group(s):` : 'no circular dependencies');
  for (const line of j.items) out.appendLine(`  ${line}`);
}

async function validate() {
  const c = current();
  diags.clear(); // stale violations must not survive a failed run
  const j = (await run(c.root, ['validate'])).json;
  const byFile = new Map();
  const sev = { error: vscode.DiagnosticSeverity.Error, warning: vscode.DiagnosticSeverity.Warning, info: vscode.DiagnosticSeverity.Information };
  for (const d of lib.violationDiagnostics(j)) {
    const pos = new vscode.Position(d.line, d.col);
    const diag = new vscode.Diagnostic(new vscode.Range(pos, pos.translate(0, 200)), d.message, sev[d.severity] ?? vscode.DiagnosticSeverity.Warning);
    diag.source = 'bloodgraph';
    const uri = vscode.Uri.file(path.join(c.root, d.file)).toString();
    if (!byFile.has(uri)) byFile.set(uri, []);
    byFile.get(uri).push(diag);
  }
  for (const [uri, ds] of byFile) diags.set(vscode.Uri.parse(uri), ds);
  const s = j.summary;
  vscode.window.showInformationMessage(`BloodGraph: ${s.error} error(s), ${s.warning} warning(s), ${s.info} info`);
}

async function indexRepo() {
  const c = current();
  await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: 'BloodGraph: indexing' }, () => run(c.root, ['index']));
  vscode.window.showInformationMessage('BloodGraph: index up to date');
}

function esc(s) { return s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`); }

/** Webview: dependents | file | dependencies, as an SVG. Clicking a file opens it. */
async function showGraph() {
  const c = current();
  const file = needFile(c);
  const d = await run(c.root, ['deps', file]);
  const r = await run(c.root, ['--no-refresh', 'dependents', file]); // index was just refreshed
  const deps = d.json.items.map(lib.parseItem);
  const dents = r.json.items.map(lib.parseItem);
  const rowH = 28;
  const h = Math.max(deps.length, dents.length, 1) * rowH + 40;
  const node = (x, y, it, cls) => `<g class="n ${cls}" data-path="${esc(it.tag ? '' : it.path)}"><rect x="${x}" y="${y}" width="300" height="22" rx="5"/><text x="${x + 8}" y="${y + 15}">${esc(it.path)}${it.tag ? ` [${it.tag}]` : ''}</text></g>`;
  const cy = h / 2 - 11;
  let svg = node(380, cy, { path: file }, 'self');
  dents.forEach((it, i) => { const y = 20 + i * rowH; svg += `<path d="M330 ${y + 11} C355 ${y + 11} 355 ${cy + 11} 380 ${cy + 11}"/>` + node(30, y, it, 'dent'); });
  deps.forEach((it, i) => { const y = 20 + i * rowH; svg += `<path d="M680 ${cy + 11} C705 ${cy + 11} 705 ${y + 11} 730 ${y + 11}"/>` + node(730, y, it, it.tag || 'dep'); });
  const panel = vscode.window.createWebviewPanel('bloodgraph', `BloodGraph: ${path.basename(file)}`, vscode.ViewColumn.Beside, { enableScripts: true });
  panel.webview.html = `<!DOCTYPE html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline';">
<style>body{background:#0D0F13;color:#E8EAF0;font:13px sans-serif} rect{fill:#1E222A;stroke:#303640} .self rect{stroke:#DC3545;stroke-width:2}
.external rect{stroke:#8A93A3;stroke-dasharray:4} .unresolved rect{stroke:#E8743B;stroke-dasharray:4} text{fill:#E8EAF0} path{fill:none;stroke:#8B1E2B;stroke-width:1.5}
.n[data-path]:not([data-path=""]){cursor:pointer} h3{font-weight:500} .m{color:#8A93A3}</style></head><body>
<h3>${esc(file)} <span class="m">${dents.length} dependents · ${deps.length} dependencies</span></h3>
<svg width="1060" height="${h}">${svg}</svg>
<script>const vs=acquireVsCodeApi();document.querySelectorAll('.n').forEach(n=>n.addEventListener('click',()=>{const p=n.dataset.path;if(p)vs.postMessage(p)}));</script></body></html>`;
  panel.webview.onDidReceiveMessage((p) => {
    if (typeof p === 'string' && !p.includes('..')) vscode.window.showTextDocument(vscode.Uri.file(path.join(c.root, p)), vscode.ViewColumn.One);
  });
}

let explorer = null; // the single explorer panel: {panel, root, files}

/** Whole-repository graph (file level) in a webview; the CLI does all the analysis. */
async function explore(context) {
  const c = current();
  if (explorer && explorer.root === c.root) { explorer.panel.reveal(); if (c.rel) explorer.panel.webview.postMessage({ type: 'select', label: c.rel }); return; }
  if (explorer) explorer.panel.dispose();
  const media = vscode.Uri.joinPath(context.extensionUri, 'media');
  const panel = vscode.window.createWebviewPanel('bloodgraph.explorer', `BloodGraph: ${path.basename(c.root)}`, vscode.ViewColumn.Beside,
    { enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [media] });
  const ex = (explorer = { panel, root: c.root, files: new Set() });
  const script = panel.webview.asWebviewUri(vscode.Uri.joinPath(media, 'explorer.js'));
  panel.webview.html = `<!DOCTYPE html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src ${panel.webview.cspSource};">
<style>html,body{margin:0;height:100%;background:#0D0F13;color:#E8EAF0;font:13px sans-serif;overflow:hidden}
#bar,#info{display:flex;gap:10px;align-items:center;padding:6px 10px;background:#15181E;border-bottom:1px solid #303640}
#info{border:0;border-top:1px solid #303640;position:absolute;bottom:0;left:0;right:0;min-height:20px}
input[type=text]{background:#1E222A;color:#E8EAF0;border:1px solid #303640;padding:4px 8px;width:260px;outline:none}
input[type=text]:focus{border-color:#8B1E2B} button{background:#8B1E2B;color:#fff;border:0;padding:4px 10px;cursor:pointer} button:hover{background:#DC3545}
#stats{color:#8A93A3;margin-left:auto} #cv{display:block;width:100%;height:calc(100% - 70px)}</style></head><body>
<div id="bar"><input id="q" type="text" placeholder="Search files (Enter selects)"><label><input id="ext" type="checkbox" checked> externals</label>
<button id="fit">Fit</button><button id="refresh">Refresh</button><span id="stats">loading…</span></div>
<canvas id="cv"></canvas><div id="info"></div><script src="${script}"></script></body></html>`;

  const send = async (select) => {
    try {
      const g = (await run(ex.root, ['export', '--format', 'json'])).json;
      const cyc = (await run(ex.root, ['--no-refresh', 'cycles'])).json; // index was just refreshed
      const graph = lib.fileGraph(g, cyc.items);
      ex.files = new Set(graph.nodes.filter((n) => n.kind === 'file').map((n) => n.label));
      panel.webview.postMessage({ type: 'graph', graph, select });
    } catch (e) {
      panel.webview.postMessage({ type: 'error', message: e.message });
      vscode.window.showErrorMessage(`BloodGraph: ${e.message}`);
    }
  };
  panel.webview.onDidReceiveMessage((m) => {
    if (m.type === 'ready') send(c.rel);
    else if (m.type === 'refresh') send();
    // only paths the CLI reported as indexed files are opened
    else if (m.type === 'open' && ex.files.has(m.label)) vscode.window.showTextDocument(vscode.Uri.file(path.join(ex.root, m.label)), vscode.ViewColumn.One);
  });
  const follow = vscode.window.onDidChangeActiveTextEditor((ed) => {
    if (!ed || ed.document.uri.scheme !== 'file') return;
    const rel = lib.relPath(ex.root, ed.document.uri.fsPath);
    if (rel && ex.files.has(rel)) panel.webview.postMessage({ type: 'select', label: rel });
  });
  panel.onDidDispose(() => { follow.dispose(); if (explorer === ex) explorer = null; });
}

function activate(context) {
  out = vscode.window.createOutputChannel('BloodGraph');
  diags = vscode.languages.createDiagnosticCollection('bloodgraph');
  const wrap = (fn) => async () => {
    try { await fn(); } catch (e) { out.show(true); vscode.window.showErrorMessage(`BloodGraph: ${e.message}`); }
  };
  const cmds = {
    'bloodgraph.index': indexRepo,
    'bloodgraph.dependencies': () => neighbours(false),
    'bloodgraph.dependents': () => neighbours(true),
    'bloodgraph.impact': impact,
    'bloodgraph.cycles': cycles,
    'bloodgraph.validate': validate,
    'bloodgraph.graph': showGraph,
    'bloodgraph.explore': () => explore(context),
  };
  for (const [id, fn] of Object.entries(cmds)) context.subscriptions.push(vscode.commands.registerCommand(id, wrap(fn)));
  context.subscriptions.push(out, diags);
}

module.exports = { activate, deactivate() {} };
