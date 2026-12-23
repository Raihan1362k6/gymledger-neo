#!/usr/bin/env bash
set -euo pipefail

# 1. Build the landing page (Next.js static export -> bestopus/out).
(cd bestopus && npm ci && npm run build)

# 2. Build the gym app (Vite -> gyn/Gyn/dist, base /app/).
(cd gyn/Gyn && npm ci && npm run build)

# 3. Join them: landing at the root, app under /app/.
rm -rf gyn/site/dist
mkdir -p gyn/site/dist/app
cp -r bestopus/out/. gyn/site/dist/
cp -r gyn/Gyn/dist/. gyn/site/dist/app/
cp netlify/_redirects gyn/site/dist/_redirects

test -f gyn/site/dist/index.html
test -f gyn/site/dist/app/index.html
echo "Joined site is ready in gyn/site/dist"
