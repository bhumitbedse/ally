# M1 — Foundation + Vertical Slice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a working vertical slice: shared scanner core (`@ally/core`) that normalizes/groups axe-core results and renders reports, an npm CLI that scans HTML files and emits an interactive HTML report, an API that persists scans, a crawler, and a dashboard view.

**Architecture:** npm/pnpm workspace monorepo. `@ally/core` is the single source of truth for the `Issue` model, WCAG mapping, grouping, fix templates, and reporting. Surfaces (CLI, SDK, extension, crawler) only capture DOM/source and call core. API stores canonical scans in Postgres via Drizzle; dashboard reads from API.

**Tech Stack:** TypeScript, Node 24, pnpm (via corepack), axe-core, jsdom, Fastify, Postgres + Drizzle, Playwright (system Chrome), vitest, Next.js.

## Global Constraints

- All packages TypeScript, strict mode.
- WCAG target: 2.2 AA (automated + guided manual checks).
- Never auto-apply agent/guided fixes to source; output reviewable snippets only.
- Escape all untrusted HTML/selectors when rendering reports (XSS).
- Crawler blocks private/link-local IP ranges (SSRF).
- Commit after each feature with a descriptive message.
- Tests: vitest; one runnable check per non-trivial module.

## File Structure

```
package.json (workspace root scripts)
tsconfig.base.json
.gitignore
packages/core/src/
  types.ts        canonical Issue/ScanResult types
  wcag.ts         WCAG 2.2 AA criteria table + axe tag → criterion parser
  normalize.ts    axe results → Issue[] (+ fingerprint)
  group.ts        group by criterion/impact/page/rule
  fixes.ts        ruleId → guided fix template map
  manual.ts       manual checklist items for automatable gaps
  report/html.ts  self-contained interactive HTML report
  report/json.ts  canonical JSON report
  index.ts        public exports
packages/cli/src/index.ts   ally scan <paths> [--out dir] [--format html,json]
apps/api/src/     Fastify server, routes, db (Drizzle + Postgres)
apps/worker/src/  crawler: Playwright + core
apps/web/         Next.js dashboard
```

## Tasks

### Task 1: Workspace scaffolding
- Create root `package.json` (private, workspaces `packages/*`, `apps/*`), `tsconfig.base.json`, `.gitignore`.
- Verify `corepack pnpm -r list` runs.
- Commit `chore: scaffold workspace`.

### Task 2: @ally/core — types, WCAG map, normalize, fingerprint
- `types.ts`, `wcag.ts`, `normalize.ts`, `index.ts`.
- `wcag.ts` exposes `CRITERIA` (WCAG 2.2 A/AA), `criteriaFromTags(tags)` parsing `wcag111 → 1.1.1`, `levelForCriteria(wcag[])`.
- `normalize.ts` exposes `normalizeAxeResults(results, ctx) → { issues, fingerprint }`; deterministic sha1 fingerprint of `ruleId|selector|pageUrl`.
- Tests (vitest) feed a fixture axe result; assert issue fields, criterion parsing, stable/different fingerprints.
- Commit `feat(core): normalize axe results into canonical issues`.

### Task 3: grouping, fixes, manual checklist
- `group.ts`: `groupByCriterion`, `groupByImpact`, `groupByPage`, `groupByRule`, `summarize`.
- `fixes.ts`: curated `FIX_TEMPLATES` for common rules + `getFixTemplate(ruleId)` fallback.
- `manual.ts`: `manualChecksFor(issues)` returns checklist items for uncovered criteria.
- Tests for grouping counts and summary.
- Commit `feat(core): group issues, fix templates, manual checklist`.

### Task 4: reports (HTML + JSON)
- `report/html.ts`: `renderHtmlReport(scan)` → self-contained HTML: summary stats, filter controls (criterion/severity/page), per-issue details (escaped), fix snippets, manual checklist, inline CSS/JS, no external requests.
- `report/json.ts`: `renderJsonReport(scan)`.
- Tests: output contains counts, escapes `<script>`, contains filter controls.
- Commit `feat(core): interactive HTML and JSON reports`.

### Task 5: @ally/cli
- `ally scan <paths...> [--out <dir>] [--format html,json]`.
- Recursively find `.html` files; run axe-core in jsdom (`window.eval(axe.source)`); normalize + group + report; write `report.html` and `report.json`; print summary; exit 1 if critical/serious violations (flag `--no-fail` to disable).
- Tests: run on fixture HTML with a known violation (e.g. `<img>` without alt).
- Commit `feat(cli): scan html files and generate interactive report`.

### Task 6: API + Postgres (Drizzle)
- Postgres via `docker compose` (dev) or `DATABASE_URL`; schema: projects, scans, issues, issue_history, manual_checks.
- Fastify endpoints: `POST /projects`, `POST /scans` (ingest canonical scan), `GET /scans/:id`, `GET /projects/:id/scans`, `GET /scans/:id/report` (HTML).
- API key check + payload size cap + sanitize.
- Tests against throwaway DB (or skipped if DB unavailable, documented).
- Commit `feat(api): scan ingest and retrieval`.

### Task 7: crawler worker
- `ally-crawl <url> --project <id> --api <url>` or worker job module: Playwright (system Chrome) → pages up to N (same-origin) → axe-core injected → normalize → POST to API.
- SSRF guard: resolve hostname, block private/loopback/link-local ranges.
- Test SSRF guard + crawl a local fixture server.
- Commit `feat(worker): crawl site and upload scan`.

### Task 8: dashboard (Next.js)
- Pages: project scan list, scan detail with grouped issues, issue fix panel, link to HTML report.
- Commit `feat(web): scan dashboard with grouped issues`.

### Task 9: SDK + extension + Vite plugin (M2 start)
- Follow-on plan after M1 verification.

## Self-review notes
- Spec coverage: M1 covers core, CLI, API, crawler, dashboard, reports (HTML/JSON), guided fixes, manual checklist scaffolding. SDK/Vite/extension/agent/PDF/SARIF/JUnit explicitly deferred to M2/M3 per spec milestones.
- Placeholder check: no TBDs in plan steps; implementation details filled per task.
