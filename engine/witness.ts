// Confirming a challenge without a server.
//
// PIN: a 4-digit PIN is valid for a game when hash(game, PIN) is divisible by
// 50, so about 200 of the 10,000 PINs work per game, scattered at random.
// Every phone draws its own PIN until it finds a valid one, so players can
// join at any time without syncing. A random guess passes 1 time in 50.
//
// QR: the witness's My PIN screen also shows a QR of their PIN plus a check
// value, so the player can scan it instead of having the PIN typed in.

import { settingsBits } from './gameCode';
import { hash32, SALT } from './hash';
import type { GameConfig, Rng } from './types';

export const PIN_DIVISOR = 50;
const QR_PREFIX = 'PBW2';

const gameKey = (config: GameConfig) => [config.seed, settingsBits(config)] as const;

export function isValidPin(config: GameConfig, pin: string): boolean {
  if (!/^\d{4}$/.test(pin)) return false;
  return hash32(SALT.pin, ...gameKey(config), Number(pin)) % PIN_DIVISOR === 0;
}

/** Draws random 4-digit PINs until one is valid for this game (about 50 tries on average). */
export function drawPin(config: GameConfig, rng: Rng, avoid?: string): string {
  for (let i = 0; i < 100_000; i++) {
    const pin = String(Math.floor(rng() * 10_000)).padStart(4, '0');
    if (pin !== avoid && isValidPin(config, pin)) return pin;
  }
  throw new Error('No valid PIN found');
}

export type WitnessCheck = 'ok' | 'own' | 'invalid';

/** Checks a PIN a witness typed on the player's phone. */
export function checkWitnessPin(config: GameConfig, pin: string, ownPin: string): WitnessCheck {
  if (pin === ownPin) return 'own';
  return isValidPin(config, pin) ? 'ok' : 'invalid';
}

function qrCheck(config: GameConfig, pin: string): string {
  return (hash32(SALT.witnessQr, ...gameKey(config), Number(pin)) % 36 ** 3).toString(36).padStart(3, '0');
}

/** What the witness's QR encodes. It stays the same as long as their PIN does. */
export function witnessQrPayload(config: GameConfig, pin: string): string {
  return [QR_PREFIX, pin, qrCheck(config, pin)].join('.');
}

export type QrCheck = { ok: true; pin: string } | { ok: false; reason: 'notWitness' | 'otherGame' | 'own' };

/** Checks a scanned witness QR on the player's phone. */
export function checkWitnessQr(config: GameConfig, payload: string, ownPin: string): QrCheck {
  const parts = payload.trim().split('.');
  if (parts.length !== 3 || parts[0] !== QR_PREFIX || !/^\d{4}$/.test(parts[1])) return { ok: false, reason: 'notWitness' };
  const [, pin, check] = parts;
  if (!isValidPin(config, pin) || qrCheck(config, pin) !== check) return { ok: false, reason: 'otherGame' };
  if (pin === ownPin) return { ok: false, reason: 'own' };
  return { ok: true, pin };
}
