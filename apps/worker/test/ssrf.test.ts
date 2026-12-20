import { describe, expect, it } from 'vitest';
import { assertSafeUrl, isBlockedIp } from '../src/ssrf.js';

describe('isBlockedIp', () => {
  it('blocks private, loopback, link-local, and reserved IPv4 ranges', () => {
    for (const ip of ['127.0.0.1', '10.0.0.5', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1']) {
      expect(isBlockedIp(ip)).toBe(true);
    }
    for (const ip of ['8.8.8.8', '93.184.216.34', '172.32.0.1', '11.0.0.1']) {
      expect(isBlockedIp(ip)).toBe(false);
    }
  });

  it('blocks IPv6 loopback, unique local, link-local, and mapped private addresses', () => {
    for (const ip of ['::1', '::', 'fc00::1', 'fd12:3456::1', 'fe80::1', '::ffff:127.0.0.1']) {
      expect(isBlockedIp(ip)).toBe(true);
    }
    expect(isBlockedIp('2606:4700:4700::1111')).toBe(false);
  });
});

describe('assertSafeUrl', () => {
  const publicLookup = async () => [{ address: '93.184.216.34', family: 4 }];
  const privateLookup = async () => [{ address: '10.0.0.9', family: 4 }];

  it('rejects unsupported schemes and local hosts', async () => {
    await expect(assertSafeUrl('ftp://example.com')).rejects.toThrow(/http/);
    await expect(assertSafeUrl('not a url')).rejects.toThrow(/Invalid URL/);
    await expect(assertSafeUrl('http://localhost:3000')).rejects.toThrow(/localhost/);
    await expect(assertSafeUrl('http://127.0.0.1')).rejects.toThrow(/Blocked private/);
    await expect(assertSafeUrl('http://[::1]/')).rejects.toThrow(/Blocked private/);
  });

  it('rejects hostnames resolving to private addresses and allows public ones', async () => {
    await expect(
      assertSafeUrl('https://internal.example', { lookup: privateLookup }),
    ).rejects.toThrow(/Blocked private/);
    const ok = await assertSafeUrl('https://example.com', { lookup: publicLookup });
    expect(ok.href).toBe('https://example.com/');
  });

  it('can allow private addresses for local development', async () => {
    const url = await assertSafeUrl('http://127.0.0.1:8080/', { allowPrivate: true });
    expect(url.href).toBe('http://127.0.0.1:8080/');
  });
});
