import type { ChallengeType, Deck, ShownChallenge } from '../engine/types';
import { colors } from '../theme';
import en from './challenges.v3.en.json';

/** The challenge list this build plays. Its version goes into every game code. */
export const deck: Deck = en as Deck;

/** Challenges written by another player. Not in the challenge list, so not part of any game code. */
const written: ChallengeType = { id: 'written', label: 'Written for you', color: colors.gold };

export const typeById: Record<string, ChallengeType> = Object.fromEntries([...deck.types, written].map((t) => [t.id, t]));

/** The tag on a challenge card: its type, or who wrote it. */
export const tagFor = (c: ShownChallenge) => (c.author ? `Written by ${c.author}` : typeById[c.type]?.label);
