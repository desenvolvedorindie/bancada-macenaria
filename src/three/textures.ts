import * as THREE from 'three';

export function createWoodTexture(baseHex: string, grainHex: string, horizontal = true): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Veios suaves de madeira
  ctx.strokeStyle = grainHex;
  for (let i = 0; i < 42; i++) {
    ctx.globalAlpha = 0.08 + (i % 5) * 0.035;
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    if (horizontal) {
      const y = (i / 42) * 256;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(85, y + Math.sin(i) * 4, 170, y - Math.cos(i) * 4, 256, y);
    } else {
      const x = (i / 42) * 256;
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + Math.sin(i) * 4, 85, x - Math.cos(i) * 4, 170, x, 256);
    }
    ctx.stroke();
  }

  // Pequenos nós sutis
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = grainHex;
  ctx.beginPath();
  ctx.ellipse(72, 94, 10, 4, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(190, 176, 8, 3, -0.15, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createConcreteFloorTexture(isLight: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isLight ? '#d8dee6' : '#1e2633';
  ctx.fillRect(0, 0, 256, 256);

  // Granulação sutil de piso de garagem
  for (let i = 0; i < 400; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = isLight ? 'rgba(15,23,42,0.035)' : 'rgba(255,255,255,0.028)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Grade discreta de 50cm
  ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.08)' : 'rgba(148,163,184,0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 255, 255);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
