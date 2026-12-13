// Confirming a challenge without a server.
//
// PIN: a 4-digit PIN is valid for a game when hash(game, PIN) is divisible by
// 50, so about 200 of the 10,000 PINs work per game, scattered at random.
// Every phone draws its own PIN until it finds a valid one, so players can
// join at any time without syncing. A random guess passes 1 time in 50.
//
// QR: the witness's phone shows PIN + the current 30-second slot + a check
// value. The scanning phone accepts it for about 90 seconds, so a photo of
// someone's QR soon stops working.

import { settingsBits } from './gameCode';
import { hash32, SALT } from './hash';
import type { GameConfig, Rng } from './types';

export const PIN_DIVISOR = 50;
export const QR_SLOT_MS = 30_000;
/** A QR is accepted during its own slot and the two after it (60–90 s). */
const QR_SLOTS_ACCEPTED = 2;
const QR_PREFIX = 'PBW1';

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

export const qrSlot = (now: number) => Math.floor(now / QR_SLOT_MS);

function qrCheck(config: GameConfig, pin: string, slot: number): string {
  return (hash32(SALT.witnessQr, ...gameKey(config), Number(pin), slot) % 36 ** 3).toString(36).padStart(3, '0');
}

/** What the witness's QR encodes right now. */
export function witnessQrPayload(config: GameConfig, pin: string, now: number): string {
  const slot = qrSlot(now);
  return [QR_PREFIX, pin, slot.toString(36), qrCheck(config, pin, slot)].join('.');
}

/** Milliseconds until the witness QR changes. */
export const msUntilNextQr = (now: number) => QR_SLOT_MS - (now % QR_SLOT_MS);

export type QrCheck = { ok: true; pin: string } | { ok: false; reason: 'notWitness' | 'otherGame' | 'expired' | 'own' };

/** Checks a scanned witness QR on the player's phone. */
export function checkWitnessQr(config: GameConfig, payload: string, ownPin: string, now: number): QrCheck {
  const parts = payload.trim().split('.');
  if (parts.length !== 4 || parts[0] !== QR_PREFIX || !/^\d{4}$/.test(parts[1])) return { ok: false, reason: 'notWitness' };
  const [, pin, slotText, check] = parts;
  const slot = parseInt(slotText, 36);
  if (!Number.isFinite(slot) || qrCheck(config, pin, slot) !== check || !isValidPin(config, pin)) {
    return { ok: false, reason: 'otherGame' };
  }
  const current = qrSlot(now);
  // One slot of slack ahead covers phones whose clocks run a little apart.
  if (slot < current - QR_SLOTS_ACCEPTED || slot > current + 1) return { ok: false, reason: 'expired' };
  if (pin === ownPin) return { ok: false, reason: 'own' };
  return { ok: true, pin };
}
