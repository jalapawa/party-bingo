// QR scanner for the app (expo-camera). The website version is Scanner.web.tsx.

import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef } from 'react';
import { Text, View } from 'react-native';

import { colors, fonts } from '../theme';
import { Button, Muted } from './ui';

export const SCANNER_AVAILABLE = true;

export function Scanner({ onScan, height = 260, hint }: { onScan: (data: string) => void; height?: number; hint: string }) {
  const [permission, requestPermission] = useCameraPermissions();
  // The camera reports the same code many times a second; only pass on changes.
  const last = useRef<{ data: string; at: number } | null>(null);

  const box = {
    height,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.slot,
    overflow: 'hidden' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };

  if (!permission?.granted) {
    return (
      <View style={[box, { padding: 20, gap: 12 }]}>
        <Muted style={{ textAlign: 'center' }}>
          {permission && !permission.canAskAgain
            ? 'Camera access is off for Party Bingo. Turn it on in your phone settings, or type the code below.'
            : 'Allow the camera to scan a QR code.'}
        </Muted>
        {(!permission || permission.canAskAgain) && (
          <Button title="Use the camera" kind="outline" height={48} onPress={() => void requestPermission()} />
        )}
      </View>
    );
  }

  return (
    <View style={box}>
      <CameraView
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => {
          const now = Date.now();
          if (last.current && last.current.data === data && now - last.current.at < 2500) return;
          last.current = { data, at: now };
          onScan(data);
        }}
      />
      <Frame />
      <Text
        style={{
          position: 'absolute',
          bottom: 12,
          left: 0,
          right: 0,
          textAlign: 'center',
          fontFamily: fonts.bodyMedium,
          fontSize: 13,
          color: colors.ink,
          textShadowColor: '#000',
          textShadowRadius: 6,
        }}
      >
        {hint}
      </Text>
    </View>
  );
}

/** Neon corner brackets and a scan line. */
export function Frame({ size = 170 }: { size?: number }) {
  const c = 34;
  const edge = { position: 'absolute' as const, width: c, height: c, borderColor: colors.ice };
  return (
    <View pointerEvents="none" style={{ width: size, height: size }}>
      <View style={[edge, { left: 0, top: 0, borderLeftWidth: 4, borderTopWidth: 4, borderTopLeftRadius: 14 }]} />
      <View style={[edge, { right: 0, top: 0, borderRightWidth: 4, borderTopWidth: 4, borderTopRightRadius: 14 }]} />
      <View style={[edge, { left: 0, bottom: 0, borderLeftWidth: 4, borderBottomWidth: 4, borderBottomLeftRadius: 14 }]} />
      <View style={[edge, { right: 0, bottom: 0, borderRightWidth: 4, borderBottomWidth: 4, borderBottomRightRadius: 14 }]} />
      <View
        style={{
          position: 'absolute',
          left: 12,
          right: 12,
          top: size / 2 - 1,
          height: 2,
          backgroundColor: colors.pink,
          boxShadow: `0 0 12px ${colors.pink}CC`,
        }}
      />
    </View>
  );
}
