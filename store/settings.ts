import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { deck } from '../content/deck';
import type { BoardSize } from '../engine/types';

/** App settings plus the last setup choices, so the next game starts from them. */
interface SettingsState {
  sound: boolean;
  /** Challenge types switched off on the setup screen. */
  typesOff: string[];
  size: BoardSize;
  openLimit: number;
  cooldownMin: number;
  skips: number;
  starSquares: number;
  setSound: (on: boolean) => void;
  toggleType: (id: string) => void;
  setSize: (size: BoardSize) => void;
  setOpenLimit: (n: number) => void;
  setCooldownMin: (n: number) => void;
  setSkips: (n: number) => void;
  setStarSquares: (n: number) => void;
}

// `persist` saves to AsyncStorage (the browser's localStorage on the web) on every change.
export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      sound: true,
      typesOff: [],
      size: 4,
      openLimit: 3,
      cooldownMin: 5,
      skips: 3,
      starSquares: 1,
      setSound: (sound) => set({ sound }),
      toggleType: (id) => set((s) => ({ typesOff: s.typesOff.includes(id) ? s.typesOff.filter((t) => t !== id) : [...s.typesOff, id] })),
      setSize: (size) => set({ size }),
      setOpenLimit: (openLimit) => set({ openLimit }),
      setCooldownMin: (cooldownMin) => set({ cooldownMin }),
      setSkips: (skips) => set({ skips }),
      setStarSquares: (starSquares) => set({ starSquares }),
    }),
    {
      name: 'partybingo-settings',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      partialize: (s) => ({
        sound: s.sound,
        typesOff: s.typesOff,
        size: s.size,
        openLimit: s.openLimit,
        cooldownMin: s.cooldownMin,
        skips: s.skips,
        starSquares: s.starSquares,
      }),
    },
  ),
);

/** Types in play: the always-on ones, plus every optional one not switched off. */
export const typesOn = (typesOff: readonly string[]) => deck.types.filter((t) => t.alwaysOn || !typesOff.includes(t.id)).map((t) => t.id);
