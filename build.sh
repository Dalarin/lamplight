#!/bin/sh
# Собирает части из src/ по порядку имён в один lamplight.js.
# Все части живут внутри одной функции: её открывает 00-head.js и закрывает 13-start.js.
set -e
cd "$(dirname "$0")"
cat src/*.js > lamplight.js.tmp
node --check - < lamplight.js.tmp
mv lamplight.js.tmp lamplight.js
echo "lamplight.js: $(wc -c < lamplight.js | tr -d ' ') байт"
