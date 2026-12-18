import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { complete, completedLines, flip, lineKey, luckyFill, newCells, numbersReady, swapNumber, type Cell } from '../engine/board';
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
  /** Bingo lines already celebrated (see lineKey), so each line gets its animation once. */
  celebrated: string[];
  /** Jokers spent. One is earned per completed line. */
  jokersUsed: number;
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
  /** Spends a joker: the open square at index gets number n. */
  useJoker: (index: number, n: number, now: number) => boolean;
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
          // Finishing a challenge ends the cooldown, so the next square can be flipped at once.
          if (cells) update({ cells, cooldownEnd: 0 });
        },
        useJoker: (index, n, now) => {
          const g = get().game;
          if (!g || completedLines(g.cells, g.config.size).length <= g.jokersUsed) return false;
          const cells = swapNumber(g.cells, index, n, poolSize(deck, g.config.typeMask), now);
          if (!cells) return false;
          update({ cells, jokersUsed: g.jokersUsed + 1 });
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
      version: 4,
      migrate: (saved, version) => {
        const s = saved as { game: (Game & { linesSeen?: number; wrongTries?: number; lockUntil?: number }) | null };
        if (version < 2 && s.game) {
          const { linesSeen: _l, wrongTries: _w, lockUntil: _u, ...game } = s.game;
          s.game = {
            ...game,
            celebrated: completedLines(game.cells, game.config.size).map(lineKey),
            jokersUsed: 0,
          };
        }
        if (version < 4 && s.game && s.game.config.deckVersion !== deck.version) s.game = null;
        return s as unknown as GameState;
      },
      partialize: (s) => ({ game: s.game }),
    },
  ),
);

export const linesOf = (g: Game) => completedLines(g.cells, g.config.size);
