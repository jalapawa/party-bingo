// Design tokens, taken from RankIt so both games look like one family.
// Screens say "pink", never "#FF2E97".

export const colors = {
  night: '#0B0A16',
  surface: '#16142B',
  raised: '#221F40',
  line: '#343061',
  ink: '#F5F3FF',
  muted: '#9C97C9',
  /** softer body text on dark panels */
  soft: '#C9C5EA',
  card: '#F7F6FF',
  cardInk: '#14122A',
  cardMuted: '#5C5880',
  cardLine: '#CFCBEA',
  /** empty slot / camera well */
  slot: '#120F24',
  ice: '#22E4FF',
  violet: '#A34BFF',
  pink: '#FF2E97',
  green: '#7CFF6B',
  amber: '#FFB020',
  red: '#FF5C7A',
  /** a completed bingo line */
  gold: '#FFD24D',
  /** the line border on a square that is gold itself */
  goldLight: '#FFF6D6',
  /** difficulty stars on the light challenge card */
  goldOnCard: '#E0A100',
} as const;

/** Color for a number, low (ice) to high (pink), like RankIt's revealed numbers. */
export const numberRamp = [
  '#22E4FF',
  '#2FC8FF',
  '#3DA9FF',
  '#4D7BFF',
  '#5D5BFF',
  '#8250FF',
  '#A34BFF',
  '#CC3FD0',
  '#E836B5',
  '#FF2E97',
] as const;

/** The ramp color for number n out of 1..max. */
export function numberColor(n: number, max: number): string {
  if (max <= 1) return numberRamp[0];
  const step = Math.floor(((n - 1) * numberRamp.length) / max);
  return numberRamp[Math.max(0, Math.min(numberRamp.length - 1, step))];
}

export const fonts = {
  display: 'Fredoka_600SemiBold',
  displayBold: 'Fredoka_700Bold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
} as const;

/** A neon glow as a CSS-style box-shadow (React Native supports this on the new architecture). */
export const glow = (hex: string, radius = 24, alphaHex = '73') => `0 0 ${radius}px ${hex}${alphaHex}`;

/** Side padding in portrait. */
export const SIDE_GUTTER = 20;

/** On a wide browser window the game stays phone-sized in the middle. */
export const MAX_CONTENT_WIDTH = 460;
