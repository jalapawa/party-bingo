import { Linking } from 'react-native';

import { APK_URL, offerAndroidApp } from '../config';
import { colors } from '../theme';
import { DownloadIcon } from './icons';
import { Button } from './ui';

/** Website only: a link to the newest Android app from the GitHub releases. Shows nothing where it can't be installed. */
export function DownloadAppButton({ height = 48 }: { height?: number }) {
  if (!offerAndroidApp()) return null;
  return (
    <Button
      title="Download app"
      kind="quiet"
      height={height}
      icon={<DownloadIcon color={colors.ink} size={18} />}
      accessibilityLabel="Download the Android app"
      onPress={() => Linking.openURL(APK_URL)}
    />
  );
}
