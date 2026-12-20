# Ally

Ally is an accessibility SaaS that scans websites for **WCAG 2.2 AA** issues, groups them, reports them, and helps you fix them.

Current status: **M1 — Foundation + vertical slice** (working end to end).
The design spec lives in [`docs/superpowers/specs/2026-12-20-ally-wcag-saas-design.md`](docs/superpowers/specs/2026-12-20-ally-wcag-saas-design.md)

## What works today

- **Scanner core (`@ally/core`)** — wraps `axe-core`, normalizes results into one canonical `Issue` model with WCAG criteria mapping, deterministic fingerprints, grouping (by criterion / severity / page / rule), guided fix templates, and a manual WCAG checklist.
- **Interactive HTML report** — one self-contained `.html` file you can open offline or send to a client: summary stats, search/filters (severity, criterion, page), expandable issues with failing element HTML, guided before/after fixes, and the manual checklist. Plus canonical JSON output.
- **CLI (`@ally/cli`)** — scans local HTML files in the terminal and writes the report. Exits non-zero on critical/serious issues (usable in CI).
- **Crawler (`@ally/worker`)** — crawls same-origin pages of any URL with headless Chrome + `axe-core` (real layout, so color contrast and other rendered rules work), writes a report, and can upload to the API. Includes an SSRF guard.
- **API (`@ally/api`)** — Fastify + Drizzle + Postgres (embedded PGlite, zero setup). API-key auth, scan ingest with regression history (`new` / `persistent` / `fixed`), scan retrieval, and an HTML report endpoint.
- **Dashboard (`@ally/web`)** — Next.js UI: scan list, scan detail with issues grouped by WCAG criterion, guided fixes, manual checklist, and full report view.
- **Manual coverage** — automation cannot detect all WCAG criteria. Each scan includes a 32-item manual checklist so you can honestly claim full WCAG 2.2 AA coverage.

## Requirements

- **Node.js 24+** (ships `corepack`)
- **Chrome or Chromium** for the crawler. If it is not auto-detected, set `CHROME_PATH=/path/to/chrome`.
- `corepack pnpm` is used in all commands below. If you have `pnpm` installed directly, replace `corepack pnpm` with `pnpm`.

## Repository layout

```
packages/core      @ally/core    canonical Issue model, WCAG map, grouping, fixes, reports
packages/cli       @ally/cli     ally scan <paths>
apps/worker        @ally/worker  ally crawl <url> (Playwright + axe-core)
apps/api           @ally/api     Fastify API + embedded Postgres + Drizzle
apps/web           @ally/web     Next.js dashboard
```

## Quick start

```bash
corepack pnpm install
```

### 1. Start the API

```bash
corepack pnpm api
# Ally API listening on http://localhost:3001 (data: ./data/ally-pg)
```

The database is an embedded Postgres stored in `./data/ally-pg` (override with `PGLITE_DIR`, and port with `PORT`).

### 2. Create a project and copy its API key

```bash
curl -s -X POST http://localhost:3001/projects \
  -H 'content-type: application/json' \
  -d '{"name":"My site"}'
# => {"project":{"id":"proj_...","name":"My site",...},"apiKey":"ally_..."}

export ALLY_KEY="ally_..."   # paste the returned apiKey
```

### 3. Crawl a site and upload the scan

```bash
corepack pnpm crawl https://example.com \
  --api http://localhost:3001 \
  --key "$ALLY_KEY"
```

The crawl writes `ally-report/report.html` and `ally-report/report.json` and uploads to the API. It prints the scan id and regression history.

Useful options:

| Option | Meaning |
|---|---|
| `--max-pages <n>` | Max pages to crawl (default `10`, same-origin only) |
| `--out <dir>` | Report output directory (default `ally-report`) |
| `--allow-private` | Allow localhost/private IPs (for local dev sites only) |
| `--api <url> --key <key>` | Upload the scan to the API (must be given together) |

> For a local dev server, pass `--allow-private`, e.g.
> `corepack pnpm crawl http://localhost:5173 --allow-private`.

### 4. Open the dashboard

```bash
ALLY_API_KEY="$ALLY_KEY" corepack pnpm web
# http://localhost:3000
```

`ALLY_API_URL` defaults to `http://localhost:3001`. Open a scan to see issues grouped by WCAG criterion with guided fixes, or click **Open full report** for the interactive HTML report.

## Scan local HTML files (CLI)

```bash
corepack pnpm ally scan ./site --out ally-report
```

Options: `--out <dir>`, `--format html,json`, `--no-fail` (always exit 0).

Exit code is `1` when critical/serious issues are found, which makes it easy to use in CI.

> The CLI uses `jsdom`, which has no layout engine, so layout-dependent rules (for example color contrast) may not be detected there. Use the crawler (real Chrome) for rendered scans.

## Reports

Every scan produces two files:

- `report.html` — **client-facing, interactive, self-contained** (no server or network needed). Includes:
  - summary cards (total, critical/serious/moderate/minor, pages, manual checks)
  - filters by severity, WCAG criterion, page, and free-text search
  - each issue's rule, WCAG criterion/level, page, selector, failing HTML, failure reason, and guided before/after fix
  - issues by WCAG criterion table
  - the manual checklist for criteria automation cannot verify
- `report.json` — canonical `ScanResult` for tooling/CI.

### Check a report from the API

```bash
# per-scan detail (issues, manual checks, history)
curl -s http://localhost:3001/scans/<SCAN_ID> -H "x-api-key: $ALLY_KEY"

# download the interactive HTML report
curl -s http://localhost:3001/scans/<SCAN_ID>/report \
  -H "x-api-key: $ALLY_KEY" -o report.html
```

In the dashboard, the report link proxies the API and needs no manual header.

## Run the tests

```bash
corepack pnpm test        # 33 tests across core, cli, api, worker
corepack pnpm typecheck   # strict TypeScript across all packages
corepack pnpm build       # production build of the Next.js dashboard
```

Per package:

```bash
corepack pnpm --filter @ally/core test
corepack pnpm --filter @ally/cli test
corepack pnpm --filter @ally/api test
corepack pnpm --filter @ally/worker test
```

The automated suite covers: axe result normalization and WCAG mapping, fingerprints, grouping/summary, fix templates, manual checklist, report HTML escaping/filters, CLI scanning, API auth/ingest/regression/history/report, SSRF blocking, and a real Chrome crawl of a local fixture site.

### Manual smoke test (no external site needed)

```bash
mkdir -p /tmp/ally-demo
cat > /tmp/ally-demo/index.html <<'EOF'
<!doctype html>
<html>
<head><title>Ally demo</title></head>
<body><main><img src="logo.png"><button></button></main></body>
</html>
EOF

corepack pnpm ally scan /tmp/ally-demo --out /tmp/ally-demo/report
# prints: Scanned 1 page(s): ... issue(s)
# exits 1 because of critical/serious issues — open:
#   /tmp/ally-demo/report/report.html
```

You should see issues including `image-alt` and `button-name` with guided fixes, plus the manual checklist.

### End-to-end check (API + crawler + dashboard)

```bash
# terminal 1
corepack pnpm api

# terminal 2
mkdir -p /tmp/ally-site
printf '<!doctype html><html lang="en"><head><title>Home</title></head><body><main><img src="x.png"><a href="/two.html">Next</a></main></body></html>' > /tmp/ally-site/index.html
printf '<!doctype html><html lang="en"><head><title>Two</title></head><body><main><button></button></main></body></html>' > /tmp/ally-site/two.html
python3 -m http.server 8080 --bind 127.0.0.1 --directory /tmp/ally-site

# terminal 3
export ALLY_KEY=$(curl -s -X POST http://localhost:3001/projects \
  -H 'content-type: application/json' -d '{"name":"Demo"}' \
  | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log(JSON.parse(d).apiKey))")

corepack pnpm crawl http://127.0.0.1:8080/ --allow-private \
  --api http://localhost:3001 --key "$ALLY_KEY" --out /tmp/ally-report

ALLY_API_KEY="$ALLY_KEY" corepack pnpm web   # open http://localhost:3000
```

Expected: the crawler scans both pages, finds issues (e.g. `image-alt`, `button-name`), uploads them, and the dashboard lists the scan; opening it shows grouped issues and guided fixes, and **Open full report** shows the interactive report.

## Current limitations (M1)

- Only automated axe-core rules plus the manual checklist are implemented; the manual checklist is view-only in the report/dashboard (no persisted pass/fail annotations yet).
- No browser extension, JS SDK, Vite plugin, or AI "Let Agent Do it" fix flow yet (planned in M2/M3).
- Embedded Postgres (PGlite) is ideal for local/single-instance use; production multi-instance deployment should switch to a Postgres server via `DATABASE_URL`.
- Crawler validates requested URLs but not redirect hops; harden before exposing it to untrusted public input.
- No accounts, roles, tiers, billing, or scheduled re-scans yet (M4).

## Roadmap

- **M2 — Every scan surface:** browser SDK / one-line script tag, Vite plugin (DOM → source `file:line`), MV3 browser extension, CORS/ingest-key hardening, plus CI report formats (SARIF/JUnit).
- **M3 — Full coverage + AI fixes:** "Let Agent Do it" (paste or source-mapped code → corrected snippet/diff), persisted manual checklist annotations, full WCAG 2.2 AA report (CSV/PDF).
- **M4 — SaaS:** orgs/users, tiers & limits (free tier allows 1–2 agent fixes), billing, scheduled re-scans and regression trends, repo PR fixes.

Next-phase execution plan: [`docs/superpowers/plans/2026-12-20-m2-surfaces.md`](docs/superpowers/plans/2026-12-20-m2-surfaces.md)

## License

MIT — see [`LICENSE`](LICENSE).

Copyright (c) 2026 bhumitbedse
