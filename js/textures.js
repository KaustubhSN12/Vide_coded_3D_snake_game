import * as THREE from 'three';
import { LADDER_MAP, SNAKE_MAP, TILE_PALETTE, tileToGrid } from './constants.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Generates a crisp, brightly painted CanvasTexture for a single board tile.
 */
export function createTileTexture(tileNumber) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const { row, col } = tileToGrid(tileNumber);
  const colorIdx = (row * 2 + col) % TILE_PALETTE.length;
  let theme = TILE_PALETTE[colorIdx];

  if (tileNumber === 1) {
    theme = { fill: '#22c55e', text: '#063d1b', accent: '#86efac' };
  } else if (tileNumber === 100) {
    theme = { fill: '#fbbf24', text: '#4a2b00', accent: '#fef08a' };
  }

  // Soft gradient fill
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, theme.accent);
  grad.addColorStop(0.28, theme.fill);
  grad.addColorStop(1, theme.fill);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle glossy inner frame
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  roundRect(ctx, 12, 12, size - 24, size - 24, 24);
  ctx.stroke();

  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
  roundRect(ctx, 20, 20, size - 40, size - 40, 18);
  ctx.stroke();

  // Subtle dot pattern corner accent
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.arc(size - 42, size - 42, 14, 0, Math.PI * 2);
  ctx.fill();

  const ladder = LADDER_MAP.get(tileNumber);
  const snake = SNAKE_MAP.get(tileNumber);

  // Special tile badges
  if (tileNumber === 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2 + 12, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#063d1b';
    ctx.font = '800 34px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('START', size / 2, size - 46);
  } else if (tileNumber === 100) {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 82, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#78350f';
    ctx.font = '800 30px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FINISH', size / 2, size - 42);
  } else if (ladder) {
    ctx.fillStyle = 'rgba(16, 185, 129, 0.26)';
    roundRect(ctx, 28, size - 68, size - 56, 40, 14);
    ctx.fill();
    ctx.fillStyle = '#065f46';
    ctx.font = '800 24px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`↑ ${ladder.end}`, size / 2, size - 48);
  } else if (snake) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.24)';
    roundRect(ctx, 28, size - 68, size - 56, 40, 14);
    ctx.fill();
    ctx.fillStyle = '#7f1d1d';
    ctx.font = '800 24px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`↓ ${snake.end}`, size / 2, size - 48);
  }

  // Main tile number
  ctx.font = tileNumber === 100 ? '700 88px "Fredoka", sans-serif' : '700 82px "Fredoka", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const numY = tileNumber === 1 || tileNumber === 100 || ladder || snake ? 104 : 128;

  // Crisp soft shadow under numeral
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.fillText(String(tileNumber), size / 2 + 2, numY + 4);
  ctx.fillStyle = theme.text;
  ctx.fillText(String(tileNumber), size / 2, numY);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Generates a warm stylized wood-grain CanvasTexture for the board frame.
 */
export function createWoodTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#7a4425';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 90; i++) {
    const y = (i / 90) * size;
    const wave = Math.sin(i * 0.45) * 8;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(56, 26, 10, 0.25)' : 'rgba(168, 105, 58, 0.18)';
    ctx.lineWidth = 2 + (i % 5);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.33, y + wave, size * 0.66, y - wave, size, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let cachedFaceImage = null;
const faceImageWaiters = [];

function loadFaceImage(cb) {
  if (cachedFaceImage) {
    cb(cachedFaceImage);
    return;
  }
  faceImageWaiters.push(cb);
  if (faceImageWaiters.length > 1) return;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    cachedFaceImage = img;
    faceImageWaiters.forEach((fn) => fn(img));
    faceImageWaiters.length = 0;
  };
  img.src = './assets/face.jpg';
}

/**
 * Generates a crisp circular-cropped portrait texture from the user's face image
 * for the 3D snake heads.
 */
export function createFaceTexture(borderColor = '#ffd166') {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const drawFallback = () => {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 9, 0, Math.PI * 2);
    ctx.stroke();
  };

  drawFallback();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  loadFaceImage((img) => {
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 12, 0, Math.PI * 2);
    ctx.clip();

    // Cover-crop focused tightly on the face/hair/beard
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const minSide = Math.min(iw, ih);
    const sx = (iw - minSide) / 2;
    const sy = Math.max(0, (ih - minSide) * 0.12);
    ctx.drawImage(img, sx, sy, minSide, minSide, 6, 6, size - 12, size - 12);
    ctx.restore();

    // Glossy inner border ring
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 14, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 6, 0, Math.PI * 2);
    ctx.stroke();

    tex.needsUpdate = true;
  });

  return tex;
}

/**
 * Generates a golden embossed front nameplate saying "TBONESAAP" with face medallions.
 */
export function createNameplateTexture() {
  const w = 1024;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const drawPlate = (img = null) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#92400e');
    grad.addColorStop(0.25, '#fbbf24');
    grad.addColorStop(0.5, '#fef08a');
    grad.addColorStop(0.75, '#f59e0b');
    grad.addColorStop(1, '#78350f');
    ctx.fillStyle = grad;
    roundRect(ctx, 8, 8, w - 16, h - 16, 28);
    ctx.fill();

    ctx.lineWidth = 8;
    ctx.strokeStyle = '#fffbeb';
    roundRect(ctx, 18, 18, w - 36, h - 36, 22);
    ctx.stroke();

    // Face medallions on left and right sides of the nameplate
    for (const cx of [104, w - 104]) {
      const r = 62;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, h / 2, r, 0, Math.PI * 2);
      ctx.fillStyle = '#3b1d06';
      ctx.fill();
      ctx.clip();
      if (img) {
        const iw = img.naturalWidth || img.width;
        const ih = img.naturalHeight || img.height;
        const minSide = Math.min(iw, ih);
        ctx.drawImage(img, (iw - minSide) / 2, Math.max(0, (ih - minSide) * 0.12), minSide, minSide, cx - r, h / 2 - r, r * 2, r * 2);
      }
      ctx.restore();

      ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, h / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.font = '700 92px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillText('TBONESAAP', w / 2, h / 2 + 5);
    ctx.fillStyle = '#3b1d06';
    ctx.fillText('TBONESAAP', w / 2, h / 2 + 1);
  };

  drawPlate();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  loadFaceImage((img) => {
    drawPlate(img);
    tex.needsUpdate = true;
  });

  return tex;
}

/**
 * Generates vibrant patterned snake-skin CanvasTextures (diamond, stripe, chevron, spot).
 */
export function createSnakeSkinTexture(primary, secondary, pattern = 'diamond') {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, w, h);

  // Subtle belly shading along the bottom edge
  const belly = ctx.createLinearGradient(0, 0, 0, h);
  belly.addColorStop(0, 'rgba(255,255,255,0.22)');
  belly.addColorStop(0.5, 'rgba(255,255,255,0)');
  belly.addColorStop(1, 'rgba(0,0,0,0.24)');
  ctx.fillStyle = belly;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = secondary;
  if (pattern === 'diamond') {
    for (let x = -16; x < w + 32; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 18);
      ctx.lineTo(x + 26, h / 2);
      ctx.lineTo(x, h - 18);
      ctx.lineTo(x - 26, h / 2);
      ctx.closePath();
      ctx.fill();
    }
  } else if (pattern === 'stripe') {
    for (let x = 0; x < w; x += 48) {
      ctx.fillRect(x, 0, 18, h);
    }
  } else if (pattern === 'chevron') {
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 14;
    for (let x = -20; x < w + 40; x += 52) {
      ctx.beginPath();
      ctx.moveTo(x - 16, 10);
      ctx.lineTo(x + 14, h / 2);
      ctx.lineTo(x - 16, h - 10);
      ctx.stroke();
    }
  } else {
    for (let x = 22; x < w; x += 56) {
      ctx.beginPath();
      ctx.ellipse(x, h * 0.34, 18, 12, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + 26, h * 0.72, 14, 10, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Fine glossy scale sheen dots
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let x = 8; x < w; x += 24) {
    for (let y = 12; y < h; y += 24) {
      ctx.beginPath();
      ctx.arc(x + ((y / 24) % 2) * 12, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates crisp rounded-square ivory dice face textures for pip counts 1..6.
 */
export function createDiceFaceTexture(value) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Warm ivory ceramic gradient
  const grad = ctx.createRadialGradient(size * 0.42, size * 0.36, 18, size / 2, size / 2, size * 0.72);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.7, '#fff9ee');
  grad.addColorStop(1, '#ede1cb');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(214, 195, 165, 0.75)';
  roundRect(ctx, 10, 10, size - 20, size - 20, 34);
  ctx.stroke();

  const pipMap = {
    1: [[0.5, 0.5]],
    2: [[0.27, 0.27], [0.73, 0.73]],
    3: [[0.26, 0.26], [0.5, 0.5], [0.74, 0.74]],
    4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
    5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
    6: [[0.28, 0.23], [0.72, 0.23], [0.28, 0.5], [0.72, 0.5], [0.28, 0.77], [0.72, 0.77]],
  };

  const pipColor = value === 1 || value === 6 ? '#e63946' : '#1d3557';
  const radius = value === 1 ? 30 : 22;

  for (const [px, py] of pipMap[value]) {
    const cx = px * size;
    const cy = py * size;
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.beginPath();
    ctx.arc(cx + 2, cy + 4, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pipColor;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    // Specular highlight inside pip
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(cx - radius * 0.28, cy - radius * 0.28, radius * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a bright sunlit sky dome gradient texture.
 */
export function createSkyTexture() {
  const w = 32;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#2a89c9');
  grad.addColorStop(0.32, '#5ec2e8');
  grad.addColorStop(0.55, '#b8e8f5');
  grad.addColorStop(0.72, '#ffe8c2');
  grad.addColorStop(1.0, '#ffbd8a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
