export type RngFn = () => number;

/**
 * Deterministic 32-bit FNV-1a hash from an arbitrary route seed string.
 */
export function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministic mulberry32 PRNG returning floats in [0, 1).
 */
export function createRng(seedInput: string | number): RngFn {
  let a = typeof seedInput === 'number' ? seedInput >>> 0 : hashSeed(seedInput);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickOne<T>(items: readonly T[], rng: RngFn): T {
  if (items.length === 0) {
    throw new Error('Cannot pick from an empty array');
  }
  const idx = Math.floor(rng() * items.length);
  const picked = items[idx];
  if (picked === undefined) {
    throw new Error('PRNG index out of bounds');
  }
  return picked;
}

export function shuffleCopy<T>(items: readonly T[], rng: RngFn): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    const swap = copy[j];
    if (tmp !== undefined && swap !== undefined) {
      copy[i] = swap;
      copy[j] = tmp;
    }
  }
  return copy;
}
