import * as THREE from 'three';
import { SHEET_MATERIAL_CATALOG, WOOD_SPECIES_CATALOG } from '../../data/catalogs';
import {
  BenchGeometryModel,
  Parts3DGroupFilter,
  Parts3DGroupMode
} from '../../types/workbench';
import { ProjectCuttingSummary } from '../../utils/cuttingGroups';
import { createWoodTexture } from '../textures';
import { clearThreeGroup, tagPartMesh } from './sceneHelpers';
import { buildHardwarePreviewMesh } from './partsLineupHardware';
import { createLineupHeaderSprite, createLineupPartSprite, LineupPartKind } from './partsLineupSprites';

interface LineupItem {
  partKey: string;
  label: string;
  module: string;
  dimensions: string;
  material: string;
  weightLabel?: string;
  machiningNote?: string;
  kind: LineupPartKind;
  lengthM: number;
  widthM: number;
  thicknessM: number;
  areaM2: number;
  customLabel?: string;
}

interface LineupRow {
  key: string;
  title: string;
  subtitle: string;
  colorHex: string;
  kind: LineupPartKind;
  items: LineupItem[];
}

export interface PartsLineupBounds {
  totalSpanX: number;
  totalDepthZ: number;
  centerX: number;
  centerZ: number;
  totalCount: number;
}

function collectLineupRows(
  model: BenchGeometryModel,
  cutting: ProjectCuttingSummary | null,
  filter: Parts3DGroupFilter,
  groupMode: Parts3DGroupMode
): LineupRow[] {
  const rowsMap = new Map<string, LineupRow>();

  const pushToRow = (key: string, title: string, colorHex: string, kind: LineupPartKind, item: LineupItem) => {
    let row = rowsMap.get(key);
    if (!row) {
      row = { key, title, subtitle: '', colorHex, kind, items: [] };
      rowsMap.set(key, row);
    }
    row.items.push(item);
  };

  if (filter === 'all' || filter === 'sheets' || filter === 'lumber') {
    for (const part of model.parts) {
      const isSheet = part.kind === 'sheet';
      const isLumber = part.kind === 'lumber';
      if (filter === 'sheets' && !isSheet) continue;
      if (filter === 'lumber' && !isLumber) continue;

      const kind: LineupPartKind = isSheet ? 'sheet' : 'lumber';
      const colorHex = isSheet ? '#38bdf8' : '#f59e0b';
      const rowKey =
        groupMode === 'module'
          ? `${kind}::${part.module}`
          : `${kind}::${part.material}::${isSheet ? `${part.thicknessMm}mm` : `${Math.min(part.thicknessMm, part.widthMm)}x${Math.max(part.thicknessMm, part.widthMm)}`}`;
      const rowTitle =
        groupMode === 'module'
          ? `${isSheet ? 'Chapas' : 'Barrotes'} — ${part.module}`
          : isSheet
            ? `${part.material} (${part.thicknessMm} mm)`
            : `${part.material} (${Math.min(part.thicknessMm, part.widthMm)}×${Math.max(part.thicknessMm, part.widthMm)} mm)`;

      for (let i = 0; i < part.qty; i++) {
        const instLabel = part.qty > 1 ? `${part.label} (#${i + 1})` : part.label;
        const lM = Math.max(0.04, part.lengthMm / 1000);
        const wM = Math.max(0.02, part.widthMm / 1000);
        const tM = Math.max(0.01, part.thicknessMm / 1000);
        pushToRow(rowKey, rowTitle, colorHex, kind, {
          partKey: part.key,
          label: instLabel,
          module: part.module,
          dimensions: `${Math.round(part.lengthMm)} × ${Math.round(part.widthMm)} × ${Math.round(part.thicknessMm)} mm`,
          material: part.material,
          machiningNote: part.notes,
          kind,
          lengthM: lM,
          widthM: wM,
          thicknessM: tM,
          areaM2: lM * wM
        });
      }
    }
  }

  if ((filter === 'all' || filter === 'ttrack') && cutting) {
    const tTrackPlan = cutting.linearPlans.find((lp) => lp.groupKey === 'ttrack::19x9.5');
    if (tTrackPlan) {
      tTrackPlan.bars.forEach((bar) => {
        bar.segments.forEach((seg, idx) => {
          const lM = Math.max(0.04, seg.lengthMm / 1000);
          pushToRow(
            'ttrack::all',
            `Trilhos T-Track (${tTrackPlan.sectionLabel})`,
            '#a78bfa',
            'ttrack',
            {
              partKey: seg.pieceKey,
              label: seg.label,
              module: seg.module,
              dimensions: `${Math.round(seg.lengthMm)} × 19 × 9,5 mm`,
              material: tTrackPlan.material,
              machiningNote: `Barra #${bar.barIndex} • Segmento ${idx + 1}`,
              kind: 'ttrack',
              lengthM: lM,
              widthM: 0.019,
              thicknessM: 0.0095,
              areaM2: lM * 0.019,
              customLabel: `${Math.round(seg.lengthMm)} mm`
            }
          );
        });
      });
    }
  }

  if (filter === 'all' || filter === 'hardware') {
    for (const hw of model.hardware) {
      const catKey = `hardware::${hw.category}`;
      pushToRow(catKey, `Ferragens — ${hw.category}`, '#34d399', 'hardware', {
        partKey: hw.id,
        label: hw.name,
        module: hw.category,
        dimensions: `${hw.qty} ${hw.unit} • ${hw.spec}`,
        material: hw.category,
        weightLabel: `${(hw.qty * hw.unitWeightKg).toFixed(2)} kg total`,
        machiningNote: hw.spec,
        kind: 'hardware',
        lengthM: 0.14,
        widthM: 0.14,
        thicknessM: 0.05,
        areaM2: 0.0196,
        customLabel: `${hw.qty} ${hw.unit} • ${hw.name}`
      });
    }
  }

  const rows = Array.from(rowsMap.values());
  for (const row of rows) {
    row.items.sort((a, b) => b.lengthM - a.lengthM || b.widthM - a.widthM);
    const totalLenM = row.items.reduce((s, it) => s + it.lengthM, 0);
    const totalArea = row.items.reduce((s, it) => s + it.areaM2, 0);
    row.subtitle =
      row.kind === 'hardware'
        ? `${row.items.length} tipos de ferragens`
        : `${row.items.length} peça(s) • Comp. somado: ${totalLenM.toFixed(2)} m • Área: ${totalArea.toFixed(2)} m²`;
  }
  return rows;
}

/**
 * Constrói a vista "Peças 3D" organizando todas as peças da bancada lado a lado no piso 3D.
 */
export function buildPartsLineup3D(
  group: THREE.Group,
  model: BenchGeometryModel,
  cutting: ProjectCuttingSummary | null,
  filter: Parts3DGroupFilter,
  groupMode: Parts3DGroupMode,
  showLabels: boolean,
  selectableMeshesOut: THREE.Mesh[],
  originalEmissive: Map<THREE.Mesh, THREE.Color>
): PartsLineupBounds {
  clearThreeGroup(group);
  selectableMeshesOut.length = 0;
  originalEmissive.clear();

  const rows = collectLineupRows(model, cutting, filter, groupMode);
  const { config } = model;
  const woodSpec = WOOD_SPECIES_CATALOG[config.woodSpecies];
  const sheetSpec = SHEET_MATERIAL_CATALOG[config.topMaterial];

  const woodTex = createWoodTexture(woodSpec.colorHex, woodSpec.grainHex, false);
  const sheetTex = createWoodTexture(sheetSpec.colorHex, sheetSpec.edgeHex, true);
  const sheetMat = new THREE.MeshStandardMaterial({ map: sheetTex, roughness: 0.55, metalness: 0.05 });
  const lumberMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.72, metalness: 0.04 });
  const ttrackColorHex =
    config.tTrackColor === 'blue' ? 0x2563eb : config.tTrackColor === 'red' ? 0xdc2626 : 0xe2e8f0;
  const ttrackMat = new THREE.MeshStandardMaterial({ color: ttrackColorHex, metalness: 0.75, roughness: 0.28 });
  const hwMat = new THREE.MeshStandardMaterial({ color: 0x10b981, metalness: 0.6, roughness: 0.35 });

  const gapX = 0.08;
  const rowGapZ = 0.62;
  let currentZ = 0;
  let maxRowSpanX = 0;
  let totalCount = 0;

  for (const row of rows) {
    if (row.items.length === 0) continue;
    const rowSpanX =
      row.items.reduce((sum, it) => sum + Math.max(0.08, it.widthM), 0) +
      Math.max(0, row.items.length - 1) * gapX;
    const rowMaxLen = row.items.reduce((m, it) => Math.max(m, it.lengthM), 0.14);
    if (rowSpanX > maxRowSpanX) maxRowSpanX = rowSpanX;

    const startX = -rowSpanX / 2;
    const baseZ = currentZ;

    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(startX - 0.25, 0.004, baseZ),
      new THREE.Vector3(startX + rowSpanX + 0.25, 0.004, baseZ)
    ]);
    const lineMat = new THREE.LineBasicMaterial({ color: row.colorHex, transparent: true, opacity: 0.85 });
    group.add(new THREE.Line(lineGeo, lineMat));

    const header = createLineupHeaderSprite(row.title, row.subtitle, row.colorHex);
    header.position.set(0, 0.42, baseZ - 0.26);
    header.visible = showLabels;
    header.userData = { isLineupLabel: true };
    group.add(header);

    let curX = startX;
    row.items.forEach((item, idx) => {
      const slotW = Math.max(item.kind === 'hardware' ? 0.22 : 0.08, item.widthM);
      const xPos = curX + slotW / 2;
      curX += slotW + gapX;

      let spriteY = item.thicknessM + 0.08;
      if (item.kind === 'hardware') {
        const hwPreview = buildHardwarePreviewMesh(item.partKey, item.label, row.colorHex);
        hwPreview.group.position.set(xPos, 0.002, baseZ + item.lengthM / 2);
        tagPartMesh(
          hwPreview.hitMesh,
          model,
          selectableMeshesOut,
          originalEmissive,
          item.partKey,
          item.label,
          item.module,
          item.dimensions,
          item.material
        );
        group.add(hwPreview.group);
        spriteY = hwPreview.heightM + 0.06;
      } else {
        const geo = new THREE.BoxGeometry(item.widthM, item.thicknessM, item.lengthM);
        const mat =
          item.kind === 'sheet'
            ? sheetMat.clone()
            : item.kind === 'lumber'
              ? lumberMat.clone()
              : ttrackMat.clone();
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(xPos, item.thicknessM / 2 + 0.002, baseZ + item.lengthM / 2);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const edgeMat = new THREE.LineBasicMaterial({
          color: row.colorHex,
          transparent: true,
          opacity: 0.55
        });
        mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));

        tagPartMesh(
          mesh,
          model,
          selectableMeshesOut,
          originalEmissive,
          item.partKey,
          item.label,
          item.module,
          item.dimensions,
          item.material
        );
        group.add(mesh);
      }

      const labelSprite = createLineupPartSprite(
        idx + 1,
        item.lengthM,
        item.widthM,
        item.areaM2,
        item.kind,
        item.customLabel ?? item.label
      );
      labelSprite.position.set(xPos, spriteY, baseZ + item.lengthM / 2);
      labelSprite.visible = showLabels;
      labelSprite.userData = { isLineupLabel: true };
      group.add(labelSprite);

      totalCount += 1;
    });

    currentZ += rowMaxLen + rowGapZ;
  }

  return {
    totalSpanX: Math.max(maxRowSpanX, 3.0),
    totalDepthZ: Math.max(currentZ, 2.0),
    centerX: 0,
    centerZ: currentZ / 2,
    totalCount
  };
}
