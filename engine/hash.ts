/**
 * A small 32-bit hash of a few whole numbers (FNV-1a over their bytes, then
 * murmur3's final mix so every input bit moves every output bit). Not
 * cryptographic: it only has to scatter results so a party guest can't spot
 * a pattern.
 */
export function hash32(...parts: number[]): number {
  let h = 0x811c9dc5;
  for (const part of parts) {
    // Split into two 32-bit halves so numbers up to 2^53 hash fully.
    const hi = Math.floor(part / 0x100000000) >>> 0;
    for (let v of [part >>> 0, hi]) {
      for (let i = 0; i < 4; i++) {
        h ^= v & 0xff;
        h = Math.imul(h, 0x01000193);
        v >>>= 8;
      }
    }
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Salts keep the different uses of the seed independent of each other. */
export const SALT = {
  shuffle: 0x5348_5546,
  pin: 0x5049_4e21,
  witnessQr: 0x5752_5121,
} as const;
