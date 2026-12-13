import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { complete, completedLines, flip, luckyFill, newCells, numbersReady, type Cell } from '../engine/board';
import { poolSize } from '../engine/deck';
import { deck } from '../content/deck';
import { encodeGameCode, MAX_SEED } from '../engine/gameCode';
import type { GameConfig } from '../engine/types';
import { drawPin } from '../engine/witness';

export interface Game {
  code: string;
  config: GameConfig;
  /** True on the phone that created the game. */
  isHost: boolean;
  phase: 'picking' | 'playing';
  /** Numbers typed so far, one per square (null = empty). */
  draft: (number | null)[];
  /** Locked-in board. Empty while picking. */
  cells: Cell[];
  /** Time (ms) when the next flip is allowed. */
  cooldownEnd: number;
  /** This player's witness PIN for this game. */
  pin: string;
  wrongTries: number;
  lockUntil: number;
  /** How many bingo lines the player has already celebrated. */
  linesSeen: number;
}

interface GameState {
  game: Game | null;
  /** Creates a new game on this phone (replacing any current one) and returns its code. */
  createGame: (settings: Omit<GameConfig, 'seed' | 'deckVersion' | 'language'>) => string;
  joinGame: (code: string, config: GameConfig) => void;
  setDraft: (draft: (number | null)[]) => void;
  luckyFill: () => void;
  lockIn: () => boolean;
  flipCell: (index: number, now: number) => boolean;
  completeCell: (index: number, witnessPin: string, now: number) => void;
  /** Counts a wrong PIN. After 3 in a row the PIN pad locks for a minute. */
  wrongPin: (now: number) => void;
  resetTries: () => void;
  newPin: () => void;
  markLinesSeen: (n: number) => void;
  leaveGame: () => void;
}

export const WRONG_TRIES_LIMIT = 3;
export const LOCK_MS = 60_000;

const freshGame = (code: string, config: GameConfig, isHost: boolean): Game => ({
  code,
  config,
  isHost,
  phase: 'picking',
  draft: Array(config.size * config.size).fill(null),
  cells: [],
  cooldownEnd: 0,
  pin: drawPin(config, Math.random),
  wrongTries: 0,
  lockUntil: 0,
  linesSeen: 0,
});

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
        luckyFill: () => {
          const g = get().game;
          if (g) update({ draft: luckyFill(g.draft, poolSize(deck, g.config.typeMask), Math.random) });
        },
        lockIn: () => {
          const g = get().game;
          if (!g || !numbersReady(g.draft, poolSize(deck, g.config.typeMask))) return false;
          update({ phase: 'playing', cells: newCells(g.draft as number[]), cooldownEnd: 0 });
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
        completeCell: (index, witnessPin, now) => {
          const g = get().game;
          const cells = g && complete(g.cells, index, witnessPin, now);
          if (cells) update({ cells, wrongTries: 0 });
        },
        wrongPin: (now) => {
          const g = get().game;
          if (!g) return;
          const tries = g.wrongTries + 1;
          if (tries >= WRONG_TRIES_LIMIT) update({ wrongTries: 0, lockUntil: now + LOCK_MS });
          else update({ wrongTries: tries });
        },
        resetTries: () => update({ wrongTries: 0 }),
        newPin: () => {
          const g = get().game;
          if (g) update({ pin: drawPin(g.config, Math.random, g.pin) });
        },
        markLinesSeen: (linesSeen) => update({ linesSeen }),
        leaveGame: () => set({ game: null }),
      };
    },
    {
      name: 'partybingo-game',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      partialize: (s) => ({ game: s.game }),
    },
  ),
);

export const linesOf = (g: Game) => completedLines(g.cells, g.config.size);
