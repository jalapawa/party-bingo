import { Text, View } from 'react-native';

import { deck, typeById } from '../content/deck';
import { optionalTypesInMask, poolSize } from '../engine/deck';
import type { GameConfig } from '../engine/types';
import { colors, fonts } from '../theme';
import { Panel } from './ui';

const count = (n: number, one: string) => `${n === 0 ? 'no' : n} ${one}${n === 1 ? '' : 's'}`;

// Non-breaking spaces keep each rule on one line, so a "3" never ends up apart from its "skips".
export const rulesText = (c: GameConfig) =>
  [
    c.openLimit === 0 ? 'no open limit' : `${c.openLimit} open at once`,
    c.cooldownMin === 0 ? 'no cooldown' : `${c.cooldownMin} min cooldown`,
    count(c.skips, 'skip'),
    count(c.starSquares, 'star square'),
  ]
    .map((rule) => rule.replace(/ /g, '\u00A0'))
    .join(' · ');

/** Board, rules and chips for the optional types a game has on (the always-on ones aren't shown). */
export function GameSummary({ config, code }: { config: GameConfig; code?: string }) {
  const types = optionalTypesInMask(deck, config.typeMask);
  const row = { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'baseline' as const, gap: 8 };
  const key = { fontFamily: fonts.body, fontSize: 13, color: colors.muted };
  const val = { fontFamily: fonts.display, fontSize: 15, color: colors.ink, flexShrink: 1, textAlign: 'right' as const };
  return (
    <Panel>
      {code && (
        <View style={row}>
          <Text style={key}>Game</Text>
          <Text style={[val, { fontFamily: fonts.displayBold, fontSize: 18, letterSpacing: 2, color: colors.ice }]}>{code}</Text>
        </View>
      )}
      <View style={row}>
        <Text style={key}>Board</Text>
        <Text style={val}>
          {config.size}×{config.size} · {poolSize(deck, config.typeMask)} challenges
        </Text>
      </View>
      <View style={row}>
        <Text style={key}>Rules</Text>
        <Text style={val}>{rulesText(config)}</Text>
      </View>
      {types.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {types.map((id) => (
            <View
              key={id}
              style={{
                height: 24,
                paddingHorizontal: 10,
                borderRadius: 12,
                borderWidth: 1.5,
                borderColor: typeById[id].color,
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontFamily: fonts.bodySemi, fontSize: 12, color: colors.ink }}>{typeById[id].label}</Text>
            </View>
          ))}
        </View>
      )}
    </Panel>
  );
}
