#!/bin/sh
# Installs the newest build of this fork's web UI, and its themes, for the T3 Code desktop app.
set -eu

repo="https://github.com/cuong95nddev/t3code-fork/releases"
home="${T3CODE_HOME:-$HOME/.t3}"
dest="$home/custom-frontend"

if [ -e "$dest" ] && [ ! -f "$dest/.t3code-fork" ]; then
  echo "$dest is already there and is not from this script. Move it away first." >&2
  exit 1
fi

app=""
for name in "T3 Code (Nightly)" "T3 Code"; do
  plist="/Applications/$name.app/Contents/Info"
  if [ -z "$app" ] && [ -f "$plist.plist" ]; then
    app=$(defaults read "$plist" CFBundleShortVersionString 2>/dev/null || true)
  fi
done

mkdir -p "$home"
tmp=$(mktemp -d "$home/custom-frontend.XXXXXX")
trap 'rm -rf "$tmp"' EXIT

from="$repo/latest/download"
if [ -n "$app" ] && curl -fsIL -o /dev/null "$repo/download/web-v$app/web.tar.gz" 2>/dev/null; then
  from="$repo/download/web-v$app"
fi
echo "Downloading…"
curl -fsSL -o "$tmp/web.tar.gz" "$from/web.tar.gz"
curl -fsSL -o "$tmp/web.tar.gz.sha256" "$from/web.tar.gz.sha256"
if command -v sha256sum >/dev/null 2>&1; then
  (cd "$tmp" && sha256sum -c web.tar.gz.sha256 >/dev/null)
else
  (cd "$tmp" && shasum -a 256 -c web.tar.gz.sha256 >/dev/null)
fi
mkdir "$tmp/new"
tar -xzf "$tmp/web.tar.gz" -C "$tmp/new"
[ -f "$tmp/new/web/index.html" ]
touch "$tmp/new/web/.t3code-fork"

# T3 Code watches the folder and reloads once the new one is in its place.
if [ -e "$dest" ]; then mv "$dest" "$tmp/old"; fi
mv "$tmp/new/web" "$dest"
mkdir -p "$home/userdata/themes"
cp "$tmp/new/themes/"*.json "$home/userdata/themes/"

version=$(cut -d' ' -f1 "$tmp/new/VERSION")
echo "Installed the build for T3 Code $version."
if [ -n "$app" ] && [ "$app" != "$version" ]; then
  echo "Your app is $app. If something looks wrong, use View > Restore Bundled Frontend."
fi
echo "The first time: in T3 Code, View > Use Custom Frontend…, and give it"
echo "  $dest"
