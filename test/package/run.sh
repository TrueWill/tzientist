#!/bin/sh
set -eu

fixture_dir=$(cd "$(dirname "$0")" && pwd)
repo_dir=$(cd "$fixture_dir/../.." && pwd)
work_dir=$(mktemp -d)
trap 'rm -rf "$work_dir"' EXIT INT TERM

cd "$repo_dir"
npm run build
npm pack --ignore-scripts --pack-destination "$work_dir" >/dev/null
tarball=$(ls "$work_dir"/tzientist-*.tgz)

consumer_dir="$work_dir/consumer"
mkdir "$consumer_dir"
cp "$fixture_dir/smoke.cjs" "$fixture_dir/consumer.ts" "$consumer_dir/"
cp "$fixture_dir/tsconfig.consumer.json" "$consumer_dir/tsconfig.json"

cd "$consumer_dir"
npm init -y >/dev/null
npm install --no-audit --no-fund --no-package-lock "$tarball"

node smoke.cjs
"$repo_dir/node_modules/.bin/tsc" -p tsconfig.json \
  --typeRoots "$repo_dir/node_modules/@types"
echo 'TypeScript consumer compiled'
