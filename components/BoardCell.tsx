import { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';

import { isStar, type Cell } from '../engine/board';
import type { ShownChallenge } from '../engine/types';
import { typeById } from '../content/deck';
import { colors, fonts, glow, numberColor } from '../theme';
import { CheckIcon, LockIcon, StarIcon } from './icons';

interface Props {
  cell: Cell;
  /** Undefined on a star square nobody has written a challenge for yet. */
  challenge: ShownChallenge | undefined;
  size: number;
  max: number;
  blocked: boolean;
  inLine: boolean;
  /** Set when this square's line was just finished: a light runs along the line. */
  celebrate?: { id: number; delay: number };
  onPress: () => void;
}

/** One bingo square: hidden number or star, open keyword, or done. Turns over when flipped. */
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
  const star = isStar(cell);

  let borderColor: string = colors.line;
  let borderWidth = 1.5;
  let backgroundColor: string = colors.surface;
  let boxShadow: string | undefined;
  if (star) borderColor = colors.gold;
  if (state === 'open') {
    borderColor = color;
    borderWidth = 2;
    backgroundColor = colors.raised;
    boxShadow = glow(color, 14, '55');
  }
  if (state === 'done') {
    borderColor = inLine ? (color === colors.gold ? colors.goldLight : colors.gold) : color;
    borderWidth = inLine ? 3 : 2;
    backgroundColor = color;
    boxShadow = inLine ? glow(colors.gold, 16, '8C') : undefined;
  }

  const label =
    state === 'hidden'
      ? `${star ? 'Star square, someone else writes this challenge' : `Number ${cell.n}`}${blocked ? ', locked for now' : star ? ', tap to open' : ', tap to flip'}`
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
            {cell.n == null ? (
              <StarIcon size={size * 0.64} pencil />
            ) : (
              <Text style={{ fontFamily: fonts.displayBold, fontSize: Math.min(30, size * 0.42), color: numberColor(cell.n, max) }}>
                {cell.n}
              </Text>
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
            {cell.n == null ? (
              <View style={{ position: 'absolute', top: 5, left: 7 }}>
                <StarIcon size={11} />
              </View>
            ) : (
              <Text style={{ position: 'absolute', top: 5, left: 8, fontFamily: fonts.bodySemi, fontSize: 10, color: colors.muted }}>
                {cell.n}
              </Text>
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
