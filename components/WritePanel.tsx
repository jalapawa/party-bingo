import { useState } from 'react';
import { Text, TextInput, View, type TextInputProps } from 'react-native';

import type { WrittenChallenge } from '../engine/types';
import { AUTHOR_MAX, DEFAULT_KEYWORD, KEYWORD_MAX, TEXT_MAX, writtenChallenge } from '../engine/written';
import { colors, fonts } from '../theme';
import { Button, styles as ui } from './ui';

/** The form another player fills in on this player's phone to write their challenge. */
export function WritePanel({ onBack, onSave }: { onBack: () => void; onSave: (c: WrittenChallenge) => void }) {
  const [text, setText] = useState('');
  const [author, setAuthor] = useState('');
  const [keyword, setKeyword] = useState('');
  const result = writtenChallenge(text, keyword, author);
  return (
    <>
      <View>
        <Text style={ui.dialogTitle}>Write their challenge</Text>
        <Text style={{ fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.soft }}>
          For the player who handed you this phone.
        </Text>
      </View>
      <View style={{ gap: 6 }}>
        <Text style={label}>What do they have to do?</Text>
        <TextInput
          value={text}
          onChangeText={setText}
          multiline
          maxLength={TEXT_MAX}
          placeholder="Something they can do tonight"
          placeholderTextColor={colors.muted}
          accessibilityLabel="What do they have to do?"
          style={[input, { height: 104, paddingVertical: 12, borderColor: colors.gold, textAlignVertical: 'top', fontSize: 17, lineHeight: 24 }]}
        />
        <Text style={{ textAlign: 'right', fontFamily: fonts.body, fontSize: 12, color: colors.muted }}>
          {text.length} / {TEXT_MAX}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <SmallField title="Your name" hint="optional, on the card" value={author} onChangeText={setAuthor} maxLength={AUTHOR_MAX} placeholder="Author" autoCapitalize="words" />
        <SmallField
          title="Short name"
          hint="optional, on the board"
          value={keyword}
          onChangeText={setKeyword}
          maxLength={KEYWORD_MAX}
          placeholder={DEFAULT_KEYWORD}
          autoCapitalize="characters"
          // Shown in capitals only by style: rewriting the text while typing doubles letters on Android.
          style={{ textTransform: 'uppercase' }}
        />
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
        <Button title="Back" kind="quiet" height={50} style={{ flex: 1 }} onPress={onBack} />
        <Button title="Save" height={50} style={{ flex: 1.4 }} disabled={!result} onPress={() => result && onSave(result)} />
      </View>
    </>
  );
}

function SmallField({ title, hint, style, ...props }: TextInputProps & { title: string; hint: string }) {
  return (
    <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
      <View>
        <Text style={label}>{title}</Text>
        <Text style={{ fontFamily: fonts.body, fontSize: 12, lineHeight: 16, color: colors.muted }}>{hint}</Text>
      </View>
      <TextInput
        {...props}
        autoCorrect={false}
        placeholderTextColor={colors.muted}
        accessibilityLabel={title}
        style={[input, { height: 50, fontFamily: fonts.display, fontSize: 16 }, style]}
      />
    </View>
  );
}

const label = { fontFamily: fonts.display, fontSize: 16, lineHeight: 20, color: colors.ink };
const input = {
  width: '100%' as const,
  borderRadius: 16,
  borderWidth: 1.5,
  borderColor: colors.line,
  backgroundColor: colors.night,
  color: colors.ink,
  paddingHorizontal: 12,
  fontFamily: fonts.body,
};
