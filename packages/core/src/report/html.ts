import { getFixTemplate } from '../fixes.ts';
import { groupByCriterion, summarize } from '../group.ts';
import { formatSourceLocation } from '../source.ts';
import type { Impact, Issue, ScanResult } from '../types.ts';
import { CRITERIA, criterionName } from '../wcag.ts';

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const IMPACT_ORDER: Record<Impact, number> = {
  critical: 0,
  serious: 1,
  moderate: 2,
  minor: 3,
};

function impactBadge(impact: Impact): string {
  return `<span class="badge badge-${escapeHtml(impact)}">${escapeHtml(impact)}</span>`;
}

function renderIssue(issue: Issue): string {
  const fix = getFixTemplate(issue.ruleId);
  const criteria = issue.wcag.length > 0 ? issue.wcag : ['unmapped'];
  const criteriaText = criteria
    .map((c) => `${c} ${criterionName(c)}`)
    .join(', ');

  const fixBlock = fix
    ? `<div class="fix">
        <h4>Guided fix</h4>
        <p>${escapeHtml(fix.explanation)}</p>
        <div class="code-pair">
          <div><span class="code-label">Before</span><pre>${escapeHtml(fix.codeBefore)}</pre></div>
          <div><span class="code-label">After</span><pre>${escapeHtml(fix.codeAfter)}</pre></div>
        </div>
      </div>`
    : '';

  const helpLink = issue.helpUrl
    ? `<a class="doc-link" href="${escapeHtml(issue.helpUrl)}" target="_blank" rel="noopener noreferrer">Rule documentation</a>`
    : '';
  const sourceRow = issue.source
    ? `<dt>Source</dt><dd><code>${escapeHtml(formatSourceLocation(issue.source))}</code></dd>`
    : '';

  return `<article class="issue" data-severity="${escapeHtml(issue.impact)}" data-criteria="${escapeHtml(criteria.join(' '))}" data-page="${escapeHtml(issue.pageUrl)}" data-rule="${escapeHtml(issue.ruleId)}">
    <header class="issue-head">
      <div>
        <h3>${escapeHtml(issue.title)}</h3>
        <div class="meta">
          <code>${escapeHtml(issue.ruleId)}</code>
          <span class="wcag">WCAG ${escapeHtml(criteriaText)}</span>
          <span class="level">Level ${escapeHtml(issue.level)}</span>
        </div>
      </div>
      <div class="issue-badges">${impactBadge(issue.impact)}</div>
    </header>
    <p class="desc">${escapeHtml(issue.description)}</p>
    <dl class="details">
      <dt>Page</dt><dd><a href="${escapeHtml(issue.pageUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(issue.pageUrl)}</a></dd>
      <dt>Selector</dt><dd><code>${escapeHtml(issue.selector)}</code></dd>
      ${sourceRow}
    </dl>
    <div class="snippet"><span class="code-label">Failing element</span><pre>${escapeHtml(issue.html)}</pre></div>
    ${issue.failureSummary ? `<details class="failure"><summary>Why it failed</summary><pre>${escapeHtml(issue.failureSummary)}</pre></details>` : ''}
    ${fixBlock}
    ${helpLink}
  </article>`;
}

function renderSummary(scan: ScanResult): string {
  const summary = scan.summary ?? summarize(scan.issues, scan.manualChecks);
  const card = (label: string, value: number, cls = '') =>
    `<div class="stat ${cls}"><div class="stat-value">${value}</div><div class="stat-label">${escapeHtml(label)}</div></div>`;

  return `<section class="stats" aria-label="Summary">
    ${card('Total issues', summary.totalIssues)}
    ${card('Critical', summary.byImpact.critical, 'critical')}
    ${card('Serious', summary.byImpact.serious, 'serious')}
    ${card('Moderate', summary.byImpact.moderate, 'moderate')}
    ${card('Minor', summary.byImpact.minor, 'minor-text')}
    ${card('Pages scanned', scan.pages.length)}
    ${card('Manual checks', summary.manualChecks)}
  </section>`;
}

function renderCriterionTable(scan: ScanResult): string {
  const groups = groupByCriterion(scan.issues);
  if (groups.length === 0) {
    return '<p class="empty">No automatically detectable WCAG issues were found on these pages. Complete the manual checks below to confirm full coverage.</p>';
  }
  const rows = groups
    .map((g) => {
      const info = CRITERIA[g.criterion];
      return `<tr>
        <td><strong>${escapeHtml(g.criterion)}</strong></td>
        <td>${escapeHtml(g.name)}</td>
        <td>${escapeHtml(info?.level ?? '—')}</td>
        <td>${g.count}</td>
      </tr>`;
    })
    .join('');
  return `<table class="criteria-table">
    <thead><tr><th>Criterion</th><th>Name</th><th>Level</th><th>Issues</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

const MANUAL_STATUS_LABELS = {
  'manual-required': 'Manual required',
  pass: 'Pass',
  fail: 'Fail',
} as const;

function renderManualChecks(scan: ScanResult): string {
  if (scan.manualChecks.length === 0) return '';
  const items = scan.manualChecks
    .map((check) => {
      const notes = check.notes ? `<p><strong>Notes:</strong> ${escapeHtml(check.notes)}</p>` : '';
      const reviewer = check.reviewer
        ? `<p><strong>Reviewer:</strong> ${escapeHtml(check.reviewer)}</p>`
        : '';
      const updatedAt = check.updatedAt
        ? `<p><strong>Updated:</strong> ${escapeHtml(check.updatedAt)}</p>`
        : '';
      return `<li class="manual-item" data-criterion="${escapeHtml(check.criterion)}" data-status="${escapeHtml(check.status)}">
      <div class="manual-head">
        <strong>${escapeHtml(check.criterion)}</strong>
        <span>${escapeHtml(check.name)}</span>
        <span class="level">Level ${escapeHtml(check.level)}</span>
        <span class="badge manual-status-${escapeHtml(check.status)}">${escapeHtml(MANUAL_STATUS_LABELS[check.status])}</span>
      </div>
      <p>${escapeHtml(check.prompt)}</p>
      ${notes}${reviewer}${updatedAt}
    </li>`;
    })
    .join('');
  return `<section id="manual-checks">
    <h2>Manual checks (${scan.manualChecks.length})</h2>
    <p class="hint">These WCAG criteria cannot be verified by automation alone. Review each item in the Ally dashboard to complete full WCAG 2.2 AA coverage. Annotations are saved in Ally.</p>
    <ol class="manual-list">${items}</ol>
  </section>`;
}

export function renderHtmlReport(scan: ScanResult): string {
  const issues = [...scan.issues].sort(
    (a, b) => IMPACT_ORDER[a.impact] - IMPACT_ORDER[b.impact] || a.ruleId.localeCompare(b.ruleId),
  );
  const criteriaOptions = [...new Set(issues.flatMap((i) => (i.wcag.length ? i.wcag : ['unmapped'])))]
    .sort()
    .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)} ${escapeHtml(criterionName(c))}</option>`)
    .join('');
  const pageOptions = [...new Set(issues.map((i) => i.pageUrl))]
    .map((p) => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`)
    .join('');

  const reportTitle = `Accessibility report — ${scan.scanId}`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(reportTitle)}</title>
<style>
:root { color-scheme: light; --bg:#f6f7f9; --card:#ffffff; --ink:#1a1d23; --muted:#5c6470; --line:#e2e5ea; --accent:#2563eb; }
* { box-sizing: border-box; }
body { margin:0; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color:var(--ink); background:var(--bg); line-height:1.5; }
.wrap { max-width: 1080px; margin: 0 auto; padding: 24px 16px 64px; }
header.top { margin-bottom: 24px; }
h1 { font-size: 1.6rem; margin: 0 0 4px; }
h2 { font-size: 1.25rem; margin: 32px 0 12px; }
h3 { font-size: 1.05rem; margin: 0 0 4px; }
h4 { margin: 0 0 6px; font-size: .95rem; }
.sub { color: var(--muted); font-size: .9rem; margin: 0; }
.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 12px; }
.stat { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 14px; }
.stat-value { font-size: 1.7rem; font-weight: 700; }
.stat-label { color: var(--muted); font-size: .8rem; text-transform: uppercase; letter-spacing: .04em; }
.stat.critical .stat-value { color:#b91c1c; } .stat.serious .stat-value { color:#c2410c; } .stat.moderate .stat-value { color:#a16207; } .stat.minor-text .stat-value { color:#4b5563; }
.toolbar { display: flex; flex-wrap: wrap; gap: 8px; margin: 20px 0 16px; background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 12px; position: sticky; top: 0; z-index: 2; }
.toolbar label { display: flex; flex-direction: column; font-size: .75rem; color: var(--muted); gap: 2px; }
.toolbar select, .toolbar input { padding: 7px 8px; border: 1px solid var(--line); border-radius: 6px; font-size: .9rem; background:#fff; color:var(--ink); }
.toolbar input { min-width: 180px; }
.count { align-self: flex-end; font-size: .85rem; color: var(--muted); margin-left: auto; }
.issue { background: var(--card); border: 1px solid var(--line); border-left: 4px solid #9ca3af; border-radius: 10px; padding: 16px 18px; margin-bottom: 14px; }
.issue[data-severity="critical"] { border-left-color:#b91c1c; } .issue[data-severity="serious"] { border-left-color:#c2410c; } .issue[data-severity="moderate"] { border-left-color:#a16207; } .issue[data-severity="minor"] { border-left-color:#4b5563; }
.issue-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
.meta { display: flex; flex-wrap: wrap; gap: 8px; font-size: .8rem; color: var(--muted); }
.meta code { background: #eef1f5; padding: 1px 6px; border-radius: 4px; }
.badge { display:inline-block; padding: 2px 9px; border-radius: 999px; font-size: .75rem; font-weight: 600; text-transform: uppercase; }
.badge-critical { background:#fee2e2; color:#991b1b; } .badge-serious { background:#ffedd5; color:#9a3412; } .badge-moderate { background:#fef3c7; color:#854d0e; } .badge-minor { background:#e5e7eb; color:#374151; }
.desc { color: var(--muted); margin: 8px 0; }
.details { display: grid; grid-template-columns: 90px 1fr; gap: 4px 10px; margin: 8px 0; font-size: .88rem; }
.details dt { color: var(--muted); } .details dd { margin: 0; overflow-wrap: anywhere; }
pre { background: #f1f3f6; border: 1px solid var(--line); border-radius: 6px; padding: 8px 10px; overflow-x: auto; font-size: .82rem; white-space: pre-wrap; overflow-wrap: anywhere; }
.code-label { display:block; font-size:.72rem; text-transform:uppercase; letter-spacing:.04em; color:var(--muted); margin-bottom:3px; }
.fix { margin-top: 12px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 12px; }
.code-pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px; }
.failure { margin-top: 8px; font-size: .88rem; }
.doc-link { display: inline-block; margin-top: 10px; font-size: .85rem; color: var(--accent); }
.criteria-table { width:100%; border-collapse: collapse; background: var(--card); border: 1px solid var(--line); border-radius: 10px; overflow: hidden; }
.criteria-table th, .criteria-table td { text-align:left; padding: 8px 12px; border-bottom: 1px solid var(--line); font-size: .9rem; }
.criteria-table th { background:#f1f3f6; font-size:.8rem; text-transform:uppercase; letter-spacing:.04em; color:var(--muted); }
.hint { color: var(--muted); font-size: .88rem; }
.manual-list { padding-left: 20px; }
.manual-item { background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: 10px 14px; margin-bottom: 8px; }
.manual-head { display:flex; flex-wrap:wrap; gap:8px; font-size:.88rem; }
.manual-head .level { color: var(--muted); }
.manual-status-pass { background:#dcfce7; color:#166534; }
.manual-status-fail { background:#fee2e2; color:#991b1b; }
.manual-status-manual-required { background:#fef3c7; color:#854d0e; }
.manual-item p { margin: 6px 0 0; font-size: .9rem; }
.empty { background: var(--card); border: 1px dashed var(--line); border-radius: 10px; padding: 16px; color: var(--muted); }
footer { margin-top: 40px; font-size: .8rem; color: var(--muted); }
</style>
</head>
<body>
<div class="wrap">
<header class="top">
  <h1>Accessibility report</h1>
  <p class="sub">Target: WCAG 2.2 AA · Surface: ${escapeHtml(scan.surface)} · Scan: ${escapeHtml(scan.scanId)} · Generated: ${escapeHtml(scan.finishedAt)}</p>
</header>
${renderSummary(scan)}

<h2>Issues</h2>
<div class="toolbar" role="search">
  <label>Search<input id="filter-search" type="search" placeholder="Title, rule, selector…"></label>
  <label>Severity<select id="filter-severity"><option value="">All</option><option value="critical">Critical</option><option value="serious">Serious</option><option value="moderate">Moderate</option><option value="minor">Minor</option></select></label>
  <label>Criterion<select id="filter-criterion"><option value="">All</option>${criteriaOptions}</select></label>
  <label>Page<select id="filter-page"><option value="">All</option>${pageOptions}</select></label>
  <span class="count"><span id="visible-count">${issues.length}</span> of ${issues.length} issues</span>
</div>
<div id="issues-list">
${issues.length > 0 ? issues.map(renderIssue).join('\n') : '<p class="empty">No automatically detectable issues found.</p>'}
</div>

<h2>Issues by WCAG criterion</h2>
${renderCriterionTable(scan)}
${renderManualChecks(scan)}

<footer>Generated by Ally · This report is self-contained and can be shared offline.</footer>
</div>
<script>
(function () {
  var search = document.getElementById('filter-search');
  var severity = document.getElementById('filter-severity');
  var criterion = document.getElementById('filter-criterion');
  var page = document.getElementById('filter-page');
  var count = document.getElementById('visible-count');
  var items = Array.prototype.slice.call(document.querySelectorAll('.issue'));
  function apply() {
    var q = search.value.trim().toLowerCase();
    var s = severity.value;
    var c = criterion.value;
    var p = page.value;
    var visible = 0;
    items.forEach(function (el) {
      var ok = true;
      if (s && el.dataset.severity !== s) ok = false;
      if (c && el.dataset.criteria.split(' ').indexOf(c) === -1) ok = false;
      if (p && el.dataset.page !== p) ok = false;
      if (q && el.textContent.toLowerCase().indexOf(q) === -1) ok = false;
      el.style.display = ok ? '' : 'none';
      if (ok) visible += 1;
    });
    count.textContent = String(visible);
  }
  [search, severity, criterion, page].forEach(function (el) {
    el.addEventListener('input', apply);
    el.addEventListener('change', apply);
  });
})();
</script>
</body>
</html>`;
}
