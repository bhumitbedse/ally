export type WcagLevel = 'A' | 'AA' | 'AAA' | 'unknown';

export type Impact = 'critical' | 'serious' | 'moderate' | 'minor';

export type Surface = 'sdk' | 'cli' | 'extension' | 'crawler';

export type IssueStatus = 'open' | 'fixed' | 'ignored' | 'manual-required';

export interface IssueSource {
  file: string;
  line: number;
  column?: number;
}

export interface Issue {
  id: string;
  scanId: string;
  projectId?: string;
  ruleId: string;
  wcag: string[];
  level: WcagLevel;
  impact: Impact;
  title: string;
  description: string;
  helpUrl: string;
  selector: string;
  html: string;
  failureSummary: string;
  surface: Surface;
  pageUrl: string;
  fingerprint: string;
  status: IssueStatus;
  source?: IssueSource;
}

export interface ManualCheck {
  criterion: string;
  name: string;
  level: WcagLevel;
  prompt: string;
  status: 'manual-required' | 'pass' | 'fail';
  notes?: string;
  reviewer?: string;
  updatedAt?: string;
}

export interface ScanSummary {
  totalIssues: number;
  byImpact: Record<Impact, number>;
  byCriterion: Record<string, number>;
  byPage: Record<string, number>;
  manualChecks: number;
}

export interface PageResult {
  url: string;
  issues: number;
  scannedAt: string;
}

export interface ScanResult {
  scanId: string;
  projectId?: string;
  surface: Surface;
  startedAt: string;
  finishedAt: string;
  pages: PageResult[];
  issues: Issue[];
  manualChecks: ManualCheck[];
  summary: ScanSummary;
}

export interface AxeNodeLike {
  html: string;
  target: unknown;
  failureSummary?: string;
}

export interface AxeRuleLike {
  id: string;
  impact?: Impact | null;
  tags: string[];
  description: string;
  help: string;
  helpUrl: string;
  nodes: AxeNodeLike[];
}

export interface AxeResultsLike {
  violations: AxeRuleLike[];
  incomplete?: AxeRuleLike[];
  passes?: AxeRuleLike[];
  inapplicable?: AxeRuleLike[];
  url?: string;
}

export interface NormalizeContext {
  scanId: string;
  projectId?: string;
  surface: Surface;
  pageUrl: string;
  sourceForNode?: (node: AxeNodeLike) => IssueSource | undefined;
}
