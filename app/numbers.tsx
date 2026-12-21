// Screen 2: pick your numbers. Every square gets a different number from 1 to the pool size,
// or a star from under the board: another player writes that challenge during the game.

import { Redirect, useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { CELL_GAP } from '../components/boardSize';
import { DragHandle, type Point } from '../components/DragHandle';
import { buzz } from '../components/haptics';
import { StarIcon } from '../components/icons';
import { playSound } from '../components/sounds';
import { StarInfoDialog } from '../components/StarInfoDialog';
import { Button, ConfirmDialog, Header, Muted, Screen, styles as ui } from '../components/ui';
import { deck } from '../content/deck';
import { numberProblems, starsPlaced, type SquarePick } from '../engine/board';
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
  const moveStar = useGame((g) => g.moveStar);
  const markStarInfoSeen = useGame((g) => g.markStarInfoSeen);
  const [active, setActive] = useState(() => {
    const i = game?.draft.findIndex((n) => n == null) ?? 0;
    return i < 0 ? 0 : i;
  });
  const [confirm, setConfirm] = useState(false);
  const [starInfo, setStarInfo] = useState(false);
  // A star being dragged: where it came from (null = the row under the board), where the finger
  // is within this screen, and the square under it.
  const [drag, setDrag] = useState<{ from: number | null; at: Point; over: number | null } | null>(null);
  // Tapping a star instead of dragging it: the next square tapped gets it.
  const [armed, setArmed] = useState(false);
  const boardRef = useRef<ComponentRef<typeof View>>(null);
  const layerRef = useRef<ComponentRef<typeof View>>(null);
  // Page positions of the board and of this screen, measured whenever the layout changes.
  const boardAt = useRef<Point>({ x: 0, y: 0 });
  const layerAt = useRef<Point>({ x: 0, y: 0 });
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
    // On a star, typing starts a number and the star goes back under the board.
    const current = draft[active] === 'star' ? null : (draft[active] as number | null);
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

  const nextIndexAfter = (d: SquarePick[], from: number) => {
    for (let k = 1; k <= total; k++) {
      const i = (from + k) % total;
      if (d[i] == null) return i;
    }
    return from;
  };

  const measure = () => {
    boardRef.current?.measure((_x, _y, _w, _h, x, y) => (boardAt.current = { x, y }));
    layerRef.current?.measure((_x, _y, _w, _h, x, y) => (layerAt.current = { x, y }));
  };
  const squareAt = (p: Point): number | null => {
    const step = cell + CELL_GAP;
    const col = Math.floor((p.x - boardAt.current.x) / step);
    const row = Math.floor((p.y - boardAt.current.y) / step);
    return col >= 0 && row >= 0 && col < size && row < size ? row * size + col : null;
  };

  const starsLeft = Math.max(0, game.config.starSquares - starsPlaced(draft));
  const placeStar = (from: number | null, to: number | null) => {
    setArmed(false);
    if (!moveStar(from, to)) return;
    playSound('select');
    buzz('light');
    const after = useGame.getState().game?.draft ?? draft;
    if (to != null) select(nextIndexAfter(after, to));
    if (to != null && !game.starInfoSeen) {
      markStarInfoSeen();
      setStarInfo(true);
    }
  };
  const dragFrom = (from: number | null) => ({
    onDrag: (p: Point) => {
      if (!drag) {
        measure();
        buzz('select');
      }
      setArmed(false);
      setDrag({ from, at: { x: p.x - layerAt.current.x, y: p.y - layerAt.current.y }, over: squareAt(p) });
    },
    onDrop: (p: Point) => {
      setDrag(null);
      placeStar(from, squareAt(p));
    },
    onCancel: () => setDrag(null),
  });
  const starSize = short ? 40 : 52;
  const ghostSize = starSize * 1.4;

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
        {/* What's wrong with the chosen square, or how many need another number. */}
        <Muted style={{ flex: 1, color: badCount ? colors.red : colors.muted }} accessibilityLiveRegion="polite">
          {problems[active] === 'duplicate'
            ? `${draft[active]} is already on your board.`
            : problems[active] === 'range'
              ? `Pick a number from 1 to ${max}.`
              : badCount
                ? 'Some squares need a different number.'
                : `Choose numbers 1–${max}`}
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
          <View
            ref={boardRef}
            onLayout={measure}
            style={{ width: cell * size + CELL_GAP * (size - 1), flexDirection: 'row', flexWrap: 'wrap', gap: CELL_GAP }}
          >
            {draft.map((n, i) => {
              const star = n === 'star';
              const isTarget = drag?.over === i;
              const isActive = i === active && !drag;
              const problem = problems[i];
              const bad = problem === 'range' || problem === 'duplicate';
              const what = star ? 'star, someone else writes this challenge' : n == null ? 'empty' : `number ${n}`;
              return (
                <DragHandle key={i} enabled={star} {...dragFrom(i)}>
                  <Pressable
                    onPress={() => {
                      if (armed && !star) {
                        placeStar(null, i);
                        return;
                      }
                      buzz('select');
                      setArmed(false);
                      select(i);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Square ${i + 1}, ${what}${bad ? (problem === 'duplicate' ? ', used twice' : `, not between 1 and ${max}`) : ''}${isActive ? ', selected' : ''}`}
                    style={{
                      width: cell,
                      height: cell,
                      borderRadius: Math.min(16, cell * 0.25),
                      borderWidth: isTarget ? 3 : isActive || star ? 2 : 1.5,
                      borderStyle: n == null && !isActive && !isTarget ? 'dashed' : 'solid',
                      borderColor: isTarget ? colors.gold : isActive ? colors.pink : bad ? colors.red : star ? colors.gold : colors.line,
                      backgroundColor: isTarget || isActive ? colors.raised : n == null ? 'transparent' : colors.surface,
                      boxShadow: isTarget ? glow(colors.gold, 20, '8C') : isActive ? glow(colors.pink, 16, '73') : undefined,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {star ? (
                      <View style={{ opacity: drag?.from === i ? 0.2 : 1 }}>
                        <StarIcon size={cell * 0.66} />
                      </View>
                    ) : (
                      <Text
                        style={{
                          fontFamily: fonts.displayBold,
                          fontSize: Math.min(28, cell * 0.42),
                          color: n == null ? colors.muted : bad ? colors.red : isActive ? colors.ink : numberColor(n, max),
                        }}
                      >
                        {n ?? '–'}
                      </Text>
                    )}
                  </Pressable>
                </DragHandle>
              );
            })}
          </View>
        )}
      </View>

      {/* The stars this game allows. Drag one onto a square, or tap it and then a square. Placed ones fade. */}
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
        {Array.from({ length: game.config.starSquares }, (_, k) => {
          const left = k < starsLeft;
          const lifted = drag?.from === null && k === starsLeft - 1;
          return (
            <DragHandle key={k} enabled={left} {...dragFrom(null)}>
              <Pressable
                disabled={!left}
                onPress={() => {
                  buzz('select');
                  setArmed(!armed);
                }}
                accessibilityRole="button"
                accessibilityLabel={left ? 'Star. Drag it onto a square, or tap it and then a square' : 'Star, already placed'}
                accessibilityState={{ disabled: !left, selected: armed && left }}
                style={{
                  padding: 3,
                  borderRadius: 16,
                  borderWidth: 2,
                  borderColor: armed && k === starsLeft - 1 ? colors.gold : 'transparent',
                  opacity: left && !lifted ? 1 : 0.2,
                }}
              >
                <StarIcon size={starSize} />
              </Pressable>
            </DragHandle>
          );
        })}
      </View>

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
      <StarInfoDialog visible={starInfo} onClose={() => setStarInfo(false)} />

      {/* The star under the finger, above everything else. */}
      <View ref={layerRef} onLayout={measure} style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
        {drag && (
          <View style={{ position: 'absolute', left: drag.at.x - ghostSize / 2, top: drag.at.y - ghostSize / 2 }}>
            <StarIcon size={ghostSize} />
          </View>
        )}
      </View>
    </Screen>
  );
}
