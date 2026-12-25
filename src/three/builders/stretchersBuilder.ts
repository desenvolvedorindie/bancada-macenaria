import * as THREE from 'three';
import { SceneBuildContext } from './sceneBuildTypes';

export interface StretchersBuildParams {
  hingeAbsX: number;
  legW: number;
  legCrossL: number;
  railT: number;
  strL: number;
  strT: number;
  strH: number;
}

export function buildStretchersSection(
  ctx: SceneBuildContext,
  p: StretchersBuildParams
): void {
  const { model, centralStretcherMesh, woodTexH, makeWoodMat, tagPart } = ctx;
  const { config, dims } = model;
  const { hingeAbsX, legW, legCrossL, railT, strL, strT, strH } = p;

  const strCount = config.stretcherCount ?? 1;
  const strPairZ = Math.min(legCrossL / 2 - strT - 0.04, legCrossL * 0.28);
  const strLabel =
    strCount === 2
      ? 'Travessa Longitudinal Paralela (c/ Cavas)'
      : 'Travessa Longitudinal Central (c/ Cavas)';
  const strDimLabel = `${dims.stretcherLength} × ${dims.strH} × ${dims.strT} mm`;
  const notchCenterX = Math.max(0.08, hingeAbsX + legW / 2);
  const notchXWidth = railT + 0.002;
  const midSpan = Math.max(0.02, 2 * (notchCenterX - notchXWidth / 2));
  const outerLen = strL / 2 - (notchCenterX + notchXWidth / 2);

  for (let si = 0; si < strCount; si++) {
    const barGroup = new THREE.Group();
    barGroup.userData.targetZ = strCount === 2 ? (si === 0 ? -strPairZ : strPairZ) : 0;
    barGroup.userData.stowedExtraZ = si === 1 ? strT + 0.004 : 0;

    const strTopHalf = new THREE.Mesh(
      new THREE.BoxGeometry(strL, strH / 2, strT),
      makeWoodMat(woodTexH)
    );
    strTopHalf.position.set(0, strH / 4, 0);
    tagPart(strTopHalf, 'stretcher_long', strLabel, 'Travessas de Travamento', strDimLabel, config.woodSpecies);
    barGroup.add(strTopHalf);

    const strMidBot = new THREE.Mesh(
      new THREE.BoxGeometry(midSpan, strH / 2, strT),
      makeWoodMat(woodTexH)
    );
    strMidBot.position.set(0, -strH / 4, 0);
    tagPart(strMidBot, 'stretcher_long', strLabel, 'Travessas de Travamento', strDimLabel, config.woodSpecies);
    barGroup.add(strMidBot);

    if (outerLen > 0.004) {
      for (const xSign of [-1, 1]) {
        const tail = new THREE.Mesh(
          new THREE.BoxGeometry(outerLen, strH / 2, strT),
          makeWoodMat(woodTexH)
        );
        tail.position.set(xSign * (notchCenterX + notchXWidth / 2 + outerLen / 2), -strH / 4, 0);
        tagPart(tail, 'stretcher_long', strLabel, 'Travessas de Travamento', strDimLabel, config.woodSpecies);
        barGroup.add(tail);
      }
    }

    if (config.includeLowerShelf) {
      const strHoleMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.9,
        metalness: 0.1
      });
      const wingBoltX = (dims.lowerShelfLength / 1000) * 0.28;
      for (const bx of [-wingBoltX, wingBoltX]) {
        const strHole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0045, 0.0045, strH + 0.002, 12),
          strHoleMat
        );
        strHole.position.set(bx, 0, 0);
        barGroup.add(strHole);
      }
    }

    centralStretcherMesh.add(barGroup);
  }
}
