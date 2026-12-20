import type {
  AxeResultsLike,
  Impact,
  Issue,
  NormalizeContext,
  WcagLevel,
} from './types.ts';
import { criteriaFromTags, levelForCriteria } from './wcag.ts';

const VALID_IMPACTS: Impact[] = ['critical', 'serious', 'moderate', 'minor'];

export function hashString(input: string): string {
  let h = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = (1n << 64n) - 1n;
  for (let i = 0; i < input.length; i += 1) {
    h ^= BigInt(input.charCodeAt(i));
    h = (h * prime) & mask;
  }
  return h.toString(16).padStart(16, '0');
}

function flattenTarget(target: unknown): string[] {
  if (typeof target === 'string') return [target];
  if (Array.isArray(target)) return target.flatMap(flattenTarget);
  return [];
}

export function selectorFromTarget(target: unknown): string {
  return flattenTarget(target).join(' >> ').replace(/\s+/g, ' ').trim() || 'unknown';
}

export function createFingerprint(ruleId: string, selector: string, pageUrl: string): string {
  const normalized = selector.replace(/\s+/g, ' ').trim();
  return hashString(`${ruleId}|${normalized}|${pageUrl}`);
}

function levelFromTags(tags: string[]): WcagLevel {
  for (const tag of tags) {
    if (/^wcag\d*a$/.test(tag)) return 'A';
  }
  for (const tag of tags) {
    if (/^wcag\d*aa$/.test(tag)) return 'AA';
  }
  for (const tag of tags) {
    if (/^wcag\d*aaa$/.test(tag)) return 'AAA';
  }
  return 'unknown';
}

function normalizeImpact(impact: string | null | undefined): Impact {
  return VALID_IMPACTS.includes(impact as Impact) ? (impact as Impact) : 'moderate';
}

export function normalizeAxeResults(results: AxeResultsLike, ctx: NormalizeContext): Issue[] {
  const issues: Issue[] = [];
  const seen = new Map<string, number>();

  for (const rule of results.violations ?? []) {
    const wcag = criteriaFromTags(rule.tags ?? []);
    const criteriaLevel = levelForCriteria(wcag);
    const level: WcagLevel = criteriaLevel === 'unknown' ? levelFromTags(rule.tags ?? []) : criteriaLevel;
    const impact = normalizeImpact(rule.impact);

    for (const node of rule.nodes ?? []) {
      const selector = selectorFromTarget(node.target);
      const fingerprint = createFingerprint(rule.id, selector, ctx.pageUrl);
      const count = (seen.get(fingerprint) ?? 0) + 1;
      seen.set(fingerprint, count);
      const id = count === 1 ? fingerprint : `${fingerprint}-${count}`;
      const source = ctx.sourceForNode?.(node);

      issues.push({
        id,
        scanId: ctx.scanId,
        projectId: ctx.projectId,
        ruleId: rule.id,
        wcag,
        level,
        impact,
        title: rule.help || rule.id,
        description: rule.description ?? '',
        helpUrl: rule.helpUrl ?? '',
        selector,
        html: node.html ?? '',
        failureSummary: node.failureSummary ?? '',
        surface: ctx.surface,
        pageUrl: ctx.pageUrl,
        fingerprint,
        status: 'open',
        ...(source ? { source } : {}),
      });
    }
  }

  return issues;
}
