import type { Impact, Issue, ManualCheck, ScanSummary } from './types.js';
import { criterionName } from './wcag.js';

export interface CriterionGroup {
  criterion: string;
  name: string;
  count: number;
  issues: Issue[];
}

export interface RuleGroup {
  ruleId: string;
  title: string;
  count: number;
  issues: Issue[];
}

export function groupByCriterion(issues: Issue[]): CriterionGroup[] {
  const map = new Map<string, Issue[]>();
  for (const issue of issues) {
    const keys = issue.wcag.length > 0 ? issue.wcag : ['unmapped'];
    for (const criterion of keys) {
      const list = map.get(criterion) ?? [];
      list.push(issue);
      map.set(criterion, list);
    }
  }
  return [...map.entries()]
    .map(([criterion, list]) => ({
      criterion,
      name: criterion === 'unmapped' ? 'Unmapped criteria' : criterionName(criterion),
      count: list.length,
      issues: list,
    }))
    .sort((a, b) => b.count - a.count || a.criterion.localeCompare(b.criterion));
}

export function groupByImpact(issues: Issue[]): Record<Impact, Issue[]> {
  const groups: Record<Impact, Issue[]> = {
    critical: [],
    serious: [],
    moderate: [],
    minor: [],
  };
  for (const issue of issues) groups[issue.impact].push(issue);
  return groups;
}

export function groupByPage(issues: Issue[]): Record<string, Issue[]> {
  const groups: Record<string, Issue[]> = {};
  for (const issue of issues) {
    (groups[issue.pageUrl] ??= []).push(issue);
  }
  return groups;
}

export function groupByRule(issues: Issue[]): RuleGroup[] {
  const map = new Map<string, { title: string; issues: Issue[] }>();
  for (const issue of issues) {
    const entry = map.get(issue.ruleId) ?? { title: issue.title, issues: [] };
    entry.issues.push(issue);
    map.set(issue.ruleId, entry);
  }
  return [...map.entries()]
    .map(([ruleId, { title, issues: list }]) => ({
      ruleId,
      title,
      count: list.length,
      issues: list,
    }))
    .sort((a, b) => b.count - a.count || a.ruleId.localeCompare(b.ruleId));
}

export function summarize(issues: Issue[], manualChecks: ManualCheck[] = []): ScanSummary {
  const byImpact: Record<Impact, number> = {
    critical: 0,
    serious: 0,
    moderate: 0,
    minor: 0,
  };
  const byCriterion: Record<string, number> = {};
  const byPage: Record<string, number> = {};

  for (const issue of issues) {
    byImpact[issue.impact] += 1;
    byPage[issue.pageUrl] = (byPage[issue.pageUrl] ?? 0) + 1;
    const criteria = issue.wcag.length > 0 ? issue.wcag : ['unmapped'];
    for (const criterion of criteria) {
      byCriterion[criterion] = (byCriterion[criterion] ?? 0) + 1;
    }
  }

  return {
    totalIssues: issues.length,
    byImpact,
    byCriterion,
    byPage,
    manualChecks: manualChecks.length,
  };
}
