/** Small deterministic PRNG (mulberry32) for seeded simulations. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Strong random in [0,1) when available (used for box drops). */
export function secureRandom(): number {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c && c.getRandomValues) {
    const buf = new Uint32Array(1);
    c.getRandomValues(buf);
    return buf[0] / 4294967296;
  }
  return Math.random();
}

export function uid(prefix = ''): string {
  return (
    prefix +
    Math.floor(secureRandom() * 36 ** 6)
      .toString(36)
      .padStart(6, '0') +
    Date.now().toString(36).slice(-4)
  );
}

export function pick<T>(arr: T[], r: () => number = Math.random): T {
  return arr[Math.floor(r() * arr.length)];
}
