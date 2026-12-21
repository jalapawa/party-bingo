// Challenges written by another player during the game.

import type { WrittenChallenge } from './types';

export const TEXT_MAX = 140;
/** Same limit as the keywords in the challenge list, so it fits on a square. */
export const KEYWORD_MAX = 11;
export const AUTHOR_MAX = 14;
export const DEFAULT_KEYWORD = 'CUSTOM';

const tidy = (s: string, max: number) => s.replace(/\s+/g, ' ').trim().slice(0, max).trim();

/** Cleans up what the writer typed. Null when there is no challenge text. */
export function writtenChallenge(text: string, keyword = '', author = ''): WrittenChallenge | null {
  const body = tidy(text, TEXT_MAX);
  if (!body) return null;
  const name = tidy(author, AUTHOR_MAX);
  return { text: body, keyword: tidy(keyword, KEYWORD_MAX).toUpperCase() || DEFAULT_KEYWORD, ...(name && { author: name }) };
}
