import type { ScanResult } from '../types.ts';

export function renderJsonReport(scan: ScanResult): string {
  return JSON.stringify(scan, null, 2);
}
