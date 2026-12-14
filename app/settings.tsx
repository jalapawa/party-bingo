import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { Text, View } from 'react-native';

import { Header, Muted, Panel, Screen, Toggle } from '../components/ui';
import { deck } from '../content/deck';
import { useSettings } from '../store/settings';
import { colors, fonts } from '../theme';

export default function SettingsScreen() {
  const router = useRouter();
  const sound = useSettings((s) => s.sound);
  const setSound = useSettings((s) => s.setSound);
  return (
    <Screen scroll>
      <Header title="Settings" onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <Panel style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 17, color: colors.ink }}>Sound effects</Text>
          <Muted>Flips, confirmations and bingo</Muted>
        </View>
        <Toggle label="Sound effects" value={sound} onChange={setSound} />
      </Panel>
      <Panel>
        <Text style={{ fontFamily: fonts.display, fontSize: 17, color: colors.ink }}>How to play</Text>
        <Muted>
          1. One person sets up and creates a game. Everyone else scans its QR code, in the app or with their phone camera.
          {'\n'}2. Everyone types their own numbers into their board and locks them in. The same number hides the same challenge
          for everyone.{'\n'}3. Flip a number to see its keyword, tap the keyword to read the challenge.{'\n'}4. Do it, then
          have someone who saw it confirm with their PIN or witness QR.{'\n'}5. A full row, column or diagonal is a bingo.
        </Muted>
      </Panel>
      <Muted style={{ textAlign: 'center', marginTop: 'auto', fontSize: 12 }}>
        Party Bingo {Constants.expoConfig?.version ?? ''} · challenge list v{deck.version}
      </Muted>
    </Screen>
  );
}
