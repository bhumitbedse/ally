import { getFixTemplate, groupByCriterion, type AxeResultsLike, type Issue, type ScanResult } from '@ally/core';
import { runAxeInPage, type PageScanResult } from './injected.ts';
import { buildScanResult } from './payload.ts';

interface Settings {
  apiUrl: string;
  ingestKey: string;
}

const DEFAULT_API = 'http://localhost:3001';
const MAX_VISIBLE_ISSUES = 50;

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing #${id}`);
  return element as T;
}

function textElement(tag: string, value: string, className?: string): HTMLElement {
  const element = document.createElement(tag);
  element.textContent = value;
  if (className) element.className = className;
  return element;
}

function newScanId(): string {
  return `ext-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatSource(issue: Issue): string {
  if (!issue.source) return '';
  return `${issue.source.file}:${issue.source.line}${issue.source.column ? `:${issue.source.column}` : ''}`;
}

function issueCard(issue: Issue): HTMLElement {
  const card = document.createElement('article');
  card.className = 'issue';
  card.append(textElement('h3', issue.title));
  card.append(
    textElement(
      'p',
      `${issue.impact} · WCAG ${issue.wcag.join(', ') || 'unmapped'} · ${issue.ruleId}`,
      'meta',
    ),
  );
  card.append(textElement('code', issue.selector));
  if (issue.source) card.append(textElement('p', `Source: ${formatSource(issue)}`, 'source'));
  const fix = getFixTemplate(issue.ruleId);
  if (fix) {
    card.append(textElement('p', fix.explanation, 'muted'));
    const pre = document.createElement('pre');
    pre.textContent = fix.codeAfter;
    card.append(pre);
  }
  return card;
}

function renderScan(scan: ScanResult, summaryEl: HTMLElement, issuesEl: HTMLElement): void {
  const s = scan.summary;
  summaryEl.replaceChildren(
    textElement(
      'p',
      `${s.totalIssues} issue${s.totalIssues === 1 ? '' : 's'} · ${s.byImpact.critical} critical · ${s.byImpact.serious} serious · ${scan.manualChecks.length} manual checks`,
      'summary',
    ),
  );

  issuesEl.replaceChildren();
  let remaining = MAX_VISIBLE_ISSUES;
  for (const group of groupByCriterion(scan.issues)) {
    if (remaining <= 0) break;
    const section = document.createElement('section');
    section.append(textElement('h2', `${group.criterion} ${group.name} (${group.count})`));
    for (const issue of group.issues) {
      if (remaining <= 0) break;
      section.append(issueCard(issue));
      remaining -= 1;
    }
    issuesEl.append(section);
  }
  if (scan.issues.length > MAX_VISIBLE_ISSUES) {
    issuesEl.append(
      textElement(
        'p',
        `Showing ${MAX_VISIBLE_ISSUES} of ${scan.issues.length} issues. Upload to view the full report.`,
        'muted',
      ),
    );
  }
  if (scan.issues.length === 0) {
    issuesEl.append(
      textElement(
        'p',
        'No automatically detectable issues. Review the manual checks in the full report.',
        'muted',
      ),
    );
  }
}

async function loadSettings(): Promise<Settings> {
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    const stored = await chrome.storage.local.get(['apiUrl', 'ingestKey']);
    return {
      apiUrl: stored.apiUrl || DEFAULT_API,
      ingestKey: stored.ingestKey || '',
    };
  }
  return { apiUrl: DEFAULT_API, ingestKey: '' };
}

async function saveSettings(settings: Settings): Promise<void> {
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    await chrome.storage.local.set({
      apiUrl: settings.apiUrl,
      ingestKey: settings.ingestKey,
    });
  }
}

async function init(): Promise<void> {
  const apiInput = byId<HTMLInputElement>('apiUrl');
  const keyInput = byId<HTMLInputElement>('ingestKey');
  const scanButton = byId<HTMLButtonElement>('scan');
  const uploadButton = byId<HTMLButtonElement>('upload');
  const statusEl = byId<HTMLParagraphElement>('status');
  const summaryEl = byId<HTMLDivElement>('summary');
  const issuesEl = byId<HTMLDivElement>('issues');

  let settings = await loadSettings();
  let currentScan: ScanResult | undefined;
  apiInput.value = settings.apiUrl;
  keyInput.value = settings.ingestKey;

  const updateUploadButton = () => {
    uploadButton.hidden = !currentScan || !settings.apiUrl || !settings.ingestKey;
  };
  const persist = async () => {
    settings = {
      apiUrl: apiInput.value.trim() || DEFAULT_API,
      ingestKey: keyInput.value.trim(),
    };
    await saveSettings(settings);
    updateUploadButton();
  };
  apiInput.addEventListener('change', () => void persist());
  keyInput.addEventListener('change', () => void persist());

  scanButton.addEventListener('click', async () => {
    scanButton.disabled = true;
    uploadButton.hidden = true;
    statusEl.textContent = 'Scanning…';
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) throw new Error('No active tab');
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['axe.min.js'] });
      const [execution] = await chrome.scripting.executeScript<PageScanResult>({
        target: { tabId: tab.id },
        func: runAxeInPage,
      });
      const page = execution?.result;
      if (!page) throw new Error('Page scan returned no result');

      currentScan = buildScanResult(page.results as unknown as AxeResultsLike, {
        scanId: newScanId(),
        pageUrl: page.url,
        surface: 'extension',
        sources: page.sources,
      });
      renderScan(currentScan, summaryEl, issuesEl);
      statusEl.textContent = `Scanned ${page.url}`;
      updateUploadButton();
    } catch (error) {
      statusEl.textContent = `Scan failed: ${error instanceof Error ? error.message : String(error)}`;
    } finally {
      scanButton.disabled = false;
    }
  });

  uploadButton.addEventListener('click', async () => {
    if (!currentScan) return;
    uploadButton.disabled = true;
    statusEl.textContent = 'Uploading…';
    try {
      const res = await fetch(`${settings.apiUrl.replace(/\/$/, '')}/scans`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': settings.ingestKey },
        body: JSON.stringify(currentScan),
      });
      if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
      statusEl.textContent = `Uploaded scan ${currentScan.scanId}`;
    } catch (error) {
      statusEl.textContent = `Upload failed: ${error instanceof Error ? error.message : String(error)}`;
    } finally {
      uploadButton.disabled = false;
    }
  });
}

void init();
