// Screen 1: set up a game. Pick the optional challenge types, board size, open limit, cooldown, skips and star squares.
// A long press on a type shows an example challenge from it.

import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, Text, View } from 'react-native';

import { GearIcon, CheckIcon, DownloadIcon, ScanIcon, Stars } from '../components/icons';
import { Logo } from '../components/Logo';
import { buzz } from '../components/haptics';
import { playSound } from '../components/sounds';
import { Button, ConfirmDialog, Dialog, IconButton, Label, Muted, Panel, Screen, Slider, styles as ui } from '../components/ui';
import { APK_URL, offerAndroidApp } from '../config';
import { deck } from '../content/deck';
import { maskForTypes, poolSize } from '../engine/deck';
import { extractCode, SKIPS_RANGE, STAR_SQUARES_RANGE } from '../engine/gameCode';
import type { BoardSize, Challenge } from '../engine/types';
import { useGame } from '../store/game';
import { typesOn, useSettings } from '../store/settings';
import { colors, fonts, glow } from '../theme';

const SIZES: BoardSize[] = [3, 4, 5];
const NO_LIMIT_STOP = 6;

export default function SetupScreen() {
  const router = useRouter();
  const s = useSettings();
  const game = useGame((g) => g.game);
  const createGame = useGame((g) => g.createGame);
  const [confirmNew, setConfirmNew] = useState(false);
  const [example, setExample] = useState<Challenge | null>(null);

  // The website is opened from a QR link like …/party-bingo/#g=7K2F-QX9M-4TB: go straight to joining.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const { hash } = window.location;
    if (!/g=/.test(hash)) return;
    const code = extractCode(hash);
    window.history.replaceState(null, '', window.location.pathname);
    router.replace({ pathname: '/join', params: { code, from: 'link' } });
  }, [router]);

  const on = typesOn(s.typesOff);
  const mask = maskForTypes(deck, on);
  const pool = poolSize(deck, mask);
  const squares = s.size * s.size;
  const tooFew = pool < squares;
  const counts = Object.fromEntries(deck.types.map((t) => [t.id, deck.challenges.filter((c) => c.type === t.id).length]));
  const optional = deck.types.filter((t) => !t.alwaysOn);

  // A random challenge of the type, different from the one shown last when there is a choice.
  const showExample = (typeId: string) => {
    const all = deck.challenges.filter((c) => c.type === typeId);
    const choices = all.length > 1 ? all.filter((c) => c.id !== example?.id) : all;
    buzz('light');
    setExample(choices[Math.floor(Math.random() * choices.length)] ?? null);
  };

  const create = () => {
    setConfirmNew(false);
    createGame({ size: s.size, openLimit: s.openLimit, cooldownMin: s.cooldownMin, skips: s.skips, starSquares: s.starSquares, typeMask: mask });
    playSound('lock');
    buzz('success');
    router.push('/created');
  };

  const continueGame = () => router.push(game?.phase === 'playing' ? '/board' : '/numbers');

  return (
    <Screen scroll>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Logo />
        <IconButton label="App settings" onPress={() => router.push('/settings')}>
          <GearIcon color={colors.muted} />
        </IconButton>
      </View>

      {game && (
        <Pressable
          onPress={continueGame}
          accessibilityRole="button"
          accessibilityLabel={`Continue your game ${game.code}`}
          style={({ pressed }) => [
            ui.panel,
            { borderColor: colors.ice, flexDirection: 'row', alignItems: 'center', gap: 12, boxShadow: glow(colors.ice, 16, '33') },
            pressed && ui.pressed,
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.display, fontSize: 16, color: colors.ink }}>Continue your game</Text>
            <Muted>
              {game.code} · {game.phase === 'playing' ? 'playing' : 'picking numbers'}
            </Muted>
          </View>
          <Text style={{ fontFamily: fonts.displayBold, fontSize: 22, color: colors.ice }}>›</Text>
        </Pressable>
      )}

      <View style={{ gap: 10 }}>
        <Label>Challenge types</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {optional.map((t) => {
            const active = on.includes(t.id);
            return (
              <Pressable
                key={t.id}
                onPress={() => {
                  buzz('select');
                  s.toggleType(t.id);
                }}
                onLongPress={() => showExample(t.id)}
                delayLongPress={350}
                accessibilityRole="checkbox"
                accessibilityHint="Hold to see an example challenge"
                accessibilityActions={[{ name: 'longpress', label: 'Show an example' }]}
                onAccessibilityAction={(e) => e.nativeEvent.actionName === 'longpress' && showExample(t.id)}
                accessibilityState={{ checked: active }}
                accessibilityLabel={`${t.label}, ${counts[t.id]} challenges`}
                style={({ pressed }) => [
                  {
                    width: '47%',
                    flexGrow: 1,
                    height: 60,
                    borderRadius: 18,
                    borderWidth: 2,
                    borderColor: active ? t.color : colors.line,
                    backgroundColor: colors.surface,
                    boxShadow: active ? glow(t.color, 14, '40') : undefined,
                    opacity: active ? 1 : 0.55,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    paddingHorizontal: 12,
                  },
                  pressed && ui.pressed,
                ]}
              >
                <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: t.color }} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ fontFamily: fonts.display, fontSize: 15, lineHeight: 19, color: colors.ink }} numberOfLines={1}>
                    {t.label}
                  </Text>
                  <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.muted }}>{counts[t.id]} challenges</Text>
                </View>
                {active && <CheckIcon color={t.color} size={18} />}
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <Label>Board size</Label>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {SIZES.map((n) => {
            const active = n === s.size;
            return (
              <Pressable
                key={n}
                onPress={() => {
                  buzz('select');
                  s.setSize(n);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${n} by ${n}`}
                style={({ pressed }) => [
                  {
                    flex: 1,
                    height: 48,
                    borderRadius: 14,
                    borderWidth: active ? 2 : 1,
                    borderColor: active ? colors.ice : colors.line,
                    backgroundColor: active ? colors.raised : colors.surface,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                  pressed && ui.pressed,
                ]}
              >
                <Text style={{ fontFamily: fonts.display, fontSize: 18, color: active ? colors.ink : colors.muted }}>
                  {n}×{n}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Panel style={{ gap: 12 }}>
        <SliderRow label="Open at once" valueText={s.openLimit === 0 ? 'No limit' : String(s.openLimit)}>
          {/* The last stop (6) means no limit, stored as 0. */}
          <Slider
            label="Open at once"
            value={s.openLimit === 0 ? NO_LIMIT_STOP : s.openLimit}
            min={1}
            max={NO_LIMIT_STOP}
            onChange={(v) => s.setOpenLimit(v === NO_LIMIT_STOP ? 0 : v)}
          />
        </SliderRow>
        <SliderRow label="Cooldown between flips" valueText={s.cooldownMin === 0 ? 'Off' : `${s.cooldownMin} min`}>
          <Slider label="Cooldown between flips, minutes" value={s.cooldownMin} min={0} max={15} onChange={s.setCooldownMin} />
        </SliderRow>
        <SliderRow label="Skips per player" valueText={s.skips === 0 ? 'Off' : String(s.skips)}>
          <Slider label="Skips per player" value={s.skips} min={SKIPS_RANGE[0]} max={SKIPS_RANGE[1]} onChange={s.setSkips} />
        </SliderRow>
        <SliderRow label="Star squares" valueText={String(s.starSquares)} hint="Someone else writes the challenge">
          <Slider
            label="Star squares"
            value={s.starSquares}
            min={STAR_SQUARES_RANGE[0]}
            max={STAR_SQUARES_RANGE[1]}
            onChange={s.setStarSquares}
          />
        </SliderRow>
      </Panel>

      <View style={{ marginTop: 'auto', gap: 10 }}>
        {/* Only shown when the game can't be created, to say why. */}
        {(tooFew || on.length === 0) && (
          <Muted style={{ textAlign: 'center', color: colors.amber }}>
            {on.length === 0 ? 'Turn on at least one challenge type.' : `Need at least ${squares} challenges. Turn on another type.`}
          </Muted>
        )}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button
            title="Join"
            kind="outline"
            height={60}
            style={{ width: 112 }}
            icon={<ScanIcon color={colors.ice} />}
            onPress={() => router.push('/join')}
          />
          <Button
            title="Create game"
            height={60}
            style={{ flex: 1 }}
            disabled={tooFew || on.length === 0}
            onPress={() => (game ? setConfirmNew(true) : create())}
          />
        </View>
        {/* Website only: a link to the newest Android app from the GitHub releases. */}
        {offerAndroidApp() && (
          <Button
            title="Download app"
            kind="quiet"
            height={48}
            icon={<DownloadIcon color={colors.ink} size={18} />}
            accessibilityLabel="Download the Android app"
            onPress={() => Linking.openURL(APK_URL)}
          />
        )}
      </View>

      <ExampleDialog challenge={example} onAnother={() => example && showExample(example.type)} onClose={() => setExample(null)} />

      <ConfirmDialog
        visible={confirmNew}
        title="Start a new game?"
        body={`Your current game (${game?.code ?? ''}) and its board will be gone from this phone.`}
        confirmLabel="New game"
        onConfirm={create}
        onCancel={() => setConfirmNew(false)}
      />
    </Screen>
  );
}

function SliderRow({ label, valueText, hint, children }: { label: string; valueText: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 16, color: colors.ink }}>{label}</Text>
        <Text style={{ fontFamily: fonts.displayBold, fontSize: 16, color: colors.pink }}>{valueText}</Text>
      </View>
      {hint && <Muted style={{ fontSize: 12, lineHeight: 16 }}>{hint}</Muted>}
      {children}
    </View>
  );
}

/** What a challenge type means: one example from it, as it would look on the card. */
function ExampleDialog({ challenge, onAnother, onClose }: { challenge: Challenge | null; onAnother: () => void; onClose: () => void }) {
  const type = challenge ? deck.types.find((t) => t.id === challenge.type) : undefined;
  const color = type?.color ?? colors.line;
  return (
    <Dialog visible={!!challenge} onClose={onClose} light glowColor={color}>
      {challenge && (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ height: 28, paddingHorizontal: 12, borderRadius: 14, backgroundColor: color, justifyContent: 'center' }}>
              <Text style={{ fontFamily: fonts.display, fontSize: 13, color: colors.cardInk }}>{type?.label}</Text>
            </View>
            <Stars n={challenge.stars} size={20} on={colors.goldOnCard} off={colors.cardLine} />
          </View>
          <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.cardMuted }}>Example challenge</Text>
          <Text style={{ fontFamily: fonts.displayBold, fontSize: 30, lineHeight: 34, color: colors.cardInk }}>{challenge.keyword}</Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 18, lineHeight: 26, color: colors.cardInk }}>{challenge.text}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
            <Pressable
              onPress={onAnother}
              accessibilityRole="button"
              style={({ pressed }) => [
                {
                  flex: 1,
                  height: 52,
                  borderRadius: 16,
                  borderWidth: 2,
                  borderColor: colors.cardLine,
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                pressed && ui.pressed,
              ]}
            >
              <Text style={{ fontFamily: fonts.display, fontSize: 17, color: colors.cardInk }}>Another one</Text>
            </Pressable>
            <Button title="Got it" height={52} style={{ flex: 1 }} onPress={onClose} />
          </View>
        </>
      )}
    </Dialog>
  );
}
