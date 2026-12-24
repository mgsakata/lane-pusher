import { isIP, isIPv4 } from 'node:net';
import type { Request } from 'express';

/**
 * Peers whose X-Forwarded-For we believe: a reverse proxy on this machine or a
 * private (e.g. Docker) network. Going by the peer's address, rather than
 * trusting everyone, means a player who reaches the server directly can't
 * invent an address to dodge the rate limit.
 */
export const TRUSTED_PROXIES = ['loopback', 'linklocal', 'uniquelocal'];

/**
 * Railway's edge isn't on a private range, and it may add a CDN hop to
 * X-Forwarded-For. It does overwrite X-Real-IP on every request, and nothing
 * can reach the app around it. Anywhere else that header is player-controlled.
 */
const onRailway = Boolean(process.env.RAILWAY_ENVIRONMENT_NAME);

/** The key to rate-limit a request by: one per player's connection. */
export function clientKey(req: Request, trustRealIp = onRailway): string {
  const realIp = trustRealIp ? req.get('x-real-ip')?.trim() : undefined;
  const candidates = [realIp, req.ip, req.socket.remoteAddress];
  const ip = candidates.find((c) => c && isIP(c));
  return ip ? networkOf(ip) : 'unknown';
}

/**
 * Home IPv6 connections are handed at least a /64, so one player can rotate
 * through endless addresses. Count the whole /64 as one player.
 */
export function networkOf(ip: string): string {
  const mapped = ip.replace(/^::ffff:/i, '');
  if (isIPv4(mapped)) return mapped;

  // URL parsing gives the canonical spelling, with any dotted tail as hex.
  const canonical = new URL(`http://[${ip.split('%')[0]}]`).hostname.slice(1, -1);
  const [head, tail] = canonical.split('::');
  const groups = head ? head.split(':') : [];
  if (tail !== undefined) {
    const end = tail ? tail.split(':') : [];
    while (groups.length + end.length < 8) groups.push('0');
    groups.push(...end);
  }
  return `${groups.slice(0, 4).join(':')}::/64`;
}
