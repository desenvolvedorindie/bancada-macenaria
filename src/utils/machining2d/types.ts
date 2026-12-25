export type MachiningCategory =
  | 'box'
  | 'dogHoles'
  | 'tTrack'
  | 'tableSaw'
  | 'router'
  | 'miterSaw'
  | 'pocketHoles'
  | 'wallHoles'
  | 'shelfCuts'
  | 'rounding';

export type MachiningShape2D =
  | {
      kind: 'circle';
      category: MachiningCategory;
      cx: number;
      cy: number;
      r: number;
      color: string;
      fill?: string;
      label?: string;
      sizeLabel?: string;
    }
  | {
      kind: 'rect';
      category: MachiningCategory;
      x: number;
      y: number;
      w: number;
      h: number;
      color: string;
      fill?: string;
      dashed?: boolean;
      label?: string;
      sizeLabel?: string;
      cutLengthMm?: number;
    }
  | {
      kind: 'cornerArc';
      category: MachiningCategory;
      corner: 'tl' | 'tr' | 'bl' | 'br';
      r: number;
      origL: number;
      origW: number;
      color: string;
      label?: string;
      sizeLabel?: string;
    };

export function computeFrontApronDogHoleXsMm(params: {
  innerFrameL: number;
  strT: number;
  strH?: number;
  dogR: number;
  frontDogYFromTop: number;
  latchOff: number;
  latchHoleYFromTop: number;
  apronNotches: Array<{ minRelX: number; maxRelX: number; depth: number }>;
}): number[] {
  const { innerFrameL, strT, strH, dogR, frontDogYFromTop, latchOff, latchHoleYFromTop, apronNotches } =
    params;
  const endMargin =
    innerFrameL > 2000 && innerFrameL <= 2300
      ? Math.max(65, (innerFrameL - 2000) / 2 + dogR)
      : 65;
  const usableHalf = Math.max(0, innerFrameL / 2 - endMargin);
  const spacing = 100;
  const count = Math.max(2, Math.floor((usableHalf - spacing / 2) / spacing) * 2 + 2);
  const startX = -((count - 1) * spacing) / 2;
  const centerBlocksDog = strT > 0 && (strH === undefined || strH > frontDogYFromTop - dogR - 6);
  const xs: number[] = [];

  for (let i = 0; i < count; i++) {
    const relX = startX + i * spacing;
    if (Math.abs(relX) > usableHalf + 1) continue;
    if (centerBlocksDog && Math.abs(relX) < strT / 2 + dogR + 4) continue;
    if (
      Math.hypot(relX - latchOff, frontDogYFromTop - latchHoleYFromTop) < dogR + 17.5 ||
      Math.hypot(relX + latchOff, frontDogYFromTop - latchHoleYFromTop) < dogR + 17.5
    ) {
      continue;
    }
    const hitsNotch = apronNotches.some(
      (n) =>
        n.depth > frontDogYFromTop - dogR - 10 &&
        relX >= n.minRelX - dogR - 8 &&
        relX <= n.maxRelX + dogR + 8
    );
    if (hitsNotch) continue;
    xs.push(relX);
  }

  return xs;
}
