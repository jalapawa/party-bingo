import { hash32, SALT } from './hash';
import { seededRng } from './random';
import { shuffle } from './shuffle';
import type { Cell } from './board';
import type { Challenge, Deck, GameConfig, ShownChallenge } from './types';

/** Type ids that are switched on in a type mask (bit i = the deck's i-th type). */
export function typesInMask(deck: Deck, mask: number): string[] {
  return deck.types.filter((_, i) => mask & (1 << i)).map((t) => t.id);
}

/** The switched-on types a player could have turned off: the always-on ones go without saying. */
export function optionalTypesInMask(deck: Deck, mask: number): string[] {
  const always = new Set(deck.types.filter((t) => t.alwaysOn).map((t) => t.id));
  return typesInMask(deck, mask).filter((id) => !always.has(id));
}

export function maskForTypes(deck: Deck, ids: readonly string[]): number {
  return deck.types.reduce((mask, t, i) => (ids.includes(t.id) ? mask | (1 << i) : mask), 0);
}

/** How many challenges a set of switched-on types gives. */
export function poolSize(deck: Deck, mask: number): number {
  const on = new Set(typesInMask(deck, mask));
  return deck.challenges.filter((c) => on.has(c.type)).length;
}

/**
 * The game's challenge list: the switched-on challenges in file order,
 * shuffled with the game's seed. Number n on a board is list[n - 1].
 * Every phone with the same game code builds exactly the same list.
 */
export function gamePool(deck: Deck, config: GameConfig): Challenge[] {
  const on = new Set(typesInMask(deck, config.typeMask));
  const included = deck.challenges.filter((c) => on.has(c.type));
  return shuffle(included, seededRng(hash32(SALT.shuffle, config.seed)));
}

/** The challenge behind a number (1-based), or undefined if out of range. */
export function challengeFor(pool: readonly Challenge[], n: number): Challenge | undefined {
  return Number.isInteger(n) && n >= 1 ? pool[n - 1] : undefined;
}

/** What a square's card shows: its number's challenge or the written one. Undefined on an unopened star square. */
export function cellChallenge(pool: readonly Challenge[], cell: Cell): ShownChallenge | undefined {
  if (cell.written) return { type: 'written', stars: 0, ...cell.written };
  return cell.n == null ? undefined : challengeFor(pool, cell.n);
}
