/** A random number source in [0, 1), like Math.random. */
export type Rng = () => number;

export interface ChallengeType {
  /** Permanent id, also its bit position in a game code (by order in the file). */
  id: string;
  label: string;
  color: string;
  /** Always part of the game: not shown as a choice on the setup screen. */
  alwaysOn?: boolean;
}

export interface Challenge {
  /** Permanent id such as c052. Never reused once a challenge is removed. */
  id: string;
  type: string;
  /** Short word shown on the flipped square (at most 11 characters). */
  keyword: string;
  /** The full challenge, shown on the card. */
  text: string;
  /** Difficulty: 1 easy, 2 medium, 3 hard. */
  stars: 1 | 2 | 3;
  needsPhone: boolean;
}

/** A challenge another player wrote during the game, for a star square or after a skip. */
export interface WrittenChallenge {
  keyword: string;
  text: string;
  /** Who wrote it, if they gave a name. */
  author?: string;
}

/** What the board and the challenge card show: a challenge from the list, or a written one (0 stars). */
export interface ShownChallenge {
  type: string;
  keyword: string;
  text: string;
  stars: 0 | 1 | 2 | 3;
  author?: string;
}

export interface Deck {
  /** Goes into every game code, so everyone in a game plays from the same list. */
  version: number;
  language: string;
  types: ChallengeType[];
  challenges: Challenge[];
}

export type BoardSize = 3 | 4 | 5;

/** Everything a game code carries. Numbers and PINs are chosen on each phone. */
export interface GameConfig {
  deckVersion: number;
  language: 'en';
  size: BoardSize;
  /** How many challenges may be open (flipped, not yet done) at once. 0 = no limit. */
  openLimit: number;
  /** Minutes to wait after a flip before the next one. 0 = no cooldown. */
  cooldownMin: number;
  /** How many open challenges a player may skip in the whole game. 0 = no skipping. */
  skips: number;
  /** How many star squares (challenges written by another player) a board may have. */
  starSquares: number;
  /** One bit per challenge type, in the order of the deck file. */
  typeMask: number;
  /** 20-bit shuffle seed. */
  seed: number;
}
