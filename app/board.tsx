// Screen 3: play the board. Flip numbers into challenges within the open limit
// and cooldown, get them confirmed, complete lines.

import { Redirect, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { BoardCell } from '../components/BoardCell';
import { CELL_GAP, useCellSize } from '../components/boardSize';
import { ChallengeDialog } from '../components/ChallengeDialog';
import { buzz } from '../components/haptics';
import { ClockIcon, KeyIcon, QrIcon } from '../components/icons';
import { playSound } from '../components/sounds';
import { ConfirmDialog, Header, IconButton, Muted, Panel, Screen } from '../components/ui';
import { formatMs, useNow } from '../components/useNow';
import { deck } from '../content/deck';
import { completedLines, flipStatus, isFullBoard, openCount } from '../engine/board';
import { challengeFor, gamePool } from '../engine/deck';
import { useGame } from '../store/game';
import { useHydrated } from '../store/useHydrated';
import { colors, fonts, glow } from '../theme';

export default function BoardScreen() {
  const router = useRouter();
  const hydrated = useHydrated();
  const now = useNow(1000);
  const store = useGame();
  const game = store.game;
  const [selected, setSelected] = useState<number | null>(null);
  const [nudge, setNudge] = useState('');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const size = game?.config.size ?? 4;
  const cellSize = useCellSize(size, 280);
  const pool = useMemo(() => (game ? gamePool(deck, game.config) : []), [game?.code]); // eslint-disable-line react-hooks/exhaustive-deps

  const status = game ? flipStatus(game.cells, game.config, game.cooldownEnd, now) : null;
  const lines = game ? completedLines(game.cells, size) : [];
  const full = game ? isFullBoard(game.cells) : false;

  // Little buzz when the cooldown runs out while the board is open.
  const readyNow = status?.kind === 'ready';
  const [wasReady, setWasReady] = useState(readyNow);
  useEffect(() => {
    if (readyNow && !wasReady) buzz('light');
    setWasReady(readyNow);
  }, [readyNow]); // eslint-disable-line react-hooks/exhaustive-deps

  // A new bingo line (or a full board) gets the banner and a chime.
  const showBanner = !!game && lines.length > game.linesSeen;
  useEffect(() => {
    if (showBanner) {
      playSound('chime');
      buzz('success');
    }
  }, [showBanner, lines.length]);

  if (!hydrated) return null;
  if (!game) return <Redirect href="/" />;
  if (game.phase !== 'playing') return <Redirect href="/numbers" />;

  const open = openCount(game.cells);
  const done = game.cells.filter((c) => c.state === 'done').length;
  const total = game.cells.length;
  const lineSet = new Set(lines.flat());
  const max = pool.length;

  let cdText = 'Ready to flip';
  let cdColor: string = colors.green;
  let hint = 'Tap a number to flip it. Tap a keyword to read the full challenge.';
  if (status?.kind === 'limit') {
    cdText = 'Limit reached';
    cdColor = colors.amber;
    hint = `${game.config.openLimit === 1 ? 'A challenge is' : `${game.config.openLimit} challenges are`} open. Finish one to flip another.`;
  } else if (status?.kind === 'cooldown') {
    cdText = `Next flip in ${formatMs(status.msLeft)}`;
    cdColor = colors.ice;
    hint = 'Cooling down. Use the time to finish an open challenge.';
  } else if (status?.kind === 'allFlipped') {
    cdText = 'All flipped';
    cdColor = colors.muted;
    hint = full ? 'Full board. What a night!' : 'Every number is flipped. Finish the open ones.';
  }

  const tap = (i: number) => {
    const cell = game.cells[i];
    if (cell.state !== 'hidden') {
      playSound('tap');
      setSelected(i);
      return;
    }
    if (store.flipCell(i, Date.now())) {
      playSound('flip');
      buzz('impact');
      setNudge('');
      // Show the new challenge straight away.
      setSelected(i);
    } else {
      buzz('light');
      setNudge(status?.kind === 'cooldown' ? `Wait ${formatMs(status.msLeft)} for the next flip.` : hint);
    }
  };

  const sel = selected != null ? game.cells[selected] : null;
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
            Open {open}/{game.config.openLimit}
          </Text>
          <View style={{ flexDirection: 'row', gap: 5 }}>
            {Array.from({ length: game.config.openLimit }, (_, k) => (
              <View key={k} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: k < open ? colors.pink : colors.line }} />
            ))}
          </View>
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
            challenge={challengeFor(pool, c.n)}
            size={cellSize}
            max={max}
            blocked={c.state === 'hidden' && status?.kind !== 'ready'}
            inLine={lineSet.has(i)}
            onPress={() => tap(i)}
          />
        ))}
      </View>

      <Muted style={{ textAlign: 'center' }}>{nudge || hint}</Muted>

      <Panel style={{ marginTop: 'auto' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <Legend label="Hidden" box={{ borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.surface }} />
          <Legend label="Open" box={{ borderWidth: 2, borderColor: colors.violet, backgroundColor: colors.raised }} />
          <Legend label="Done" box={{ backgroundColor: colors.ice }} />
          <Legend label="Bingo line" box={{ borderWidth: 2, borderColor: colors.gold }} />
        </View>
        <Pressable onPress={() => setConfirmLeave(true)} accessibilityRole="button" hitSlop={8}>
          <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.muted, textDecorationLine: 'underline' }}>
            Leave this game
          </Text>
        </Pressable>
      </Panel>

      {showBanner && (
        <Pressable
          onPress={() => store.markLinesSeen(lines.length)}
          accessibilityRole="button"
          accessibilityLabel={`${full ? 'Full board' : 'Bingo'}! Tap to keep playing`}
          style={{
            position: 'absolute',
            left: 20,
            right: 20,
            top: '35%',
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
          <Text
            style={{
              fontFamily: fonts.displayBold,
              fontSize: full ? 44 : 52,
              lineHeight: 54,
              color: colors.gold,
              textShadowColor: 'rgba(255,210,77,0.6)',
              textShadowRadius: 22,
            }}
          >
            {full ? 'FULL BOARD!' : 'BINGO!'}
          </Text>
          <Muted style={{ fontSize: 14, textAlign: 'center' }}>
            {linesText} · {full ? 'every challenge done' : 'tap to keep going for a full board'}
          </Muted>
        </Pressable>
      )}

      <ChallengeDialog
        cell={sel}
        challenge={sel ? challengeFor(pool, sel.n) : undefined}
        config={game.config}
        ownPin={game.pin}
        lockUntil={game.lockUntil}
        wrongTries={game.wrongTries}
        onClose={() => setSelected(null)}
        onWrongPin={() => store.wrongPin(Date.now())}
        onConfirmed={(witness) => {
          store.completeCell(selected!, witness, Date.now());
          setSelected(null);
          playSound('reveal');
          buzz('success');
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

function Legend({ label, box }: { label: string; box: object }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={[{ width: 14, height: 14, borderRadius: 4 }, box]} />
      <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.muted }}>{label}</Text>
    </View>
  );
}
