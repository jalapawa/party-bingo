import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { ShownChallenge } from '../engine/types';
import { colors, fonts } from '../theme';
import { buzz } from './haptics';
import { HarderIcon, PencilIcon, ShuffleIcon } from './icons';
import { Button, Muted, styles as ui } from './ui';

export type SkipKind = 'harder' | 'random' | 'write';

interface Props {
  challenge: ShownChallenge;
  left: number;
  allowed: number;
  /** Difficulty a harder skip draws from, or null when there is nothing harder. */
  harderStars: number | null;
  onBack: () => void;
  onPick: (kind: SkipKind) => void;
}

/** The three ways to skip a challenge. Pick one, then the pink button goes on with it. */
export function SkipMenu({ challenge, left, allowed, harderStars, onBack, onPick }: Props) {
  const [picked, setPicked] = useState<SkipKind>(harderStars ? 'harder' : 'random');
  const { stars } = challenge;
  const harderText = harderStars
    ? `Goes from ${stars} ${stars === 1 ? 'star' : 'stars'} to ${harderStars}. Nobody has to confirm.`
    : stars === 0
      ? 'Not for written challenges.'
      : stars === 3
        ? 'This is already the hardest level.'
        : 'There are no harder ones left.';
  const options = [
    { kind: 'harder', title: 'Draw a harder one', text: harderText, Icon: HarderIcon, off: !harderStars },
    { kind: 'random', title: 'Draw a random one', text: 'Any difficulty. Another player confirms.', Icon: ShuffleIcon, off: false },
    { kind: 'write', title: 'Let someone write one', text: 'Another player confirms and writes it.', Icon: PencilIcon, off: false },
  ] as const;

  return (
    <>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={ui.dialogTitle}>Skip {challenge.keyword}</Text>
          <Muted>{left === 1 ? 'This uses your last skip.' : `${left} skips left. This uses one.`}</Muted>
        </View>
        <View style={{ flexDirection: 'row', gap: 5, paddingTop: 10 }}>
          {Array.from({ length: allowed }, (_, k) => (
            <View key={k} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: k < left ? colors.pink : colors.line }} />
          ))}
        </View>
      </View>
      {options.map(({ kind, title, text, Icon, off }) => {
        const on = picked === kind;
        return (
          <Pressable
            key={kind}
            disabled={off}
            onPress={() => {
              buzz('select');
              setPicked(kind);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled: off }}
            accessibilityLabel={`${title}. ${text}`}
            style={({ pressed }) => [
              {
                minHeight: 78,
                paddingVertical: 12,
                paddingHorizontal: 14,
                borderRadius: 18,
                borderWidth: 2,
                borderColor: on ? colors.pink : colors.line,
                backgroundColor: on ? colors.raised : colors.surface,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
              },
              off && { opacity: 0.5 },
              pressed && ui.pressed,
            ]}
          >
            <View
              style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colors.night, alignItems: 'center', justifyContent: 'center' }}
            >
              <Icon color={on ? colors.pink : colors.soft} size={24} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontFamily: fonts.display, fontSize: 18, lineHeight: 23, color: colors.ink }}>{title}</Text>
              <Text style={{ fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.soft }}>{text}</Text>
            </View>
          </Pressable>
        );
      })}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title="Back" kind="quiet" height={50} style={{ flex: 1 }} onPress={onBack} />
        <Button title={picked === 'harder' ? 'Draw' : 'Next'} height={50} style={{ flex: 1.4 }} onPress={() => onPick(picked)} />
      </View>
    </>
  );
}
