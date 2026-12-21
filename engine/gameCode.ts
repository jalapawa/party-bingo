// The game code, e.g. 7K2F-QX9M-4TB: 10 characters carry 50 bits of settings
// and seed, the 11th is a check character that catches typos.
//
// Bits, most significant first:
//   format 2 · deck version 6 · language 2 · board size 2 · open limit 3 ·
//   cooldown minutes 4 · challenge types 6 · skips and star squares 5 · seed 20
//
// Skips (0–5) and star squares (1–5) share one field, because 6 × 5 = 30
// combinations fit in 5 bits. Two fields of their own would need 6.

import type { BoardSize, GameConfig } from './types';

/** Crockford's base32: no I, L, O or U, so nothing is mixed up when typed. */
export const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** 0 was the 10-character code from before skips and star squares. */
const CODE_FORMAT = 1;
const DATA_CHARS = 10;
export const CODE_CHARS = DATA_CHARS + 1;
export const SEED_BITS = 20;
export const MAX_SEED = 2 ** SEED_BITS - 1;
const LANGUAGES = ['en'] as const;
const SIZES: BoardSize[] = [3, 4, 5];

// [name, bit width], in order.
const FIELDS = [
  ['format', 2],
  ['deckVersion', 6],
  ['language', 2],
  ['size', 2],
  ['openLimit', 3],
  ['cooldownMin', 4],
  ['typeMask', 6],
  ['extras', 5],
  ['seed', SEED_BITS],
] as const;

export type DecodeError = 'length' | 'characters' | 'checksum' | 'format' | 'settings';

export type DecodeResult = { ok: true; config: GameConfig; code: string } | { ok: false; error: DecodeError };

/** Multiplies by x in GF(32) (polynomial x^5 + x^2 + 1). */
const times2 = (v: number) => ((v << 1) & 32 ? ((v << 1) ^ 0b100101) : v << 1);

/**
 * Damm-style check over GF(32): step(c, v) = 2·c XOR v. Because that step is a
 * totally anti-symmetric quasigroup, any single wrong character and any two
 * swapped neighbours change the result.
 */
function checkValue(values: number[]): number {
  const interim = values.reduce((c, v) => times2(c) ^ v, 0);
  return times2(interim);
}

/** "7K2FQX9M4TB" -> "7K2F-QX9M-4TB" */
export function formatCode(raw: string): string {
  return [raw.slice(0, 4), raw.slice(4, 8), raw.slice(8)].filter(Boolean).join('-');
}

/** The 30 setting bits (everything but the seed) as one number. Used to tie PINs to one game. */
export function settingsBits(config: GameConfig): number {
  return Math.floor(packBits(config) / 2 ** SEED_BITS);
}

/** Open limit 1–5, or 0 for no limit. */
export const OPEN_LIMIT_RANGE = [0, 5] as const;
export const COOLDOWN_RANGE = [0, 15] as const;
export const SKIPS_RANGE = [0, 5] as const;
export const STAR_SQUARES_RANGE = [1, 5] as const;
const STAR_STEPS = STAR_SQUARES_RANGE[1] - STAR_SQUARES_RANGE[0] + 1;

function packBits(config: GameConfig): number {
  const values: Record<(typeof FIELDS)[number][0], number> = {
    format: CODE_FORMAT,
    deckVersion: config.deckVersion,
    language: LANGUAGES.indexOf(config.language),
    size: SIZES.indexOf(config.size),
    openLimit: config.openLimit,
    cooldownMin: config.cooldownMin,
    typeMask: config.typeMask,
    extras: config.skips * STAR_STEPS + config.starSquares - STAR_SQUARES_RANGE[0],
    seed: config.seed,
  };
  let bits = 0;
  for (const [name, width] of FIELDS) {
    const v = values[name];
    if (!Number.isInteger(v) || v < 0 || v >= 2 ** width) throw new Error(`Game code: ${name} out of range (${v})`);
    bits = bits * 2 ** width + v;
  }
  return bits;
}

export function encodeGameCode(config: GameConfig): string {
  validateConfig(config);
  let bits = packBits(config);
  const values: number[] = [];
  for (let i = 0; i < DATA_CHARS; i++) {
    values.unshift(bits % 32);
    bits = Math.floor(bits / 32);
  }
  values.push(checkValue(values));
  return formatCode(values.map((v) => ALPHABET[v]).join(''));
}

/** Upper-case, drop dashes and spaces, and read look-alikes the way Crockford intended. */
export function normalizeCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

/** Pulls the code out of whatever was scanned or pasted: a full link (#g=…), or the code itself. */
export function extractCode(input: string): string {
  const fromLink = /[#?&]g=([0-9A-Za-z-]+)/.exec(input);
  return (fromLink ? fromLink[1] : input).trim();
}

export function decodeGameCode(input: string): DecodeResult {
  const raw = normalizeCode(extractCode(input));
  if (raw.length !== CODE_CHARS) return { ok: false, error: 'length' };
  const values = [...raw].map((ch) => ALPHABET.indexOf(ch));
  if (values.some((v) => v < 0)) return { ok: false, error: 'characters' };
  const check = values.pop()!;
  if (checkValue(values) !== check) return { ok: false, error: 'checksum' };

  let bits = values.reduce((acc, v) => acc * 32 + v, 0);
  const out: Record<string, number> = {};
  for (const [name, width] of [...FIELDS].reverse()) {
    out[name] = bits % 2 ** width;
    bits = Math.floor(bits / 2 ** width);
  }
  if (out.format !== CODE_FORMAT) return { ok: false, error: 'format' };
  const language = LANGUAGES[out.language];
  const size = SIZES[out.size];
  if (!language || !size) return { ok: false, error: 'settings' };
  const config: GameConfig = {
    deckVersion: out.deckVersion,
    language,
    size,
    openLimit: out.openLimit,
    cooldownMin: out.cooldownMin,
    skips: Math.floor(out.extras / STAR_STEPS),
    starSquares: (out.extras % STAR_STEPS) + STAR_SQUARES_RANGE[0],
    typeMask: out.typeMask,
    seed: out.seed,
  };
  try {
    validateConfig(config);
  } catch {
    return { ok: false, error: 'settings' };
  }
  return { ok: true, config, code: formatCode(raw) };
}

function validateConfig(c: GameConfig) {
  if (!SIZES.includes(c.size)) throw new Error('Board size must be 3, 4 or 5');
  if (c.openLimit < OPEN_LIMIT_RANGE[0] || c.openLimit > OPEN_LIMIT_RANGE[1]) throw new Error('Open limit must be 0 (no limit) to 5');
  if (c.cooldownMin < COOLDOWN_RANGE[0] || c.cooldownMin > COOLDOWN_RANGE[1]) throw new Error('Cooldown must be 0–15');
  if (c.skips < SKIPS_RANGE[0] || c.skips > SKIPS_RANGE[1]) throw new Error('Skips must be 0–5');
  if (c.starSquares < STAR_SQUARES_RANGE[0] || c.starSquares > STAR_SQUARES_RANGE[1]) throw new Error('Star squares must be 1–5');
  if (c.typeMask <= 0 || c.typeMask >= 64) throw new Error('At least one challenge type');
  if (c.seed < 0 || c.seed > MAX_SEED) throw new Error('Seed out of range');
}

/** The link every phone camera can open. The part after # never reaches the web host. */
export function gameLink(webUrl: string, code: string): string {
  return `${webUrl.replace(/\/?$/, '/')}#g=${code}`;
}
