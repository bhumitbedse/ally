import {
  manualChecksFor,
  normalizeAxeResults,
  parseSourceLocation,
  selectorFromTarget,
  summarize,
  type AxeResultsLike,
  type ScanResult,
  type Surface,
} from '@ally/core';

export interface BuildScanOptions {
  scanId: string;
  pageUrl: string;
  surface?: Surface;
  sources?: Record<string, string>;
}

export function buildScanResult(raw: AxeResultsLike, options: BuildScanOptions): ScanResult {
  const surface = options.surface ?? 'extension';
  const sources = options.sources ?? {};
  const startedAt = new Date().toISOString();
  const issues = normalizeAxeResults(raw, {
    scanId: options.scanId,
    surface,
    pageUrl: options.pageUrl,
    sourceForNode: (node) => {
      const rawSource = sources[selectorFromTarget(node.target)];
      return rawSource ? parseSourceLocation(rawSource) : undefined;
    },
  });
  const manualChecks = manualChecksFor(issues);
  const finishedAt = new Date().toISOString();

  return {
    scanId: options.scanId,
    surface,
    startedAt,
    finishedAt,
    pages: [{ url: options.pageUrl, issues: issues.length, scannedAt: finishedAt }],
    issues,
    manualChecks,
    summary: summarize(issues, manualChecks),
  };
}
