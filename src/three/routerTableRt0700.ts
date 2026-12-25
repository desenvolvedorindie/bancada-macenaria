import * as THREE from 'three';

function createPlateTopTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 820; // 205 × 164 mm -> 5 px/mm
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base vermelho anodizado com leve brilho escovado horizontal
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#cf2027');
  grad.addColorStop(0.45, '#be1b22');
  grad.addColorStop(1, '#a8161d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
  ctx.lineWidth = 1;
  for (let y = 0; y < h; y += 3) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Converte mm (origem no centro da placa: x em [-102.5, +102.5], z em [-82, +82]) para pixels
  const px = (xMm: number) => (xMm + 102.5) * 5;
  const py = (zMm: number) => (zMm + 82) * 5;

  // Logo branco estilizado "CCIEAO" no quadrante superior esquerdo (abaixo do trilho traseiro)
  ctx.save();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'italic 900 32px "Arial Black", "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('CCIEAO', px(-86), py(-35));
  ctx.restore();

  // Linhas de centro brancas (alinhadas ao centro da fresa em z = -8 mm)
  const bitZ = -8;
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  // Marcas laterais do anel central
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(px(s * 26), py(bitZ));
    ctx.lineTo(px(s * 38), py(bitZ));
    ctx.stroke();
    // Marcas no topo dos rasgos laterais
    ctx.beginPath();
    ctx.moveTo(px(s * 73), py(bitZ));
    ctx.lineTo(px(s * 85), py(bitZ));
    ctx.stroke();
  }

  // Réguas milimetradas gravadas a laser à esquerda e à direita (0 a 8 cm, de z = -8 mm até z = +72 mm)
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#f8fafc';
  ctx.font = 'bold 16px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';

  for (const side of [-1, 1]) {
    const baseX = side * 53; // linha base dos traços
    for (let mm = 0; mm <= 80; mm++) {
      const z = bitZ + mm;
      const isCm = mm % 10 === 0;
      const isHalf = mm % 5 === 0;
      const tickLen = isCm ? 9 : isHalf ? 6 : 3.5;
      ctx.lineWidth = isCm ? 2.2 : 1.3;
      ctx.beginPath();
      ctx.moveTo(px(baseX), py(z));
      ctx.lineTo(px(baseX + side * tickLen), py(z));
      ctx.stroke();

      if (isCm) {
        const cmNum = String(mm / 10);
        ctx.textAlign = side < 0 ? 'right' : 'left';
        ctx.fillText(cmNum, px(baseX + side * 12), py(z));
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createProtractorTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#e2e8f0');
  grad.addColorStop(0.5, '#cbd5e1');
  grad.addColorStop(1, '#dbe3ec');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h - 4;
  const rOuter = h - 10;

  ctx.strokeStyle = '#1e293b';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let deg = 0; deg <= 180; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 15 === 0;
    const isTen = deg % 10 === 0;
    const len = isMajor ? 22 : isTen ? 16 : 10;
    ctx.lineWidth = isMajor ? 2.2 : 1.3;
    const x0 = cx + Math.cos(Math.PI - rad) * rOuter;
    const y0 = cy - Math.sin(Math.PI - rad) * rOuter;
    const x1 = cx + Math.cos(Math.PI - rad) * (rOuter - len);
    const y1 = cy - Math.sin(Math.PI - rad) * (rOuter - len);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    if (deg % 30 === 0 && deg > 0 && deg < 180) {
      const labelDeg = Math.abs(90 - deg);
      const lx = cx + Math.cos(Math.PI - rad) * (rOuter - 34);
      const ly = cy - Math.sin(Math.PI - rad) * (rOuter - 34);
      ctx.fillText(String(labelDeg), lx, ly);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Modelo 3D fiel da Placa Elevatória CCIEAO (205 × 164 × 5 mm) com guia paralela extrudada,
 * goniômetro semicircular com transferidor, elevador 3 anéis vazado (115 × 101 mm) e Tupia Makita RT0700CX3.
 * Origem (0, 0, 0) no centro da face SUPERIOR da placa vermelha (y = 0 = nível rente ao tampo).
 */
export function buildRouterTableRt0700(options?: { underOnly?: boolean }): THREE.Group {
  const root = new THREE.Group();
  root.name = 'RouterTableRT0700CX3';
  const underOnly = Boolean(options?.underOnly);

  const redAnodizedMat = new THREE.MeshStandardMaterial({
    color: 0xc81e24,
    roughness: 0.3,
    metalness: 0.62
  });
  const redLiftMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.32,
    metalness: 0.58
  });
  const aluMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    roughness: 0.25,
    metalness: 0.84
  });
  const aluBrushedMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.32,
    metalness: 0.78
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe8eef5,
    roughness: 0.16,
    metalness: 0.92
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.72
  });
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x141418,
    roughness: 0.55,
    metalness: 0.12
  });
  const makitaTealMat = new THREE.MeshStandardMaterial({
    color: 0x007b8a,
    roughness: 0.42,
    metalness: 0.12
  });
  const bitYellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.28,
    metalness: 0.42
  });

  const plateW = 0.205; // 205 mm
  const plateD = 0.164; // 164 mm
  const plateT = 0.005; // 5 mm
  const bitZ = underOnly ? 0 : -0.008; // centro real da fresa deslocado 8 mm para trás na placa 205×164

  if (!underOnly) {
    const cornerR = 0.003;
    const miterSlotZ = -0.056;
    const miterSlotHalfW = 0.006; // 12 mm de largura
    const slotXAbs = 0.089;
    const slotZ0 = -0.008;
    const slotZ1 = 0.072;
    const slotHalfW = 0.0032; // 6,4 mm
    const bitRingR = 0.022; // Ø 44 mm

    // Forma 2D da placa (coordenadas x, z onde z vai para +Z após rotateX(PI/2))
    const makePlateShape = (includeMiterCut: boolean) => {
      const s = new THREE.Shape();
      const hw = plateW / 2;
      const hd = plateD / 2;
      const notchW = 0.0022;
      const notchH = 0.0028;

      s.moveTo(-hw + cornerR, -hd);
      s.lineTo(hw - cornerR, -hd);
      s.absarc(hw - cornerR, -hd + cornerR, cornerR, -Math.PI / 2, 0, false);

      // Borda direita com canal do goniômetro (se camada superior) e pequeno entalhe de centro
      if (includeMiterCut) {
        s.lineTo(hw, miterSlotZ - miterSlotHalfW);
        s.lineTo(-hw, miterSlotZ - miterSlotHalfW);
        // Fecha só a faixa traseira acima do canal do goniômetro
        s.lineTo(-hw, -hd + cornerR);
        s.absarc(-hw + cornerR, -hd + cornerR, cornerR, Math.PI, Math.PI * 1.5, false);
        return s;
      }

      s.lineTo(hw, bitZ - notchH);
      s.lineTo(hw - notchW, bitZ);
      s.lineTo(hw, bitZ + notchH);
      s.lineTo(hw, hd - cornerR);
      s.absarc(hw - cornerR, hd - cornerR, cornerR, 0, Math.PI / 2, false);
      s.lineTo(-hw + cornerR, hd);
      s.absarc(-hw + cornerR, hd - cornerR, cornerR, Math.PI / 2, Math.PI, false);
      s.lineTo(-hw, bitZ + notchH);
      s.lineTo(-hw + notchW, bitZ);
      s.lineTo(-hw, bitZ - notchH);
      s.lineTo(-hw, -hd + cornerR);
      s.absarc(-hw + cornerR, -hd + cornerR, cornerR, Math.PI, Math.PI * 1.5, false);
      return s;
    };

    const addPlateThroughHoles = (shape: THREE.Shape, minZ = -1, maxZ = 1) => {
      // Furo central do anel inserto (Ø 44 mm)
      if (bitZ - bitRingR > minZ && bitZ + bitRingR < maxZ) {
        const centerH = new THREE.Path();
        centerH.absarc(0, bitZ, bitRingR, 0, Math.PI * 2, true);
        shape.holes.push(centerH);
      }

      // 2 rasgos oblongos laterais da guia paralela
      if (slotZ0 > minZ && slotZ1 < maxZ) {
        for (const sx of [-1, 1]) {
          const cx = sx * slotXAbs;
          const p = new THREE.Path();
          p.moveTo(cx - slotHalfW, slotZ0 + slotHalfW);
          p.lineTo(cx - slotHalfW, slotZ1 - slotHalfW);
          p.absarc(cx, slotZ1 - slotHalfW, slotHalfW, Math.PI, 0, true);
          p.lineTo(cx + slotHalfW, slotZ0 + slotHalfW);
          p.absarc(cx, slotZ0 + slotHalfW, slotHalfW, 0, Math.PI, true);
          shape.holes.push(p);
        }
      }

      // 4 furos escareados de fixação nos cantos
      for (const [hx, hz] of [
        [-0.072, -0.07],
        [0.072, -0.07],
        [-0.072, 0.068],
        [0.072, 0.068]
      ]) {
        if (hz - 0.004 > minZ && hz + 0.004 < maxZ) {
          const hp = new THREE.Path();
          hp.absarc(hx, hz, 0.0032, 0, Math.PI * 2, true);
          shape.holes.push(hp);
        }
      }

      // 8 furos escareados da base/elevador (4 pares nos 4 quadrantes — padrão 70×62 mm + auxiliar)
      const mountPairs: Array<[number, number]> = [
        [-0.035, bitZ - 0.031],
        [-0.029, bitZ - 0.024],
        [0.035, bitZ - 0.031],
        [0.029, bitZ - 0.024],
        [-0.035, bitZ + 0.031],
        [-0.029, bitZ + 0.024],
        [0.035, bitZ + 0.031],
        [0.029, bitZ + 0.024]
      ];
      for (const [hx, hz] of mountPairs) {
        if (hz - 0.003 > minZ && hz + 0.003 < maxZ) {
          const hp = new THREE.Path();
          hp.absarc(hx, hz, 0.0028, 0, Math.PI * 2, true);
          shape.holes.push(hp);
        }
      }

      // Furo central de acesso da manivela do elevador (à frente do anel)
      const crankZ = bitZ + 0.044; // z = +36 mm
      if (crankZ - 0.005 > minZ && crankZ + 0.005 < maxZ) {
        const ch = new THREE.Path();
        ch.absarc(0, crankZ, 0.0045, 0, Math.PI * 2, true);
        shape.holes.push(ch);
      }
    };

    // 1a. Camada inferior da placa (2,2 mm — fundo sólido sob o canal do goniômetro)
    const botT = 0.0022;
    const topT = plateT - botT; // 2,8 mm
    const botShape = makePlateShape(false);
    addPlateThroughHoles(botShape);
    const botGeo = new THREE.ExtrudeGeometry(botShape, {
      depth: botT,
      bevelEnabled: false,
      curveSegments: 16
    });
    botGeo.rotateX(Math.PI / 2);
    const botPlateMesh = new THREE.Mesh(botGeo, redAnodizedMat);
    botPlateMesh.position.set(0, -topT, 0);
    root.add(botPlateMesh);

    // 1b. Faixa superior traseira (atrás do canal do goniômetro)
    const backBandShape = makePlateShape(true);
    addPlateThroughHoles(backBandShape, -plateD / 2, miterSlotZ - miterSlotHalfW);
    const backBandGeo = new THREE.ExtrudeGeometry(backBandShape, {
      depth: topT,
      bevelEnabled: false,
      curveSegments: 16
    });
    backBandGeo.rotateX(Math.PI / 2);
    const backBandMesh = new THREE.Mesh(backBandGeo, redAnodizedMat);
    root.add(backBandMesh);

    // 1c. Faixa superior principal (à frente do canal do goniômetro, com os entalhes laterais e rasgos)
    const frontBandShape = new THREE.Shape();
    const hw = plateW / 2;
    const hd = plateD / 2;
    const notchW = 0.0022;
    const notchH = 0.0028;
    const fz0 = miterSlotZ + miterSlotHalfW;
    frontBandShape.moveTo(-hw, fz0);
    frontBandShape.lineTo(hw, fz0);
    frontBandShape.lineTo(hw, bitZ - notchH);
    frontBandShape.lineTo(hw - notchW, bitZ);
    frontBandShape.lineTo(hw, bitZ + notchH);
    frontBandShape.lineTo(hw, hd - cornerR);
    frontBandShape.absarc(hw - cornerR, hd - cornerR, cornerR, 0, Math.PI / 2, false);
    frontBandShape.lineTo(-hw + cornerR, hd);
    frontBandShape.absarc(-hw + cornerR, hd - cornerR, cornerR, Math.PI / 2, Math.PI, false);
    frontBandShape.lineTo(-hw, bitZ + notchH);
    frontBandShape.lineTo(-hw + notchW, bitZ);
    frontBandShape.lineTo(-hw, bitZ - notchH);
    frontBandShape.closePath();
    addPlateThroughHoles(frontBandShape, fz0, hd);

    const frontBandGeo = new THREE.ExtrudeGeometry(frontBandShape, {
      depth: topT,
      bevelEnabled: false,
      curveSegments: 16
    });
    // Ajusta UVs da face superior para casar exatamente com createPlateTopTexture() (205 × 164 mm)
    const posAttr = frontBandGeo.attributes.position;
    const uvAttr = frontBandGeo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i); // será Z após rotateX(PI/2)
      uvAttr.setXY(i, (vx + hw) / plateW, 1 - (vy + hd) / plateD);
    }
    uvAttr.needsUpdate = true;
    frontBandGeo.rotateX(Math.PI / 2);

    const plateTopTex = createPlateTopTexture();
    const plateTopMat = new THREE.MeshStandardMaterial({
      map: plateTopTex,
      roughness: 0.3,
      metalness: 0.56
    });
    const frontBandMesh = new THREE.Mesh(frontBandGeo, plateTopMat);
    root.add(frontBandMesh);

    // Escariados cônicos nos 4 cantos + 4 parafusos Allen internos fixando o elevador
    const chamferMat = new THREE.MeshStandardMaterial({
      color: 0x8f151b,
      roughness: 0.35,
      metalness: 0.65,
      side: THREE.DoubleSide
    });
    for (const [hx, hz] of [
      [-0.072, -0.07],
      [0.072, -0.07],
      [-0.072, 0.068],
      [0.072, 0.068]
    ]) {
      const cone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0055, 0.0032, 0.0022, 16, 1, true),
        chamferMat
      );
      cone.position.set(hx, -0.001, hz);
      root.add(cone);
    }
    for (const [hx, hz] of [
      [-0.035, bitZ - 0.031],
      [0.035, bitZ - 0.031],
      [-0.035, bitZ + 0.031],
      [0.035, bitZ + 0.031]
    ]) {
      const screw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0036, 0.0024, 0.0018, 12),
        chromeMat
      );
      screw.position.set(hx, -0.0008, hz);
      root.add(screw);
    }

    // 1d. Anel inserto central preto (Ø 44 mm externo, Ø 18 mm interno) + cavidade frontal de saque
    const ringShape = new THREE.Shape();
    ringShape.absarc(0, 0, bitRingR - 0.0003, 0, Math.PI * 2, false);
    const ringHole = new THREE.Path();
    ringHole.absarc(0, 0, 0.0095, 0, Math.PI * 2, true);
    ringShape.holes.push(ringHole);
    const ringGeo = new THREE.ExtrudeGeometry(ringShape, {
      depth: 0.0024,
      bevelEnabled: false,
      curveSegments: 28
    });
    ringGeo.rotateX(Math.PI / 2);
    const insertRing = new THREE.Mesh(ringGeo, blackMat);
    insertRing.position.set(0, 0.0002, bitZ);
    root.add(insertRing);

    // Pequeno rebaixo semicircular frontal de saque do anel inserto
    const pryNotch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.0045, 0.0012, 12),
      chamferMat
    );
    pryNotch.position.set(0, -0.0004, bitZ + bitRingR + 0.001);
    root.add(pryNotch);

    // 1e. Fresa amarela com rolamento guia prateado no centro (x = 0, z = bitZ)
    const bitShank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, 0.018, 12),
      chromeMat
    );
    bitShank.position.set(0, 0.006, bitZ);
    root.add(bitShank);

    const bearing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0065, 0.0065, 0.005, 18),
      chromeMat
    );
    bearing.position.set(0, 0.004, bitZ);
    root.add(bearing);

    const bitBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0072, 0.0072, 0.015, 16),
      bitYellowMat
    );
    bitBody.position.set(0, 0.014, bitZ);
    root.add(bitBody);

    // 2 lâminas/flautas cortantes escuras na fresa
    for (const ang of [0, Math.PI]) {
      const flute = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.0145, 0.004), darkSteelMat);
      flute.position.set(Math.cos(ang) * 0.0062, 0.014, bitZ + Math.sin(ang) * 0.0062);
      flute.rotation.y = ang;
      root.add(flute);
    }

    // 1f. Guia Paralela Frontal em Perfil de Alumínio Extrudado (205 × 20 × 17 mm) c/ 2 Porcas Borboleta
    const fenceZ = 0.068;
    const fenceH = 0.02;
    const fenceD = 0.017;
    // Perfil em seção transversal (eixo Z = profundidade, eixo Y = altura) com canal T superior e rasgos laterais
    const fp = new THREE.Shape();
    fp.moveTo(-fenceD / 2, 0);
    fp.lineTo(fenceD / 2, 0);
    fp.lineTo(fenceD / 2, 0.005);
    fp.lineTo(fenceD / 2 - 0.004, 0.005);
    fp.lineTo(fenceD / 2 - 0.004, 0.011);
    fp.lineTo(fenceD / 2, 0.011);
    fp.lineTo(fenceD / 2, fenceH);
    fp.lineTo(0.0032, fenceH);
    fp.lineTo(0.0032, fenceH - 0.0025);
    fp.lineTo(0.0052, fenceH - 0.0025);
    fp.lineTo(0.0052, fenceH - 0.0075);
    fp.lineTo(-0.0052, fenceH - 0.0075);
    fp.lineTo(-0.0052, fenceH - 0.0025);
    fp.lineTo(-0.0032, fenceH - 0.0025);
    fp.lineTo(-0.0032, fenceH);
    fp.lineTo(-fenceD / 2, fenceH);
    fp.lineTo(-fenceD / 2, 0.011);
    fp.lineTo(-fenceD / 2 + 0.004, 0.011);
    fp.lineTo(-fenceD / 2 + 0.004, 0.005);
    fp.lineTo(-fenceD / 2, 0.005);
    fp.closePath();

    const fenceGeo = new THREE.ExtrudeGeometry(fp, {
      depth: plateW + 0.004,
      bevelEnabled: false
    });
    fenceGeo.rotateY(Math.PI / 2);
    fenceGeo.translate(-(plateW + 0.004) / 2, 0, 0);
    const fenceMesh = new THREE.Mesh(fenceGeo, aluMat);
    fenceMesh.position.set(0, 0, fenceZ);
    root.add(fenceMesh);

    // 2 Parafusos passantes nos rasgos + Porcas Borboleta (Wingnuts) cromadas
    for (const sx of [-1, 1]) {
      const fx = sx * slotXAbs;
      const stud = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0028, 0.0028, fenceH + 0.015, 10),
        chromeMat
      );
      stud.position.set(fx, (fenceH + 0.015) / 2 - 0.003, fenceZ);
      root.add(stud);

      const washer = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, 0.0014, 14),
        chromeMat
      );
      washer.position.set(fx, fenceH + 0.0008, fenceZ);
      root.add(washer);

      const wingHub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0048, 0.0048, 0.0065, 12),
        chromeMat
      );
      wingHub.position.set(fx, fenceH + 0.0045, fenceZ);
      root.add(wingHub);

      for (const wSide of [-1, 1]) {
        const wingEar = new THREE.Mesh(
          new THREE.BoxGeometry(0.0095, 0.0075, 0.0026),
          chromeMat
        );
        wingEar.position.set(fx + wSide * 0.0068, fenceH + 0.0075, fenceZ);
        wingEar.rotation.z = wSide * 0.32;
        wingEar.rotation.y = sx * 0.45;
        root.add(wingEar);
      }
    }

    // 1g. Goniômetro Semicircular com Transferidor Graduado no canal traseiro (z = miterSlotZ)
    const gaugeX = -0.008;
    // Barra deslizante de alumínio encaixada no canal traseiro
    const miterBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.145, 0.0032, miterSlotHalfW * 1.9),
      aluBrushedMat
    );
    miterBar.position.set(0.028, -0.0011, miterSlotZ);
    root.add(miterBar);

    // Corpo semicircular do transferidor (R = 32 mm, com rasgo em arco vazado)
    const protR = 0.032;
    const protShape = new THREE.Shape();
    protShape.absarc(0, 0, protR, 0, Math.PI, false);
    protShape.closePath();

    // Rasgo em arco interno para o botão de trava
    const arcSlot = new THREE.Path();
    const rIn = 0.02;
    const rOut = 0.025;
    arcSlot.absarc(0, 0, rOut, 0.28, Math.PI - 0.28, false);
    arcSlot.absarc(0, 0, rIn, Math.PI - 0.28, 0.28, true);
    arcSlot.closePath();
    protShape.holes.push(arcSlot);

    const protGeo = new THREE.ExtrudeGeometry(protShape, {
      depth: 0.0032,
      bevelEnabled: false,
      curveSegments: 28
    });
    // UVs do transferidor na face superior
    const pPos = protGeo.attributes.position;
    const pUv = protGeo.attributes.uv;
    for (let i = 0; i < pPos.count; i++) {
      const vx = pPos.getX(i);
      const vy = pPos.getY(i);
      pUv.setXY(i, (vx + protR) / (2 * protR), vy / protR);
    }
    pUv.needsUpdate = true;
    protGeo.rotateX(-Math.PI / 2);
    protGeo.rotateY(Math.PI / 2); // face reta encostada na guia perpendicular à direita (+X)

    const protMat = new THREE.MeshStandardMaterial({
      map: createProtractorTexture(),
      roughness: 0.28,
      metalness: 0.72
    });
    const protractorMesh = new THREE.Mesh(protGeo, protMat);
    protractorMesh.position.set(gaugeX + 0.012, 0.0008, miterSlotZ);
    root.add(protractorMesh);

    // Guia perpendicular do goniômetro (encosto de empurrar peças)
    const miterFence = new THREE.Mesh(
      new THREE.BoxGeometry(0.0038, 0.016, 0.078),
      aluMat
    );
    miterFence.position.set(gaugeX + 0.014, 0.0085, miterSlotZ + 0.003);
    root.add(miterFence);

    // Parafuso pivô central + botão recartilhado de travamento no arco
    const pivotScrew = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0032, 0.0032, 0.0055, 12),
      chromeMat
    );
    pivotScrew.position.set(gaugeX + 0.007, 0.0045, miterSlotZ);
    root.add(pivotScrew);

    const lockKnob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0062, 0.0062, 0.0085, 18),
      chromeMat
    );
    lockKnob.position.set(gaugeX - 0.011, 0.006, miterSlotZ);
    root.add(lockKnob);
  }

  // 2. ELEVADOR (ROUTER LIFT): 3 anéis octogonais vermelhos vazados (115 × 100 mm, altura 101 mm) + 4 hastes cromadas + fuso
  const liftH = 0.101;
  const liftHalfW = 0.056; // ~112 mm
  const liftHalfD = 0.05; // ~100 mm
  const liftChamfer = 0.018;
  const innerHoleR = 0.033; // Ø 66 mm para tupia Ø 65 mm

  const makeLiftPlateGeo = (thickness: number) => {
    const s = new THREE.Shape();
    s.moveTo(-liftHalfW + liftChamfer, -liftHalfD);
    s.lineTo(liftHalfW - liftChamfer, -liftHalfD);
    s.lineTo(liftHalfW, -liftHalfD + liftChamfer);
    s.lineTo(liftHalfW, liftHalfD - liftChamfer);
    s.lineTo(liftHalfW - liftChamfer, liftHalfD);
    s.lineTo(-liftHalfW + liftChamfer, liftHalfD);
    s.lineTo(-liftHalfW, liftHalfD - liftChamfer);
    s.lineTo(-liftHalfW, -liftHalfD + liftChamfer);
    s.closePath();

    const hole = new THREE.Path();
    hole.absarc(0, 0, innerHoleR, 0, Math.PI * 2, true);
    s.holes.push(hole);

    const g = new THREE.ExtrudeGeometry(s, {
      depth: thickness,
      bevelEnabled: false,
      curveSegments: 24
    });
    g.rotateX(Math.PI / 2);
    return g;
  };

  const liftPlateT = 0.0095;
  const liftPlateGeo = makeLiftPlateGeo(liftPlateT);
  for (const ry of [-plateT - 0.01, -plateT - 0.048, -plateT - liftH + liftPlateT]) {
    const ring = new THREE.Mesh(liftPlateGeo, redLiftMat);
    ring.position.set(0, ry, bitZ);
    root.add(ring);
  }

  // 4 colunas cromadas do elevador (padrão 70 × 62 mm conforme desenho técnico) + buchas no anel central
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const rx = sx * 0.035;
      const rz = bitZ + sz * 0.031;
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005, 0.005, liftH, 14),
        chromeMat
      );
      rod.position.set(rx, -plateT - liftH / 2, rz);
      root.add(rod);

      const bushing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0072, 0.0072, 0.016, 14),
        aluBrushedMat
      );
      bushing.position.set(rx, -plateT - 0.053, rz);
      root.add(bushing);
    }
  }

  // Fuso de elevação preto alinhado exatamente ao furo de manivela (z = bitZ + 44 mm)
  const leadScrew = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, liftH + 0.008, 12),
    darkSteelMat
  );
  leadScrew.position.set(0, -plateT - liftH / 2, bitZ + 0.044);
  root.add(leadScrew);

  // 2 parafusos de aperto da abraçadeira traseira do elevador
  for (const sx of [-0.016, 0.016]) {
    const clampBolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.003, 0.003, 0.018, 10),
      darkSteelMat
    );
    clampBolt.rotation.x = Math.PI / 2;
    clampBolt.position.set(sx, -plateT - 0.053, bitZ - liftHalfD - 0.004);
    root.add(clampBolt);
  }

  // 3. TUPIA MAKITA RT0700CX3 INVERTIDA (Ø 65 mm, corpo alumínio + cabeça azul Makita)
  const routerBodyH = 0.095;
  const routerBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0322, 0.0322, routerBodyH, 28),
    aluBrushedMat
  );
  routerBody.position.set(0, -plateT - 0.055, bitZ);
  root.add(routerBody);

  // Pinça / porca do mandril no topo do motor
  const colletNut = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0085, 0.0085, 0.012, 6),
    darkSteelMat
  );
  colletNut.position.set(0, -plateT - 0.005, bitZ);
  root.add(colletNut);

  // Cabeça do motor azul-petróleo Makita (parte inferior quando invertida)
  const motorCapH = 0.078;
  const motorCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0335, 0.0375, motorCapH, 24),
    makitaTealMat
  );
  motorCap.position.set(0, -plateT - 0.055 - routerBodyH / 2 - motorCapH / 2 + 0.004, bitZ);
  root.add(motorCap);

  // Dial de velocidade vermelho na ponta do motor
  const speedDial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.011, 0.008, 12),
    redAnodizedMat
  );
  speedDial.position.set(0.014, -plateT - 0.055 - routerBodyH / 2 - motorCapH + 0.002, bitZ);
  root.add(speedDial);

  // Cabo de força saindo da cabeça do motor
  const cordBoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.008, 0.038, 10),
    blackMat
  );
  cordBoot.rotation.z = Math.PI / 2;
  cordBoot.position.set(-0.048, -plateT - 0.145, bitZ);
  root.add(cordBoot);

  return root;
}

function createFnicelC8TopTexture(): THREE.CanvasTexture {
  const w = 1200;
  const h = 1000; // 240 × 200 mm -> 5 px/mm
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base alumínio CNC prata acetinado com escovado fino horizontal
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#e3e8ee');
  grad.addColorStop(0.45, '#d6dde5');
  grad.addColorStop(1, '#c9d2dc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  for (let y = 0; y < h; y += 3) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.05)';
  for (let y = 1; y < h; y += 5) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Origem no centro da placa: x em [-120, +120], z em [-100, +100]
  const px = (xMm: number) => (xMm + 120) * 5;
  const py = (zMm: number) => (zMm + 100) * 5;

  // Escalas milimetradas gravadas a laser (0 a 5 cm) à esquerda e direita do furo central (como na foto 1/10)
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = '#475569';
  ctx.font = 'bold 15px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';

  for (const side of [-1, 1]) {
    const baseX = side * 58;
    for (let mm = 0; mm <= 55; mm++) {
      const z = 12 - mm; // 0 próximo ao centro, crescendo até 5 em direção ao encosto traseiro (-Z)
      const isCm = mm % 10 === 0;
      const isHalf = mm % 5 === 0;
      const tickLen = isCm ? 8.5 : isHalf ? 5.5 : 3.2;
      ctx.lineWidth = isCm ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.moveTo(px(baseX), py(z));
      ctx.lineTo(px(baseX + side * tickLen), py(z));
      ctx.stroke();

      if (isCm && mm <= 50) {
        ctx.textAlign = side < 0 ? 'right' : 'left';
        ctx.fillText(String(mm / 10), px(baseX + side * 11), py(z));
      }
    }
  }

  // Sutil linha de centro lateral ao anel
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.35)';
  ctx.lineWidth = 1.6;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(px(s * 30), py(0));
    ctx.lineTo(px(s * 40), py(0));
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Modelo 3D fiel da Placa de Inserção CNC FNICEL C8 (240 × 200 × 5 mm, Conjunto A):
 * - Placa alumínio CNC prata acetinado 240 × 200 × 5 mm com escalas 0–5 cm, furos 85×85 / 70×60 mm,
 *   rasgos laterais, canal T-Track frontal e rebaixo Ø 56 / Ø 42 mm + tampas pretas
 * - Encosto bipartido em perfil de alumínio extrudado (60 mm alt.) + coletor acrílico fosco central (38 mm prof.)
 * - Régua de pressão / goniômetro (transferidor 0–180°) no trilho frontal
 * - Base transparente de cobertura 88 × 80 × 109 mm (Ø 65 mm) com cinta preta e trava + tupia laminadora invertida
 */
export function buildFnicelC8RouterTable(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'FnicelC8RouterTable';

  const plateW = 0.24; // 240 mm (ao longo de X)
  const plateD = 0.2; // 200 mm (ao longo de Z)
  const plateT = 0.005; // 5 mm
  const miterSlotZ = 0.062; // canal T-Track frontal a +62 mm do centro (38 mm da borda frontal)
  const fenceZ = -0.062; // encosto de alumínio bipartido no lado traseiro (-Z)

  const plateTopTex = createFnicelC8TopTexture();
  const protractorTex = createProtractorTexture();

  const plateTopMat = new THREE.MeshStandardMaterial({
    map: plateTopTex,
    roughness: 0.3,
    metalness: 0.72
  });
  const plateSideMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.28,
    metalness: 0.8
  });
  const aluExtrudedMat = new THREE.MeshStandardMaterial({
    color: 0xdbe3ec,
    roughness: 0.26,
    metalness: 0.82
  });
  const aluDarkChannelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.65
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.22,
    metalness: 0.9
  });
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.55,
    metalness: 0.12
  });
  const rubberBlackMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.85,
    metalness: 0.05
  });
  const redBitMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.28,
    metalness: 0.55
  });
  const tealMat = new THREE.MeshStandardMaterial({
    color: 0x00798c,
    roughness: 0.36,
    metalness: 0.14
  });
  const frostedAcrylicMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    transparent: true,
    opacity: 0.86,
    roughness: 0.38,
    metalness: 0.02
  });
  const clearBaseMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.42,
    roughness: 0.08,
    metalness: 0.04,
    transmission: 0.45
  });

  // 1. PLACA CNC DE ALUMÍNIO 240 × 200 × 5 mm COM CANTOS ARREDONDADOS, FURO CENTRAL Ø 42 mm E 2 RASGOS LATERAIS
  const makeRoundedRectShape = (w: number, d: number, r: number) => {
    const hw = w / 2;
    const hd = d / 2;
    const s = new THREE.Shape();
    s.moveTo(-hw + r, -hd);
    s.lineTo(hw - r, -hd);
    s.absarc(hw - r, -hd + r, r, -Math.PI / 2, 0, false);
    s.lineTo(hw, hd - r);
    s.absarc(hw - r, hd - r, r, 0, Math.PI / 2, false);
    s.lineTo(-hw + r, hd);
    s.absarc(-hw + r, hd - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(-hw, -hd + r);
    s.absarc(-hw + r, -hd + r, r, Math.PI, Math.PI * 1.5, false);
    return s;
  };

  const plateShape = makeRoundedRectShape(plateW, plateD, 0.004);

  // Furo central Ø 42 mm (com rebaixo Ø 56 mm acima)
  const centerHole = new THREE.Path();
  centerHole.absarc(0, 0, 0.021, 0, Math.PI * 2, true);
  plateShape.holes.push(centerHole);

  // 2 rasgos laterais passantes (x = ±96 mm, z de -84 mm até -4 mm, largura 6,5 mm)
  const slotR = 0.00325;
  for (const sx of [-0.096, 0.096]) {
    const slot = new THREE.Path();
    const zTop = -0.084;
    const zBot = -0.004;
    slot.moveTo(sx - slotR, zTop);
    slot.lineTo(sx - slotR, zBot);
    slot.absarc(sx, zBot, slotR, Math.PI, 0, true);
    slot.lineTo(sx + slotR, zTop);
    slot.absarc(sx, zTop, slotR, 0, Math.PI, true);
    plateShape.holes.push(slot);
  }

  const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
    depth: plateT,
    bevelEnabled: false,
    curveSegments: 24
  });
  // Ajusta UVs da face superior para casar exatamente com createFnicelC8TopTexture (240 × 200 mm)
  const posAttr = plateGeo.attributes.position;
  const uvAttr = plateGeo.attributes.uv;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    uvAttr.setXY(i, (vx + plateW / 2) / plateW, 1 - (vy + plateD / 2) / plateD);
  }
  uvAttr.needsUpdate = true;
  plateGeo.rotateX(Math.PI / 2);

  const plateMesh = new THREE.Mesh(plateGeo, [plateTopMat, plateSideMat]);
  plateMesh.position.set(0, 0, 0);
  root.add(plateMesh);

  // Rebaixo escalonado Ø 56 mm ao redor do furo Ø 42 mm + anel redutor preto (tampa preta)
  const stepRingShape = new THREE.Shape();
  stepRingShape.absarc(0, 0, 0.0285, 0, Math.PI * 2, false);
  const stepRingHole = new THREE.Path();
  stepRingHole.absarc(0, 0, 0.021, 0, Math.PI * 2, true);
  stepRingShape.holes.push(stepRingHole);
  const stepRingGeo = new THREE.ExtrudeGeometry(stepRingShape, {
    depth: 0.0012,
    bevelEnabled: false,
    curveSegments: 32
  });
  stepRingGeo.rotateX(Math.PI / 2);
  const stepRing = new THREE.Mesh(
    stepRingGeo,
    new THREE.MeshStandardMaterial({ color: 0xb6c2cf, roughness: 0.35, metalness: 0.78 })
  );
  stepRing.position.set(0, 0.0002, 0);
  root.add(stepRing);

  // Furos escareados de fixação da tupia: 85×85 mm (externo) e 70×60 mm (interno) + 4 cantos da placa
  const addCountersunkHole = (hx: number, hz: number, hasScrew = false) => {
    const chamfer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0044, 0.0024, 0.0012, 14),
      aluDarkChannelMat
    );
    chamfer.position.set(hx, -0.0003, hz);
    root.add(chamfer);
    if (hasScrew) {
      const head = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0036, 0.0036, 0.0008, 14),
        steelMat
      );
      head.position.set(hx, -0.0001, hz);
      root.add(head);
      for (const rot of [0, Math.PI / 2]) {
        const cross = new THREE.Mesh(new THREE.BoxGeometry(0.0042, 0.0004, 0.0008), blackMat);
        cross.rotation.y = rot;
        cross.position.set(hx, 0.0004, hz);
        root.add(cross);
      }
    }
  };
  // Padrão 85 × 85 mm (furos livres)
  for (const sx of [-0.0425, 0.0425]) {
    for (const sz of [-0.0425, 0.0425]) {
      addCountersunkHole(sx, sz, false);
    }
  }
  // Padrão 70 × 60 mm (com parafusos prendendo a base transparente)
  for (const sx of [-0.035, 0.035]) {
    for (const sz of [-0.03, 0.03]) {
      addCountersunkHole(sx, sz, true);
    }
  }
  // 4 furos de fixação da placa na mesa (cantos)
  for (const sx of [-0.098, 0.098]) {
    for (const sz of [-0.082, 0.082]) {
      addCountersunkHole(sx, sz, true);
    }
  }

  // 2. CANAL T-TRACK FRONTAL USINADO DE CANTO A CANTO (z = +62 mm)
  const slotChannel = new THREE.Mesh(
    new THREE.BoxGeometry(plateW - 0.002, 0.0025, 0.012),
    aluDarkChannelMat
  );
  slotChannel.position.set(0, -0.0008, miterSlotZ);
  root.add(slotChannel);
  for (const dz of [-0.0065, 0.0065]) {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(plateW - 0.002, 0.0009, 0.0014), aluExtrudedMat);
    lip.position.set(0, 0.0002, miterSlotZ + dz);
    root.add(lip);
  }

  // 3. RÉGUA DE PRESSÃO / GONIÔMETRO (TRANSFERIDOR 0–180°) NO TRILHO FRONTAL
  const miterBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.145, 0.0036, 0.0105),
    aluExtrudedMat
  );
  miterBar.position.set(0.035, 0.0006, miterSlotZ);
  root.add(miterBar);

  const gaugeX = 0.055;
  const protR = 0.042;
  const protShape = new THREE.Shape();
  protShape.moveTo(-protR, 0);
  protShape.absarc(0, 0, protR, Math.PI, 0, true);
  protShape.closePath();
  const protGeo = new THREE.ExtrudeGeometry(protShape, {
    depth: 0.0028,
    bevelEnabled: false,
    curveSegments: 32
  });
  const pPos = protGeo.attributes.position;
  const pUv = protGeo.attributes.uv;
  for (let i = 0; i < pPos.count; i++) {
    const vx = pPos.getX(i);
    const vy = pPos.getY(i);
    pUv.setXY(i, (vx + protR) / (2 * protR), vy / protR);
  }
  pUv.needsUpdate = true;
  protGeo.rotateX(-Math.PI / 2);

  const protMat = new THREE.MeshStandardMaterial({
    map: protractorTex,
    roughness: 0.34,
    metalness: 0.55
  });
  const protMesh = new THREE.Mesh(protGeo, [protMat, aluExtrudedMat]);
  protMesh.position.set(gaugeX, 0.0028, miterSlotZ - 0.006);
  protMesh.rotation.y = Math.PI; // arco graduado voltado para a frente (+Z)
  root.add(protMesh);

  // Barra retangular de alumínio do goniômetro (encosto da régua de pressão)
  const gaugeFence = new THREE.Mesh(
    new THREE.BoxGeometry(0.01, 0.014, 0.095),
    aluExtrudedMat
  );
  gaugeFence.position.set(gaugeX - 0.002, 0.008, miterSlotZ - 0.004);
  gaugeFence.rotation.y = Math.PI / 2;
  root.add(gaugeFence);

  // Pivô central + manípulo recartilhado de trava do goniômetro
  const gaugePivot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0045, 0.0045, 0.005, 16),
    steelMat
  );
  gaugePivot.position.set(gaugeX, 0.0058, miterSlotZ + 0.004);
  root.add(gaugePivot);

  const gaugeKnob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.007, 0.007, 0.0075, 18),
    steelMat
  );
  gaugeKnob.position.set(gaugeX, 0.007, miterSlotZ + 0.025);
  root.add(gaugeKnob);

  // 4. ENCOSTO BIPARTIDO EM LIGA DE ALUMÍNIO EXTRUDADO (60 mm ALT.) + COLETOR ACRÍLICO FOSCO CENTRAL (38 mm PROF.)
  const fenceH = 0.06; // 60 mm
  const wingW = 0.088;
  const wingD = 0.018;
  for (const sx of [-1, 1]) {
    const wx = sx * (0.032 + wingW / 2);
    // Corpo principal do perfil extrudado
    const wing = new THREE.Mesh(new THREE.BoxGeometry(wingW, fenceH, wingD), aluExtrudedMat);
    wing.position.set(wx, fenceH / 2, fenceZ);
    root.add(wing);

    // Canal T-Slot no topo do encosto
    const topGroove = new THREE.Mesh(
      new THREE.BoxGeometry(wingW + 0.0005, 0.004, 0.005),
      aluDarkChannelMat
    );
    topGroove.position.set(wx, fenceH - 0.0018, fenceZ);
    root.add(topGroove);

    // Friso frontal horizontal sutil
    const faceGroove = new THREE.Mesh(
      new THREE.BoxGeometry(wingW + 0.0004, 0.0022, 0.001),
      aluDarkChannelMat
    );
    faceGroove.position.set(wx, fenceH * 0.78, fenceZ + wingD / 2 + 0.0002);
    root.add(faceGroove);

    // Câmaras ocas visíveis nas extremidades do perfil extrudado (detalhe da foto 1 e 9)
    for (const chY of [0.015, 0.032, 0.048]) {
      const chamber = new THREE.Mesh(
        new THREE.BoxGeometry(0.0015, 0.011, 0.01),
        aluDarkChannelMat
      );
      chamber.position.set(wx + sx * (wingW / 2 + 0.0003), chY, fenceZ);
      root.add(chamber);
    }

    // Aba traseira de apoio + parafuso borboleta correndo no rasgo lateral (x = ±96 mm)
    const footTab = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.006, 0.018),
      aluExtrudedMat
    );
    footTab.position.set(sx * 0.096, 0.003, fenceZ - wingD / 2 - 0.009);
    root.add(footTab);

    const stud = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0032, 0.0032, 0.024, 12),
      steelMat
    );
    stud.position.set(sx * 0.096, 0.012, fenceZ - wingD / 2 - 0.01);
    root.add(stud);

    const wingNut = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.007, 0.004),
      steelMat
    );
    wingNut.position.set(sx * 0.096, 0.014, fenceZ - wingD / 2 - 0.01);
    wingNut.rotation.y = sx * 0.35;
    root.add(wingNut);
  }

  // Bloco central translúcido/acrílico fosco do encosto com saída de aspiração (64 × 60 × 38 mm)
  const shroudW = 0.064;
  const shroudD = 0.038;
  const shroudBackZ = fenceZ + wingD / 2 - shroudD / 2;
  const shroudShape = new THREE.Shape();
  shroudShape.moveTo(-shroudW / 2, 0);
  shroudShape.lineTo(shroudW / 2, 0);
  shroudShape.lineTo(shroudW / 2, fenceH);
  shroudShape.lineTo(-shroudW / 2, fenceH);
  shroudShape.closePath();
  // Furo redondo Ø 30 mm para extração de pó na traseira
  const dustHole = new THREE.Path();
  dustHole.absarc(0, 0.033, 0.015, 0, Math.PI * 2, true);
  shroudShape.holes.push(dustHole);
  const shroudGeo = new THREE.ExtrudeGeometry(shroudShape, {
    depth: shroudD,
    bevelEnabled: false,
    curveSegments: 22
  });
  shroudGeo.translate(0, 0, -shroudD / 2);
  const shroudMesh = new THREE.Mesh(shroudGeo, frostedAcrylicMat);
  shroudMesh.position.set(0, 0, shroudBackZ);
  root.add(shroudMesh);

  // 5. FRESA VERMELHA COM ROLAMENTO SUPERIOR EMERGINDO NO CENTRO
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.026, 12), steelMat);
  shank.position.set(0, 0.004, 0);
  root.add(shank);

  const cutterBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.012, 0.015, 18),
    redBitMat
  );
  cutterBody.position.set(0, 0.012, 0);
  root.add(cutterBody);

  for (const ang of [0, Math.PI]) {
    const flute = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.014, 0.0024), blackMat);
    flute.rotation.y = ang;
    flute.position.set(0, 0.012, 0);
    root.add(flute);
  }

  const bearing = new THREE.Mesh(new THREE.CylinderGeometry(0.0064, 0.0064, 0.0045, 16), steelMat);
  bearing.position.set(0, 0.022, 0);
  root.add(bearing);

  const bitCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.0025, 6), blackMat);
  bitCap.position.set(0, 0.025, 0);
  root.add(bitCap);

  // 6. BASE TRANSPARENTE DA TUPIA (88 × 80 × 109 mm, Ø 65 mm) + TUPIA LAMINADORA INVERTIDA SOB A PLACA
  const baseFlange = new THREE.Mesh(
    new THREE.BoxGeometry(0.088, 0.01, 0.08),
    clearBaseMat
  );
  baseFlange.position.set(0, -plateT - 0.005, 0);
  root.add(baseFlange);

  // Colar transparente cilíndrico (altura total 109 mm sob a placa)
  const clearCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0365, 0.0365, 0.099, 24, 1, true),
    clearBaseMat
  );
  clearCollar.position.set(0, -plateT - 0.01 - 0.0495, 0);
  root.add(clearCollar);

  // Cinta emborrachada preta ao redor do corpo transparente (foto 4/8/9)
  const gripBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0372, 0.0372, 0.046, 24),
    rubberBlackMat
  );
  gripBand.position.set(0, -plateT - 0.068, 0);
  root.add(gripBand);

  // Trava lateral triangular preta da base transparente (foto 4)
  const clampLug = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.022, 0.014), clearBaseMat);
  clampLug.position.set(0.038, -plateT - 0.068, 0);
  root.add(clampLug);
  const clampLever = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.016, 0.028), blackMat);
  clampLever.position.set(0.046, -plateT - 0.068, 0.006);
  clampLever.rotation.y = 0.25;
  root.add(clampLever);

  // Botão serrilhado de ajuste fino de profundidade na parte oposta (foto 4)
  const depthWheel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.009, 0.012, 16),
    blackMat
  );
  depthWheel.rotation.z = Math.PI / 2;
  depthWheel.position.set(-0.042, -plateT - 0.032, 0);
  root.add(depthWheel);

  // Corpo metálico da tupia laminadora Ø 65 mm encaixado invertido dentro da base transparente
  const routerBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0325, 0.0325, 0.118, 24),
    steelMat
  );
  routerBody.position.set(0, -plateT - 0.072, 0);
  root.add(routerBody);

  // Cabeçote verde-petróleo ventilado da tupia (como nas fotos 2/7/8/9)
  const motorHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0345, 0.033, 0.054, 24),
    tealMat
  );
  motorHousing.position.set(0, -plateT - 0.155, 0);
  root.add(motorHousing);

  // Tampas pretas das escovas de carvão nas laterais do motor
  for (const sx of [-1, 1]) {
    const brushCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0075, 0.0075, 0.006, 14),
      blackMat
    );
    brushCap.rotation.z = Math.PI / 2;
    brushCap.position.set(sx * 0.035, -plateT - 0.145, 0);
    root.add(brushCap);
  }

  // Cabo de força preto saindo na extremidade inferior
  const cordBoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.0045, 0.034, 10),
    blackMat
  );
  cordBoot.position.set(0, -plateT - 0.195, -0.01);
  cordBoot.rotation.x = 0.22;
  root.add(cordBoot);

  return root;
}
