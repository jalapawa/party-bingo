// The challenge card (light, like RankIt's prompt card) and the dark
// "Get it confirmed" panel with the witness PIN pad and the QR scanner.

import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { typeById } from '../content/deck';
import type { Cell } from '../engine/board';
import type { Challenge, GameConfig } from '../engine/types';
import { checkWitnessPin, checkWitnessQr } from '../engine/witness';
import { colors, fonts } from '../theme';
import { buzz } from './haptics';
import { Scanner, SCANNER_AVAILABLE } from './Scanner';
import { playSound } from './sounds';
import { Button, Dialog, Muted, styles as ui } from './ui';
import { formatMs, useNow } from './useNow';

interface Props {
  cell: Cell | null;
  challenge: Challenge | undefined;
  config: GameConfig;
  ownPin: string;
  lockUntil: number;
  wrongTries: number;
  onClose: () => void;
  onConfirmed: (witnessPin: string) => void;
  onWrongPin: () => void;
}

export function ChallengeDialog(props: Props) {
  const { cell, challenge } = props;
  const [confirming, setConfirming] = useState(false);
  useEffect(() => setConfirming(false), [cell?.n]);
  const visible = !!cell && !!challenge;
  const type = challenge ? typeById[challenge.type] : undefined;
  const color = type?.color ?? colors.line;
  const close = () => {
    setConfirming(false);
    props.onClose();
  };

  return (
    <Dialog visible={visible} onClose={close} light={!confirming} glowColor={color}>
      {visible && !confirming && (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ height: 28, paddingHorizontal: 12, borderRadius: 14, backgroundColor: color, justifyContent: 'center' }}>
              <Text style={{ fontFamily: fonts.display, fontSize: 13, color: colors.cardInk }}>{type?.label}</Text>
            </View>
            <Text style={{ fontFamily: fonts.displayBold, fontSize: 18, color: '#6B6790' }}>#{cell!.n}</Text>
          </View>
          <Text style={{ fontFamily: fonts.displayBold, fontSize: 34, lineHeight: 38, color: colors.cardInk }}>
            {challenge!.keyword}
          </Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 18, lineHeight: 26, color: colors.cardInk }}>{challenge!.text}</Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.cardMuted }}>
            {cell!.state === 'open'
              ? 'Someone who saw you do it confirms with their PIN or QR.'
              : 'Completed.'}
          </Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
            <Pressable
              onPress={close}
              accessibilityRole="button"
              style={({ pressed }) => [
                {
                  flex: 1,
                  height: 52,
                  borderRadius: 16,
                  borderWidth: 2,
                  borderColor: colors.cardLine,
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                pressed && ui.pressed,
              ]}
            >
              <Text style={{ fontFamily: fonts.display, fontSize: 17, color: colors.cardInk }}>
                {cell!.state === 'open' ? 'Not yet' : 'Close'}
              </Text>
            </Pressable>
            {cell!.state === 'open' && (
              <Button title="Get it confirmed" height={52} style={{ flex: 1.5 }} onPress={() => setConfirming(true)} />
            )}
          </View>
        </>
      )}
      {visible && confirming && (
        <ConfirmPanel {...props} challenge={challenge!} onBack={() => setConfirming(false)} />
      )}
    </Dialog>
  );
}

function ConfirmPanel(props: Props & { challenge: Challenge; onBack: () => void }) {
  const [mode, setMode] = useState<'pin' | 'scan'>('pin');
  return (
    <>
      <View>
        <Text style={ui.dialogTitle}>Get it confirmed</Text>
        <Muted>
          #{props.cell!.n} {props.challenge.keyword}
        </Muted>
      </View>
      {SCANNER_AVAILABLE && (
        <View style={{ flexDirection: 'row', gap: 6, padding: 4, borderRadius: 14, backgroundColor: colors.night }}>
          {(['pin', 'scan'] as const).map((m) => (
            <Pressable
              key={m}
              onPress={() => setMode(m)}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === m }}
              style={{
                flex: 1,
                height: 40,
                borderRadius: 11,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: mode === m ? colors.raised : 'transparent',
              }}
            >
              <Text style={{ fontFamily: fonts.display, fontSize: 15, color: colors.ink }}>
                {m === 'pin' ? 'Witness PIN' : 'Scan their code'}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {mode === 'pin' ? <PinPad {...props} /> : <ScanTab {...props} />}
      <Button title="Back" kind="quiet" height={48} onPress={props.onBack} />
    </>
  );
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

function PinPad(props: Props) {
  const now = useNow(500);
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);
  const lockLeft = Math.max(0, props.lockUntil - now);

  const press = (k: string) => {
    if (!k || lockLeft > 0) return;
    buzz('select');
    if (k === '⌫') {
      setPin(pin.slice(0, -1));
      setMsg(null);
      return;
    }
    const next = (pin + k).slice(0, 4);
    if (next.length < 4) {
      setPin(next);
      setMsg(null);
      return;
    }
    setPin('');
    const result = checkWitnessPin(props.config, next, props.ownPin);
    if (result === 'ok') {
      props.onConfirmed(next);
      return;
    }
    playSound('wrong');
    buzz('impact');
    if (result === 'own') {
      setMsg({ text: "That's your own PIN. A witness has to type theirs.", bad: true });
      return;
    }
    const left = 3 - (props.wrongTries + 1);
    props.onWrongPin();
    setMsg(left > 0 ? { text: `Not a valid PIN. ${left} ${left === 1 ? 'try' : 'tries'} left`, bad: true } : null);
  };

  return (
    <>
      <Text style={{ fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.soft }}>
        Hand your phone to someone who saw it. They type their PIN.
      </Text>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10 }}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={{
              width: 52,
              height: 56,
              borderRadius: 14,
              borderWidth: 2,
              borderColor: i === pin.length && lockLeft === 0 ? colors.pink : colors.line,
              backgroundColor: colors.night,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontFamily: fonts.displayBold, fontSize: 26, color: colors.ink }}>{i < pin.length ? '•' : ''}</Text>
          </View>
        ))}
      </View>
      <Text
        accessibilityLiveRegion="polite"
        style={{
          minHeight: 18,
          textAlign: 'center',
          fontFamily: fonts.bodySemi,
          fontSize: 13,
          color: lockLeft > 0 || msg?.bad ? colors.red : colors.muted,
        }}
      >
        {lockLeft > 0 ? `Too many tries. Wait ${formatMs(lockLeft)}` : (msg?.text ?? '')}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {KEYS.map((k, i) => (
          <Pressable
            key={i}
            disabled={!k}
            onPress={() => press(k)}
            accessibilityRole="button"
            accessibilityLabel={k === '⌫' ? 'Delete' : k}
            style={({ pressed }) => [
              {
                width: '31.5%',
                flexGrow: 1,
                height: 46,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: colors.line,
                backgroundColor: colors.raised,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: !k ? 0 : lockLeft > 0 ? 0.4 : 1,
              },
              pressed && ui.pressed,
            ]}
          >
            <Text style={{ fontFamily: fonts.display, fontSize: 20, color: colors.ink }}>{k}</Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}

function ScanTab(props: Props) {
  const [msg, setMsg] = useState<string | null>(null);
  const onScan = (data: string) => {
    const r = checkWitnessQr(props.config, data, props.ownPin, Date.now());
    if (r.ok) {
      props.onConfirmed(r.pin);
      return;
    }
    playSound('wrong');
    buzz('impact');
    setMsg(
      {
        notWitness: "That isn't a witness code. Ask them to open My PIN.",
        otherGame: 'That code is from a different game.',
        expired: 'That code has expired. Ask them to show a fresh one.',
        own: "That's your own code. Someone else has to confirm.",
      }[r.reason],
    );
  };
  return (
    <>
      <Text style={{ fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.soft }}>
        Ask the witness to open My PIN, then point your camera at their QR. Their QR changes every 30 seconds, so photos
        of it don't work.
      </Text>
      <Scanner onScan={onScan} height={230} hint="Point at the witness's QR" />
      {msg && <Text style={{ textAlign: 'center', fontFamily: fonts.bodySemi, fontSize: 13, color: colors.red }}>{msg}</Text>}
    </>
  );
}
