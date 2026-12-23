#!/usr/bin/env bash
set -euo pipefail

# 1. Build the landing page (Next.js static export -> landing/out).
(cd landing && npm ci && npm run build)

# 2. Build the gym app (Vite -> gyn/Gyn/dist, base /app/).
(cd gyn/Gyn && npm ci && npm run build)

# 3. Join them: landing at the root, app under /app/.
rm -rf gyn/site/dist
mkdir -p gyn/site/dist/app
cp -r landing/out/. gyn/site/dist/
cp -r gyn/Gyn/dist/. gyn/site/dist/app/

test -f gyn/site/dist/index.html
test -f gyn/site/dist/app/index.html
echo "Joined site is ready in gyn/site/dist"
