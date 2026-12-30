set -eu
S=$HOME/.local/blood-sysroot
# 1. dev debs -> sysroot
mkdir -p $S/debs-ui && cd $S/debs-ui
apt-get download libwayland-dev libfreetype-dev libharfbuzz-dev libfontconfig-dev libxkbcommon-dev libxcb1-dev libxcb-randr0-dev libxau-dev libxdmcp-dev libpng-dev zlib1g-dev libbrotli-dev libglib2.0-dev libdbus-1-dev libwayland-bin libvulkan-dev 2>&1 | tail -3 || true
for d in *.deb; do dpkg-deb -x "$d" $S; done
ls $S/usr/include | head -50
ls $S/usr/lib/x86_64-linux-gnu/ | grep -E "wayland-client.so$|xkbcommon.so$|xcb.so$|freetype.so$|harfbuzz.so$|fontconfig.so$|xcb-randr.so$"
# 2. wgpu-native
W=$HOME/.local/wgpu-native
if [ ! -f $W/lib/libwgpu_native.so ]; then
  mkdir -p $W && cd $W
  curl -fsSL -o w.zip https://github.com/gfx-rs/wgpu-native/releases/download/v29.0.1.1/wgpu-linux-x86_64-release.zip
  python3 -c "import zipfile;zipfile.ZipFile('w.zip').extractall('.')"
  rm w.zip
fi
find $W -maxdepth 3 | head -20
# 3. wrapper
cat > $HOME/.local/bin/blood-clang-ui <<'W2'
#!/bin/sh
S="$HOME/.local/blood-sysroot"; P="$HOME/.local/wgpu-native"
exec "$HOME/.local/llvm/bin/clang" --sysroot="$S" -DUI_LINUX_HAS_WGPU=1 -I"$P/include" -I"$S/usr/include/freetype2" -I"$S/usr/include/harfbuzz" -L"$P/lib" -Wl,-rpath,"$P/lib" "$@"
W2
chmod +x $HOME/.local/bin/blood-clang-ui
echo DONE
