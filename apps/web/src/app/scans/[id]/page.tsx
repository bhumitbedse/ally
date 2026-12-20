import Link from 'next/link';
import { CRITERIA, formatSourceLocation, getFixTemplate, groupByCriterion, type Issue } from '@ally/core';
import { getScan } from '@/lib/api';
import { ManualCheckForm } from './manual-check-form';

export const dynamic = 'force-dynamic';

function IssueCard({ issue }: { issue: Issue }) {
  const fix = getFixTemplate(issue.ruleId);
  return (
    <article className="issue" data-severity={issue.impact}>
      <header className="issue-head">
        <div>
          <h3>{issue.title}</h3>
          <div className="meta">
            <code>{issue.ruleId}</code>
            <span>
              WCAG {issue.wcag.length > 0 ? issue.wcag.join(', ') : 'unmapped'} · Level {issue.level}
            </span>
          </div>
        </div>
        <span className={`badge badge-${issue.impact}`}>{issue.impact}</span>
      </header>
      <p className="muted">{issue.description}</p>
      <div className="meta">
        <span>
          Page: <strong>{issue.pageUrl}</strong>
        </span>
        <span>
          Selector: <code>{issue.selector}</code>
        </span>
        {issue.source ? (
          <span>
            Source: <code>{formatSourceLocation(issue.source)}</code>
          </span>
        ) : null}
      </div>
      <div style={{ marginTop: 10 }}>
        <span className="code-label">Failing element</span>
        <pre>{issue.html}</pre>
      </div>
      {fix ? (
        <div className="fix">
          <h4>Guided fix</h4>
          <p>{fix.explanation}</p>
          <div className="code-pair">
            <div>
              <span className="code-label">Before</span>
              <pre>{fix.codeBefore}</pre>
            </div>
            <div>
              <span className="code-label">After</span>
              <pre>{fix.codeAfter}</pre>
            </div>
          </div>
        </div>
      ) : null}
      {issue.helpUrl ? (
        <p>
          <a href={issue.helpUrl} target="_blank" rel="noopener noreferrer">
            Rule documentation
          </a>
        </p>
      ) : null}
    </article>
  );
}

export default async function ScanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let detail;
  try {
    detail = await getScan(id);
  } catch (error) {
    return (
      <div className="wrap">
        <p>
          <Link href="/">← All scans</Link>
        </p>
        <div className="card">
          <strong>Could not load scan.</strong>
          <p className="muted">{error instanceof Error ? error.message : String(error)}</p>
        </div>
      </div>
    );
  }

  const { scan, issues, manualChecks } = detail;
  const groups = groupByCriterion(issues);
  const s = scan.summary;

  return (
    <div className="wrap">
      <p>
        <Link href="/">← All scans</Link>
      </p>
      <header className="issue-head">
        <div>
          <h1>{scan.scanId}</h1>
          <p className="sub">
            {scan.surface} · {new Date(scan.finishedAt).toLocaleString()} · {scan.pages.length} page
            {scan.pages.length === 1 ? '' : 's'}
          </p>
        </div>
        <a
          className="btn"
          href={`/scans/${encodeURIComponent(scan.scanId)}/report`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open full report
        </a>
      </header>

      <section className="stats" style={{ marginTop: 16 }}>
        <div className="stat">
          <div className="stat-value">{s.totalIssues}</div>
          <div className="stat-label">Total issues</div>
        </div>
        <div className="stat">
          <div className="stat-value critical">{s.byImpact.critical}</div>
          <div className="stat-label">Critical</div>
        </div>
        <div className="stat">
          <div className="stat-value serious">{s.byImpact.serious}</div>
          <div className="stat-label">Serious</div>
        </div>
        <div className="stat">
          <div className="stat-value moderate">{s.byImpact.moderate}</div>
          <div className="stat-label">Moderate</div>
        </div>
        <div className="stat">
          <div className="stat-value minor">{s.byImpact.minor}</div>
          <div className="stat-label">Minor</div>
        </div>
        <div className="stat">
          <div className="stat-value">{manualChecks.length}</div>
          <div className="stat-label">Manual checks</div>
        </div>
      </section>

      <h2>Issues by WCAG criterion</h2>
      {groups.length === 0 ? (
        <p className="card muted">
          No automatically detectable issues found. Review the manual checks below to confirm full
          WCAG 2.2 AA coverage.
        </p>
      ) : (
        groups.map((group) => (
          <section key={group.criterion}>
            <h3 style={{ marginTop: 22 }}>
              {group.criterion} {group.name}{' '}
              <span className="muted" style={{ fontWeight: 400 }}>
                · {group.count} issue{group.count === 1 ? '' : 's'} · Level{' '}
                {CRITERIA[group.criterion]?.level ?? '—'}
              </span>
            </h3>
            {group.issues.map((issue) => (
              <IssueCard key={issue.id} issue={issue} />
            ))}
          </section>
        ))
      )}

      <h2>Manual checks ({manualChecks.length})</h2>
      <p className="muted">
        These WCAG criteria need human review to complete full WCAG 2.2 AA coverage.
      </p>
      {manualChecks.map((check) => (
        <div key={check.criterion} className="manual-item">
          <strong>
            {check.criterion} {check.name}
          </strong>{' '}
          <span className="muted">Level {check.level}</span>
          <p>{check.prompt}</p>
          <ManualCheckForm scanId={scan.scanId} check={check} />
        </div>
      ))}
    </div>
  );
}
