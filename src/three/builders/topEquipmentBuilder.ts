import * as THREE from 'three';
import { buildBoschGts254 } from '../tableSawGts254';
import { buildFnicelC8RouterTable, buildLift240x200RouterTable, buildRouterTableRt0700 } from '../routerTableRt0700';
import type { SceneBuildContext } from './sceneBuildTypes';
import type { TopLayoutData } from './topLayoutComputed';
import { buildSawCoverAssembly, buildStowedCoverOnShelf } from './miterCoverHelper';

export function buildTopEquipmentSection(ctx: SceneBuildContext, layout: TopLayoutData) {
  const { config, dims } = ctx.model;
  const effTopTM = dims.effectiveTopT / 1000;

  // 1b. SERRA DE BANCADA BOSCH GTS 254 EMBUTIDA
  if (layout.hasSawCutout) {
    const sawModel = buildBoschGts254(config.tableSawExtensionMm ?? 0);
    sawModel.position.set(layout.sawCenterX, effTopTM, layout.sawCenterZ);
    sawModel.rotation.y = -Math.PI / 2;
    sawModel.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.castShadow = true;
        m.receiveShadow = true;
        m.userData = {
          partKey: 'hw_table_saw',
          label: 'Serra de Bancada Bosch GTS 254 (sem pés)',
          module: 'Equipamento Embutido',
          dimensions: '690 × 690 × 340 mm (Recorte 690 × 690 mm)',
          material: '1800W • Disco 254 mm',
          weightLabel: '19.6 kg'
        };
        ctx.selectableMeshes.push(m);
      }
    });
    sawModel.visible = !config.closeTableSawCutout;
    ctx.tableSawGroup.add(sawModel);
    if (config.closeTableSawCutout) {
      buildSawCoverAssembly(ctx, layout);
      if (config.includeLowerShelf) {
        const effTopTM = dims.effectiveTopT / 1000;
        const pedT = config.shelfThicknessMm / 1000;
        const strH = dims.strH / 1000;
        const deployedStrY = -(config.workingHeightMm / 1000 - effTopTM) + config.stretcherHeightFromFloorMm / 1000;
        const shelfTopY = deployedStrY + strH / 2 + pedT;
        const riserH = Math.max(0.02, -shelfTopY - pedT);
        buildStowedCoverOnShelf(ctx, {
          cx: layout.sawCenterX,
          cz: layout.sawCenterZ - 0.01,
          botW: 0.54,
          botD: 0.52,
          riserH,
          riserL: 0.5,
          coverW: Math.max(0.12, layout.cutMaxX - layout.cutMinX - 0.008),
          coverD: Math.max(0.12, layout.cutMaxZ - layout.cutMinZ - 0.004),
          holes: layout.sawCoverDogHolePoints,
          cutCenterX: (layout.cutMinX + layout.cutMaxX) / 2,
          cutCenterZ: (layout.cutMinZ + layout.cutMaxZ) / 2,
          labelPrefix: 'saw_cover'
        });
      }
    }
  }

  // 1c. TUPIA INVERTIDA
  if (layout.hasRouterCutout) {
    const kitId = config.routerKitId ?? 'plate_205x164';
    const isLift240 = kitId === 'lift_240x200_60';
    const routerModel = isLift240
      ? buildLift240x200RouterTable()
      : layout.isFnicelC8
        ? buildFnicelC8RouterTable()
        : buildRouterTableRt0700();
    routerModel.position.set(layout.routerCenterX, effTopTM, layout.routerCenterZ);
    const modelBaseRotDeg = layout.isFnicelC8 ? 0 : 180;
    routerModel.rotation.y = THREE.MathUtils.degToRad(layout.routerRotDeg + modelBaseRotDeg);
    routerModel.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.castShadow = true;
        m.receiveShadow = true;
        m.userData = {
          partKey: 'hw_router_rt0700',
          label: isLift240
            ? 'Placa Tupia 240 × 200 mm + Elevador 101 mm + Guia 60 mm'
            : layout.isFnicelC8
              ? 'Placa Tupia CNC FNICEL C8 240 × 200 mm (Conjunto A)'
              : 'Tupia Makita RT0700CX3 + Placa Elevatória',
          module: 'Equipamento Embutido',
          dimensions: layout.isFnicelC8
            ? 'Placa CNC 240 × 200 × 5 mm • Furo 170 × 140 mm • Encosto 60 mm + Goniômetro'
            : 'Placa 205 × 164 × 5 mm • Furo 136 × 136 mm',
          material: isLift240
            ? 'Alumínio Anodizado Vermelho + Elevador 101 mm (Ø 65 mm) + Guia 60 mm'
            : layout.isFnicelC8
              ? 'Liga de Alumínio CNC + Encosto Alumínio + Base Transparente Ø 65 mm'
              : '710W • Ø 65 mm • Elevador 101 mm',
          weightLabel: isLift240 ? '3.4 kg' : layout.isFnicelC8 ? '3.2 kg' : '2.8 kg'
        };
        ctx.selectableMeshes.push(m);
      }
    });
    ctx.routerGroup.add(routerModel);
  }
}
