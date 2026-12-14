// Screen 2: pick your numbers. Every square gets a different number from 1 to the pool size.

import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';

import { CELL_GAP } from '../components/boardSize';
import { buzz } from '../components/haptics';
import { playSound } from '../components/sounds';
import { Button, ConfirmDialog, Header, Muted, Screen, styles as ui } from '../components/ui';
import { deck } from '../content/deck';
import { numberProblems } from '../engine/board';
import { poolSize } from '../engine/deck';
import { useGame } from '../store/game';
import { useHydrated } from '../store/useHydrated';
import { colors, fonts, glow, numberColor } from '../theme';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Next', '0', '⌫'];

export default function NumbersScreen() {
  const router = useRouter();
  const hydrated = useHydrated();
  const game = useGame((g) => g.game);
  const setDraft = useGame((g) => g.setDraft);
  const luckyFill = useGame((g) => g.luckyFill);
  const lockIn = useGame((g) => g.lockIn);
  const [active, setActive] = useState(() => {
    const i = game?.draft.findIndex((n) => n == null) ?? 0;
    return i < 0 ? 0 : i;
  });
  const [confirm, setConfirm] = useState(false);
  // True right after a square is picked: the next digit replaces its number instead of adding to it.
  const [fresh, setFresh] = useState(true);
  const select = (i: number) => {
    setActive(i);
    setFresh(true);
  };
  const size = game?.config.size ?? 4;
  // Everything fits on one screen, no scrolling: the board takes whatever room is left between
  // the text and the number pad, and the pad gets shorter on short phones.
  const { height } = useWindowDimensions();
  const short = height < 720;
  const keyHeight = height < 660 ? 38 : short ? 44 : height > 820 ? 54 : 50;
  const [area, setArea] = useState<{ w: number; h: number } | null>(null);
  const fit = (room: number) => (room - CELL_GAP * (size - 1)) / size;
  const cell = area ? Math.floor(Math.max(28, Math.min(fit(area.w), fit(area.h), 96))) : 0;

  if (!hydrated) return null;
  if (!game) return <Redirect href="/" />;
  if (game.phase === 'playing') return <Redirect href="/board" />;

  const max = poolSize(deck, game.config.typeMask);
  const maxDigits = String(max).length;
  const draft = game.draft;
  const problems = numberProblems(draft, max);
  const filled = draft.filter((n) => n != null).length;
  const total = draft.length;
  const badCount = problems.filter((p) => p === 'range' || p === 'duplicate').length;
  const ready = problems.every((p) => p === null);

  const nextIndex = (from: number) => {
    for (let k = 1; k <= total; k++) {
      const i = (from + k) % total;
      if (draft[i] == null) return i;
    }
    return (from + 1) % total;
  };

  const press = (k: string) => {
    buzz('select');
    if (k === 'Next') {
      select(nextIndex(active));
      return;
    }
    const current = draft[active];
    const next = draft.slice();
    if (k === '⌫') {
      const s = current == null ? '' : String(current).slice(0, -1);
      next[active] = s ? Number(s) : null;
      setDraft(next);
      setFresh(false);
      return;
    }
    let s = current == null || fresh ? '' : String(current);
    s = s.length >= maxDigits ? k : s + k; // a full square starts over
    setFresh(false);
    const n = Number(s);
    next[active] = n === 0 ? null : n;
    setDraft(next);
    // Move on once no further digit could still give a valid number.
    if (n > 0 && n * 10 > max) select(nextIndexAfter(next, active));
  };

  const nextIndexAfter = (d: (number | null)[], from: number) => {
    for (let k = 1; k <= total; k++) {
      const i = (from + k) % total;
      if (d[i] == null) return i;
    }
    return from;
  };

  const doLockIn = () => {
    setConfirm(false);
    if (lockIn()) {
      playSound('lock');
      buzz('success');
      router.replace('/board');
    }
  };

  const lockSub = !ready
    ? badCount > 0
      ? `Fix ${badCount} ${badCount === 1 ? 'square' : 'squares'}`
      : `${total - filled} left to fill`
    : undefined;

  return (
    <Screen style={{ gap: short ? 10 : 14 }}>
      <Header title="Pick your numbers" onBack={() => router.replace('/')} backLabel="Back to the start" />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
        <Muted style={{ flex: 1 }}>
          {total} different numbers from 1 to {max}.{short ? '' : " Each one hides a challenge you won't see until the game starts."}
        </Muted>
        <Text style={{ fontFamily: fonts.displayBold, fontSize: 20, color: colors.ice }}>
          {filled} / {total}
        </Text>
      </View>

      <View
        style={{ flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center' }}
        onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        {cell > 0 && (
          <View style={{ width: cell * size + CELL_GAP * (size - 1), flexDirection: 'row', flexWrap: 'wrap', gap: CELL_GAP }}>
            {draft.map((n, i) => {
              const isActive = i === active;
              const problem = problems[i];
              const bad = problem === 'range' || problem === 'duplicate';
              return (
                <Pressable
                  key={i}
                  onPress={() => {
                    buzz('select');
                    select(i);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Square ${i + 1}, ${n == null ? 'empty' : `number ${n}`}${bad ? (problem === 'duplicate' ? ', used twice' : `, not between 1 and ${max}`) : ''}${isActive ? ', selected' : ''}`}
                  style={{
                    width: cell,
                    height: cell,
                    borderRadius: Math.min(16, cell * 0.25),
                    borderWidth: isActive ? 2 : 1.5,
                    borderStyle: n == null && !isActive ? 'dashed' : 'solid',
                    borderColor: isActive ? colors.pink : bad ? colors.red : colors.line,
                    backgroundColor: isActive ? colors.raised : n == null ? 'transparent' : colors.surface,
                    boxShadow: isActive ? glow(colors.pink, 16, '73') : undefined,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: fonts.displayBold,
                      fontSize: Math.min(28, cell * 0.42),
                      color: n == null ? colors.muted : bad ? colors.red : isActive ? colors.ink : numberColor(n, max),
                    }}
                  >
                    {n ?? '–'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
      <Muted style={{ textAlign: 'center', minHeight: 19, color: badCount ? colors.red : colors.muted }}>
        {problems[active] === 'duplicate'
          ? `${draft[active]} is already on your board.`
          : problems[active] === 'range'
            ? `Pick a number from 1 to ${max}.`
            : badCount
              ? 'Some squares need a different number.'
              : ''}
      </Muted>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {KEYS.map((k) => (
          <Pressable
            key={k}
            onPress={() => press(k)}
            accessibilityRole="button"
            accessibilityLabel={k === '⌫' ? 'Delete' : k === 'Next' ? 'Next square' : k}
            style={({ pressed }) => [
              {
                width: '31%',
                flexGrow: 1,
                height: keyHeight,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.line,
                backgroundColor: colors.raised,
                alignItems: 'center',
                justifyContent: 'center',
              },
              pressed && ui.pressed,
            ]}
          >
            <Text style={{ fontFamily: fonts.display, fontSize: k === 'Next' ? 16 : 22, color: k === 'Next' ? colors.ice : colors.ink }}>
              {k}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button
          title="Lucky fill"
          kind="outline"
          style={{ flex: 1 }}
          disabled={filled === total}
          onPress={() => {
            playSound('flip');
            buzz('light');
            luckyFill();
          }}
        />
        <Button title="Lock in" subtitle={lockSub} style={{ flex: 1.4 }} disabled={!ready} onPress={() => setConfirm(true)} />
      </View>
      <ConfirmDialog
        visible={confirm}
        title="Lock in your numbers?"
        body="Your numbers can't be changed once the game starts."
        confirmLabel="Lock in"
        cancelLabel="Not yet"
        onConfirm={doLockIn}
        onCancel={() => setConfirm(false)}
      />
    </Screen>
  );
}
