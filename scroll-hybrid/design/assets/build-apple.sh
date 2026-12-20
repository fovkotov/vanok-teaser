#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
for dir in . ..; do (
[ -f "$dir/design/assets/header-apple.js" ] || exit 0
cd "$dir"
esbuild design/assets/header-apple.js --bundle --format=esm --minify --target=es2020 \
  --alias:three/addons=./design/vendor/three/examples/jsm \
  --alias:three=./design/vendor/three/build/three.module.js \
  --outfile=design/assets/apple.bundle.js
) done
