// Whole-repository graph explorer (webview side). Pure presentation: the graph comes from the
// BloodGraph CLI via the extension host; this file only lays it out and draws it.
(() => {
  const vs = acquireVsCodeApi();
  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const HUES = ['#C9566A', '#5B8DEF', '#3FB68B', '#D9A441', '#9B6BDF', '#4FB3C8', '#D97A4A', '#8FA35B'];
  const C = { bg: '#0D0F13', link: 'rgba(138,147,163,0.18)', out: '#DC3545', in: '#8A93A3', text: '#E8EAF0', muted: '#8A93A3', ext: '#5C6370', unres: '#E8743B', sel: '#DC3545' };

  let G = { nodes: [], links: [] };
  let adj = [];          // per node: {out:[], in:[]}
  let view = { x: 0, y: 0, k: 1 };
  let sel = -1, hover = -1, query = '', showExt = true, alpha = 0, drag = null, userView = false;

  function radius(n) { return 3.5 + Math.sqrt(n.fanIn) * 1.6; }
  function visible(n) { return showExt || n.kind === 'file'; }

  function load(g, select) {
    G = g;
    const dirs = [...new Set(g.nodes.map((n) => n.dir))];
    adj = g.nodes.map(() => ({ out: [], in: [] }));
    for (const [a, b] of g.links) { adj[a].out.push(b); adj[b].in.push(a); }
    // Seed: each top-level folder gets its own sector, nodes spiral out inside it (deterministic).
    const R = 40 * Math.sqrt(g.nodes.length + 1);
    const count = {};
    g.nodes.forEach((n) => {
      const d = dirs.indexOf(n.dir);
      const i = (count[n.dir] = (count[n.dir] || 0) + 1);
      const a = (d / dirs.length) * 2 * Math.PI;
      const r = 12 * Math.sqrt(i);
      n.x = Math.cos(a) * R * 0.6 + Math.cos(i * 2.39996) * r;
      n.y = Math.sin(a) * R * 0.6 + Math.sin(i * 2.39996) * r;
      n.vx = n.vy = 0;
      n.color = n.kind === 'external' ? C.ext : n.kind === 'unresolved' ? C.unres : HUES[d % HUES.length];
    });
    $('stats').textContent = `${g.nodes.filter((n) => n.kind === 'file').length} files · ${g.links.length} dependency links · ${g.nodes.filter((n) => n.cycle).length} in cycles`;
    sel = select ? g.nodes.findIndex((n) => n.label === select) : -1;
    alpha = 1;
    userView = false;
    const t0 = performance.now(); // settle small graphs before the first frame, animate the rest
    while (alpha > 0.02 && performance.now() - t0 < 150) step();
    fit();
    showInfo();
    tick();
  }

  // ponytail: grid-bucketed repulsion (neighbouring cells only) keeps a step ~O(n); far nodes
  // don't push each other, which is fine for a readable picture, not a faithful embedding.
  function step() {
    const ns = G.nodes, CELL = 90, grid = new Map();
    ns.forEach((n, i) => { if (!visible(n)) return; const k = Math.floor(n.x / CELL) * 65536 + Math.floor(n.y / CELL); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
    ns.forEach((n, i) => {
      if (!visible(n)) return;
      const gx = Math.floor(n.x / CELL), gy = Math.floor(n.y / CELL);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        for (const j of grid.get((gx + dx) * 65536 + gy + dy) || []) {
          if (j <= i) continue;
          const m = ns[j]; let x = n.x - m.x, y = n.y - m.y; let d2 = x * x + y * y;
          if (d2 > CELL * CELL) continue;
          if (d2 < 0.01) { x = (i % 7) - 3 || 1; y = (j % 5) - 2 || 1; d2 = x * x + y * y; }
          const f = (900 * alpha) / Math.max(d2, 100); // softened: near-coincident nodes must not explode
          n.vx += x * f; n.vy += y * f; m.vx -= x * f; m.vy -= y * f;
        }
      }
    });
    for (const [a, b] of G.links) {
      const n = ns[a], m = ns[b]; if (!visible(n) || !visible(m)) continue;
      const x = m.x - n.x, y = m.y - n.y, d = Math.sqrt(x * x + y * y) || 1;
      const f = ((d - 60) / d) * 0.08 * alpha;
      n.vx += x * f; n.vy += y * f; m.vx -= x * f; m.vy -= y * f;
    }
    ns.forEach((n) => {
      if (n === drag?.node) { n.vx = n.vy = 0; return; }
      n.vx -= n.x * 0.006 * alpha; n.vy -= n.y * 0.006 * alpha;
      n.vx = Math.max(-50, Math.min(50, n.vx * 0.6)); n.vy = Math.max(-50, Math.min(50, n.vy * 0.6));
      n.x += n.vx; n.y += n.vy;
    });
    alpha *= 0.985;
  }

  function tick() {
    if (alpha > 0.02) { step(); requestAnimationFrame(tick); if (!userView && !drag) return fit(); }
    draw();
  }

  function matches(n) { return query && n.label.toLowerCase().includes(query); }

  function draw() {
    const w = cv.clientWidth, h = cv.clientHeight, dpr = devicePixelRatio || 1;
    if (cv.width !== w * dpr || cv.height !== h * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
    ctx.setTransform(dpr * view.k, 0, 0, dpr * view.k, dpr * (w / 2 + view.x), dpr * (h / 2 + view.y));
    const ns = G.nodes;
    const near = new Set(sel >= 0 ? [sel, ...adj[sel].out, ...adj[sel].in] : []);
    ctx.lineWidth = 1 / view.k;
    ctx.strokeStyle = C.link; ctx.beginPath();
    for (const [a, b] of G.links) {
      if (!visible(ns[a]) || !visible(ns[b]) || a === sel || b === sel) continue;
      ctx.moveTo(ns[a].x, ns[a].y); ctx.lineTo(ns[b].x, ns[b].y);
    }
    ctx.stroke();
    if (sel >= 0) {
      ctx.lineWidth = 2 / view.k;
      for (const [list, col] of [[adj[sel].out, C.out], [adj[sel].in, C.in]]) {
        ctx.strokeStyle = col; ctx.beginPath();
        for (const j of list) if (visible(ns[j])) { ctx.moveTo(ns[sel].x, ns[sel].y); ctx.lineTo(ns[j].x, ns[j].y); }
        ctx.stroke();
      }
    }
    ns.forEach((n, i) => {
      if (!visible(n)) return;
      const dim = (sel >= 0 && !near.has(i)) || (query && !matches(n));
      ctx.globalAlpha = dim ? 0.25 : 1;
      ctx.beginPath(); ctx.arc(n.x, n.y, radius(n), 0, 2 * Math.PI);
      ctx.fillStyle = i === sel ? C.sel : n.color; ctx.fill();
      if (n.cycle) { ctx.lineWidth = 2 / view.k; ctx.strokeStyle = C.out; ctx.stroke(); }
    });
    ctx.globalAlpha = 1;
    ctx.font = `${12 / view.k}px sans-serif`; ctx.fillStyle = C.text;
    ns.forEach((n, i) => {
      if (!visible(n)) return;
      const show = i === sel || i === hover || near.has(i) || matches(n) || (view.k > 1.6 && !(sel >= 0 && !near.has(i)));
      if (show) ctx.fillText(view.k > 1.6 || i === sel || i === hover ? n.label : n.label.split('/').pop(), n.x + radius(n) + 3 / view.k, n.y + 4 / view.k);
    });
  }

  function fit() {
    const vis = G.nodes.filter(visible);
    if (!vis.length) return;
    const xs = vis.map((n) => n.x), ys = vis.map((n) => n.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    view.k = Math.min(cv.clientWidth / (x1 - x0 + 80), cv.clientHeight / (y1 - y0 + 80), 3);
    view.x = -((x0 + x1) / 2) * view.k; view.y = -((y0 + y1) / 2) * view.k;
    draw();
  }

  function toWorld(e) {
    const r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left - r.width / 2 - view.x) / view.k, y: (e.clientY - r.top - r.height / 2 - view.y) / view.k };
  }
  function hit(e) {
    const p = toWorld(e);
    let best = -1, bd = Infinity;
    G.nodes.forEach((n, i) => {
      if (!visible(n)) return;
      const d = (n.x - p.x) ** 2 + (n.y - p.y) ** 2, r = radius(n) + 4 / view.k;
      if (d < r * r && d < bd) { bd = d; best = i; }
    });
    return best;
  }

  function showInfo() {
    if (sel < 0) { $('info').textContent = 'Click a node to see its dependencies (red) and dependents (grey). Double-click opens the file.'; return; }
    const n = G.nodes[sel];
    $('info').innerHTML = '';
    const b = document.createElement('b'); b.textContent = n.label;
    $('info').append(b, ` — ${n.kind}${n.cycle ? ', in a dependency cycle' : ''} · ${adj[sel].out.length} dependencies · ${adj[sel].in.length} dependents `);
    if (n.kind === 'file') {
      const o = document.createElement('button'); o.textContent = 'Open'; o.onclick = () => vs.postMessage({ type: 'open', label: n.label });
      $('info').append(o);
    }
  }
  function select(i) { sel = i; showInfo(); draw(); }

  cv.addEventListener('mousedown', (e) => {
    const i = hit(e);
    drag = { node: i >= 0 ? G.nodes[i] : null, i, sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: false };
  });
  addEventListener('mousemove', (e) => {
    if (!drag) { const h = hit(e); if (h !== hover) { hover = h; cv.style.cursor = h >= 0 ? 'pointer' : 'default'; draw(); } return; }
    if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 3) drag.moved = true;
    if (drag.node) { const p = toWorld(e); drag.node.x = p.x; drag.node.y = p.y; if (alpha < 0.1) { alpha = 0.1; tick(); } else draw(); }
    else { userView = true; view.x = drag.vx + e.clientX - drag.sx; view.y = drag.vy + e.clientY - drag.sy; draw(); }
  });
  addEventListener('mouseup', () => { if (drag && !drag.moved) select(drag.i); drag = null; });
  cv.addEventListener('dblclick', (e) => { const i = hit(e); if (i >= 0 && G.nodes[i].kind === 'file') vs.postMessage({ type: 'open', label: G.nodes[i].label }); });
  cv.addEventListener('wheel', (e) => {
    e.preventDefault();
    userView = true;
    const r = cv.getBoundingClientRect(), mx = e.clientX - r.left - r.width / 2, my = e.clientY - r.top - r.height / 2;
    const f = Math.exp(-e.deltaY * 0.0015), k = Math.min(Math.max(view.k * f, 0.05), 8);
    view.x = mx - ((mx - view.x) * k) / view.k; view.y = my - ((my - view.y) * k) / view.k; view.k = k; draw();
  }, { passive: false });
  $('q').addEventListener('input', (e) => { query = e.target.value.trim().toLowerCase(); draw(); });
  $('q').addEventListener('keydown', (e) => { if (e.key === 'Enter') { const i = G.nodes.findIndex((n) => visible(n) && matches(n)); if (i >= 0) select(i); } });
  $('ext').addEventListener('change', (e) => { showExt = e.target.checked; if (sel >= 0 && !visible(G.nodes[sel])) select(-1); draw(); });
  $('fit').onclick = fit;
  $('refresh').onclick = () => vs.postMessage({ type: 'refresh' });
  addEventListener('resize', draw);
  addEventListener('message', (e) => {
    const m = e.data;
    if (m.type === 'graph') load(m.graph, m.select);
    else if (m.type === 'select') { const i = G.nodes.findIndex((n) => n.label === m.label); if (i >= 0) select(i); }
    else if (m.type === 'error') $('stats').textContent = m.message;
  });
  vs.postMessage({ type: 'ready' });
})();
