// The challenge card (light, like RankIt's prompt card), the dark
// "Get it confirmed" panel with the witness PIN pad and the QR scanner, and
// the joker panel that swaps an open square to a new number.

import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { typeById } from '../content/deck';
import type { Cell } from '../engine/board';
import type { Challenge, GameConfig } from '../engine/types';
import { checkWitnessPin, checkWitnessQr } from '../engine/witness';
import { colors, fonts } from '../theme';
import { buzz } from './haptics';
import { Stars } from './icons';
import { Scanner, SCANNER_AVAILABLE } from './Scanner';
import { playSound } from './sounds';
import { Button, Dialog, Muted, styles as ui } from './ui';

interface Props {
  cell: Cell | null;
  challenge: Challenge | undefined;
  config: GameConfig;
  ownPin: string;
  /** Just flipped: show only a "Got it" button. */
  firstLook?: boolean;
  /** Jokers the player can spend now. */
  jokers: number;
  /** Highest number in this game. */
  max: number;
  /** Numbers already on the board (a joker can't pick these). */
  boardNumbers: number[];
  onClose: () => void;
  onConfirmed: (witnessPin: string) => void;
  /** Draws a new PIN for this player (when a witness's PIN or QR turns out to be the same as theirs). */
  onNewPin: () => void;
  /** Swaps the square to number n. Returns false if that isn't allowed. */
  onJoker: (n: number) => boolean;
}

export function ChallengeDialog(props: Props) {
  const { cell, challenge } = props;
  const [mode, setMode] = useState<'card' | 'confirm' | 'joker'>('card');
  useEffect(() => setMode('card'), [cell?.n]);
  const confirming = mode !== 'card';
  const visible = !!cell && !!challenge;
  const type = challenge ? typeById[challenge.type] : undefined;
  const color = type?.color ?? colors.line;
  const close = () => {
    setMode('card');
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
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Stars n={challenge!.stars} size={20} on={colors.goldOnCard} off={colors.cardLine} />
              <Text style={{ fontFamily: fonts.displayBold, fontSize: 18, color: '#6B6790' }}>#{cell!.n}</Text>
            </View>
          </View>
          <Text style={{ fontFamily: fonts.displayBold, fontSize: 34, lineHeight: 38, color: colors.cardInk }}>{challenge!.keyword}</Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 18, lineHeight: 26, color: colors.cardInk }}>{challenge!.text}</Text>
          {cell!.state !== 'open' && (
            <Text style={{ fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.cardMuted }}>Completed.</Text>
          )}
          {props.firstLook ? (
            <Button title="Got it" height={52} style={{ marginTop: 4 }} onPress={close} />
          ) : (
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
                <Button title="Get it confirmed" height={52} style={{ flex: 1.5 }} onPress={() => setMode('confirm')} />
              )}
            </View>
          )}
          {cell!.state === 'open' && props.jokers > 0 && !props.firstLook && (
            <Pressable
              onPress={() => setMode('joker')}
              accessibilityRole="button"
              style={({ pressed }) => [
                {
                  height: 48,
                  borderRadius: 16,
                  borderWidth: 2,
                  borderColor: '#E0A800',
                  backgroundColor: '#FFF6D6',
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                pressed && ui.pressed,
              ]}
            >
              <Text style={{ fontFamily: fonts.display, fontSize: 16, color: colors.cardInk, textAlign: 'center' }}>
                Swap with a joker ({props.jokers} left)
              </Text>
            </Pressable>
          )}
        </>
      )}
      {visible && mode === 'confirm' && <ConfirmPanel {...props} challenge={challenge!} onBack={() => setMode('card')} />}
      {visible && mode === 'joker' && <JokerPanel {...props} challenge={challenge!} onBack={() => setMode('card')} />}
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
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);
  const [ownHit, setOwnHit] = useState(false);

  const press = (k: string) => {
    if (!k) return;
    buzz('select');
    if (k === '⌫') {
      setPin(pin.slice(0, -1));
      setMsg(null);
      setOwnHit(false);
      return;
    }
    const next = (pin + k).slice(0, 4);
    if (next.length < 4) {
      setPin(next);
      setMsg(null);
      setOwnHit(false);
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
      setOwnHit(true);
      return;
    }
    setMsg({ text: 'Not a valid PIN for this game. Try again.', bad: true });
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
              borderColor: i === pin.length ? colors.pink : colors.line,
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
          color: msg?.bad ? colors.red : colors.muted,
        }}
      >
        {msg?.text ?? ''}
      </Text>
      {ownHit && (
        <NewPinOffer
          onNewPin={() => {
            props.onNewPin();
            setOwnHit(false);
            setMsg({ text: 'You have a new PIN. Ask the witness to type theirs again.', bad: false });
          }}
        />
      )}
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
                opacity: k ? 1 : 0,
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
  const [ownHit, setOwnHit] = useState(false);
  const onScan = (data: string) => {
    const r = checkWitnessQr(props.config, data, props.ownPin);
    if (r.ok) {
      props.onConfirmed(r.pin);
      return;
    }
    playSound('wrong');
    buzz('impact');
    setOwnHit(r.reason === 'own');
    setMsg(
      {
        notWitness: "That isn't a witness code. Ask them to open My PIN.",
        otherGame: 'That code is from a different game.',
        own: "That's your own code. Someone else has to confirm.",
      }[r.reason],
    );
  };
  return (
    <>
      <Text style={{ fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.soft }}>
        Ask the witness to open My PIN, then point your camera at their QR.
      </Text>
      <Scanner onScan={onScan} height={230} hint="Point at the witness's QR" />
      {msg && <Text style={{ textAlign: 'center', fontFamily: fonts.bodySemi, fontSize: 13, color: colors.red }}>{msg}</Text>}
      {ownHit && (
        <NewPinOffer
          onNewPin={() => {
            props.onNewPin();
            setOwnHit(false);
            setMsg(null);
          }}
        />
      )}
    </>
  );
}

/**
 * Shown when a witness's PIN or QR is the same as the player's own. If a real witness typed it,
 * two players drew the same PIN by chance: a new PIN for this player lets the witness's one count.
 */
function NewPinOffer({ onNewPin }: { onNewPin: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.soft }}>
        Did a witness use their own PIN? Then you two drew the same one.
      </Text>
      <Button
        title="Get a new PIN"
        kind="quiet"
        height={40}
        style={{ paddingHorizontal: 14 }}
        onPress={() => {
          buzz('success');
          onNewPin();
        }}
      />
    </View>
  );
}

/** Joker: pick a new number for an open square. */
function JokerPanel(props: Props & { challenge: Challenge; onBack: () => void }) {
  const [text, setText] = useState('');
  const n = Number(text);
  const maxDigits = String(props.max).length;
  let problem = '';
  if (text) {
    if (n < 1 || n > props.max) problem = `Pick a number from 1 to ${props.max}.`;
    else if (props.boardNumbers.includes(n)) problem = `${n} is already on your board.`;
  }
  const ready = !!text && !problem;

  const press = (k: string) => {
    buzz('select');
    if (k === '⌫') setText(text.slice(0, -1));
    else if (k === 'C') setText('');
    else setText((text.length >= maxDigits ? '' : text) + k);
  };

  const swap = () => {
    if (!ready) return;
    if (props.onJoker(n)) {
      playSound('flip');
      buzz('success');
    }
  };

  return (
    <>
      <View>
        <Text style={[ui.dialogTitle, { color: colors.gold }]}>Use a joker</Text>
        <Muted>
          Swap #{props.cell!.n} {props.challenge.keyword} for a new number. You get one joker for every line you finish.
        </Muted>
      </View>
      <View
        style={{
          alignSelf: 'center',
          minWidth: 120,
          height: 64,
          paddingHorizontal: 16,
          borderRadius: 16,
          borderWidth: 2,
          borderColor: problem ? colors.red : colors.gold,
          backgroundColor: colors.night,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ fontFamily: fonts.displayBold, fontSize: 34, color: text ? colors.ink : colors.line }}>{text || '–'}</Text>
      </View>
      <Text style={{ minHeight: 18, textAlign: 'center', fontFamily: fonts.bodySemi, fontSize: 13, color: colors.red }}>{problem}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((k) => (
          <Pressable
            key={k}
            onPress={() => press(k)}
            accessibilityRole="button"
            accessibilityLabel={k === '⌫' ? 'Delete' : k === 'C' ? 'Clear' : k}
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
              },
              pressed && ui.pressed,
            ]}
          >
            <Text style={{ fontFamily: fonts.display, fontSize: 20, color: colors.ink }}>{k}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title="Back" kind="quiet" height={48} style={{ flex: 1 }} onPress={props.onBack} />
        <Button title="Swap" height={48} style={{ flex: 1.4 }} disabled={!ready} onPress={swap} />
      </View>
    </>
  );
}
