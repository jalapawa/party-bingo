import type { Rng } from './types';

export const defaultRng: Rng = Math.random;

/**
 * A tiny seeded generator (mulberry32). Same seed, same sequence:
 * tests use it so a "random" shuffle gives the same result every run.
 */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
