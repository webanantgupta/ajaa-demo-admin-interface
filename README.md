# AJAA Realty Solutions admin

React + Vite + Tailwind 4 admin for the website: leads, properties and page content, media, publishing, analytics, campaigns and users. The content forms are generated from the API's content types (`GET /api/v1/cms/types`), so a new field is added in `../backend/src/modules/cms/types/` only.

## Run

Needs Node.js 22.12 or newer and the API from `../backend` running on port 5300.

```bash
npm install
cp .env.example .env.local     # set VITE_API_CLIENT_KEY: npm run keys:generate -- --public in ../backend
npm run dev                    # http://localhost:5374/admin/
```

| Variable | What it is |
| --- | --- |
| `VITE_API_CLIENT_KEY` | The public admin client key (`pk_admin_…`) |
| `VITE_WEBSITE_URL` | The website, for "View on site" links and previews |
| `VITE_EMAIL_DOMAINS` | Email domains offered on the sign-in screen; same list as `ALLOWED_EMAIL_DOMAINS` in the API |

`npm run typecheck`, `npm test` and `npm run build` check and build it. Only `VITE_` values belong in `.env.local`: they end up in the JavaScript anyone can download.

## Production

The admin and the API must share one address: the server sends `/admin/` to the built files (`dist/admin`) and `/api/` to the API. `deploy/nginx.conf` and `deploy/forge-deploy.sh` do this on Laravel Forge; replace `<SITE_ID>` with the id Forge shows in the site's own config.
