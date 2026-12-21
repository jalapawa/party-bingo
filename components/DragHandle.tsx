import { useEffect, useRef, type ReactNode } from 'react';
import { PanResponder, View, type StyleProp, type ViewStyle } from 'react-native';

/** A finger position on the page. */
export interface Point {
  x: number;
  y: number;
}

interface Props {
  enabled: boolean;
  /** Called with every move, starting with the one that begins the drag. */
  onDrag: (p: Point) => void;
  onDrop: (p: Point) => void;
  /** The system took the touch away (a call, a gesture). Nothing was dropped. */
  onCancel: () => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/** How far a finger moves before a press turns into a drag. */
const DRAG_START_PX = 6;

/**
 * Makes its child draggable while it stays pressable: a tap still reaches the button inside,
 * and only once the finger moves does this view take the touch over.
 */
export function DragHandle({ enabled, style, children, ...handlers }: Props) {
  const latest = useRef({ enabled, ...handlers });
  useEffect(() => {
    latest.current = { enabled, ...handlers };
  });
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => latest.current.enabled && Math.hypot(g.dx, g.dy) > DRAG_START_PX,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (_, g) => latest.current.onDrag({ x: g.x0 + g.dx, y: g.y0 + g.dy }),
      onPanResponderMove: (_, g) => latest.current.onDrag({ x: g.moveX, y: g.moveY }),
      onPanResponderRelease: (_, g) => latest.current.onDrop({ x: g.moveX, y: g.moveY }),
      onPanResponderTerminate: () => latest.current.onCancel(),
    }),
  ).current;
  return (
    <View
      {...pan.panHandlers}
      // On the website, keep the browser from scrolling the page while a star is dragged.
      style={[enabled && ({ touchAction: 'none', userSelect: 'none', cursor: 'grab' } as unknown as ViewStyle), style]}
    >
      {children}
    </View>
  );
}
