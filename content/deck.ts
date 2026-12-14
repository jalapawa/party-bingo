import type { ChallengeType, Deck } from '../engine/types';
import en from './challenges.v1.en.json';

/** The challenge list this build plays. Its version goes into every game code. */
export const deck: Deck = en as Deck;

export const typeById: Record<string, ChallengeType> = Object.fromEntries(deck.types.map((t) => [t.id, t]));
