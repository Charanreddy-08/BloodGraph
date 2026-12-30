#!/usr/bin/env python3
"""Generates a synthetic TypeScript repository for benchmarks.

usage: gen_repo.py OUT_DIR FILES [SEED]

Deterministic for a given seed. Files are spread over modules (50 files each); each file imports
3-6 earlier files (relative paths, plus a tsconfig alias for module 0). About 1% of files also
import the next file, which imports them back (a 2-file cycle). The first file of every module
imports one external package and one missing file (unresolved). Each file is ~60 lines with
functions, a class, an interface and calls.
"""
import json, os, random, sys

def main():
    out, n = sys.argv[1], int(sys.argv[2])
    rnd = random.Random(int(sys.argv[3]) if len(sys.argv) > 3 else 1)
    mods = max(1, n // 50)
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, "tsconfig.json"), "w") as f:
        json.dump({"compilerOptions": {"baseUrl": ".", "paths": {"@core/*": ["src/m0/*"]}}}, f)
    with open(os.path.join(out, "package.json"), "w") as f:
        json.dump({"name": "bench", "dependencies": {"lodash": "1"}}, f)
    files = []
    back = {}
    for i in range(n):
        m = i % mods
        files.append((m, f"src/m{m}/f{i}.ts"))
    for i, (m, p) in enumerate(files):
        lines = []
        picks = rnd.sample(range(i), min(i, rnd.randint(3, 6))) if i else []
        if i in back and back[i] not in picks:
            picks.append(back[i])  # closes the cycle opened by file back[i]
        if 10 < i < n - 1 and rnd.random() < 0.01:
            picks.append(i + 1)  # forward edge; file i+1 imports i back
            back[i + 1] = i
        here = os.path.dirname(p)
        for j in picks:
            tm, tp = files[j]
            if tm == 0 and m != 0 and rnd.random() < 0.3:
                spec = "@core/" + os.path.basename(tp)[:-3]
            else:
                spec = os.path.relpath(tp[:-3], here).replace(os.sep, "/")
                if not spec.startswith("."):
                    spec = "./" + spec
            lines.append(f'import {{ fn{j} }} from "{spec}";')
        if i < mods:  # first file of each module
            lines.append('import { chunk } from "lodash";')
            lines.append('import { missing } from "./does-not-exist";')
        lines.append("")
        lines.append(f"export interface Shape{i} {{ id: number; name: string; tags: string[] }}")
        lines.append(f"export class Service{i} {{")
        lines.append("  private items: number[] = [];")
        lines.append(f"  run(x: number): number {{ return this.items.length + x; }}")
        lines.append("}")
        for k in range(8):
            body = " + ".join(f"fn{j}({k})" for j in picks[:2]) or str(k)
            lines.append(f"export function fn{i}_{k}(a: number): number {{")
            lines.append(f"  const v = {body};")
            lines.append("  if (v > a) { return v - a; }")
            lines.append("  return a * 2;")
            lines.append("}")
        lines.append(f"export function fn{i}(a: number): number {{ return fn{i}_0(a) + fn{i}_1(a); }}")
        full = os.path.join(out, p)
        os.makedirs(os.path.dirname(full), exist_ok=True)
        with open(full, "w") as f:
            f.write("\n".join(lines) + "\n")
    print(f"generated {n} files in {mods} modules at {out}")

if __name__ == "__main__":
    main()
