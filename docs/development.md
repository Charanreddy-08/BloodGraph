# Development

## Toolchain

BloodGraph is pinned to **Blood 0.0.26** (`toolchain` in `workspace.blood`; `package.lock` records
the verified package versions). Blood is pre-alpha: there is no backwards compatibility before
1.0, so do not bump the pin without running the whole suite and `blood rewrite --to X.Y.Z`.

Native builds need Clang (16+ for the engine and CLI, 19+ for the desktop UI).

### Linux x86-64 (CI and recommended)

```sh
ver=0.0.26
archive="blood-$ver-linux-x86_64.tar.gz"
base="https://github.com/anomalyco/blood/releases/download/v$ver"
curl -fsSLO "$base/$archive" && curl -fsSLO "$base/SHA256SUMS.txt"
grep "  $archive\$" SHA256SUMS.txt | sha256sum -c -
mkdir -p ~/.local/blood && tar -xzf "$archive" -C ~/.local/blood
export PATH="$HOME/.local/blood:$PATH"
blood --version    # blood 0.0.26
```

Engine, CLI and tests: `apt install clang git`.

Desktop UI (`pkg/ui`, Wayland/X11 + Vulkan through wgpu-native):

```sh
sudo apt install clang libwayland-dev libfreetype-dev libharfbuzz-dev libfontconfig-dev \
  libxkbcommon-dev libxcb1-dev libxcb-randr0-dev mesa-vulkan-drivers
# wgpu-native v29 (not packaged by distributions)
curl -fsSLO https://github.com/gfx-rs/wgpu-native/releases/download/v29.0.1.1/wgpu-linux-x86_64-release.zip
sudo unzip wgpu-linux-x86_64-release.zip -d /usr/local   # gives /usr/local/include/webgpu, /usr/local/lib/libwgpu_native.so
```

### Windows via WSL2, without root (how this project was developed)

The Windows host had no C toolchain, so everything runs in WSL Ubuntu 26.04 with WSLg (Wayland
display, lavapipe software Vulkan). No `sudo` was available, so every dependency is user-local:

1. Blood as above, in WSL.
2. Clang: unpack the official `LLVM-<ver>-Linux-X64.tar.xz` to `~/.local/llvm`.
3. A user sysroot at `~/.local/blood-sysroot`: `apt-get download` the `-dev` packages
   (libc6-dev, libgcc-*-dev, linux-libc-dev and the UI list above plus libxcb-render0-dev),
   `dpkg-deb -x` each into it, and symlink the system's runtime `/usr/lib/x86_64-linux-gnu/*.so.*`
   and `/lib64/ld-linux-x86-64.so.2` into it. If `apt-get download` returns 404 (stale lists and
   no root to update them), fetch the package's pool URL from archive.ubuntu.com directly.
4. wgpu-native v29 unpacked to `~/.local/wgpu-native`; copy `include/webgpu/*.h` into the sysroot.
5. A compiler wrapper **with its own prefix**. Blood refuses native headers outside the package
   root unless they live under a trusted system path or under `<compiler prefix>/include` /
   `<compiler prefix>/lib/clang`, so the wrapper sits in `~/.local/bgcc/bin/clang` with
   `~/.local/bgcc/include -> ~/.local/blood-sysroot/usr/include` and
   `~/.local/bgcc/lib/clang -> ~/.local/llvm/lib/clang`:

   ```sh
   #!/bin/sh
   S="$HOME/.local/blood-sysroot"; P="$HOME/.local/wgpu-native"; C="$HOME/.local/llvm/bin/clang"
   # Blood probes `clang -v`; extra link flags would make that probe fail and disable caches.
   case " $* " in *" -v "*|*" --version "*) [ $# -le 2 ] && exec "$C" --sysroot="$S" "$@";; esac
   exec "$C" --sysroot="$S" -DUI_LINUX_HAS_WGPU=1 -I"$S/usr/include/freetype2" \
     -I"$S/usr/include/harfbuzz" -L"$P/lib" -Wl,-rpath,"$P/lib" "$@"
   ```

   `export BLOOD_CC="$HOME/.local/bgcc/bin/clang"`.

`scripts/setup-ui-deps.sh` is the script used for steps 3-4 (review it before running; it needs
network access to the Ubuntu archive and GitHub).

Run WSL commands from PowerShell (`wsl -d Ubuntu -- bash -lc "cd /mnt/c/... && blood test"`); Git
Bash rewrites `/mnt/...` paths.

## Workflow

```sh
blood check core && blood check index && blood check cli && blood check desktop
                     # per package: a bare `blood check` also checks the walk dependency without its FFI grant
blood test           # all tests (engine, index, CLI, desktop logic)
blood lint
blood build bloodgraph.cli.main -o build/bloodgraph
blood build bloodgraph.desktop.main -o build/bloodgraph-desktop
```

Package layout and layering are described in [architecture.md](architecture.md).
