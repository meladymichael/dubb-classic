#!/bin/sh
# Static site: copy only what ships into dist/ (leaves out dubb-classic.html, CLAUDE.md, .claude, .impeccable).
set -e
rm -rf dist
mkdir -p dist
cp index.html score.html setup.html dist/
cp -R css js data assets dist/
for f in index.html score.html css/live.css js/live/engine.js css/styles.css js/app.js js/data.js js/records-build.js js/records-load.js js/insights.js js/charts.js data/records-snapshot.js assets/seal-240.webp assets/favicon.png; do
  [ -s "dist/$f" ] || { echo "build failed: dist/$f missing or empty" >&2; exit 1; }
done
echo "Built dist/ ($(find dist -type f | wc -l | tr -d ' ') files)"
