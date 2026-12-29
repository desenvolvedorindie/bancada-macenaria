import * as THREE from 'three';

export type LineupPartKind = 'sheet' | 'lumber' | 'ttrack' | 'hardware';

/**
 * Cria um sprite 3D de cabeçalho de grupo (título + subtítulo) para a vista Peças 3D.
 */
export function createLineupHeaderSprite(
  title: string,
  subtitle: string,
  colorHex: string
): THREE.Sprite {
  if (typeof document === 'undefined') {
    const s = new THREE.Sprite();
    s.name = `HeaderSprite_${title}`;
    return s;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 140;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const s = new THREE.Sprite();
    s.name = `HeaderSprite_${title}`;
    return s;
  }

  ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
  ctx.beginPath();
  ctx.roundRect(8, 8, canvas.width - 16, canvas.height - 16, 16);
  ctx.fill();

  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 4;
  ctx.stroke();

  const maxWidth = canvas.width - 64;
  const centerX = canvas.width / 2;

  let titleFontSize = 28;
  ctx.font = `bold ${titleFontSize}px "Segoe UI", Inter, Arial, sans-serif`;
  const titleMetrics = ctx.measureText(title);
  if (titleMetrics.width > maxWidth) {
    titleFontSize = Math.max(18, Math.floor((maxWidth / titleMetrics.width) * titleFontSize));
    ctx.font = `bold ${titleFontSize}px "Segoe UI", Inter, Arial, sans-serif`;
  }
  ctx.fillStyle = colorHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, centerX, 50);

  let subFontSize = 19;
  ctx.font = `600 ${subFontSize}px "Segoe UI", Inter, Arial, sans-serif`;
  const subMetrics = ctx.measureText(subtitle);
  if (subMetrics.width > maxWidth) {
    subFontSize = Math.max(14, Math.floor((maxWidth / subMetrics.width) * subFontSize));
    ctx.font = `600 ${subFontSize}px "Segoe UI", Inter, Arial, sans-serif`;
  }
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(subtitle, centerX, 94);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.2, 0.32, 1);
  return sprite;
}

/**
 * Cria um sprite 3D compacto com índice (#rank), área/quantidade e dimensões/nome da peça.
 */
export function createLineupPartSprite(
  rank: number,
  lengthM: number,
  widthM: number,
  areaM2: number,
  kind: LineupPartKind,
  customLabel?: string
): THREE.Sprite {
  if (typeof document === 'undefined') {
    const s = new THREE.Sprite();
    s.name = `PartSprite_${rank}`;
    return s;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const s = new THREE.Sprite();
    s.name = `PartSprite_${rank}`;
    return s;
  }

  const accent =
    kind === 'sheet'
      ? '#38bdf8'
      : kind === 'lumber'
        ? '#f59e0b'
        : kind === 'ttrack'
          ? '#a78bfa'
          : '#34d399';

  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(4, 4, canvas.width - 8, canvas.height - 8, 10);
  ctx.fill();
  ctx.stroke();

  const icon = kind === 'sheet' ? '🪵' : kind === 'lumber' ? '📏' : kind === 'ttrack' ? '🔩' : '⚙️';
  ctx.fillStyle = accent;
  ctx.font = 'bold 13.5px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${icon} #${rank}`, 12, 26);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 12.5px monospace';
  ctx.textAlign = 'right';
  const metricStr =
    kind === 'hardware'
      ? customLabel?.split('•')[0]?.trim() ?? ''
      : areaM2 >= 0.1
        ? `${areaM2.toFixed(2)}m²`
        : `${Math.round(areaM2 * 10000)}cm²`;
  ctx.fillText(metricStr, canvas.width - 12, 26);

  ctx.fillStyle = kind === 'lumber' ? '#fed7aa' : kind === 'hardware' ? '#a7f3d0' : '#bae6fd';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  const centerX = canvas.width / 2;
  const lMm = Math.round(lengthM * 1000);
  const wMm = Math.round(widthM * 1000);
  const text =
    kind === 'hardware'
      ? customLabel?.split('•').slice(1).join('•').trim() || customLabel || ''
      : customLabel ?? `${lMm} × ${wMm} mm`;
  const maxW = canvas.width - 20;
  let fSize = 13;
  while (fSize > 9 && ctx.measureText(text).width > maxW) {
    fSize -= 1;
    ctx.font = `bold ${fSize}px monospace`;
  }
  ctx.fillText(text, centerX, 55);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  if (kind === 'hardware') {
    sprite.scale.set(0.24, 0.08, 1);
  } else {
    sprite.scale.set(0.14, 0.046, 1);
  }
  return sprite;
}
