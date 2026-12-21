// Screens 6 and 7: join a game. In the app: scan the host's QR or type the code.
// On the website (opened from the QR link): an invite with the game summary.

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Text, TextInput, View } from 'react-native';

import { DownloadAppButton } from '../components/DownloadAppButton';
import { GameSummary, rulesText } from '../components/GameSummary';
import { buzz } from '../components/haptics';
import { CheckIcon } from '../components/icons';
import { Logo } from '../components/Logo';
import { Scanner, SCANNER_AVAILABLE } from '../components/Scanner';
import { playSound } from '../components/sounds';
import { Button, ConfirmDialog, Header, Muted, Panel, Screen } from '../components/ui';
import { deck } from '../content/deck';
import { optionalTypesInMask, poolSize } from '../engine/deck';
import { decodeGameCode, type DecodeResult } from '../engine/gameCode';
import { useGame } from '../store/game';
import { colors, fonts } from '../theme';
import { typeById } from '../content/deck';

const ERRORS: Record<Exclude<DecodeResult, { ok: true }>['error'], string> = {
  length: 'A game code has 11 characters, like 7K2F-QX9M-4TB.',
  characters: "That code has a character game codes don't use.",
  checksum: "That code doesn't add up. Check for a typo.",
  format: 'This code is from a newer version of Party Bingo. Update the app or reload the page.',
  settings: "That code doesn't describe a valid game. Check for a typo.",
};

export default function JoinScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string; from?: string }>();
  const game = useGame((g) => g.game);
  const joinGame = useGame((g) => g.joinGame);
  const [text, setText] = useState(params.code ?? '');
  const [confirmReplace, setConfirmReplace] = useState(false);
  const invite = Platform.OS === 'web' && params.from === 'link';

  const trimmed = text.trim();
  const result = trimmed ? decodeGameCode(trimmed) : null;
  const versionMismatch = result?.ok && result.config.deckVersion !== deck.version;
  const found = result?.ok && !versionMismatch ? result : null;
  const sameGame = found && game?.code === found.code;

  const onScan = (data: string) => {
    const r = decodeGameCode(data);
    setText(r.ok ? r.code : data);
    if (r.ok) {
      playSound('select');
      buzz('success');
    } else {
      buzz('impact');
    }
  };

  const join = () => {
    if (!found) return;
    setConfirmReplace(false);
    if (!sameGame) joinGame(found.code, found.config);
    playSound('lock');
    buzz('success');
    const phase = sameGame ? game!.phase : 'picking';
    router.replace(phase === 'playing' ? '/board' : '/numbers');
  };
  const onJoinPress = () => (game && !sameGame ? setConfirmReplace(true) : join());
  const joinTitle = sameGame ? 'Continue this game' : invite ? 'Play in the browser' : 'Join and pick numbers';

  let status: React.ReactNode = null;
  if (result && !result.ok) status = <Muted style={{ color: colors.amber }}>{ERRORS[result.error]}</Muted>;
  if (versionMismatch)
    status = (
      <Muted style={{ color: colors.amber }}>
        This game uses challenge list version {result.config.deckVersion}, this {Platform.OS === 'web' ? 'page' : 'app'} has
        version {deck.version}. {Platform.OS === 'web' ? 'Reload the page' : 'Update the app'} so everyone plays the same list.
      </Muted>
    );

  if (invite) {
    return (
      <Screen scroll style={{ gap: 18 }}>
        <Logo size={38} />
        <View>
          <Text style={{ fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: colors.ink }}>
            You're invited to a game
          </Text>
          <Muted style={{ marginTop: 4, fontSize: 14, lineHeight: 20 }}>
            No download needed. Play right here, on the same board and challenges as everyone with the app.
          </Muted>
        </View>
        {found ? <GameSummary config={found.config} code={found.code} /> : <Panel>{status}</Panel>}
        <Button title={joinTitle} height={60} disabled={!found} onPress={onJoinPress} />
        <DownloadAppButton height={50} />
        <Button title="Back to the start" kind="quiet" height={50} onPress={() => router.replace('/')} />
        <Panel style={{ marginTop: 'auto' }}>
          <Text style={{ fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.soft }}>
            <Text style={{ fontFamily: fonts.bodySemi, color: colors.ink }}>Tip: </Text>
            use "Add to Home Screen" in your browser menu. Party Bingo then opens full screen with its own icon. Your board is
            saved in this browser, so don't play in a private tab.
          </Text>
        </Panel>
        <ReplaceDialog visible={confirmReplace} code={game?.code} onConfirm={join} onCancel={() => setConfirmReplace(false)} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <Header title="Join a game" onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      {SCANNER_AVAILABLE && (
        <>
          <Scanner onScan={onScan} hint="Point at the QR on the host's phone" />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
            <Muted style={{ fontSize: 12 }}>or type the code</Muted>
            <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
          </View>
        </>
      )}
      {!SCANNER_AVAILABLE && (
        <Muted>Scan the host's QR with your phone's camera app, or type the code shown under it.</Muted>
      )}
      <View style={{ gap: 6 }}>
        <Muted style={{ fontSize: 12 }}>Game code</Muted>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="7K2F-QX9M-4TB"
          placeholderTextColor={colors.line}
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel="Game code"
          style={{
            height: 54,
            borderRadius: 16,
            borderWidth: 2,
            borderColor: found ? colors.green : colors.ice,
            backgroundColor: colors.surface,
            color: colors.ice,
            paddingHorizontal: 16,
            fontFamily: fonts.displayBold,
            fontSize: 24,
            letterSpacing: 3,
          }}
        />
      </View>
      {found ? (
        <Panel style={{ borderColor: colors.green }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <CheckIcon color={colors.green} size={18} />
            <Text style={{ fontFamily: fonts.display, fontSize: 16, color: colors.green }}>
              {sameGame ? "You're already in this game" : 'Game found'}
            </Text>
          </View>
          <Text style={{ fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.ink }}>
            {found.config.size}×{found.config.size} board · {rulesText(found.config)}
          </Text>
          <Muted>
            {optionalTypesInMask(deck, found.config.typeMask)
              .map((id) => `${typeById[id].label} · `)
              .join('')}
            {poolSize(deck, found.config.typeMask)} challenges
          </Muted>
        </Panel>
      ) : (
        status
      )}
      <Button title={joinTitle} height={60} style={{ marginTop: 'auto' }} disabled={!found} onPress={onJoinPress} />
      <ReplaceDialog visible={confirmReplace} code={game?.code} onConfirm={join} onCancel={() => setConfirmReplace(false)} />
    </Screen>
  );
}

function ReplaceDialog(props: { visible: boolean; code?: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <ConfirmDialog
      visible={props.visible}
      title="Leave your current game?"
      body={`You're still in game ${props.code ?? ''}. Joining this one removes that board from this ${Platform.OS === 'web' ? 'browser' : 'phone'}.`}
      confirmLabel="Join new game"
      onConfirm={props.onConfirm}
      onCancel={props.onCancel}
    />
  );
}
