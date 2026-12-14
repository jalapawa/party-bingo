import { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';

import type { Cell } from '../engine/board';
import type { Challenge } from '../engine/types';
import { typeById } from '../content/deck';
import { colors, fonts, glow, numberColor } from '../theme';
import { CheckIcon, LockIcon, Stars } from './icons';

interface Props {
  cell: Cell;
  challenge: Challenge | undefined;
  size: number;
  max: number;
  blocked: boolean;
  inLine: boolean;
  /** Set when this square's line was just finished: a light runs along the line. */
  celebrate?: { id: number; delay: number };
  onPress: () => void;
}

/** One bingo square: hidden number, open keyword, or done. Turns over when flipped. */
export function BoardCell({ cell, challenge, size, max, blocked, inLine, celebrate, onPress }: Props) {
  const turn = useRef(new Animated.Value(cell.state === 'hidden' ? 0 : 1)).current;
  const prev = useRef(cell.state);
  useEffect(() => {
    if (prev.current === 'hidden' && cell.state !== 'hidden') {
      turn.setValue(0);
      Animated.spring(turn, { toValue: 1, useNativeDriver: false, friction: 7, tension: 60 }).start();
    }
    prev.current = cell.state;
  }, [cell.state, turn]);

  // Bingo: the square jumps and flashes gold, one after another along the line.
  const flash = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!celebrate) return;
    flash.setValue(0);
    Animated.sequence([
      Animated.delay(celebrate.delay),
      Animated.timing(flash, { toValue: 1, duration: 180, useNativeDriver: false }),
      Animated.spring(flash, { toValue: 0, friction: 4, tension: 40, useNativeDriver: false }),
    ]).start();
  }, [celebrate?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const type = challenge ? typeById[challenge.type] : undefined;
  const color = type?.color ?? colors.line;
  const { state } = cell;

  let borderColor: string = colors.line;
  let borderWidth = 1.5;
  let backgroundColor: string = colors.surface;
  let boxShadow: string | undefined;
  if (state === 'open') {
    borderColor = color;
    borderWidth = 2;
    backgroundColor = colors.raised;
    boxShadow = glow(color, 14, '55');
  }
  if (state === 'done') {
    borderColor = inLine ? colors.gold : color;
    borderWidth = inLine ? 3 : 2;
    backgroundColor = color;
    boxShadow = inLine ? glow(colors.gold, 16, '8C') : undefined;
  }

  const label =
    state === 'hidden'
      ? `Number ${cell.n}, ${challenge?.stars ?? 1} star${challenge?.stars === 1 ? '' : 's'}${blocked ? ', locked for now' : ', tap to flip'}`
      : state === 'open'
        ? `${challenge?.keyword}, open. Tap to read`
        : `${challenge?.keyword}, done`;
  const keyFont = size < 60 ? 10 : 12;

  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        transform: [
          { perspective: 600 },
          { scale: flash.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] }) },
          { rotateY: turn.interpolate({ inputRange: [0, 1], outputRange: state === 'hidden' ? ['0deg', '0deg'] : ['90deg', '0deg'] }) },
        ],
      }}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => ({
          flex: 1,
          borderRadius: 16,
          borderWidth,
          borderColor,
          backgroundColor,
          boxShadow,
          opacity: blocked ? 0.5 : 1,
          alignItems: 'center',
          justifyContent: 'center',
          padding: 4,
          // Always an array: switching transform to undefined crashes on Android.
          transform: [{ scale: pressed ? 0.96 : 1 }],
        })}
      >
        {state === 'hidden' && (
          <>
            <Text style={{ fontFamily: fonts.displayBold, fontSize: Math.min(30, size * 0.42), color: numberColor(cell.n, max) }}>
              {cell.n}
            </Text>
            {challenge && (
              <View style={{ position: 'absolute', bottom: Math.max(5, size * 0.09) }}>
                <Stars n={challenge.stars} size={Math.max(9, Math.min(14, size * 0.15))} on={colors.gold} off={colors.line} />
              </View>
            )}
            {blocked && (
              <View style={{ position: 'absolute', top: 6, right: 6 }}>
                <LockIcon color={colors.muted} size={12} />
              </View>
            )}
          </>
        )}
        {state === 'open' && (
          <>
            <Text style={{ position: 'absolute', top: 5, left: 8, fontFamily: fonts.bodySemi, fontSize: 10, color: colors.muted }}>
              {cell.n}
            </Text>
            {challenge && (
              <View style={{ position: 'absolute', top: 7, right: 7 }}>
                <Stars n={challenge.stars} size={8} gap={1} on={colors.gold} off={colors.line} />
              </View>
            )}
            <Text
              numberOfLines={2}
              adjustsFontSizeToFit
              style={{
                fontFamily: fonts.displayBold,
                fontSize: keyFont,
                lineHeight: keyFont + 2,
                letterSpacing: 0.5,
                textAlign: 'center',
                color: colors.ink,
              }}
            >
              {challenge?.keyword}
            </Text>
            <View style={{ position: 'absolute', bottom: 7, width: 22, height: 4, borderRadius: 2, backgroundColor: color }} />
          </>
        )}
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: -2,
            left: -2,
            right: -2,
            bottom: -2,
            borderRadius: 16,
            backgroundColor: colors.gold,
            opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.85] }),
            boxShadow: glow(colors.gold, 28, 'CC'),
          }}
        />
        {state === 'done' && (
          <>
            <CheckIcon color={colors.cardInk} size={size < 60 ? 20 : 26} strokeWidth={3.5} />
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{ fontFamily: fonts.displayBold, fontSize: 10, lineHeight: 12, textAlign: 'center', color: colors.cardInk }}
            >
              {challenge?.keyword}
            </Text>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}
