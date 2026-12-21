// Screen 3: play the board. Flip numbers into challenges within the open limit
// and cooldown, let others write star squares, get challenges confirmed or skip
// them, complete lines, spend jokers.

import { Redirect, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';

import { BoardCell } from '../components/BoardCell';
import { CELL_GAP, useCellSize } from '../components/boardSize';
import { ChallengeDialog } from '../components/ChallengeDialog';
import { buzz } from '../components/haptics';
import { ClockIcon, KeyIcon, QrIcon } from '../components/icons';
import { playSound } from '../components/sounds';
import { StarDialog } from '../components/StarDialog';
import { ConfirmDialog, Header, IconButton, Muted, Screen } from '../components/ui';
import { formatMs, useNow } from '../components/useNow';
import { deck } from '../content/deck';
import {
  completedLines,
  drawableNumbers,
  flipStatus,
  harderStars,
  isFullBoard,
  isStar,
  jokersLeft,
  lineKey,
  openCount,
  skipsLeft,
} from '../engine/board';
import { cellChallenge, gamePool } from '../engine/deck';
import { useGame } from '../store/game';
import { useHydrated } from '../store/useHydrated';
import { colors, fonts, glow } from '../theme';

/** Delay between squares as the light runs along a finished line. */
const WAVE_STEP_MS = 110;

export default function BoardScreen() {
  const router = useRouter();
  const hydrated = useHydrated();
  const now = useNow(1000);
  const store = useGame();
  const game = store.game;
  const [selected, setSelected] = useState<number | null>(null);
  // The square whose challenge is being shown for the first time, right after its flip.
  const [justFlipped, setJustFlipped] = useState<number | null>(null);
  // The star square being opened: another player is about to write its challenge.
  const [starAt, setStarAt] = useState<number | null>(null);
  // Shown above a challenge that just replaced a skipped one.
  const [news, setNews] = useState('');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const size = game?.config.size ?? 4;
  const cellSize = useCellSize(size, 240);
  const pool = useMemo(() => (game ? gamePool(deck, game.config) : []), [game?.code]); // eslint-disable-line react-hooks/exhaustive-deps

  const status = game ? flipStatus(game.cells, game.config, game.cooldownEnd, now) : null;
  const lines = game ? completedLines(game.cells, size) : [];
  const full = game ? isFullBoard(game.cells) : false;
  const newLines = game ? lines.filter((l) => !game.celebrated.includes(lineKey(l))) : [];
  const newKeys = newLines.map(lineKey).join('|');

  // Little buzz when the cooldown runs out while the board is open.
  const readyNow = status?.kind === 'ready';
  const [wasReady, setWasReady] = useState(readyNow);
  useEffect(() => {
    if (readyNow && !wasReady) buzz('light');
    setWasReady(readyNow);
  }, [readyNow]); // eslint-disable-line react-hooks/exhaustive-deps

  // A newly finished line: light runs along it square by square, then the banner pops up.
  const [wave, setWave] = useState<{ id: number; delays: Map<number, number> } | null>(null);
  useEffect(() => {
    if (!newLines.length) return;
    const delays = new Map<number, number>();
    for (const line of newLines) line.forEach((cell, k) => delays.set(cell, Math.min(delays.get(cell) ?? Infinity, k * WAVE_STEP_MS)));
    setWave({ id: Date.now(), delays });
    playSound('chime');
    buzz('success');
  }, [newKeys]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!hydrated) return null;
  if (!game) return <Redirect href="/" />;
  if (game.phase !== 'playing') return <Redirect href="/numbers" />;

  const open = openCount(game.cells);
  const done = game.cells.filter((c) => c.state === 'done').length;
  const total = game.cells.length;
  const lineSet = new Set(lines.flat());
  const max = pool.length;
  const jokers = jokersLeft(game.cells, size, game.jokersUsed);
  const unlimited = game.config.openLimit === 0;

  let cdText = 'Ready to flip';
  let cdColor: string = colors.green;
  if (status?.kind === 'limit') {
    cdText = 'Limit reached';
    cdColor = colors.amber;
  } else if (status?.kind === 'cooldown') {
    cdText = `Next flip in ${formatMs(status.msLeft)}`;
    cdColor = colors.ice;
  } else if (status?.kind === 'allFlipped') {
    cdText = 'All flipped';
    cdColor = colors.muted;
  }

  const tap = (i: number) => {
    const cell = game.cells[i];
    if (cell.state !== 'hidden') {
      playSound('tap');
      setJustFlipped(null);
      setNews('');
      setSelected(i);
      return;
    }
    if (isStar(cell)) {
      if (status?.kind === 'ready') {
        playSound('tap');
        setStarAt(i);
      } else {
        buzz('light');
      }
      return;
    }
    if (store.flipCell(i, Date.now())) {
      playSound('flip');
      buzz('impact');
      // Show the new challenge straight away, with just a "Got it" button.
      setNews('');
      setJustFlipped(i);
      setSelected(i);
    } else {
      buzz('light');
    }
  };

  const sel = selected != null ? game.cells[selected] : null;
  const skips = skipsLeft(game.config.skips, game.skipsUsed);
  // One star harder than the selected challenge, if such a challenge is left to draw.
  const harder = sel ? harderStars(sel, pool) : null;
  const canGoHarder = harder != null && drawableNumbers(game.cells, pool, game.dropped, harder).length > 0;
  const linesText = lines.length === 1 ? '1 line' : `${lines.length} lines`;

  return (
    <Screen scroll>
      <Header
        title="Your board"
        subtitle={
          <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.muted }}>
            {size}×{size} · {done} of {total} done
            {lines.length > 0 && <Text style={{ color: colors.gold, fontFamily: fonts.bodySemi }}> · {linesText}</Text>}
          </Text>
        }
        onBack={() => router.replace('/')}
        backLabel="Back to the start"
        right={
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <IconButton label="Invite players" onPress={() => router.push('/created')}>
              <QrIcon color={colors.ice} />
            </IconButton>
            <IconButton label="My PIN" borderColor={colors.pink} onPress={() => router.push('/pin')}>
              <KeyIcon color={colors.pink} />
            </IconButton>
          </View>
        }
      />

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={[pill, { flex: 1, justifyContent: 'space-between' }]}>
          <Text style={{ fontFamily: fonts.display, fontSize: 15, color: colors.ink }}>
            Open {open}
            {unlimited ? '' : `/${game.config.openLimit}`}
          </Text>
          {unlimited ? (
            <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.muted }}>no limit</Text>
          ) : (
            <View style={{ flexDirection: 'row', gap: 5 }}>
              {Array.from({ length: game.config.openLimit }, (_, k) => (
                <View key={k} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: k < open ? colors.pink : colors.line }} />
              ))}
            </View>
          )}
        </View>
        <View
          accessibilityLiveRegion="polite"
          style={[pill, { flex: 1.3, gap: 8, borderColor: status?.kind === 'cooldown' ? colors.ice : colors.line }]}
        >
          <ClockIcon color={cdColor} size={18} />
          <Text style={{ fontFamily: fonts.display, fontSize: 14, color: cdColor }} numberOfLines={1}>
            {cdText}
          </Text>
        </View>
      </View>

      <View
        style={{
          alignSelf: 'center',
          width: cellSize * size + CELL_GAP * (size - 1),
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: CELL_GAP,
        }}
      >
        {game.cells.map((c, i) => (
          <BoardCell
            key={i}
            cell={c}
            challenge={cellChallenge(pool, c)}
            size={cellSize}
            max={max}
            blocked={c.state === 'hidden' && status?.kind !== 'ready'}
            inLine={lineSet.has(i)}
            celebrate={wave && wave.delays.has(i) ? { id: wave.id, delay: wave.delays.get(i)! } : undefined}
            onPress={() => tap(i)}
          />
        ))}
      </View>

      {jokers > 0 && (
        <View
          style={[
            pill,
            { alignSelf: 'center', gap: 8, borderColor: colors.gold, boxShadow: glow(colors.gold, 14, '40'), paddingHorizontal: 16 },
          ]}
        >
          <Text style={{ fontFamily: fonts.displayBold, fontSize: 15, color: colors.gold }}>
            {jokers === 1 ? '1 joker' : `${jokers} jokers`}
          </Text>
          <Muted style={{ fontSize: 12 }}>Open a challenge to swap its number</Muted>
        </View>
      )}

      <Pressable onPress={() => setConfirmLeave(true)} accessibilityRole="button" hitSlop={8} style={{ marginTop: 'auto', alignSelf: 'center' }}>
        <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.muted, textDecorationLine: 'underline' }}>
          Leave this game
        </Text>
      </Pressable>

      {newLines.length > 0 && (
        <BingoBanner
          key={newKeys}
          full={full}
          delay={size * WAVE_STEP_MS + 250}
          subtitle={`${linesText} · +${newLines.length} ${newLines.length === 1 ? 'joker' : 'jokers'} · ${full ? 'every challenge done' : 'tap to keep going'}`}
          onDismiss={() => store.markCelebrated(newLines.map(lineKey))}
        />
      )}

      <ChallengeDialog
        cell={sel}
        challenge={sel ? cellChallenge(pool, sel) : undefined}
        config={game.config}
        ownPin={game.pin}
        onNewPin={store.newPin}
        firstLook={selected != null && selected === justFlipped}
        news={news}
        jokers={jokers}
        skips={skips}
        harderStars={canGoHarder ? harder : null}
        max={max}
        boardNumbers={game.cells.flatMap((c) => c.n ?? [])}
        onClose={() => {
          setSelected(null);
          setJustFlipped(null);
        }}
        onConfirmed={(witness) => {
          store.completeCell(selected!, witness, Date.now());
          setSelected(null);
          playSound('reveal');
          buzz('success');
        }}
        onJoker={(n) => store.useJoker(selected!, n, Date.now())}
        onSkip={(to) => {
          if (!store.skipCell(selected!, to, Date.now())) return false;
          const left = skips - 1;
          setNews(`New challenge. ${left === 0 ? 'No skips left.' : left === 1 ? '1 skip left.' : `${left} skips left.`}`);
          setJustFlipped(selected);
          return true;
        }}
      />
      <StarDialog
        visible={starAt != null}
        onClose={() => setStarAt(null)}
        onSave={(written) => {
          if (starAt == null || !store.openStar(starAt, written, Date.now())) return;
          playSound('flip');
          buzz('impact');
          setStarAt(null);
          setNews('');
          setJustFlipped(starAt);
          setSelected(starAt);
        }}
      />
      <ConfirmDialog
        visible={confirmLeave}
        title="Leave this game?"
        body="Your board and progress will be removed from this device. You can join again with the code, but you'd pick new numbers."
        confirmLabel="Leave game"
        onConfirm={() => {
          setConfirmLeave(false);
          store.leaveGame();
          router.replace('/');
        }}
        onCancel={() => setConfirmLeave(false)}
      />
    </Screen>
  );
}

/** The BINGO! banner: waits for the light to run along the line, then pops in. */
function BingoBanner({ full, delay, subtitle, onDismiss }: { full: boolean; delay: number; subtitle: string; onDismiss: () => void }) {
  const pop = useRef(new Animated.Value(0)).current;
  const shine = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.delay(delay),
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 80, useNativeDriver: false }),
    ]).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shine, { toValue: 1, duration: 700, useNativeDriver: false }),
        Animated.timing(shine, { toValue: 0, duration: 700, useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [delay, pop, shine]);

  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: 20,
        right: 20,
        top: '32%',
        opacity: pop.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
        transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
      }}
    >
      <Pressable
        onPress={onDismiss}
        accessibilityRole="button"
        accessibilityLabel={`${full ? 'Full board' : 'Bingo'}! Tap to keep playing`}
        style={{
          paddingVertical: 26,
          paddingHorizontal: 20,
          borderRadius: 24,
          borderWidth: 2,
          borderColor: colors.gold,
          backgroundColor: colors.raised,
          boxShadow: glow(colors.gold, 40, '80'),
          alignItems: 'center',
          gap: 6,
        }}
      >
        <Animated.Text
          style={{
            fontFamily: fonts.displayBold,
            fontSize: full ? 44 : 56,
            lineHeight: 60,
            color: colors.gold,
            textShadowColor: 'rgba(255,210,77,0.8)',
            textShadowRadius: shine.interpolate({ inputRange: [0, 1], outputRange: [10, 30] }) as unknown as number,
            transform: [{ scale: shine.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }],
          }}
        >
          {full ? 'FULL BOARD!' : 'BINGO!'}
        </Animated.Text>
        <Muted style={{ fontSize: 14, textAlign: 'center' }}>{subtitle}</Muted>
      </Pressable>
    </Animated.View>
  );
}

const pill = {
  height: 44,
  borderRadius: 14,
  borderWidth: 1,
  borderColor: colors.line,
  backgroundColor: colors.surface,
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  paddingHorizontal: 12,
};
