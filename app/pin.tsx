// Screen 8: My PIN. A witness QR that changes every 30 seconds, and the PIN
// itself behind a hold-to-show button.

import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { buzz } from '../components/haptics';
import { QrCode } from '../components/QrCode';
import { Button, ConfirmDialog, Header, Muted, Panel, Screen } from '../components/ui';
import { useNow } from '../components/useNow';
import { msUntilNextQr, QR_SLOT_MS, witnessQrPayload } from '../engine/witness';
import { useGame } from '../store/game';
import { useHydrated } from '../store/useHydrated';
import { colors, fonts, glow } from '../theme';

export default function PinScreen() {
  const router = useRouter();
  const hydrated = useHydrated();
  const now = useNow(250);
  const game = useGame((g) => g.game);
  const newPin = useGame((g) => g.newPin);
  const [showing, setShowing] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  if (!hydrated) return null;
  if (!game) return <Redirect href="/" />;

  const left = msUntilNextQr(now);
  const payload = witnessQrPayload(game.config, game.pin, now);

  return (
    <Screen scroll>
      <Header title="My PIN" onBack={() => (router.canGoBack() ? router.back() : router.replace('/board'))} backLabel="Back to the board" />
      <Muted>
        Saw someone finish a challenge? Let them scan this, or type your PIN into their phone yourself. Never type it on your
        own phone.
      </Muted>
      <View style={{ alignItems: 'center', gap: 12 }}>
        <QrCode value={payload} size={200} glowColor={colors.pink} label="Your witness QR code, refreshes every 30 seconds" />
        <View style={{ width: 200, height: 6, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' }}>
          <View style={{ height: 6, width: `${(left / QR_SLOT_MS) * 100}%`, backgroundColor: colors.pink, borderRadius: 3 }} />
        </View>
        <Muted style={{ fontSize: 12 }}>New code in {Math.ceil(left / 1000)} s · old ones stop working</Muted>
      </View>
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
      <Panel style={{ marginTop: 'auto' }}>
        <Text style={{ fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.soft }}>
          Your PIN is yours for this game. If a witness gets "that's your own PIN" on someone else's phone, two of you drew the
          same one.
        </Text>
        <Button title="Get a new PIN" kind="quiet" height={44} style={{ alignSelf: 'flex-start', paddingHorizontal: 16 }} onPress={() => setConfirmNew(true)} />
      </Panel>
      <ConfirmDialog
        visible={confirmNew}
        title="Get a new PIN?"
        body="Your old PIN stops being yours on this phone. Challenges you already confirmed stay confirmed."
        confirmLabel="New PIN"
        onConfirm={() => {
          newPin();
          setConfirmNew(false);
          buzz('success');
        }}
        onCancel={() => setConfirmNew(false)}
      />
    </Screen>
  );
}
