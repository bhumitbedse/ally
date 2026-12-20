import type { Issue, ManualCheck, ScanSummary } from '@ally/core';

export interface Project {
  id: string;
  name: string;
}

export interface ScanListItem {
  scanId: string;
  surface: string;
  startedAt: string;
  finishedAt: string;
  summary: ScanSummary;
}

export interface ScanDetail {
  scan: {
    scanId: string;
    projectId: string;
    surface: string;
    startedAt: string;
    finishedAt: string;
    pages: { url: string; issues: number; scannedAt: string }[];
    summary: ScanSummary;
  };
  issues: Issue[];
  manualChecks: ManualCheck[];
  history: { fingerprint: string; ruleId: string; pageUrl: string; status: string }[];
}

function config() {
  const url = (process.env.ALLY_API_URL ?? 'http://localhost:3001').replace(/\/$/, '');
  const key = process.env.ALLY_API_KEY ?? '';
  return { url, key };
}

export function hasApiKey(): boolean {
  return Boolean(process.env.ALLY_API_KEY);
}

async function apiGet<T>(path: string): Promise<T> {
  const { url, key } = config();
  const res = await fetch(`${url}${path}`, {
    headers: { 'x-api-key': key },
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Ally API request failed (${res.status}) for ${path}: ${await res.text()}`);
  }
  return (await res.json()) as T;
}

export function getProject(): Promise<Project> {
  return apiGet<Project>('/me');
}

export function getScans(projectId: string): Promise<ScanListItem[]> {
  return apiGet<ScanListItem[]>(`/projects/${encodeURIComponent(projectId)}/scans`);
}

export function getScan(scanId: string): Promise<ScanDetail> {
  return apiGet<ScanDetail>(`/scans/${encodeURIComponent(scanId)}`);
}

export async function getReportHtml(scanId: string): Promise<string> {
  const { url, key } = config();
  const res = await fetch(`${url}/scans/${encodeURIComponent(scanId)}/report`, {
    headers: { 'x-api-key': key },
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Ally API report request failed (${res.status})`);
  }
  return res.text();
}

export interface ManualCheckUpdate {
  status: ManualCheck['status'];
  notes?: string;
  reviewer?: string;
}

export async function updateManualCheck(
  scanId: string,
  criterion: string,
  input: ManualCheckUpdate,
): Promise<ManualCheck> {
  const { url, key } = config();
  const res = await fetch(
    `${url}/scans/${encodeURIComponent(scanId)}/manual-checks/${encodeURIComponent(criterion)}`,
    {
      method: 'PATCH',
      headers: { 'x-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify(input),
      cache: 'no-store',
    },
  );
  if (!res.ok) {
    throw new Error(`Ally API update failed (${res.status}): ${await res.text()}`);
  }
  return (await res.json()) as ManualCheck;
}
