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
  spacing?: number;
  edgeGuideMm?: number;
  frontDogYFromTop: number;
  latchOff: number;
  latchHoleYFromTop: number;
  apronNotches: Array<{ minRelX: number; maxRelX: number; depth: number }>;
}): number[] {
  const { innerFrameL, strT, strH, dogR, spacing = 96, edgeGuideMm = 96, frontDogYFromTop, latchOff, latchHoleYFromTop, apronNotches } =
    params;
  const minEdge = 55;
  let count: number;
  let startX: number;
  let usableHalf: number;
  if (spacing === 96) {
    const effRight = Math.max(edgeGuideMm, Math.min(256, Math.ceil(Math.max(64, minEdge) / 32) * 32));
    const lastX = innerFrameL / 2 - effRight;
    count = Math.max(2, Math.floor((lastX - (-innerFrameL / 2 + minEdge)) / 96) + 1);
    startX = lastX - (count - 1) * 96;
    usableHalf = Math.max(0, innerFrameL / 2 - minEdge);
  } else {
    const endMargin =
      innerFrameL > 2000 && innerFrameL <= 2300
        ? Math.max(65, (innerFrameL - 2000) / 2 + dogR)
        : 65;
    usableHalf = Math.max(0, innerFrameL / 2 - endMargin);
    count = Math.max(2, Math.floor((usableHalf - spacing / 2) / spacing) * 2 + 2);
    startX = -((count - 1) * spacing) / 2;
  }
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
