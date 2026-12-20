import { lookup as dnsLookup } from 'node:dns/promises';
import { isIP } from 'node:net';

export function isBlockedIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) {
    const [a, b] = ip.split('.').map(Number) as [number, number, number, number];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (version === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('::ffff:')) return isBlockedIp(lower.slice(7));
  }
  return false;
}

export interface LookupAddress {
  address: string;
  family: number;
}

export interface UrlCheckOptions {
  allowPrivate?: boolean;
  lookup?: (hostname: string) => Promise<LookupAddress[]>;
}

export async function assertSafeUrl(input: string, opts: UrlCheckOptions = {}): Promise<URL> {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new Error(`Invalid URL: ${input}`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Only http and https URLs are allowed');
  }
  if (opts.allowPrivate) return url;

  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost')) {
    throw new Error('Blocked host: localhost');
  }
  if (isIP(host)) {
    if (isBlockedIp(host)) throw new Error(`Blocked private address: ${host}`);
    return url;
  }

  const lookup = opts.lookup ?? ((hostname: string) => dnsLookup(hostname, { all: true }));
  let records: LookupAddress[];
  try {
    records = await lookup(host);
  } catch {
    throw new Error(`Could not resolve host: ${host}`);
  }
  if (records.length === 0) throw new Error(`Could not resolve host: ${host}`);
  for (const record of records) {
    if (isBlockedIp(record.address)) {
      throw new Error(`Blocked private address: ${record.address}`);
    }
  }
  return url;
}
