'use strict';
const test = require('node:test');
const assert = require('node:assert');
const lib = require('./lib');

test('toWslPath', () => {
  assert.strictEqual(lib.toWslPath('C:\\Users\\me\\repo'), '/mnt/c/Users/me/repo');
  assert.strictEqual(lib.toWslPath('/home/me/repo'), '/home/me/repo');
  assert.strictEqual(lib.toWslPath('\\\\wsl$\\Ubuntu\\home\\me\\repo'), '/home/me/repo');
  assert.strictEqual(lib.toWslPath('\\\\wsl.localhost\\Ubuntu-24.04\\home\\me\\repo\\'), '/home/me/repo');
});

test('relPath', () => {
  assert.strictEqual(lib.relPath('C:\\r', 'c:\\r\\src\\a.ts'), 'src/a.ts');
  assert.strictEqual(lib.relPath('/r', '/r/src/a.ts'), 'src/a.ts');
  assert.strictEqual(lib.relPath('/r', '/rx/a.ts'), null);
  assert.strictEqual(lib.relPath('/r', '/r'), null);
});

test('buildArgv', () => {
  assert.deepStrictEqual(lib.buildArgv(['wsl', '--exec', 'bloodgraph'], 'D:\\x', ['deps', 'a.ts'], true),
    { exe: 'wsl', argv: ['--exec', 'bloodgraph', '-C', '/mnt/d/x', '--json', 'deps', 'a.ts'] });
});

test('parseItem', () => {
  assert.deepStrictEqual(lib.parseItem('express  [external]'), { path: 'express', tag: 'external' });
  assert.deepStrictEqual(lib.parseItem('src/a.ts'), { path: 'src/a.ts', tag: null });
});

test('violationDiagnostics', () => {
  const d = lib.violationDiagnostics({
    format: 'bloodgraph-violations/1', summary: { error: 1, warning: 0, info: 0 },
    violations: [{ rule: 'R', severity: 'error', from_path: 'src/a.ts', to_path: 'src/b.ts', line: 4, col: 1, detail: 'imports ./b', path: ['src/a.ts', 'src/b.ts'] }],
  });
  assert.deepStrictEqual(d, [{ file: 'src/a.ts', line: 3, col: 0, severity: 'error', message: 'R: imports ./b' }]);
  assert.throws(() => lib.violationDiagnostics({}));
});

test('fileGraph', () => {
  const g = lib.fileGraph({
    format: 'bloodgraph-graph/1',
    nodes: [
      { id: 0, kind: 'file', path: 'src/x/y/a.ts', name: 'a.ts' },
      { id: 1, kind: 'file', path: 'b.ts', name: 'b.ts' },
      { id: 2, kind: 'function', path: 'src/a.ts', name: 'f' },
      { id: 3, kind: 'external', path: '', name: 'react' },
    ],
    edges: [
      { from: 0, to: 1, kind: 'imports' }, { from: 0, to: 1, kind: 'imports' }, // duplicate collapses
      { from: 0, to: 2, kind: 'exports' }, { from: 1, to: 3, kind: 'imports' }, { from: 1, to: 0, kind: 'imports' },
    ],
  }, ['src/x/y/a.ts -> b.ts -> src/x/y/a.ts']);
  assert.deepStrictEqual(g.nodes.map((n) => [n.label, n.dir, n.cycle, n.fanIn, n.fanOut]),
    [['src/x/y/a.ts', 'src/x', true, 1, 1], ['b.ts', '.', true, 1, 2], ['react', 'external', false, 1, 0]]);
  assert.deepStrictEqual(g.links, [[0, 1], [1, 2], [1, 0]]);
  assert.throws(() => lib.fileGraph({}));
});
