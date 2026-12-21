// Small building blocks shared by the screens. Shapes and colors follow RankIt.

import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts, glow, MAX_CONTENT_WIDTH, SIDE_GUTTER } from '../theme';
import { BackIcon } from './icons';

/** Full-screen dark background, clear of the notch, phone-sized in a wide browser. */
export function Screen({
  children,
  scroll,
  style,
}: {
  children: ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const inner = [
    styles.screenInner,
    {
      paddingTop: Math.max(insets.top, 18),
      paddingBottom: Math.max(insets.bottom, 18),
      paddingLeft: Math.max(insets.left, SIDE_GUTTER),
      paddingRight: Math.max(insets.right, SIDE_GUTTER),
    },
    style,
  ];
  return (
    <View style={styles.screen}>
      {scroll ? (
        <ScrollView style={styles.fill} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          <View style={[inner, { flexGrow: 1 }]}>{children}</View>
        </ScrollView>
      ) : (
        <View style={[inner, { flex: 1 }]}>{children}</View>
      )}
    </View>
  );
}

export function IconButton({
  label,
  onPress,
  children,
  borderColor = colors.line,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
  borderColor?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.iconButton, { borderColor }, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

/** Back button, title and optional subtitle, with room for buttons on the right. */
export function Header({
  title,
  subtitle,
  onBack,
  backLabel = 'Back',
  right,
}: {
  title: string;
  subtitle?: ReactNode;
  onBack?: () => void;
  backLabel?: string;
  right?: ReactNode;
}) {
  return (
    <View style={styles.header}>
      {onBack && (
        <IconButton label={backLabel} onPress={onBack}>
          <BackIcon color={colors.muted} />
        </IconButton>
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle != null && (typeof subtitle === 'string' ? <Text style={styles.headerSub}>{subtitle}</Text> : subtitle)}
      </View>
      {right}
    </View>
  );
}

type ButtonKind = 'primary' | 'outline' | 'quiet';

export function Button({
  title,
  onPress,
  kind = 'primary',
  disabled,
  subtitle,
  icon,
  style,
  height = 56,
  accessibilityLabel,
}: {
  title: string;
  onPress: () => void;
  kind?: ButtonKind;
  disabled?: boolean;
  subtitle?: string;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  height?: number;
  accessibilityLabel?: string;
}) {
  const look: Record<ButtonKind, ViewStyle> = {
    primary: { backgroundColor: colors.pink, boxShadow: disabled ? undefined : glow(colors.pink, 26, '66') },
    outline: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.ice, boxShadow: glow(colors.ice, 16, '4D') },
    quiet: { backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line },
  };
  const ink = kind === 'primary' ? colors.cardInk : colors.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.button,
        { height },
        look[kind],
        disabled && { opacity: 0.45 },
        pressed && !disabled && styles.pressed,
        style,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {icon}
        <Text style={[styles.buttonText, { color: ink, fontFamily: kind === 'primary' ? fonts.displayBold : fonts.display }]}>
          {title}
        </Text>
      </View>
      {subtitle ? <Text style={[styles.buttonSub, { color: ink }]}>{subtitle}</Text> : null}
    </Pressable>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.panel, style]}>{children}</View>;
}

export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.label, style]}>{children}</Text>;
}

export function Muted({ children, style, ...rest }: Pick<TextProps, 'children' | 'style' | 'accessibilityLiveRegion'>) {
  return (
    <Text style={[styles.muted, style]} {...rest}>
      {children}
    </Text>
  );
}

export function Toggle(props: { label: string; value: boolean; onChange: (on: boolean) => void; color?: string }) {
  const { value, color = colors.pink } = props;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={props.label}
      accessibilityState={{ checked: value }}
      onPress={() => props.onChange(!value)}
      hitSlop={6}
      style={[
        styles.track,
        { backgroundColor: value ? color : colors.line, alignItems: value ? 'flex-end' : 'flex-start' },
        value && { boxShadow: glow(color, 16, '88') },
      ]}
    >
      <View style={styles.knob} />
    </Pressable>
  );
}

/** A whole-number slider drawn in the app's style. Works with touch, mouse and arrow keys (via the buttons' roles). */
export function Slider({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const ref = useRef<ComponentRef<typeof View>>(null);
  // The slider's left edge on screen. The value comes from the finger's screen position minus
  // this edge: locationX is measured from whatever view is under the finger (on Android that can
  // be the thumb), which made the value jump back and forth near the ends.
  const left = useRef(0);
  const measure = () => ref.current?.measureInWindow((x: number) => (left.current = x));
  const THUMB = 26;
  const span = Math.max(1, width - THUMB);
  const fraction = (value - min) / (max - min);
  const pick = (e: GestureResponderEvent) => {
    if (!width) return;
    const x = e.nativeEvent.pageX - left.current - THUMB / 2;
    const v = Math.round(min + (Math.max(0, Math.min(span, x)) / span) * (max - min));
    if (v !== value) onChange(v);
  };
  return (
    <View
      ref={ref}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment') onChange(Math.min(max, value + 1));
        if (e.nativeEvent.actionName === 'decrement') onChange(Math.max(min, value - 1));
      }}
      onLayout={(e: LayoutChangeEvent) => {
        setWidth(e.nativeEvent.layout.width);
        measure();
      }}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        // Measure again in case the screen scrolled since the last layout; this touch uses the last edge.
        measure();
        pick(e);
      }}
      onResponderMove={pick}
      style={styles.slider}
    >
      <View pointerEvents="none" style={styles.sliderTrack}>
        <View style={[styles.sliderFill, { width: THUMB / 2 + fraction * span }]} />
      </View>
      <View pointerEvents="none" style={[styles.sliderThumb, { left: fraction * span }]} />
    </View>
  );
}

/** Height of the on-screen keyboard, 0 while it is closed (always 0 on the web). */
function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

/**
 * A centred dialog over a dimmed screen (React Native's Alert does nothing on the web).
 * With `form` it sits at the top and scrolls, so the keyboard doesn't cover it, and a tap
 * outside doesn't close it and lose what was typed.
 */
export function Dialog({
  visible,
  onClose,
  children,
  light,
  glowColor,
  form,
  style,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  light?: boolean;
  glowColor?: string;
  form?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const box = (
    <View
      style={[
        styles.dialog,
        light ? styles.dialogLight : styles.dialogDark,
        glowColor ? { boxShadow: glow(glowColor, 40, '66') } : null,
        style,
      ]}
    >
      {children}
    </View>
  );
  if (form) {
    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <ScrollView
          style={styles.formBackdrop}
          contentContainerStyle={{ alignItems: 'center', padding: 20, paddingTop: Math.max(insets.top, 20), paddingBottom: 20 + keyboard }}
          keyboardShouldPersistTaps="handled"
        >
          {box}
        </ScrollView>
      </Modal>
    );
  }
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        {/* Tapping outside closes. It sits beside the dialog, not around it: on the web a
            button can't contain the dialog's own buttons. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" />
        {box}
      </View>
    </Modal>
  );
}

/** Yes/no question in a Dialog. */
export function ConfirmDialog(props: {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog visible={props.visible} onClose={props.onCancel}>
      <Text style={styles.dialogTitle}>{props.title}</Text>
      <Text style={[styles.muted, { fontSize: 14, lineHeight: 20, color: colors.soft }]}>{props.body}</Text>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
        <Button title={props.cancelLabel ?? 'Cancel'} kind="quiet" onPress={props.onCancel} style={{ flex: 1 }} height={50} />
        <Button title={props.confirmLabel} onPress={props.onConfirm} style={{ flex: 1.3 }} height={50} />
      </View>
    </Dialog>
  );
}

export const styles = StyleSheet.create({
  // No alignItems: 'center' on the outer views: on Android that sizes the screen to its
  // longest line of text, which pushed everything past the right edge. The column is
  // centred with alignSelf instead, at full width up to the phone-sized maximum.
  screen: { flex: 1, backgroundColor: colors.night },
  fill: { flex: 1, alignSelf: 'stretch' },
  screenInner: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', gap: 16 },
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerTitle: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, color: colors.ink },
  headerSub: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  button: { borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  buttonText: { fontSize: 19 },
  buttonSub: { fontFamily: fonts.bodyMedium, fontSize: 11, lineHeight: 14 },
  panel: { padding: 16, borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, gap: 10 },
  label: { fontFamily: fonts.display, fontSize: 18, color: colors.ink },
  muted: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.muted },
  track: { width: 60, height: 34, borderRadius: 17, padding: 3, justifyContent: 'center' },
  knob: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.ink },
  slider: { height: 32, justifyContent: 'center', cursor: 'pointer' } as ViewStyle,
  sliderTrack: { height: 6, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' },
  sliderFill: { height: 6, backgroundColor: colors.pink },
  sliderThumb: {
    position: 'absolute',
    top: 3,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.ink,
    borderWidth: 3,
    borderColor: colors.pink,
    boxShadow: glow(colors.pink, 12, '88'),
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(11,10,22,0.84)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  formBackdrop: { flex: 1, backgroundColor: 'rgba(11,10,22,0.84)' },
  dialog: { width: '100%', maxWidth: 420, borderRadius: 26, padding: 22, gap: 14 },
  dialogDark: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  dialogLight: { backgroundColor: colors.card },
  dialogTitle: { fontFamily: fonts.displayBold, fontSize: 26, lineHeight: 30, color: colors.ink },
});
