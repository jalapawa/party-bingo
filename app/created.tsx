// Screen 5: game created. The QR (a web link with the game code) lets everyone join.

import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';

import { GameSummary } from '../components/GameSummary';
import { ShareIcon } from '../components/icons';
import { QrCode } from '../components/QrCode';
import { shareLink } from '../components/share';
import { Button, Header, Muted, Screen } from '../components/ui';
import { inviteBaseUrl } from '../config';
import { gameLink } from '../engine/gameCode';
import { useGame } from '../store/game';
import { useHydrated } from '../store/useHydrated';
import { colors, fonts, MAX_CONTENT_WIDTH } from '../theme';

export default function CreatedScreen() {
  const router = useRouter();
  const hydrated = useHydrated();
  const game = useGame((g) => g.game);
  const { width, height } = useWindowDimensions();
  const [note, setNote] = useState('');
  if (!hydrated) return null;
  if (!game) return <Redirect href="/" />;

  const link = gameLink(inviteBaseUrl(), game.code);
  const qrSize = Math.min(231, Math.min(width, MAX_CONTENT_WIDTH) - 120, height * 0.3);
  const playing = game.phase === 'playing';

  const send = async () => {
    const r = await shareLink(link, 'Join my Party Bingo game:');
    setNote(r === 'copied' ? 'Link copied' : r === 'failed' ? "Couldn't share. Show the QR instead." : '');
  };

  return (
    <Screen scroll>
      <Header
        title={playing ? 'Invite players' : 'Game created'}
        subtitle="Everyone scans this, then picks their own numbers"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
      <QrCode value={link} size={qrSize} label="QR code that opens this game" />
      <View style={{ alignItems: 'center', gap: 4 }}>
        <Muted style={{ fontSize: 12, textAlign: 'center' }}>No camera? Type this code in the app or on the website</Muted>
        <Text
          selectable
          style={{
            fontFamily: fonts.displayBold,
            fontSize: 34,
            letterSpacing: 3,
            color: colors.ice,
            textShadowColor: 'rgba(34,228,255,0.5)',
            textShadowRadius: 18,
          }}
        >
          {game.code}
        </Text>
      </View>
      <GameSummary config={game.config} />
      <View style={{ marginTop: 'auto', gap: 8 }}>
        {note ? <Muted style={{ textAlign: 'center', color: colors.ice }}>{note}</Muted> : null}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title="Send link" kind="outline" style={{ flex: 1 }} icon={<ShareIcon color={colors.ice} size={18} />} onPress={send} />
          <Button
            title={playing ? 'Back to my board' : 'Pick my numbers'}
            style={{ flex: 1.4 }}
            onPress={() => router.replace(playing ? '/board' : '/numbers')}
          />
        </View>
      </View>
    </Screen>
  );
}
