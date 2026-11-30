import type { Rng } from './rng';

const ALPHABET = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function makeId(prefix: string, rng?: Rng, len = 10): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    const r = rng ? rng.next() : Math.random();
    out += ALPHABET[Math.floor(r * ALPHABET.length)];
  }
  return `${prefix}_${out}`;
}
