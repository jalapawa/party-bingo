import { Text } from 'react-native';

import { colors, fonts } from '../theme';
import { StarIcon } from './icons';
import { Button, Dialog, styles as ui } from './ui';

/** Explains star squares, once per game, after the first star was placed. */
export function StarInfoDialog({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Dialog visible={visible} onClose={onClose} glowColor={colors.gold} style={{ alignItems: 'center' }}>
      <StarIcon size={92} />
      <Text style={[ui.dialogTitle, { textAlign: 'center' }]}>This is a star square</Text>
      <Text style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 24, textAlign: 'center', color: colors.soft }}>
        It has no number. During the game, another player writes a challenge here for you.
      </Text>
      <Button title="Got it" style={{ alignSelf: 'stretch', marginTop: 4 }} onPress={onClose} />
    </Dialog>
  );
}
