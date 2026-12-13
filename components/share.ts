import { Platform, Share } from 'react-native';

/**
 * Opens the share sheet with a link. On a desktop browser without a share
 * sheet, copies the link instead. Returns what happened, for a short note.
 */
export async function shareLink(link: string, message: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (Platform.OS === 'web') {
      const nav = typeof navigator !== 'undefined' ? navigator : undefined;
      if (nav?.share) {
        await nav.share({ title: 'Party Bingo', text: message, url: link });
        return 'shared';
      }
      if (nav?.clipboard) {
        await nav.clipboard.writeText(link);
        return 'copied';
      }
      return 'failed';
    }
    await Share.share({ message: `${message} ${link}` });
    return 'shared';
  } catch {
    return 'failed';
  }
}
