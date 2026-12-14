// Pure board rules: picking numbers, flipping, the open limit, the cooldown,
// completing squares and finding bingo lines. No React, no storage.

import { shuffle } from './shuffle';
import type { BoardSize, Rng } from './types';

export type CellState = 'hidden' | 'open' | 'done';

export interface Cell {
  n: number;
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

export type NumberProblem = 'empty' | 'range' | 'duplicate';

/** Problem with each square's number, or null if it's fine. */
export function numberProblems(numbers: readonly (number | null)[], max: number): (NumberProblem | null)[] {
  const seen = new Map<number, number>();
  for (const n of numbers) if (n != null) seen.set(n, (seen.get(n) ?? 0) + 1);
  return numbers.map((n) => {
    if (n == null) return 'empty';
    if (!Number.isInteger(n) || n < 1 || n > max) return 'range';
    if ((seen.get(n) ?? 0) > 1) return 'duplicate';
    return null;
  });
}

export function numbersReady(numbers: readonly (number | null)[], max: number): boolean {
  return numberProblems(numbers, max).every((p) => p === null);
}

/** Fills empty squares with random unused numbers from 1..max. Filled squares stay. */
export function luckyFill(numbers: readonly (number | null)[], max: number, rng: Rng): (number | null)[] {
  const used = new Set(numbers.filter((n): n is number => n != null));
  const free = shuffle(
    Array.from({ length: max }, (_, i) => i + 1).filter((n) => !used.has(n)),
    rng,
  );
  return numbers.map((n) => (n == null ? (free.pop() ?? null) : n));
}

export function newCells(numbers: readonly number[]): Cell[] {
  return numbers.map((n) => ({ n, state: 'hidden' }));
}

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

/** Flips a hidden square. Returns null when the rules don't allow it right now. */
export function flip(
  cells: readonly Cell[],
  index: number,
  rules: Rules,
  cooldownEnd: number,
  now: number,
): { cells: Cell[]; cooldownEnd: number } | null {
  if (cells[index]?.state !== 'hidden') return null;
  if (flipStatus(cells, rules, cooldownEnd, now).kind !== 'ready') return null;
  const next = cells.slice();
  next[index] = { ...next[index], state: 'open', openedAt: now };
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
  if (cells[index]?.state !== 'open') return null;
  if (!Number.isInteger(newN) || newN < 1 || newN > max) return null;
  if (cells.some((c) => c.n === newN)) return null;
  const next = cells.slice();
  next[index] = { n: newN, state: 'open', openedAt: now };
  return next;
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
