import React from 'react';
import { BenchGeometryModel, RailJointType } from '../../types/workbench';
import { LinearCutSegment } from '../../utils/cuttingOptimizer1D';

export type BarFace = 'front' | 'back' | 'top' | 'bottom';

export const JOINT_LABELS: Record<RailJointType, string> = {
  meia_madeira: 'Meia-Madeira (Cava)',
  mortise_tenon: 'Mortise e Tenon',
  dovetail: 'Dovetail (Rabo de Andorinha)',
  espiga: 'Espiga',
  macho_femea: 'Macho e Fêmea'
};

const JOINT_KEYS = new Set([
  'stretcher_long',
  'leg_left_top_rail',
  'leg_right_top_rail',
  'leg_left',
  'leg_right'
]);

export interface HoveredBarFeature {
  barIndex: number;
  faceId: BarFace;
  segStartMm: number;
  segLenMm: number;
  x1: number;
  x2: number;
  cy: number;
}

interface LinearSegmentMachiningSvgProps {
  seg: LinearCutSegment;
  segStartMm: number;
  barIndex: number;
  faceId: BarFace;
  model: BenchGeometryModel;
  jointType: RailJointType;
  jointLen: number;
  showBarMachining: boolean;
  barFilters: { holes: boolean; joints: boolean; rounding: boolean };
  onHoverFeature: (feat: HoveredBarFeature | null) => void;
}

export const LinearSegmentMachiningSvg: React.FC<LinearSegmentMachiningSvgProps> = ({
  seg,
  segStartMm,
  barIndex,
  faceId,
  model,
  jointType,
  jointLen,
  showBarMachining,
  barFilters,
  onHoverFeature
}) => {
  if (!showBarMachining) return null;

  const isSideFace = faceId === 'front' || faceId === 'back';
  const isOuterFace = faceId === 'front';
  const isInnerFace = faceId === 'back';
  const isTopOrBot = faceId === 'top' || faceId === 'bottom';

  const hoverProps = (x1: number, x2: number, cy = 24) => ({
    style: { cursor: 'help' as const },
    onPointerMove: (e: React.PointerEvent) => {
      e.stopPropagation();
      onHoverFeature({
        barIndex,
        faceId,
        segStartMm,
        segLenMm: seg.lengthMm,
        x1,
        x2,
        cy
      });
    },
    onPointerLeave: () => onHoverFeature(null)
  });

  return (
    <>
      {seg.pieceKey === 'wall_ledger' && seg.lengthMm >= 80 && isSideFace && (
        <g>
          {barFilters.rounding && (
            <>
              <path
                d={`M 0,48 L 0,34 A 14,14 0 0,0 14,48 Z`}
                fill="rgba(249, 115, 22, 0.38)"
                stroke="#f97316"
                strokeWidth={2}
                {...hoverProps(0, 14, 41)}
              >
                <title>Arredondamento Inferior Esquerdo — Raio R 25 mm</title>
              </path>
              <path
                d={`M ${seg.lengthMm},48 L ${seg.lengthMm - 14},48 A 14,14 0 0,0 ${seg.lengthMm},34 Z`}
                fill="rgba(249, 115, 22, 0.38)"
                stroke="#f97316"
                strokeWidth={2}
                {...hoverProps(seg.lengthMm - 14, seg.lengthMm, 41)}
              >
                <title>Arredondamento Inferior Direito — Raio R 25 mm</title>
              </path>
            </>
          )}
          {barFilters.holes &&
            [-0.42, -0.25, -0.08, 0.08, 0.25, 0.42].map((frac, fi) => {
              const hx = seg.lengthMm * (0.5 + frac);
              return (
                <circle
                  key={fi}
                  cx={hx}
                  cy={24}
                  r={6}
                  fill="#0f172a"
                  stroke="#f43f5e"
                  strokeWidth={2}
                  {...hoverProps(hx, hx, 24)}
                >
                  <title>{`Furo Chumbador Parede Ø 12 mm (Esq=${Math.round(hx)} mm • Dir=${Math.round(seg.lengthMm - hx)} mm)`}</title>
                </circle>
              );
            })}
        </g>
      )}

      {barFilters.holes &&
        seg.pieceKey === 'stretcher_long' &&
        model.config.includeLowerShelf &&
        isTopOrBot && (
          <g>
            {[-1, 1].map((sx, bi) => {
              const wingX = seg.lengthMm / 2 + sx * (model.dims.lowerShelfLength * 0.28);
              return (
                <circle
                  key={bi}
                  cx={wingX}
                  cy={24}
                  r={4.5}
                  fill="#0f172a"
                  stroke="#f43f5e"
                  strokeWidth={2}
                  {...hoverProps(wingX, wingX, 24)}
                >
                  <title>{`Furo Parafuso + Borboleta Ø 8 mm (Esq=${Math.round(wingX)} mm • Dir=${Math.round(seg.lengthMm - wingX)} mm)`}</title>
                </circle>
              );
            })}
          </g>
        )}

      {barFilters.holes &&
        (seg.pieceKey === 'leg_left' || seg.pieceKey === 'leg_right') &&
        isSideFace && (
          <g>
            {(() => {
              const legH = Math.max(100, model.dims.woodLegLength);
              const distFromBot = Math.max(
                60,
                model.config.stretcherHeightFromFloorMm -
                  (model.config.flipCasters ? 0 : model.dims.casterHeightMm)
              );
              const fx = Math.max(30, Math.min(seg.lengthMm - 30, seg.lengthMm * (1 - distFromBot / legH)));
              return [-8, 8].map((dy, fi) => (
                <circle
                  key={fi}
                  cx={fx}
                  cy={24 + dy}
                  r={isOuterFace ? 6 : 3.5}
                  fill="#0f172a"
                  stroke="#f43f5e"
                  strokeWidth={1.8}
                  {...hoverProps(fx, fx, 24 + dy)}
                >
                  <title>
                    {isOuterFace
                      ? `Furo Escareado Externo Ø 13 mm (Topo=${Math.round(fx)} mm • Base=${Math.round(seg.lengthMm - fx)} mm)`
                      : `Furo Passante Interno Ø 5,6 mm (Topo=${Math.round(fx)} mm • Base=${Math.round(seg.lengthMm - fx)} mm)`}
                  </title>
                </circle>
              ));
            })()}
          </g>
        )}

      {barFilters.holes &&
        (seg.pieceKey === 'leg_left' || seg.pieceKey === 'leg_right') &&
        faceId === 'bottom' &&
        !model.config.flipCasters && (
          <g>
            {[12, 36].map((cy, ri) =>
              [seg.lengthMm - 34, seg.lengthMm - 14].map((cx, ci) => (
                <circle
                  key={`${ri}-${ci}`}
                  cx={cx}
                  cy={cy}
                  r={3}
                  fill="#0f172a"
                  stroke="#f43f5e"
                  strokeWidth={1.5}
                  {...hoverProps(cx, cx, cy)}
                >
                  <title>Furo Fixação Rodízio (Base da Perna)</title>
                </circle>
              ))
            )}
          </g>
        )}

      {barFilters.holes && seg.pieceKey === 'caster_flip_bar' && faceId === 'top' && (
        <g>
          {[55, 85, seg.lengthMm - 85, seg.lengthMm - 55].map((cx, ci) =>
            [14, 34].map((cy, ri) => (
              <circle
                key={`${ci}-${ri}`}
                cx={cx}
                cy={cy}
                r={3}
                fill="#0f172a"
                stroke="#f43f5e"
                strokeWidth={1.5}
                {...hoverProps(cx, cx, cy)}
              >
                <title>{`Furo Fixação Rodízio Ø 6 mm (X=${Math.round(cx)} mm)`}</title>
              </circle>
            ))
          )}
        </g>
      )}

      {barFilters.joints && seg.pieceKey === 'caster_flip_bar' && isSideFace && (
        <g>
          {[Math.max(2, model.dims.legD / 2 - 25), seg.lengthMm - Math.min(seg.lengthMm - 2, model.dims.legD / 2 + 25)].map(
            (rx, ci) => (
              <rect
                key={`cb-hinge-${ci}`}
                x={rx}
                y={0}
                width={50}
                height={20}
                fill="rgba(245, 158, 11, 0.3)"
                stroke="#f59e0b"
                strokeWidth={1.6}
                strokeDasharray="10 6"
                {...hoverProps(rx, rx + 50, 10)}
              >
                <title>{`Cava Dobradiça 5 cm (50 × 45 × 2,5 mm)`}</title>
              </rect>
            )
          )}
        </g>
      )}

      {barFilters.joints && (seg.pieceKey === 'leg_left' || seg.pieceKey === 'leg_right') && isSideFace && (
        <g>
          <rect
            x={0}
            y={0}
            width={50}
            height={10}
            fill="rgba(245, 158, 11, 0.3)"
            stroke="#f59e0b"
            strokeWidth={1.6}
            strokeDasharray="10 6"
            {...hoverProps(0, 50, 5)}
          >
            <title>{`Cava Dobradiça Superior 5 cm (50 × 50 × 2,5 mm)`}</title>
          </rect>
          {model.config.flipCasters && (
            <rect
              x={seg.lengthMm - 45}
              y={38}
              width={45}
              height={10}
              fill="rgba(245, 158, 11, 0.3)"
              stroke="#f59e0b"
              strokeWidth={1.6}
              strokeDasharray="10 6"
              {...hoverProps(seg.lengthMm - 45, seg.lengthMm, 43)}
            >
              <title>{`Cava Dobradiça Rodízio Retrátil 5 cm (50 × 45 × 2,5 mm)`}</title>
            </rect>
          )}
        </g>
      )}

      {barFilters.holes && seg.pieceKey === 'caster_flip_bar' && isSideFace && (
        <g>
          {[28, 48, seg.lengthMm - 48, seg.lengthMm - 28].map((cx, ci) => (
            <circle
              key={ci}
              cx={cx}
              cy={24}
              r={2.5}
              fill="#0f172a"
              stroke="#38bdf8"
              strokeWidth={1.5}
              {...hoverProps(cx, cx, 24)}
            >
              <title>{`Furo Dobradiça Externa 5 cm (X=${Math.round(cx)} mm)`}</title>
            </circle>
          ))}
        </g>
      )}

      {barFilters.holes && seg.pieceKey === 'wall_latch_block' && faceId === 'front' && (
        <g>
          {[seg.lengthMm * 0.25, seg.lengthMm * 0.75].map((cx, ci) =>
            [14, 34].map((cy, ri) => (
              <circle
                key={`${ci}-${ri}`}
                cx={cx}
                cy={cy}
                r={2.5}
                fill="#0f172a"
                stroke="#f43f5e"
                strokeWidth={1.5}
                {...hoverProps(cx, cx, cy)}
              >
                <title>Furo Fixação Trinco Ferrolho 4"</title>
              </circle>
            ))
          )}
        </g>
      )}

      {barFilters.holes &&
        (seg.pieceKey === 'leg_left_top_rail' || seg.pieceKey === 'leg_right_top_rail') &&
        model.config.includeLowerShelf &&
        model.config.includeBottomShelf &&
        isTopOrBot && (
          <g>
            {[0.28, 0.72].map((frac, bi) => {
              const bx = seg.lengthMm * frac;
              return (
                <circle
                  key={bi}
                  cx={bx}
                  cy={24}
                  r={4.5}
                  fill="#0f172a"
                  stroke="#f43f5e"
                  strokeWidth={2}
                  {...hoverProps(bx, bx, 24)}
                >
                  <title>{`Furo Parafuso + Borboleta Ø 8 mm (X=${Math.round(bx)} mm)`}</title>
                </circle>
              );
            })}
          </g>
        )}

      {barFilters.joints &&
        (seg.pieceKey === 'leg_left_rail' || seg.pieceKey === 'leg_right_rail') &&
        (isSideFace || faceId === 'top') && (
          <g>
            {(model.config.stretcherCount === 2 ? [0.28, 0.72] : [0.5]).map((frac, ci) => {
              const nw = Math.min(model.dims.strT, seg.lengthMm * 0.12);
              const nx = seg.lengthMm * frac - nw / 2;
              return (
                <rect
                  key={ci}
                  x={nx}
                  y={0}
                  width={nw}
                  height={faceId === 'top' ? 48 : 24}
                  fill="rgba(15, 23, 42, 0.72)"
                  stroke="#fbbf24"
                  strokeWidth={2}
                  {...hoverProps(nx, nx + nw, 24)}
                >
                  <title>{`Cava Meia-Madeira p/ Travessa (${model.dims.strT}×${Math.round(model.dims.railH / 2)} mm)`}</title>
                </rect>
              );
            })}
          </g>
        )}

      {barFilters.joints &&
        JOINT_KEYS.has(seg.pieceKey) &&
        seg.lengthMm >= jointLen * 3 &&
        (() => {
          const jStroke = '#fbbf24';
          const jFill = 'rgba(15, 23, 42, 0.72)';
          const isRailWithEndJoint =
            seg.pieceKey === 'leg_left_top_rail' || seg.pieceKey === 'leg_right_top_rail';
          const isStretcher = seg.pieceKey === 'stretcher_long';
          const jw = Math.min(jointLen, seg.lengthMm * 0.12);

          if (seg.pieceKey === 'leg_left' || seg.pieceKey === 'leg_right') {
            if (!isInnerFace) return null;
            const mx = seg.lengthMm - jw / 2;
            return (
              <rect
                x={mx - jw / 2}
                y={14}
                width={jw}
                height={20}
                fill={jFill}
                stroke={jStroke}
                strokeWidth={2}
                {...hoverProps(mx - jw / 2, mx + jw / 2, 24)}
              >
                <title>{`Encaixe ${JOINT_LABELS[jointType]} p/ Sarrafo da Base`}</title>
              </rect>
            );
          }

          const drawEndJoint = (atRight: boolean) => {
            const x0 = atRight ? seg.lengthMm - jw : 0;
            if (jointType === 'meia_madeira') {
              return (
                <rect
                  x={x0}
                  y={isTopOrBot ? 0 : atRight ? 24 : 0}
                  width={jw}
                  height={isTopOrBot ? 48 : 24}
                  fill={jFill}
                  stroke={jStroke}
                  strokeWidth={2}
                  strokeDasharray="4,3"
                />
              );
            }
            if (jointType === 'mortise_tenon') {
              return (
                <g>
                  <rect x={x0} y={0} width={jw} height={14} fill={jFill} stroke={jStroke} strokeWidth={1.5} />
                  <rect x={x0} y={34} width={jw} height={14} fill={jFill} stroke={jStroke} strokeWidth={1.5} />
                </g>
              );
            }
            if (jointType === 'dovetail') {
              const pts = atRight
                ? `${x0},12 ${seg.lengthMm},6 ${seg.lengthMm},42 ${x0},36`
                : `${jw},12 0,6 0,42 ${jw},36`;
              return (
                <polygon
                  points={pts}
                  fill="rgba(251, 191, 36, 0.25)"
                  stroke={jStroke}
                  strokeWidth={2}
                />
              );
            }
            if (jointType === 'espiga') {
              const cx = atRight ? seg.lengthMm - jw / 2 : jw / 2;
              return (
                <g>
                  <rect x={x0} y={16} width={jw} height={16} fill="rgba(251, 191, 36, 0.28)" stroke={jStroke} strokeWidth={2} />
                  {isSideFace && (
                    <circle cx={cx} cy={24} r={4.5} fill="#0f172a" stroke={jStroke} strokeWidth={1.8} />
                  )}
                </g>
              );
            }
            return atRight ? (
              <rect x={x0} y={15} width={jw} height={18} fill={jFill} stroke={jStroke} strokeWidth={2} />
            ) : (
              <rect x={x0} y={15} width={jw} height={18} fill="rgba(251, 191, 36, 0.35)" stroke={jStroke} strokeWidth={2} />
            );
          };

          const hingeAbsXMm = model.dims.frameL / 2 - model.dims.apronT - model.dims.legW;
          const notchCenterXMm = Math.max(80, hingeAbsXMm + model.dims.legW / 2);
          const nw = Math.min(model.dims.railT, seg.lengthMm * 0.12);
          return (
            <g>
              {isRailWithEndJoint && drawEndJoint(false)}
              {isRailWithEndJoint && drawEndJoint(true)}
              {isStretcher &&
                (isSideFace || faceId === 'bottom') &&
                [-1, 1].map((sx, ci) => {
                  const cx = seg.lengthMm / 2 + sx * notchCenterXMm;
                  return (
                    <rect
                      key={ci}
                      x={cx - nw / 2}
                      y={faceId === 'bottom' ? 0 : 24}
                      width={nw}
                      height={faceId === 'bottom' ? 48 : 24}
                      fill={jFill}
                      stroke={jStroke}
                      strokeWidth={2}
                      {...hoverProps(cx - nw / 2, cx + nw / 2, 24)}
                    >
                      <title>{`Cava Meia-Madeira (${model.dims.railT}×${Math.round(model.dims.strH / 2)} mm • Esq=${Math.round(cx)} mm • Dir=${Math.round(seg.lengthMm - cx)} mm)`}</title>
                    </rect>
                  );
                })}
            </g>
          );
        })()}
    </>
  );
};
