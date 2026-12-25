import * as THREE from 'three';
import type { MiterSawMaterials } from './miterSawMaterials';

/**
 * Cabeçote articulado da Serra de Esquadria Bosch 254 mm:
 * braço de alumínio, motor 1800 W, empunhadura D-handle, disco Ø 254 mm e coifa retrátil.
 */
export function buildMiterSawHead(
  mats: MiterSawMaterials,
  railRelY: number
): THREE.Group {
  const {
    boschBlueMat,
    aluCastMat,
    chromeRodMat,
    blackPlasticMat,
    darkGreyMat,
    redAccentMat,
    warningYellowMat,
    bladeSteelMat,
    clearGuardMat
  } = mats;

  const headGroup = new THREE.Group();
  headGroup.position.set(0, railRelY - 0.01, 0.157);
  headGroup.rotation.x = -0.34;

  // Braço estrutural de alumínio fundido ligando o pivô ao eixo do disco
  const sawArm = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, 0.066, 0.215),
    aluCastMat
  );
  sawArm.position.set(-0.014, 0.038, 0.095);
  sawArm.rotation.x = -0.22;
  headGroup.add(sawArm);

  // Haste preta articulada de acionamento da coifa inferior retrátil (visível à esquerda)
  const guardLinkArm = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.018, 0.22),
    blackPlasticMat
  );
  guardLinkArm.position.set(-0.062, 0.082, 0.075);
  guardLinkArm.rotation.x = -0.28;
  headGroup.add(guardLinkArm);

  const arborX = 0.0;
  const arborY = 0.072;
  const arborZ = 0.185;

  // Caixa de engrenagens atrás do motor
  const gearBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.088, 0.096, 0.098),
    aluCastMat
  );
  gearBox.position.set(-0.048, arborY + 0.025, arborZ - 0.038);
  headGroup.add(gearBox);

  // Motor cilíndrico Bosch 1.800 W à esquerda (item 3)
  const motorGroup = new THREE.Group();
  motorGroup.position.set(-0.145, arborY + 0.048, arborZ - 0.088);
  motorGroup.rotation.y = 0.42;
  motorGroup.rotation.z = 0.14;
  headGroup.add(motorGroup);

  const motorBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.058, 0.145, 22),
    boschBlueMat
  );
  motorBody.rotation.z = Math.PI / 2;
  motorGroup.add(motorBody);

  // Tampa traseira preta ventilada do motor
  const motorEndCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.052, 0.058, 20),
    blackPlasticMat
  );
  motorEndCap.rotation.z = Math.PI / 2;
  motorEndCap.position.set(-0.098, 0, 0);
  motorGroup.add(motorEndCap);

  // Etiqueta amarela de advertência sobre o corpo do motor
  const motorLabel = new THREE.Mesh(
    new THREE.BoxGeometry(0.052, 0.004, 0.034),
    warningYellowMat
  );
  motorLabel.position.set(0.008, 0.055, 0.006);
  motorGroup.add(motorLabel);

  // Cabo de força saindo da traseira do cabeçote
  const powerCord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0055, 0.0065, 0.095, 10),
    blackPlasticMat
  );
  powerCord.rotation.x = -0.65;
  powerCord.rotation.z = 0.35;
  powerCord.position.set(-0.068, arborY + 0.13, arborZ - 0.125);
  headGroup.add(powerCord);

  // Alça ergonômica preta de transporte (item 4)
  const carryHandle = new THREE.Mesh(
    new THREE.TorusGeometry(0.065, 0.013, 10, 20, Math.PI),
    blackPlasticMat
  );
  carryHandle.rotation.y = Math.PI / 2;
  carryHandle.rotation.z = 0.25;
  carryHandle.position.set(-0.032, arborY + 0.125, arborZ - 0.065);
  headGroup.add(carryHandle);

  // Empunhadura Principal D-Handle inclinada azul Bosch (item 5) + Gatilho Vermelho (item 6)
  const handleGroup = new THREE.Group();
  handleGroup.position.set(0.005, arborY + 0.145, arborZ + 0.075);
  handleGroup.rotation.x = 0.28;
  headGroup.add(handleGroup);

  const handleRearLeg = new THREE.Mesh(
    new THREE.BoxGeometry(0.058, 0.095, 0.044),
    boschBlueMat
  );
  handleRearLeg.position.set(0, -0.02, -0.058);
  handleRearLeg.rotation.x = 0.3;
  handleGroup.add(handleRearLeg);

  const handleFrontLeg = new THREE.Mesh(
    new THREE.BoxGeometry(0.052, 0.088, 0.036),
    boschBlueMat
  );
  handleFrontLeg.position.set(0, -0.022, 0.058);
  handleFrontLeg.rotation.x = -0.26;
  handleGroup.add(handleFrontLeg);

  const handleTopGrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.056, 0.038, 0.165),
    boschBlueMat
  );
  handleTopGrip.position.set(0, 0.032, 0);
  handleGroup.add(handleTopGrip);

  const handleRubber = new THREE.Mesh(
    new THREE.BoxGeometry(0.044, 0.01, 0.135),
    blackPlasticMat
  );
  handleRubber.position.set(0, 0.049, 0);
  handleGroup.add(handleRubber);

  const triggerMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.018, 0.068),
    redAccentMat
  );
  triggerMesh.position.set(0, 0.006, 0.008);
  handleGroup.add(triggerMesh);

  const safetyBtn = new THREE.Mesh(
    new THREE.BoxGeometry(0.062, 0.014, 0.022),
    redAccentMat
  );
  safetyBtn.position.set(0, 0.028, -0.048);
  handleGroup.add(safetyBtn);

  // ============================================================================
  // CAPA SUPERIOR DO DISCO (7), DISCO Ø 254 MM E COIFA TRANSLÚCIDA (8)
  // ============================================================================
  const bladeR = 0.127;

  const bladeMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(bladeR, bladeR, 0.0032, 48),
    bladeSteelMat
  );
  bladeMesh.rotation.z = Math.PI / 2;
  bladeMesh.position.set(arborX, arborY, arborZ);
  headGroup.add(bladeMesh);

  const bladeTeethRing = new THREE.Mesh(
    new THREE.CylinderGeometry(bladeR + 0.0025, bladeR + 0.0025, 0.0022, 36),
    darkGreyMat
  );
  bladeTeethRing.rotation.z = Math.PI / 2;
  bladeTeethRing.position.set(arborX, arborY, arborZ);
  headGroup.add(bladeTeethRing);

  const arborFlange = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.016, 18),
    blackPlasticMat
  );
  arborFlange.rotation.z = Math.PI / 2;
  arborFlange.position.set(arborX + 0.006, arborY, arborZ);
  headGroup.add(arborFlange);

  const arborBolt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.009, 0.02, 6),
    chromeRodMat
  );
  arborBolt.rotation.z = Math.PI / 2;
  arborBolt.position.set(arborX + 0.008, arborY, arborZ);
  headGroup.add(arborBolt);

  const upperGuardGeo = new THREE.CylinderGeometry(
    bladeR + 0.014,
    bladeR + 0.014,
    0.034,
    32,
    1,
    false,
    -Math.PI * 0.15,
    Math.PI * 1.05
  );
  const upperGuard = new THREE.Mesh(upperGuardGeo, aluCastMat);
  upperGuard.rotation.z = Math.PI / 2;
  upperGuard.rotation.x = Math.PI * 0.72;
  upperGuard.position.set(arborX, arborY, arborZ);
  headGroup.add(upperGuard);

  const boschLogoStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.004, 0.018, 0.072),
    redAccentMat
  );
  boschLogoStrip.position.set(arborX - 0.018, arborY + 0.068, arborZ - 0.022);
  boschLogoStrip.rotation.x = -0.62;
  headGroup.add(boschLogoStrip);

  const lowerGuardGeo = new THREE.CylinderGeometry(
    bladeR + 0.011,
    bladeR + 0.011,
    0.028,
    32,
    1,
    false,
    0,
    Math.PI * 0.95
  );
  const lowerGuard = new THREE.Mesh(lowerGuardGeo, clearGuardMat);
  lowerGuard.rotation.z = Math.PI / 2;
  lowerGuard.rotation.x = -Math.PI * 0.25;
  lowerGuard.position.set(arborX + 0.001, arborY, arborZ);
  headGroup.add(lowerGuard);

  const guardRoller = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.012, 14),
    blackPlasticMat
  );
  guardRoller.rotation.z = Math.PI / 2;
  guardRoller.position.set(arborX - 0.014, arborY - bladeR + 0.012, arborZ + 0.02);
  headGroup.add(guardRoller);

  const dustChute = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.024, 0.085, 16),
    blackPlasticMat
  );
  dustChute.rotation.x = Math.PI * 0.62;
  dustChute.position.set(arborX, arborY - 0.04, arborZ - bladeR - 0.032);
  headGroup.add(dustChute);

  return headGroup;
}
