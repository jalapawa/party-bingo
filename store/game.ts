import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import {
  complete,
  completedLines,
  flip,
  luckyFill,
  moveStar,
  newCells,
  numbersReady,
  openStar,
  skip,
  skipsLeft,
  starsPlaced,
  swapNumber,
  type Cell,
  type SkipTo,
  type SquarePick,
} from '../engine/board';
import { gamePool, poolSize } from '../engine/deck';
import { deck } from '../content/deck';
import { encodeGameCode, MAX_SEED } from '../engine/gameCode';
import type { GameConfig, WrittenChallenge } from '../engine/types';
import { drawPin } from '../engine/witness';

export interface Game {
  code: string;
  config: GameConfig;
  /** True on the phone that created the game. */
  isHost: boolean;
  phase: 'picking' | 'playing';
  /** Numbers and stars picked so far, one per square (null = empty). */
  draft: SquarePick[];
  /** True once the popup that explains star squares was shown. */
  starInfoSeen: boolean;
  /** Locked-in board. Empty while picking. */
  cells: Cell[];
  /** Time (ms) when the next flip is allowed. */
  cooldownEnd: number;
  /** This player's witness PIN for this game. */
  pin: string;
  /** Bingo lines already celebrated (see lineKey), so each line gets its animation once. */
  celebrated: string[];
  /** Jokers spent. One is earned per completed line. */
  jokersUsed: number;
  /** Skips spent, out of config.skips. */
  skipsUsed: number;
  /** Numbers skipped or swapped away. A skip never draws them again. */
  dropped: number[];
}

interface GameState {
  game: Game | null;
  /** Creates a new game on this phone (replacing any current one) and returns its code. */
  createGame: (settings: Omit<GameConfig, 'seed' | 'deckVersion' | 'language'>) => string;
  joinGame: (code: string, config: GameConfig) => void;
  setDraft: (draft: SquarePick[]) => void;
  /** Moves a star between squares; null is the row of stars under the board (see moveStar). */
  moveStar: (from: number | null, to: number | null) => boolean;
  markStarInfoSeen: () => void;
  luckyFill: () => void;
  lockIn: () => boolean;
  flipCell: (index: number, now: number) => boolean;
  /** Opens a star square with the challenge another player wrote. */
  openStar: (index: number, written: WrittenChallenge, now: number) => boolean;
  completeCell: (index: number, witnessPin: string, now: number) => void;
  /** Spends a joker: the open square at index gets number n. */
  useJoker: (index: number, n: number, now: number) => boolean;
  /** Spends a skip: the open square at index gets another challenge. */
  skipCell: (index: number, to: SkipTo, now: number) => boolean;
  newPin: () => void;
  markCelebrated: (keys: string[]) => void;
  leaveGame: () => void;
}

const freshGame = (code: string, config: GameConfig, isHost: boolean): Game => ({
  code,
  config,
  isHost,
  phase: 'picking',
  draft: Array(config.size * config.size).fill(null),
  cells: [],
  cooldownEnd: 0,
  pin: drawPin(config, Math.random),
  celebrated: [],
  jokersUsed: 0,
  skipsUsed: 0,
  dropped: [],
  starInfoSeen: false,
});

/** The dropped numbers plus the one a square is about to lose (a written challenge has none). */
const alsoDropped = (g: Game, index: number) => {
  const n = g.cells[index].n;
  return n == null ? g.dropped : [...g.dropped, n];
};

export const useGame = create<GameState>()(
  persist(
    (set, get) => {
      const update = (patch: Partial<Game>) => {
        const g = get().game;
        if (g) set({ game: { ...g, ...patch } });
      };
      return {
        game: null,
        createGame: (s) => {
          const config: GameConfig = {
            ...s,
            deckVersion: deck.version,
            language: 'en',
            seed: Math.floor(Math.random() * (MAX_SEED + 1)),
          };
          const code = encodeGameCode(config);
          set({ game: freshGame(code, config, true) });
          return code;
        },
        joinGame: (code, config) => set({ game: freshGame(code, config, false) }),
        setDraft: (draft) => update({ draft }),
        moveStar: (from, to) => {
          const g = get().game;
          const draft = g && moveStar(g.draft, from, to, g.config.starSquares);
          if (!draft) return false;
          update({ draft });
          return true;
        },
        markStarInfoSeen: () => update({ starInfoSeen: true }),
        luckyFill: () => {
          const g = get().game;
          if (g) update({ draft: luckyFill(g.draft, poolSize(deck, g.config.typeMask), Math.random) });
        },
        lockIn: () => {
          const g = get().game;
          if (!g || !numbersReady(g.draft, poolSize(deck, g.config.typeMask))) return false;
          if (starsPlaced(g.draft) > g.config.starSquares) return false;
          update({ phase: 'playing', cells: newCells(g.draft as Exclude<SquarePick, null>[]), cooldownEnd: 0 });
          return true;
        },
        flipCell: (index, now) => {
          const g = get().game;
          if (!g) return false;
          const r = flip(g.cells, index, g.config, g.cooldownEnd, now);
          if (!r) return false;
          update(r);
          return true;
        },
        openStar: (index, written, now) => {
          const g = get().game;
          const r = g && openStar(g.cells, index, written, g.config, g.cooldownEnd, now);
          if (!r) return false;
          update(r);
          return true;
        },
        completeCell: (index, witnessPin, now) => {
          const g = get().game;
          const cells = g && complete(g.cells, index, witnessPin, now);
          // Finishing a challenge ends the cooldown, so the next square can be flipped at once.
          if (cells) update({ cells, cooldownEnd: 0 });
        },
        useJoker: (index, n, now) => {
          const g = get().game;
          if (!g || completedLines(g.cells, g.config.size).length <= g.jokersUsed) return false;
          const cells = swapNumber(g.cells, index, n, poolSize(deck, g.config.typeMask), now);
          if (!cells) return false;
          update({ cells, jokersUsed: g.jokersUsed + 1, dropped: alsoDropped(g, index) });
          return true;
        },
        skipCell: (index, to, now) => {
          const g = get().game;
          if (!g || skipsLeft(g.config.skips, g.skipsUsed) < 1) return false;
          const cells = skip(g.cells, index, to, gamePool(deck, g.config), g.dropped, now, Math.random);
          if (!cells) return false;
          update({ cells, skipsUsed: g.skipsUsed + 1, dropped: alsoDropped(g, index) });
          return true;
        },
        newPin: () => {
          const g = get().game;
          if (g) update({ pin: drawPin(g.config, Math.random, g.pin) });
        },
        markCelebrated: (keys) => {
          const g = get().game;
          if (g) update({ celebrated: [...new Set([...g.celebrated, ...keys])] });
        },
        leaveGame: () => set({ game: null }),
      };
    },
    {
      name: 'partybingo-game',
      storage: createJSONStorage(() => AsyncStorage),
      // Version 2: the PIN lock went away, lines are remembered by name, jokers arrived.
      // Version 3: challenge list v2. A game from an older list can't be rebuilt, so it is dropped.
      // Version 4: challenge list v3, dropped the same way.
      // Version 5: skips and star squares made the game code longer. Players on this version can't
      // join or confirm an older game, so it is dropped too.
      version: 5,
      migrate: (saved, version) => {
        const s = saved as { game: Game | null };
        if (version < 5) s.game = null;
        return s as unknown as GameState;
      },
      partialize: (s) => ({ game: s.game }),
    },
  ),
);

export const linesOf = (g: Game) => completedLines(g.cells, g.config.size);
