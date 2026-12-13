import Svg, { Circle, Path, Rect } from 'react-native-svg';

interface IconProps {
  color: string;
  size?: number;
  strokeWidth?: number;
}

const base = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

function Icon({ color, size = 20, strokeWidth = 2.2, d }: IconProps & { d: string[] }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {d.map((p) => (
        <Path key={p} d={p} stroke={color} strokeWidth={strokeWidth} {...base} />
      ))}
    </Svg>
  );
}

export function GearIcon({ color, size = 22 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={3} stroke={color} strokeWidth={2} {...base} />
      <Path
        stroke={color}
        strokeWidth={2}
        {...base}
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
      />
    </Svg>
  );
}

export const BackIcon = (p: IconProps) => <Icon {...p} strokeWidth={2.5} d={['M15 18l-6-6 6-6']} />;
export const CheckIcon = (p: IconProps) => <Icon {...p} strokeWidth={p.strokeWidth ?? 3} d={['M5 12l5 5L20 7']} />;
export const ScanIcon = (p: IconProps) => (
  <Icon {...p} strokeWidth={2.5} d={['M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M7 12h10']} />
);
export const ShareIcon = (p: IconProps) => (
  <Icon {...p} strokeWidth={2.5} d={['M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13']} />
);
export const ClockIcon = (p: IconProps) => <Icon {...p} strokeWidth={2.5} d={['M12 9v4l2 2M9 2h6', 'M20 13a8 8 0 1 1-16 0 8 8 0 0 1 16 0z']} />;

export function KeyIcon({ color, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={8} cy={15} r={4} stroke={color} strokeWidth={2.2} {...base} />
      <Path d="M11 12l9-9M17 6l3 3M14 9l2 2" stroke={color} strokeWidth={2.2} {...base} />
    </Svg>
  );
}

export function LockIcon({ color, size = 12 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x={5} y={11} width={14} height={10} rx={2} stroke={color} strokeWidth={2.5} {...base} />
      <Path d="M8 11V7a4 4 0 0 1 8 0v4" stroke={color} strokeWidth={2.5} {...base} />
    </Svg>
  );
}

export function QrIcon({ color, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x={3} y={3} width={7} height={7} rx={1.5} stroke={color} strokeWidth={2} {...base} />
      <Rect x={14} y={3} width={7} height={7} rx={1.5} stroke={color} strokeWidth={2} {...base} />
      <Rect x={3} y={14} width={7} height={7} rx={1.5} stroke={color} strokeWidth={2} {...base} />
      <Path d="M14 14h3v3M21 14v.01M14 21h7v-4M17 21v.01" stroke={color} strokeWidth={2} {...base} />
    </Svg>
  );
}
