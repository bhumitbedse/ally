export type {
  AxeNodeLike,
  AxeResultsLike,
  AxeRuleLike,
  Impact,
  Issue,
  IssueSource,
  IssueStatus,
  ManualCheck,
  NormalizeContext,
  PageResult,
  ScanResult,
  ScanSummary,
  Surface,
  WcagLevel,
} from './types.ts';

export {
  CRITERIA,
  CRITERION_TAG,
  WCAG_22_AA,
  criterionName,
  criteriaFromTags,
  levelForCriteria,
} from './wcag.ts';
export type { CriterionInfo } from './wcag.ts';

export {
  createFingerprint,
  hashString,
  normalizeAxeResults,
  selectorFromTarget,
} from './normalize.ts';

export { formatSourceLocation, parseSourceLocation } from './source.ts';

export {
  groupByCriterion,
  groupByImpact,
  groupByPage,
  groupByRule,
  summarize,
} from './group.ts';
export type { CriterionGroup, RuleGroup } from './group.ts';

export { FIX_TEMPLATES, getFixTemplate } from './fixes.ts';
export type { FixTemplate } from './fixes.ts';

export { MANUAL_PROMPTS, manualChecksFor } from './manual.ts';
export type { ManualPrompt } from './manual.ts';
