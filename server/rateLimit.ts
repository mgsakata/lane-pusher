const WINDOW_MS = 60_000;

const hits = new Map<string, number[]>();
let lastSweep = 0;

/** Records a hit and returns whether `bucket` is within `max` per minute. */
export function rateLimit(bucket: string, max: number, now = Date.now()): boolean {
  // Buckets are per player, so forget idle ones or the map grows forever.
  if (now - lastSweep >= WINDOW_MS) {
    lastSweep = now;
    for (const [key, times] of hits) {
      if (now - times[times.length - 1] >= WINDOW_MS) hits.delete(key);
    }
  }

  const recent = (hits.get(bucket) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(bucket, recent);
  return recent.length <= max;
}

/** How many buckets are being tracked. */
export function trackedBuckets(): number {
  return hits.size;
}
