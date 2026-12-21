import { useEffect, useState } from 'react';
import { Text } from 'react-native';

import type { WrittenChallenge } from '../engine/types';
import { colors, fonts } from '../theme';
import { StarIcon } from './icons';
import { Button, Dialog, styles as ui } from './ui';
import { WritePanel } from './WritePanel';

/** Tapping a star square: first "someone else writes this one", then the form for that player. */
export function StarDialog({ visible, onClose, onSave }: { visible: boolean; onClose: () => void; onSave: (c: WrittenChallenge) => void }) {
  const [writing, setWriting] = useState(false);
  useEffect(() => setWriting(false), [visible]);
  return (
    <Dialog
      visible={visible}
      onClose={onClose}
      glowColor={colors.gold}
      form={writing}
      style={writing ? undefined : { alignItems: 'center' }}
    >
      {writing ? (
        <WritePanel onBack={() => setWriting(false)} onSave={onSave} />
      ) : (
        <>
          <StarIcon size={92} pencil />
          <Text style={[ui.dialogTitle, { textAlign: 'center' }]}>Someone else writes this one</Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 24, textAlign: 'center', color: colors.soft }}>
            Hand your phone to another player. They write a challenge here for you.
          </Text>
          <Button title="I'm the other player" style={{ alignSelf: 'stretch', marginTop: 4 }} onPress={() => setWriting(true)} />
          <Button title="Not yet" kind="quiet" height={50} style={{ alignSelf: 'stretch' }} onPress={onClose} />
        </>
      )}
    </Dialog>
  );
}
