import type { Impact, ScanResult } from '../types.ts';

function sarifLevel(impact: Impact): 'error' | 'warning' | 'note' {
  if (impact === 'critical' || impact === 'serious') return 'error';
  if (impact === 'moderate') return 'warning';
  return 'note';
}

export function renderSarifReport(scan: ScanResult): string {
  const rules: Record<string, unknown>[] = [];
  const ruleIndex = new Map<string, number>();

  for (const issue of scan.issues) {
    if (ruleIndex.has(issue.ruleId)) continue;
    ruleIndex.set(issue.ruleId, rules.length);
    rules.push({
      id: issue.ruleId,
      name: issue.title,
      shortDescription: { text: issue.title },
      fullDescription: { text: issue.description || issue.title },
      ...(issue.helpUrl ? { helpUri: issue.helpUrl } : {}),
      help: { text: issue.failureSummary || issue.title },
      properties: {
        tags: ['accessibility', 'wcag2aa', ...issue.wcag.map((c) => `wcag${c.replaceAll('.', '')}`)],
      },
    });
  }

  const results = scan.issues.map((issue) => ({
    ruleId: issue.ruleId,
    ruleIndex: ruleIndex.get(issue.ruleId),
    level: sarifLevel(issue.impact),
    message: { text: `${issue.title}: ${issue.failureSummary || issue.description}` },
    locations: [
      {
        physicalLocation: {
          artifactLocation: { uri: issue.pageUrl },
          region: { snippet: { text: issue.html } },
        },
      },
    ],
    partialFingerprints: { allyFingerprint: issue.fingerprint },
    properties: {
      issueId: issue.id,
      impact: issue.impact,
      wcag: issue.wcag,
      selector: issue.selector,
      ...(issue.source ? { source: issue.source } : {}),
    },
  }));

  const log = {
    version: '2.1.0',
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    runs: [
      {
        tool: {
          driver: {
            name: 'Ally',
            version: '0.1.0',
            rules,
          },
        },
        results,
      },
    ],
  };

  return `${JSON.stringify(log, null, 2)}\n`;
}
