import { Platform } from 'react-native';

/** Where the website lives. The QR on Game created links here. */
export const WEB_URL = 'https://jalapawa.github.io/party-bingo/';

/**
 * The address to put in invite links. On the website it is the site the
 * player is on (so a test deploy links to itself); in the app it is WEB_URL.
 */
export function inviteBaseUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const { origin, pathname } = window.location;
    const base = pathname.startsWith('/party-bingo') ? '/party-bingo/' : '/';
    return origin + base;
  }
  return WEB_URL;
}
