// Pure board rules: picking numbers and star squares, flipping, the open limit,
// the cooldown, completing and skipping challenges, and finding bingo lines. No React, no storage.

import { shuffle } from './shuffle';
import type { BoardSize, Challenge, Rng, WrittenChallenge } from './types';

export type CellState = 'hidden' | 'open' | 'done';

export interface Cell {
  /** The square's number. Null when its challenge is written by another player instead. */
  n: number | null;
  /** The challenge another player wrote. Missing on a star square that hasn't been opened yet. */
  written?: WrittenChallenge;
  state: CellState;
  openedAt?: number;
  doneAt?: number;
  /** The witness PIN that confirmed it (kept for later rules like "3 different players"). */
  confirmedBy?: string;
}

export interface Rules {
  /** 0 = no limit. */
  openLimit: number;
  cooldownMin: number;
}

// ---------- picking numbers ----------

/** What a player put in a square before the game: a number, a star, or nothing yet. */
export type SquarePick = number | 'star' | null;

export type NumberProblem = 'empty' | 'range' | 'duplicate';

/** Problem with each square's number, or null if it's fine. A star is always fine. */
export function numberProblems(numbers: readonly SquarePick[], max: number): (NumberProblem | null)[] {
  const seen = new Map<number, number>();
  for (const n of numbers) if (typeof n === 'number') seen.set(n, (seen.get(n) ?? 0) + 1);
  return numbers.map((n) => {
    if (n == null) return 'empty';
    if (n === 'star') return null;
    if (!Number.isInteger(n) || n < 1 || n > max) return 'range';
    if ((seen.get(n) ?? 0) > 1) return 'duplicate';
    return null;
  });
}

export function numbersReady(numbers: readonly SquarePick[], max: number): boolean {
  return numberProblems(numbers, max).every((p) => p === null);
}

/** Fills empty squares with random unused numbers from 1..max. Filled squares and stars stay. */
export function luckyFill(numbers: readonly SquarePick[], max: number, rng: Rng): SquarePick[] {
  const used = new Set<SquarePick>(numbers);
  const free = shuffle(
    Array.from({ length: max }, (_, i) => i + 1).filter((n) => !used.has(n)),
    rng,
  );
  return numbers.map((n) => (n == null ? (free.pop() ?? null) : n));
}

export const starsPlaced = (picks: readonly SquarePick[]) => picks.filter((p) => p === 'star').length;

/**
 * Puts a star on square `to`, taken from square `from` or, when that is null, from the stars
 * still left under the board. `to` null takes a star off the board. A star replaces the number
 * that was there. Returns null when nothing changes.
 */
export function moveStar(picks: readonly SquarePick[], from: number | null, to: number | null, allowed: number): SquarePick[] | null {
  if (from === to || (to != null && picks[to] === 'star')) return null;
  if (from == null ? starsPlaced(picks) >= allowed : picks[from] !== 'star') return null;
  const next = picks.slice();
  if (from != null) next[from] = null;
  if (to != null) next[to] = 'star';
  return next;
}

export function newCells(picks: readonly Exclude<SquarePick, null>[]): Cell[] {
  return picks.map((p) => ({ n: p === 'star' ? null : p, state: 'hidden' }));
}

/** A star square nobody has written a challenge for yet. */
export const isStar = (cell: Cell) => cell.n == null && !cell.written;

// ---------- flipping ----------

export const openCount = (cells: readonly Cell[]) => cells.filter((c) => c.state === 'open').length;

export type FlipStatus =
  | { kind: 'ready' }
  | { kind: 'limit' }
  | { kind: 'cooldown'; msLeft: number }
  | { kind: 'allFlipped' };

export function flipStatus(cells: readonly Cell[], rules: Rules, cooldownEnd: number, now: number): FlipStatus {
  if (!cells.some((c) => c.state === 'hidden')) return { kind: 'allFlipped' };
  if (rules.openLimit > 0 && openCount(cells) >= rules.openLimit) return { kind: 'limit' };
  if (now < cooldownEnd) return { kind: 'cooldown', msLeft: cooldownEnd - now };
  return { kind: 'ready' };
}

/** Flips a hidden number. Returns null when the rules don't allow it right now. */
export function flip(
  cells: readonly Cell[],
  index: number,
  rules: Rules,
  cooldownEnd: number,
  now: number,
): { cells: Cell[]; cooldownEnd: number } | null {
  if (!cells[index] || isStar(cells[index])) return null;
  return open(cells, index, {}, rules, cooldownEnd, now);
}

/** Opens a star square with the challenge another player just wrote. Counts as a flip. */
export function openStar(
  cells: readonly Cell[],
  index: number,
  written: WrittenChallenge,
  rules: Rules,
  cooldownEnd: number,
  now: number,
): { cells: Cell[]; cooldownEnd: number } | null {
  if (!cells[index] || !isStar(cells[index])) return null;
  return open(cells, index, { written }, rules, cooldownEnd, now);
}

function open(cells: readonly Cell[], index: number, patch: Partial<Cell>, rules: Rules, cooldownEnd: number, now: number) {
  if (cells[index].state !== 'hidden') return null;
  if (flipStatus(cells, rules, cooldownEnd, now).kind !== 'ready') return null;
  const next = cells.slice();
  next[index] = { ...next[index], ...patch, state: 'open', openedAt: now };
  // The cooldown is stored as an end time, so it keeps running while the phone is locked.
  return { cells: next, cooldownEnd: rules.cooldownMin > 0 ? now + rules.cooldownMin * 60_000 : 0 };
}

/** Marks an open square done. Frees its slot towards the open limit. */
export function complete(cells: readonly Cell[], index: number, witness: string, now: number): Cell[] | null {
  if (cells[index]?.state !== 'open') return null;
  const next = cells.slice();
  next[index] = { ...next[index], state: 'done', doneAt: now, confirmedBy: witness };
  return next;
}

// ---------- jokers ----------

/** One joker per completed line. */
export const jokersLeft = (cells: readonly Cell[], size: number, used: number) =>
  Math.max(0, completedLines(cells, size).length - used);

/**
 * Joker: an open square gets a new number (and so a new challenge). The new
 * number must be in range and not already on the board. The square stays
 * open, so it doesn't use a flip or start the cooldown.
 */
export function swapNumber(cells: readonly Cell[], index: number, newN: number, max: number, now: number): Cell[] | null {
  if (!Number.isInteger(newN) || newN < 1 || newN > max) return null;
  if (cells.some((c) => c.n === newN)) return null;
  return replaceOpen(cells, index, { n: newN }, now);
}

/** Gives an open square another challenge. It stays open, so this uses no flip and starts no cooldown. */
function replaceOpen(cells: readonly Cell[], index: number, challenge: { n: number } | WrittenChallenge, now: number): Cell[] | null {
  if (cells[index]?.state !== 'open') return null;
  const next = cells.slice();
  next[index] = { ...('n' in challenge ? challenge : { n: null, written: challenge }), state: 'open', openedAt: now };
  return next;
}

// ---------- skips ----------

export const skipsLeft = (allowed: number, used: number) => Math.max(0, allowed - used);

/**
 * Numbers a skip can draw: not on the board and not dropped earlier by this player.
 * With `stars`, only challenges of exactly that difficulty.
 */
export function drawableNumbers(cells: readonly Cell[], pool: readonly Challenge[], dropped: readonly number[], stars?: number): number[] {
  const out = new Set([...cells.map((c) => c.n), ...dropped]);
  return pool.flatMap((c, i) => (out.has(i + 1) || (stars != null && c.stars !== stars) ? [] : [i + 1]));
}

/** What a skipped challenge becomes: one level harder, any random one, or one another player wrote. */
export type SkipTo = 'harder' | 'random' | WrittenChallenge;

/** The difficulty a "harder" skip draws from, or null when the challenge can't go harder. */
export function harderStars(cell: Cell, pool: readonly Challenge[]): number | null {
  const stars = cell.n == null ? undefined : pool[cell.n - 1]?.stars;
  return stars === 1 || stars === 2 ? stars + 1 : null;
}

/** Skip: an open square gets another challenge. Returns null when that isn't possible. */
export function skip(
  cells: readonly Cell[],
  index: number,
  to: SkipTo,
  pool: readonly Challenge[],
  dropped: readonly number[],
  now: number,
  rng: Rng,
): Cell[] | null {
  if (cells[index]?.state !== 'open') return null;
  if (typeof to !== 'string') return replaceOpen(cells, index, to, now);
  const stars = to === 'harder' ? harderStars(cells[index], pool) : undefined;
  if (stars === null) return null;
  const choices = drawableNumbers(cells, pool, dropped, stars);
  if (!choices.length) return null;
  return replaceOpen(cells, index, { n: choices[Math.floor(rng() * choices.length)] }, now);
}

// ---------- bingo ----------

/** Every row, column and both diagonals, as lists of square indexes. */
export function bingoLines(size: BoardSize | number): number[][] {
  const idx = (r: number, c: number) => r * size + c;
  const range = Array.from({ length: size }, (_, i) => i);
  return [
    ...range.map((r) => range.map((c) => idx(r, c))),
    ...range.map((c) => range.map((r) => idx(r, c))),
    range.map((i) => idx(i, i)),
    range.map((i) => idx(i, size - 1 - i)),
  ];
}

export function completedLines(cells: readonly Cell[], size: number): number[][] {
  return bingoLines(size).filter((line) => line.every((i) => cells[i]?.state === 'done'));
}

/** A stable name for a line, e.g. "0-5-10-15". */
export const lineKey = (line: readonly number[]) => line.join('-');

export const isFullBoard = (cells: readonly Cell[]) => cells.length > 0 && cells.every((c) => c.state === 'done');
