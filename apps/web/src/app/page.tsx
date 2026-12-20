import Link from 'next/link';
import { getProject, getScans, hasApiKey } from '@/lib/api';

export const dynamic = 'force-dynamic';

function SetupPanel({ message }: { message?: string }) {
  const curlExample = `curl -X POST http://localhost:3001/projects -H 'content-type: application/json' -d '{"name":"My site"}'`;
  const crawlExample =
    'ALLY_API_KEY=<key> corepack pnpm crawl https://example.com --api http://localhost:3001 --key <key>';
  const webExample = 'ALLY_API_KEY=<key> corepack pnpm --filter @ally/web dev';

  return (
    <div className="wrap">
      <header>
        <h1>Ally dashboard</h1>
        <p className="sub">Connect a project to view WCAG scans and guided fixes.</p>
      </header>

      {message ? (
        <div className="card">
          <strong>Could not load project data.</strong>
          <p className="muted">{message}</p>
        </div>
      ) : null}

      <div className="card setup">
        <h2>Quick setup</h2>
        <ol>
          <li>
            Start the API:
            <pre>corepack pnpm api</pre>
          </li>
          <li>
            Create a project and copy the API key it returns:
            <pre>{curlExample}</pre>
          </li>
          <li>
            Scan a site and upload the results:
            <pre>{crawlExample}</pre>
          </li>
          <li>
            Run this dashboard with the same key:
            <pre>{webExample}</pre>
          </li>
        </ol>
      </div>
    </div>
  );
}

function ImpactCounts({ summary }: { summary: Awaited<ReturnType<typeof getScans>>[number]['summary'] }) {
  return (
    <div className="meta">
      <span className="critical">{summary.byImpact.critical} critical</span>
      <span className="serious">{summary.byImpact.serious} serious</span>
      <span className="moderate">{summary.byImpact.moderate} moderate</span>
      <span className="minor">{summary.byImpact.minor} minor</span>
      <span>{summary.totalIssues} total</span>
    </div>
  );
}

export default async function HomePage() {
  if (!hasApiKey()) return <SetupPanel />;

  try {
    const project = await getProject();
    const scans = await getScans(project.id);

    return (
      <div className="wrap">
        <header>
          <h1>{project.name}</h1>
          <p className="sub">
            {project.id} · {scans.length} scan{scans.length === 1 ? '' : 's'}
          </p>
        </header>

        <h2>Scans</h2>
        {scans.length === 0 ? (
          <p className="card muted">
            No scans yet. Run <code>corepack pnpm crawl &lt;url&gt; --api ... --key ...</code> and
            the scan will appear here.
          </p>
        ) : (
          scans.map((scan) => (
            <Link key={scan.scanId} href={`/scans/${scan.scanId}`} className="card card-link">
              <div className="issue-head">
                <div>
                  <h3>{scan.scanId}</h3>
                  <div className="meta">
                    <span>{scan.surface}</span>
                    <span>{new Date(scan.finishedAt).toLocaleString()}</span>
                  </div>
                </div>
                <ImpactCounts summary={scan.summary} />
              </div>
            </Link>
          ))
        )}
      </div>
    );
  } catch (error) {
    return <SetupPanel message={error instanceof Error ? error.message : String(error)} />;
  }
}
