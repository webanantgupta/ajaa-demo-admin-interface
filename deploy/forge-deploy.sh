$CREATE_RELEASE()

# AJAA Realty Solutions admin (React + Vite, static) - Laravel Forge deploy script. Node 22.12+.
# Forge -> Site: web directory /current/dist, and the lines of deploy/nginx.conf in its Nginx config.
# The admin calls the API same-origin (/api/ -> 127.0.0.1:5300), so the API must run on this server.
# Everything that can fail runs before the release is activated.
set -Eeuo pipefail
cd "$FORGE_RELEASE_DIRECTORY"

# Forge links the site's .env into every release. FORGE_SITE_PATH is the site root on some Forge
# versions and its current/ link on others: strip a trailing /current so both work.
SITE_ROOT="${FORGE_SITE_PATH%/}"
SITE_ROOT="${SITE_ROOT%/current}"
if [ ! -e .env ]; then
  [ -f "$SITE_ROOT/.env" ] || { echo "ERROR: no .env (Forge -> Site -> Environment is empty)"; exit 1; }
  cp "$SITE_ROOT/.env" .env
fi
# Public values only: Vite bakes every VITE_ value into the JavaScript anyone can download.
grep -q '^VITE_API_CLIENT_KEY=pk_admin_' .env || { echo "ERROR: VITE_API_CLIENT_KEY missing in .env (on the API server: npm run keys:generate -- --public)"; exit 1; }
grep -q '^VITE_WEBSITE_URL=https://' .env || { echo "ERROR: VITE_WEBSITE_URL (the website's https address) missing in .env"; exit 1; }
if grep -vE '^\s*(#|$)' .env | grep -vqE '^VITE_[A-Z0-9_]+='; then
  echo "ERROR: .env may only hold VITE_ values (they are public); remove these:"
  grep -vE '^\s*(#|$)' .env | grep -vE '^VITE_[A-Z0-9_]+=' | cut -d= -f1
  exit 1
fi

npm ci --include=dev --no-audit --no-fund
npm audit --omit=dev --audit-level=high
npm run build
[ -f dist/admin/index.html ] || { echo "ERROR: build produced no dist/admin/index.html"; exit 1; }
if find dist -name '*.map' | grep -q .; then echo "ERROR: source maps in dist/"; exit 1; fi
rm -rf node_modules

# The admin is useless without the API behind /api/: warn (do not fail) when it is not answering.
curl -fsS -o /dev/null --max-time 5 http://127.0.0.1:5300/api/v1/health/ready \
  || echo "WARNING: the API on 127.0.0.1:5300 is not answering; the admin will load but cannot sign in."

$ACTIVATE_RELEASE()
