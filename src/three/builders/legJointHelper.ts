import * as THREE from 'three';

export function addLegRailEndJoint(opts: {
  pivotGroup: THREE.Group;
  railJoint: string;
  railY: number;
  railCenterX: number;
  railT: number;
  railH: number;
  legCrossL: number;
  key: string;
  label: string;
  modName: string;
  dim: string;
  woodSpecies: string;
  woodTexH: THREE.CanvasTexture;
  makeWoodMat: (tex: THREE.CanvasTexture) => THREE.MeshStandardMaterial;
  tagPart: (
    mesh: THREE.Mesh,
    key: string,
    label: string,
    module: string,
    dimensions: string,
    material: string
  ) => void;
}) {
  const {
    pivotGroup,
    railJoint,
    railY,
    railCenterX,
    railT,
    railH,
    legCrossL,
    key,
    label,
    modName,
    dim,
    woodSpecies,
    woodTexH,
    makeWoodMat,
    tagPart
  } = opts;

  const dowelMat = new THREE.MeshStandardMaterial({ color: 0x926239, roughness: 0.75, metalness: 0.05 });
  const jLen = 0.024;
  for (const zSign of [-1, 1]) {
    const endZ = zSign * (legCrossL / 2 + jLen / 2);
    if (railJoint === 'mortise_tenon' || railJoint === 'espiga') {
      const tenon = new THREE.Mesh(new THREE.BoxGeometry(railT * 0.52, railH * 0.56, jLen), makeWoodMat(woodTexH));
      tenon.position.set(railCenterX, railY, endZ);
      tagPart(tenon, key, label, modName, dim, woodSpecies);
      pivotGroup.add(tenon);

      if (railJoint === 'espiga') {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, railT * 0.7, 10), dowelMat);
        pin.rotation.z = Math.PI / 2;
        pin.position.set(railCenterX, railY, endZ);
        pivotGroup.add(pin);
      }
    } else if (railJoint === 'dovetail') {
      const dtShape = new THREE.Shape();
      const tw = railT * 0.34;
      const bw = railT * 0.58;
      const th = railH * 0.62;
      dtShape.moveTo(-tw / 2, -th / 2);
      dtShape.lineTo(tw / 2, -th / 2);
      dtShape.lineTo(bw / 2, th / 2);
      dtShape.lineTo(-bw / 2, th / 2);
      dtShape.closePath();
      const dtGeo = new THREE.ExtrudeGeometry(dtShape, { depth: jLen, bevelEnabled: false });
      const dtMesh = new THREE.Mesh(dtGeo, makeWoodMat(woodTexH));
      dtMesh.position.set(railCenterX, railY, zSign > 0 ? legCrossL / 2 : -legCrossL / 2 - jLen);
      tagPart(dtMesh, key, label, modName, dim, woodSpecies);
      pivotGroup.add(dtMesh);
    } else if (railJoint === 'macho_femea') {
      const tongue = new THREE.Mesh(new THREE.BoxGeometry(railT * 0.42, railH * 0.92, jLen * 0.8), makeWoodMat(woodTexH));
      tongue.position.set(railCenterX, railY, zSign * (legCrossL / 2 + jLen * 0.4));
      tagPart(tongue, key, label, modName, dim, woodSpecies);
      pivotGroup.add(tongue);
    } else {
      const lap = new THREE.Mesh(new THREE.BoxGeometry(railT, railH * 0.5, jLen * 0.8), makeWoodMat(woodTexH));
      lap.position.set(railCenterX, railY - railH * 0.25, zSign * (legCrossL / 2 + jLen * 0.4));
      tagPart(lap, key, label, modName, dim, woodSpecies);
      pivotGroup.add(lap);
    }
  }
}
