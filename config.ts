import { Platform } from 'react-native';

/** Where the website lives. The QR on Game created links here. */
export const WEB_URL = 'https://jalapawa.github.io/party-bingo/';

/**
 * The newest Android app. The release workflow attaches the APK under this fixed name
 * to every release, so this link always downloads the latest version.
 */
export const APK_URL = 'https://github.com/jalapawa/party-bingo/releases/latest/download/party-bingo.apk';

/**
 * The website offers the Android app everywhere except on iPhones and iPads, which can't install it.
 * (iPadOS says it is a Mac, so a Mac with a touch screen counts as an iPad.)
 */
export function offerAndroidApp(): boolean {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  return !apple;
}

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
