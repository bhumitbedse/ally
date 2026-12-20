import type { ScanResult } from '../types.js';

export function renderJsonReport(scan: ScanResult): string {
  return JSON.stringify(scan, null, 2);
}
