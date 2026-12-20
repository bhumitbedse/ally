import axe from 'axe-core';
import {
  manualChecksFor,
  normalizeAxeResults,
  parseSourceLocation,
  summarize,
  type AxeNodeLike,
  type AxeResultsLike,
  type IssueSource,
  type ScanResult,
  type Surface,
} from '@ally/core';

export interface ScanPageOptions {
  apiUrl?: string;
  ingestKey?: string;
  scanId?: string;
  pageUrl?: string;
  surface?: Surface;
  doc?: Document;
}

export interface AllyConfig {
  ingestKey: string;
  apiUrl?: string;
  autoScan?: boolean;
  onResult?: (scan: ScanResult) => void;
  onError?: (error: unknown) => void;
}

export interface AllyHandle {
  scan: (options?: Omit<ScanPageOptions, 'ingestKey' | 'apiUrl'>) => Promise<ScanResult>;
}

function sourceForNode(doc: Document, node: AxeNodeLike): IssueSource | undefined {
  const target = node.target;
  const first = Array.isArray(target) ? (Array.isArray(target[0]) ? target[0][0] : target[0]) : target;
  if (typeof first !== 'string') return undefined;
  try {
    const element = doc.querySelector(first);
    const raw = element?.closest('[data-ally-source]')?.getAttribute('data-ally-source');
    return raw ? parseSourceLocation(raw) : undefined;
  } catch {
    return undefined;
  }
}

function newScanId(): string {
  return `sdk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function scanPage(options: ScanPageOptions = {}): Promise<ScanResult> {
  const doc = options.doc ?? document;
  const pageUrl = options.pageUrl ?? (typeof location !== 'undefined' ? location.href : 'about:blank');
  const scanId = options.scanId ?? newScanId();
  const surface = options.surface ?? 'sdk';
  const startedAt = new Date().toISOString();

  const raw = (await axe.run(doc, { resultTypes: ['violations'] })) as unknown as AxeResultsLike;
  const issues = normalizeAxeResults(raw, {
    scanId,
    surface,
    pageUrl,
    sourceForNode: (node) => sourceForNode(doc, node),
  });
  const manualChecks = manualChecksFor(issues);
  const finishedAt = new Date().toISOString();
  const scan: ScanResult = {
    scanId,
    surface,
    startedAt,
    finishedAt,
    pages: [{ url: pageUrl, issues: issues.length, scannedAt: finishedAt }],
    issues,
    manualChecks,
    summary: summarize(issues, manualChecks),
  };

  if (options.apiUrl && options.ingestKey) {
    const url = `${options.apiUrl.replace(/\/$/, '')}/scans`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': options.ingestKey },
      body: JSON.stringify(scan),
    });
    if (!res.ok) {
      throw new Error(`Ally upload failed (${res.status}): ${await res.text()}`);
    }
  }

  return scan;
}

export function initAlly(config: AllyConfig): AllyHandle {
  const run = (options: Omit<ScanPageOptions, 'ingestKey' | 'apiUrl'> = {}) =>
    scanPage({ ...options, ingestKey: config.ingestKey, apiUrl: config.apiUrl });

  const trigger = async () => {
    try {
      const scan = await run();
      config.onResult?.(scan);
    } catch (error) {
      config.onError?.(error);
    }
  };

  if (config.autoScan !== false && typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => void trigger(), { once: true });
    } else {
      void trigger();
    }
  }

  return { scan: run };
}
