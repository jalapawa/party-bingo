import { View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { colors, glow } from '../theme';

/** A QR on a white card with a neon glow, like the design. */
export function QrCode({ value, size, glowColor = colors.ice, label }: { value: string; size: number; glowColor?: string; label: string }) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={{ alignSelf: 'center', padding: 16, borderRadius: 26, backgroundColor: colors.card, boxShadow: glow(glowColor, 36, '59') }}
    >
      <QRCode value={value} size={size} color={colors.cardInk} backgroundColor={colors.card} ecl="M" />
    </View>
  );
}
