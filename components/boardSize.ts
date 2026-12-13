import { useWindowDimensions } from 'react-native';

import { MAX_CONTENT_WIDTH, SIDE_GUTTER } from '../theme';

export const CELL_GAP = 8;

/** Square size so an n×n board fills the width (and leaves room below on short screens). */
export function useCellSize(n: number, reservedHeight: number): number {
  const { width, height } = useWindowDimensions();
  const boardWidth = Math.min(width, MAX_CONTENT_WIDTH) - SIDE_GUTTER * 2;
  const byWidth = (boardWidth - CELL_GAP * (n - 1)) / n;
  const byHeight = (height - reservedHeight - CELL_GAP * (n - 1)) / n;
  return Math.floor(Math.max(44, Math.min(byWidth, byHeight, 96)));
}
