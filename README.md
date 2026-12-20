# Ally

Ally scans websites for **WCAG 2.2 AA** issues, groups and reports them, and guides fixes.

Status: **M2 — every scan surface** (CLI, crawler, browser SDK, Vite plugin, Chrome extension, CI reports).

## Features

- **Core** — canonical `Issue` model, WCAG mapping, fingerprints, source locations, grouping, guided fixes, manual checklist.
- **Reports** — interactive HTML, JSON, SARIF 2.1.0, JUnit XML, CSV.
- **Scanners** — CLI (local HTML), crawler (headless Chrome), browser SDK/script tag, Vite plugin, Chrome extension.
- **API/dashboard** — upload-only ingest keys, CORS, rate limiting, regression history, scan UI, report view.
- **Manual coverage** — editable 32-item persisted checklist for criteria automation cannot verify.

## Setup

Requires Node.js 24+ and Chrome/Chromium for the crawler and extension. Commands use `corepack pnpm`.

```bash
corepack pnpm install
corepack pnpm api     # http://localhost:3001, data in ./data/ally-pg
```

Create a project and keep both keys:

```bash
curl -s -X POST http://localhost:3001/projects \
  -H 'content-type: application/json' \
  -d '{"name":"My site"}'
# => {"project":{...},"apiKey":"ally_...","ingestKey":"ally_ing_..."}

export ALLY_KEY="ally_..."             # read key: dashboard/API reads
export ALLY_INGEST_KEY="ally_ing_..."  # upload-only key: scanners
```

Crawl a site, then open the dashboard:

```bash
corepack pnpm crawl https://example.com \
  --api http://localhost:3001 --key "$ALLY_INGEST_KEY"

ALLY_API_KEY="$ALLY_KEY" corepack pnpm web   # http://localhost:3000
```

`ALLY_API_URL` defaults to `http://localhost:3001`. Add `--allow-private` for local dev sites.

## Scanners

**CLI** — scans local HTML with `jsdom` (no layout engine, so some rendered rules are missed):

```bash
corepack pnpm ally scan ./site --out ally-report
```

Options: `--out <dir>`, `--format html,json,sarif,junit,csv`, `--no-fail`. Exits `1` on critical/serious issues.

**Script tag** — the API serves the SDK at `/sdk.js`:

```html
<script src="http://localhost:3001/sdk.js"
  data-ally-key="ally_ing_..." data-ally-api="http://localhost:3001"></script>
```

It scans on `DOMContentLoaded` and uploads. Add `data-ally-auto="false"` to disable auto-scan.

**Programmatic:**

```ts
import { scanPage } from '@ally/sdk';
await scanPage({ apiUrl: 'http://localhost:3001', ingestKey: 'ally_ing_...' });
```

**Vite plugin** (dev server only) — adds `data-ally-source="file:line:column"` to JSX and injects the SDK:

```ts
import ally from '@ally/vite-plugin';
export default defineConfig({ plugins: [ally({ ingestKey: process.env.ALLY_INGEST_KEY })] });
```

**Extension:**

```bash
corepack pnpm --filter @ally/extension build
```

Load `packages/extension/dist` at `chrome://extensions`, set the API URL and ingest key in the popup.

## Reports

Files: `report.html`, `report.json`, `report.sarif`, `report.junit.xml`, `report.csv`.

- HTML: offline, interactive filters, guided before/after fixes, manual checklist with status, notes, and reviewer.
- SARIF: critical/serious → `error`, moderate → `warning`, minor → `note`.
- JUnit: critical/serious issues and failed manual checks are failures; manual-required checks are skipped; passed checks pass.
- CSV: escaped issue table; formula-prefixed values are neutralized.

```bash
curl -s http://localhost:3001/scans/<SCAN_ID> -H "x-api-key: $ALLY_KEY"
curl -s http://localhost:3001/scans/<SCAN_ID>/report -H "x-api-key: $ALLY_KEY" -o report.html
```

## Test locally

**Automated:**

```bash
corepack pnpm test        # all packages
corepack pnpm typecheck   # strict TypeScript
corepack pnpm build       # SDK, extension, dashboard
```

Per package: `corepack pnpm --filter @ally/core test` (also `@ally/cli`, `@ally/api`, `@ally/worker`, `@ally/sdk`, `@ally/vite-plugin`, `@ally/extension`).

**CLI smoke test:**

```bash
mkdir -p /tmp/ally-demo
cat > /tmp/ally-demo/index.html <<'EOF'
<!doctype html>
<html lang="en"><head><title>Ally demo</title></head>
<body><main><img src="logo.png"><button></button></main></body></html>
EOF

corepack pnpm ally scan /tmp/ally-demo --out /tmp/ally-demo/report
# open /tmp/ally-demo/report/report.html
```

Expect `image-alt` and `button-name` with guided fixes and the manual checklist.

**Full stack:** start `corepack pnpm api`, create one project and export both keys, then:

```bash
mkdir -p /tmp/ally-site
printf '<!doctype html><html lang="en"><head><title>Home</title></head><body><main><img src="x.png"></main></body></html>' > /tmp/ally-site/index.html
python3 -m http.server 8080 --bind 127.0.0.1 --directory /tmp/ally-site &

corepack pnpm crawl http://127.0.0.1:8080/ --allow-private \
  --api http://localhost:3001 --key "$ALLY_INGEST_KEY" --out /tmp/ally-report

ALLY_API_KEY="$ALLY_KEY" corepack pnpm web   # open http://localhost:3000
```

**Browser SDK:** build the SDK, start the API, and serve a page with the script tag using your ingest key:

```bash
corepack pnpm --filter @ally/sdk build

mkdir -p /tmp/ally-sdk
cat > /tmp/ally-sdk/index.html <<'EOF'
<!doctype html>
<html lang="en"><head><title>SDK demo</title></head>
<body>
  <main><div data-ally-source="src/Hero.tsx:12:3"><img src="logo.png"></div></main>
  <script src="http://localhost:3001/sdk.js"
    data-ally-key="ally_ing_..." data-ally-api="http://localhost:3001"></script>
</body></html>
EOF

python3 -m http.server 8081 --bind 127.0.0.1 --directory /tmp/ally-sdk
```

Open `http://127.0.0.1:8081/`, then check the dashboard: `image-alt` should show `Source: src/Hero.tsx:12:3`.

**Extension:** build it, load `packages/extension/dist` unpacked, then scan and upload the active tab.

## Limitations

- AI fixes and PDF reports are not implemented yet.
- Keys are shown once at creation; no rotation/revocation or project UI.
- Rate limiting is in-memory per API instance.
- PGlite suits local/single-instance use; production should use a Postgres server.
- Crawler validates requested URLs but not redirect hops.
- Vite plugin is dev-only and supports `.jsx`/`.tsx`.
- Extension scans the active tab only; no crawling.

## Roadmap

- **M3:** Persisted manual checklist (done), AI "Let Agent Do it" fixes, PDF report.
- **M4:** orgs/users, tiers, billing, scheduled re-scans, regression trends, PR fixes.

## License

MIT — see [`LICENSE`](LICENSE). Copyright (c) 2026 bhumitbedse
