import * as THREE from 'three';

export function createPlateTopTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 820; // 205 × 164 mm -> 5 px/mm
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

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

  const px = (xMm: number) => (xMm + 102.5) * 5;
  const py = (zMm: number) => (zMm + 82) * 5;

  ctx.save();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'italic 900 32px "Arial Black", "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('CCIEAO', px(-86), py(-35));
  ctx.restore();

  const bitZ = -8;
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(px(s * 26), py(bitZ));
    ctx.lineTo(px(s * 38), py(bitZ));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px(s * 73), py(bitZ));
    ctx.lineTo(px(s * 85), py(bitZ));
    ctx.stroke();
  }

  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#f8fafc';
  ctx.font = 'bold 16px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';

  for (const side of [-1, 1]) {
    const baseX = side * 53;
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

export function createProtractorTexture(): THREE.CanvasTexture {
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

export function createFnicelC8TopTexture(): THREE.CanvasTexture {
  const w = 1200;
  const h = 1000; // 240 × 200 mm -> 5 px/mm
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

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

  const px = (xMm: number) => (xMm + 120) * 5;
  const py = (zMm: number) => (zMm + 100) * 5;

  ctx.fillStyle = '#475569';
  ctx.strokeStyle = '#475569';
  ctx.font = 'bold 15px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';

  for (const side of [-1, 1]) {
    const baseX = side * 58;
    for (let mm = 0; mm <= 55; mm++) {
      const z = 12 - mm;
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
