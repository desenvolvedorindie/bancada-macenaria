import { describe, expect, it } from 'vitest';
import { DEFAULT_WORKBENCH_CONFIG, WORKBENCH_PRESETS } from '../src/data/catalogs';
import { computeBenchTiltPose } from '../src/utils/tiltKinematics';
import { computeWorkbenchModel } from '../src/utils/workbenchEngine';

function toWorldYZ(
  localY: number,
  localZ: number,
  benchY: number,
  benchZ: number,
  theta: number
) {
  return {
    y: benchY + localY * Math.cos(theta) - localZ * Math.sin(theta),
    z: benchZ + localY * Math.sin(theta) + localZ * Math.cos(theta)
  };
}

describe('tiltKinematics — Curva de dobra apoiada sobre o sarrafo/barrote', () => {
  const cases = [
    ...WORKBENCH_PRESETS.map((p) => ({ name: p.name, config: p.config })),
    {
      name: 'Sem beiral (ov=0) + tampo duplo 25mm',
      config: {
        ...DEFAULT_WORKBENCH_CONFIG,
        overhangMm: 0,
        topThicknessMm: 25,
        doubleTop: true
      }
    }
  ];

  for (const tc of cases) {
    it(`mantém curva limpa sem colisão no barrote, parede ou piso (${tc.name})`, () => {
      const model = computeWorkbenchModel(tc.config);
      const D = tc.config.tableDepthMm / 1000;
      const H = tc.config.workingHeightMm / 1000;
      const effTopT = model.dims.effectiveTopT / 1000;
      const apronT = model.dims.apronT / 1000;
      const apronH = model.dims.apronH / 1000;
      const ov = tc.config.overhangMm / 1000;
      const legFrameD = model.dims.legFrameDepth / 1000;
      const legD = model.dims.legD / 1000;
      const wallY = model.dims.wallLedgerHeightMm / 1000;
      const frameD = model.dims.frameD / 1000;

      const steps = 50;
      for (let i = 0; i <= steps; i++) {
        const tiltProg = i / steps;
        const pose = computeBenchTiltPose({
          D,
          H,
          effTopT,
          apronT,
          apronH,
          ov,
          legFrameD,
          legD,
          wallY,
          tiltProg,
          rollProg: 0
        });

        // 1. Quina traseira inferior do tampo permanece apoiada sobre ou acima de wallY (sem penetrar)
        const pivotPt = toWorldYZ(0, -D / 2, pose.benchY, pose.benchZ, pose.theta);
        expect(pivotPt.y).toBeGreaterThanOrEqual(wallY - 1e-4);
        expect(pivotPt.y).toBeLessThan(wallY + 0.03);

        // 2. Canto superior traseiro do tampo nunca entra na parede (z > 0)
        const topRear = toWorldYZ(effTopT, -D / 2, pose.benchY, pose.benchZ, pose.theta);
        expect(topRear.z).toBeGreaterThan(0);

        // 3. Quina inferior traseira do quadro nunca penetra no barrote (se y < wallY, então z >= shelfDepth)
        const apronRearBot = toWorldYZ(-apronH, -frameD / 2, pose.benchY, pose.benchZ, pose.theta);
        if (apronRearBot.y < wallY - 1e-4) {
          expect(apronRearBot.z).toBeGreaterThanOrEqual(pose.shelfDepth - 0.005);
        }

        // 4. Rodízios nunca atravessam o piso (y >= 0)
        const yTip = -(H - effTopT);
        const zTip = legFrameD / 2 - legD / 2;
        const rearWheel = toWorldYZ(yTip, -zTip, pose.benchY, pose.benchZ, pose.theta);
        const frontWheel = toWorldYZ(yTip, +zTip, pose.benchY, pose.benchZ, pose.theta);
        expect(rearWheel.y).toBeGreaterThanOrEqual(-1e-6);
        expect(frontWheel.y).toBeGreaterThanOrEqual(-1e-6);

        if (i === steps) {
          expect(rearWheel.y).toBeGreaterThanOrEqual(-1e-6);
          expect(rearWheel.y).toBeLessThanOrEqual(0.03);
          expect(frontWheel.y).toBeGreaterThanOrEqual(-1e-6);
          expect(frontWheel.y).toBeLessThanOrEqual(0.03);
        }
      }
    });
  }
});
