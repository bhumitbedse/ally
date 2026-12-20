# Ally — WCAG Accessibility SaaS: Design Spec

**Date:** 2026-12-20
**Status:** Draft for review

## 1. Product summary

Ally is a SaaS that scans websites for WCAG accessibility issues, groups and
reports them, and helps users resolve them. It ships across several scan
surfaces that all share one scanner core:

- A **JS SDK** (one-line script tag or npm package) that scans pages where it is installed.
- A **Vite build plugin** that maps failing DOM nodes to source `file:line`.
- An **npm CLI** that scans a repo in the terminal and generates a report.
- A **browser extension** (MV3) that scans any open page.
- A **server-side crawler** that scans any URL and linked pages without setup.

Issues are grouped and reported, and each issue offers a **guided fix snippet**
plus a **"Let Agent Do it"** AI fix (tier-gated). Coverage targets **all WCAG 2.2
AA criteria** by combining automated detection with a guided manual checklist for
the criteria automation cannot detect.

Primary goals: broad accessibility coverage, low setup friction, easy fix
delivery, easy adoption and client hand-off.

## 2. Scope decomposition

| # | Component | Purpose |
|---|-----------|---------|
| 1 | `@ally/core` | Wraps axe-core; normalizes + groups results into one canonical `Issue`; maps rules to WCAG criteria; owns fix templates and report generation. **Reused by every surface.** |
| 2 | `@ally/sdk` | Runs scans in the browser (script tag + npm); captures DOM/a11y context; posts results to the API. |
| 3 | `@ally/vite-plugin` | Build plugin; uses source maps to map a failing DOM node to `file:line` + source, enabling source-level agent fixes. |
| 4 | `@ally/cli` | `npx @ally/cli scan ./src` or `--url`; static + rendered scan; emits reports; optional upload to SaaS. |
| 5 | Extension (MV3) | Scans the current page; overlays issue markers; lists issues; optional upload. |
| 6 | `apps/api` + `apps/worker` | Fastify API, Postgres, crawler worker (Playwright + core + queue). |
| 7 | `apps/web` | Next.js dashboard: projects, scans, grouped issues, guided fix, agent fix, manual checklist, reports. |
| 8 | `@ally/agent` | LLM fix engine: issue + code context → corrected snippet/patch. |

### Milestones

- **M1 — Foundation + first vertical slice:** monorepo, `core` (normalize/group),
  Postgres schema, API ingest, minimal crawler, dashboard showing grouped issues
  with guided fix snippets, and the interactive HTML report.
- **M2 — Every surface:** SDK (script tag + npm), Vite plugin, CLI, extension — all
  feeding the same `Issue` model.
- **M3 — Full coverage + AI:** "Let Agent Do it" (paste + source-map context),
  guided manual checklist for the criteria automation cannot detect, full WCAG 2.2
  AA report.
- **M4 — SaaS:** accounts/orgs, tiers and limits (free = 1–2 AI fixes), billing,
  scheduled re-scans, regression tracking.

## 3. Architecture

### Monorepo (pnpm + Turborepo)

```
apps/       web (Next.js) · api (Fastify) · worker (Playwright crawler)
packages/   core · sdk · vite-plugin · cli · extension · agent · db · types
```

### Canonical pipeline

Every surface produces the same `Issue`:

```
[SDK | CLI | Extension | Crawler]
   → @ally/core (axe-core → normalize → group → WCAG map)
   → POST /scans → Postgres
   → dashboard (group by criterion / page / severity)
   → guided fix snippet  OR  @ally/agent (code context → patch)
   → report (HTML / JSON / SARIF / JUnit / CSV / PDF)
```

`@ally/core` is the single source of truth. Surfaces differ only in how they
capture DOM/source; normalization, grouping, WCAG mapping, fix templates, and
report generation live once in core. This prevents the four surfaces from drifting.

### Easy setup

- Script tag: `<script src="https://cdn.ally.app/sdk.js" data-project="KEY" defer></script>`
- npm: `import { initAlly } from '@ally/sdk'; initAlly({ project })`
- Vite plugin: add `@ally/vite-plugin` → dev scans tag failing nodes with `file:line`.
- CLI: `npx @ally/cli scan ./src` or `npx @ally/cli scan --url https://site`
- Extension: install → scan current page.

## 4. Issue model and grouping

```ts
Issue {
  id, scanId, projectId
  ruleId        // axe rule id or static rule id, e.g. "image-alt"
  wcag: string[]        // e.g. ["1.1.1"]
  level: 'A'|'AA'|'AAA'
  impact: 'critical'|'serious'|'moderate'|'minor'
  title, description, helpUrl
  selector, html, failureSummary
  surface: 'sdk'|'cli'|'extension'|'crawler'
  pageUrl
  fingerprint   // hash(ruleId + normalized selector + pageUrl)
  status: 'open'|'fixed'|'ignored'|'manual-required'
}
```

- **Grouping views:** by WCAG criterion → severity → page → component/selector.
- **Fingerprint** enables regression tracking across re-scans (new / fixed / persistent).
- **Manual coverage:** axe rules marked `incomplete`, plus criteria with no
  automated rule (e.g. 1.2.1 audio, 3.3.4 error prevention), generate
  `manual-required` checklist items with a plain-language question and
  pass/fail + notes. This enables honest full WCAG 2.2 AA coverage claims.

## 5. Fix flow (guided + agent)

**Guided fix** (free, always available):
- Core ships a `ruleId → fix template` map: `{ explanation, codeBefore, codeAfter, docs }`.
- For simple attribute issues (alt, label, contrast, ARIA) the SDK pre-fills the
  corrected snippet from captured DOM.
- Fallback to the axe `helpUrl` for rules without a curated template.

**"Let Agent Do it"** (tier-gated):
```
Issue + captured HTML/a11y tree
  + optional: pasted component code  OR  Vite-plugin source context (file:line + source)
    → @ally/agent (LLM) → corrected snippet + explanation
    → user copies, or (M4) opens a PR
```
- Free tier: 1–2 AI fixes, then upgrade prompt. Tiers/pricing deferred; the limit hook is built in.
- Guardrails: agent output shown as a diff the user reviews; never auto-applied to source.

## 6. Reporting

Reports are generated by a shared reporter module in `@ally/core`, so the CLI,
crawler, SDK upload, and dashboard all produce identical reports from the same
`Issue` set.

### 6.1 Interactive HTML report (client-facing, primary)

A single self-contained `.html` file (embedded issue JSON + inline CSS/JS, no
server, works offline and is easy to email or hand to a client). It lets the
user analyze and check every issue:

- Summary dashboard: counts by WCAG criterion, severity, and page; per-criterion
  pass/fail; automated vs manual coverage.
- Filter/sort by criterion, severity, page, status, surface.
- Expandable per-issue view: description, WCAG reference, failing selector, HTML
  snippet, before/after guided fix, and a link to `helpUrl`.
- Manual checklist section for `manual-required` items with pass/fail + notes.
- Search.

### 6.2 Internal / machine formats

| Format | Use |
|--------|-----|
| **JSON** | Canonical machine-readable output; API, CI, custom tooling |
| **SARIF** | GitHub code scanning / IDE integration; CI annotations |
| **JUnit XML** | CI test reports (GitHub Actions, Jenkins); fail build on critical issues |
| **CSV** | Spreadsheet tracking for PM / audit workflow |
| **Markdown** | Repo docs / PR comments |
| **PDF** | Formal client deliverable / compliance evidence (rendered from the HTML via Playwright) |

**Recommendation:** ship **HTML + JSON** in M1 (client report + canonical data),
then add **SARIF + JUnit** in M2 (CI value), and **CSV/PDF** on demand later.

## 7. Data model (Postgres)

```
orgs → users (memberships) → projects (api_key, settings)
projects → scans (surface, trigger, status, started/finished, summary counts)
scans → issues (canonical model above)
issues → issue_history (per-scan: new|fixed|persistent)   ← regression
issues → fix_attempts (guided|agent, output, accepted?)
projects → manual_checks (criterion, question, status, notes, reviewer)
subscriptions (M4) → plan, ai_fix_limit, ai_fix_used
```

Plain SQL via Drizzle ORM. API keys hashed. Scan payloads size-capped and HTML
sanitized on ingest.

## 8. Security

- API-key scoping and rate limits.
- SSRF protection in the crawler (block private/link-local IP ranges, restrict schemes).
- Sandboxed Playwright; no execution of untrusted page code in the API process.
- Stored HTML sanitized before persistence and rendering in reports.
- Secrets only via environment; never logged or embedded in reports.

## 9. Testing strategy

- **core:** unit tests over axe fixtures (jsdom) — normalization, WCAG mapping,
  grouping, fingerprint stability, report output. One runnable check per module.
- **api:** integration tests against a throwaway Postgres; ingest + grouping endpoints.
- **crawler:** a small fixture site scanned in CI (Playwright); assert a known
  issue is found and SSRF is blocked.
- **agent:** deterministic tests with a mocked LLM; schema-validated output.
- **sdk / extension / cli:** smoke tests; one fixture per surface proving it emits
  the canonical `Issue`.
- **CI:** typecheck + lint + tests via Turborepo.

## 10. Open items (deferred)

- Pricing/tier amounts and billing provider (M4).
- Repo integration (GitHub/GitLab PR fixes) — layered after paste + source-map agent.
- Exact LLM provider/model selection for `@ally/agent`.
- Static-analysis rules for the CLI (e.g. JSX a11y linting) beyond rendered scans.
