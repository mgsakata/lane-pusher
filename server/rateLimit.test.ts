import express from 'express';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import { clientKey, networkOf, TRUSTED_PROXIES } from './clientIp';
import { rateLimit, trackedBuckets } from './rateLimit';

let server: Server | undefined;
afterEach(() => {
  server?.close();
  server = undefined;
});

/** The key a request gets; the test itself plays the proxy, over loopback. */
async function keyFor(
  headers: Record<string, string>,
  { trusted = TRUSTED_PROXIES, railway = false } = {},
): Promise<string> {
  const app = express();
  app.set('trust proxy', trusted);
  app.get('/', (req, res) => void res.send(clientKey(req, railway)));
  const listening = app.listen(0, '127.0.0.1');
  server = listening;
  await new Promise((resolve) => listening.once('listening', resolve));
  const { port } = listening.address() as AddressInfo;
  return (await fetch(`http://127.0.0.1:${port}/`, { headers })).text();
}

describe('clientKey', () => {
  it('tells players behind a local proxy apart', async () => {
    expect(await keyFor({ 'x-forwarded-for': '203.0.113.1' })).toBe('203.0.113.1');
  });

  it('ignores addresses a player put ahead of the one the proxy added', async () => {
    const headers = { 'x-forwarded-for': '1.2.3.4, 203.0.113.1' };
    expect(await keyFor(headers)).toBe('203.0.113.1');
  });

  it('ignores forwarded headers from a peer that is not a trusted proxy', async () => {
    const headers = { 'x-forwarded-for': '1.2.3.4', 'x-real-ip': '1.2.3.4' };
    expect(await keyFor(headers, { trusted: ['10.0.0.0/8'] })).toBe('127.0.0.1');
  });

  it('believes X-Real-IP only on Railway', async () => {
    const headers = { 'x-real-ip': '203.0.113.9', 'x-forwarded-for': '203.0.113.1' };
    expect(await keyFor(headers, { railway: true })).toBe('203.0.113.9');
    expect(await keyFor(headers)).toBe('203.0.113.1');
  });

  it('falls back to the peer when the forwarded value is not an address', async () => {
    expect(await keyFor({ 'x-forwarded-for': 'nonsense' })).toBe('127.0.0.1');
  });
});

describe('networkOf', () => {
  it('groups an IPv6 /64 but keeps different ones apart', () => {
    expect(networkOf('2001:db8:0:1::5')).toBe('2001:db8:0:1::/64');
    expect(networkOf('2001:DB8:0:1:a:b:c:d')).toBe('2001:db8:0:1::/64');
    expect(networkOf('2001:db8:0:2::5')).toBe('2001:db8:0:2::/64');
    expect(networkOf('::1')).toBe('0:0:0:0::/64');
  });

  it('keeps IPv4 whole, including when written as IPv6', () => {
    expect(networkOf('203.0.113.1')).toBe('203.0.113.1');
    expect(networkOf('::ffff:203.0.113.1')).toBe('203.0.113.1');
  });
});

describe('rateLimit', () => {
  it('limits each bucket on its own and recovers after a minute', () => {
    const t = 1_000_000;
    expect([1, 2, 3].map(() => rateLimit('a', 2, t))).toEqual([true, true, false]);
    expect(rateLimit('b', 2, t)).toBe(true);
    expect(rateLimit('a', 2, t + 60_000)).toBe(true);
  });

  it('forgets idle buckets', () => {
    const t = 2_000_000;
    for (let i = 0; i < 100; i += 1) rateLimit(`idle-${i}`, 2, t);
    rateLimit('later', 2, t + 60_000);
    expect(trackedBuckets()).toBe(1);
  });
});
