#!/bin/sh
# concatenates src/*.js into the template -> dist/index.html
set -e
cd "$(dirname "$0")"
mkdir -p dist
cat src/00_util.js src/10_data.js src/20_models.js src/30_world.js src/40_ui.js src/50_combat.js src/60_game.js > dist/game.js
node --check dist/game.js
node -e "
const fs=require('fs');
const t=fs.readFileSync('src/template.html','utf8'), g=fs.readFileSync('dist/game.js','utf8');
fs.writeFileSync('dist/index.html', t.replace('/*__GAME__*/', () => g));
console.log('built', (fs.statSync('dist/index.html').size/1024).toFixed(1)+' KB');
"
