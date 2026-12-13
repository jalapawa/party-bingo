import { Text, View } from 'react-native';

import { colors, fonts } from '../theme';

/** Two-line glowing logo, like RankIt's. */
export function Logo({ size = 44 }: { size?: number }) {
  const line = { fontFamily: fonts.displayBold, fontSize: size, lineHeight: size * 0.96, letterSpacing: 2 };
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="Party Bingo">
      <Text style={[line, { color: colors.ink, textShadowColor: 'rgba(34,228,255,0.55)', textShadowRadius: 20 }]}>PARTY</Text>
      <Text style={[line, { color: colors.pink, textShadowColor: 'rgba(255,46,151,0.6)', textShadowRadius: 20 }]}>BINGO!</Text>
    </View>
  );
}
