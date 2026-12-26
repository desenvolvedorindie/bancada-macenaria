export interface BenchTiltParams {
  D: number;
  H: number;
  effTopT: number;
  apronT: number;
  apronH: number;
  lipT?: number;
  backT?: number;
  ov: number;
  legFrameD: number;
  legD: number;
  wallY: number;
  tiltProg: number; // 0 = vertical na parede, 1 = horizontal nos rodízios
  rollProg: number; // 0 = encostada no barrote, 1 = avançada +55 cm para uso
}

export interface BenchTiltPose {
  theta: number;
  benchY: number;
  benchZ: number;
  shelfDepth: number;
  pivotZ: number;
}

/**
 * Calcula a pose de corpo rígido da bancada durante o tombamento (curva sobre o barrote de parede).
 * A quina inferior traseira do tampo P_local = (y = 0, z = -D/2) gira apoiada em (worldY = wallY, worldZ = pz),
 * garantindo que o tampo nunca penetre a parede, o quadro nunca penetre o barrote e os rodízios nunca afundem no piso.
 */
export function computeBenchTiltPose(params: BenchTiltParams): BenchTiltPose {
  const { D, H, effTopT, apronT, lipT = 0.02, backT = lipT, ov, legFrameD, legD, wallY, tiltProg, rollProg } = params;

  const shelfDepth = backT + apronT + lipT; // painel traseiro (backT) + barrote (apronT) + sarrafo batente frontal (lipT)
  const lipAbove = ov; // sarrafo batente frontal sobressai o beiral (ov) para encostar no quadro estrutural quando fechado
  const pzFolded = backT + effTopT + 0.003; // folga de 3 mm entre face do tampo e o painel protetor na parede
  const pzLanded = Math.max(pzFolded, shelfDepth - ov + 0.004);

  const theta = -(1 - tiltProg) * (Math.PI / 2);
  // Recua o tampo para trás do batente na primeira parte do basculamento e só assenta os últimos 15 mm atrás do batente no final
  const pz = pzFolded + (pzLanded - pzFolded) * (tiltProg * tiltProg);
  // Fechada (tiltProg = 0): apoia diretamente sobre o barrote (wallY); aberta (tiltProg = 1): apoia sobre o batente frontal (wallY + lipAbove)
  const liftEase = 1 - (1 - tiltProg) * (1 - tiltProg);
  const pivotY = wallY + lipAbove * liftEase;

  // Pivô exato em P_local = (y = 0, z = -D/2):
  // worldY = benchY - (-D/2) * sin(theta) = pivotY  =>  benchY = pivotY - (D/2) * sin(theta)
  // worldZ = benchZ + (-D/2) * cos(theta) = pz      =>  benchZ = pz + (D/2) * cos(theta)
  let benchY = pivotY - (D / 2) * Math.sin(theta);
  const benchZ = pz + (D / 2) * Math.cos(theta) + rollProg * 0.55;

  // Garantia extra de que nenhum rodízio atravesse o piso (y < 0)
  const yTip = -(H - effTopT);
  const zTip = legFrameD / 2 - legD / 2;
  const tipY1 = yTip * Math.cos(theta) - zTip * Math.sin(theta);
  const tipY2 = yTip * Math.cos(theta) - -zTip * Math.sin(theta);
  const minWheelOffset = Math.min(tipY1, tipY2);
  benchY = Math.max(benchY, -minWheelOffset);

  return { theta, benchY, benchZ, shelfDepth, pivotZ: pz };
}
