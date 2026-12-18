// Screen 8: My PIN. A witness QR to scan, and the PIN itself behind a hold-to-show button.

import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import { buzz } from '../components/haptics';
import { QrCode } from '../components/QrCode';
import { Header, Muted, Screen } from '../components/ui';
import { witnessQrPayload } from '../engine/witness';
import { useGame } from '../store/game';
import { useHydrated } from '../store/useHydrated';
import { colors, fonts, glow } from '../theme';

export default function PinScreen() {
  const router = useRouter();
  const hydrated = useHydrated();
  const game = useGame((g) => g.game);
  const [showing, setShowing] = useState(false);
  if (!hydrated) return null;
  if (!game) return <Redirect href="/" />;

  const payload = witnessQrPayload(game.config, game.pin);

  return (
    <Screen scroll>
      <Header title="My PIN" onBack={() => (router.canGoBack() ? router.back() : router.replace('/board'))} backLabel="Back to the board" />
      <Muted>
        Saw someone finish a challenge? Let them scan this, or type your PIN into their phone yourself. Never type it on your
        own phone.
      </Muted>
      <QrCode value={payload} size={200} glowColor={colors.pink} label="Your witness QR code" />
      <Pressable
        onPressIn={() => {
          buzz('select');
          setShowing(true);
        }}
        onPressOut={() => setShowing(false)}
        accessibilityRole="button"
        accessibilityLabel={showing ? `Your PIN is ${game.pin.split('').join(' ')}` : 'Hold to show your PIN'}
        style={{
          height: 96,
          borderRadius: 22,
          borderWidth: 2,
          borderColor: colors.pink,
          backgroundColor: colors.surface,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 4,
          boxShadow: glow(colors.pink, 22, '4D'),
          userSelect: 'none',
        } as object}
      >
        <Text
          style={{
            fontFamily: fonts.displayBold,
            fontSize: 40,
            lineHeight: 44,
            letterSpacing: 12,
            color: showing ? colors.ink : colors.muted,
          }}
        >
          {showing ? game.pin : '••••'}
        </Text>
        <Muted style={{ fontSize: 12 }}>{showing ? 'Let go to hide it' : 'Hold to show your PIN'}</Muted>
      </Pressable>
    </Screen>
  );
}
