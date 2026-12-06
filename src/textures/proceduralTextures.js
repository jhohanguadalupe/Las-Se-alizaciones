import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates seamless irregular dark-gray flagstone ("piedra laja") texture + bump map
 * matching the Plaza de Armas de Celendín foreground in Street View.
 */
export function createFlagstoneTextures(repeatX = 12, repeatY = 12) {
  const size = 512;
  const colorCanvas = makeCanvas(size, size);
  const bumpCanvas = makeCanvas(size, size);
  const ctx = colorCanvas.getContext('2d');
  const bctx = bumpCanvas.getContext('2d');

  // Voronoi seeds on a jittered 9x9 grid (wrapped seamlessly)
  const rand = seededRand(4219);
  const N = 9;
  const pts = [];
  for (let gy = 0; gy < N; gy++) {
    for (let gx = 0; gx < N; gx++) {
      pts.push({
        x: (gx + 0.18 + rand() * 0.64) / N,
        y: (gy + 0.18 + rand() * 0.64) / N,
        shade: Math.floor(72 + rand() * 26),
        warm: Math.floor((rand() - 0.5) * 10),
      });
    }
  }

  const img = ctx.createImageData(size, size);
  const bimg = bctx.createImageData(size, size);

  for (let py = 0; py < size; py++) {
    const ny = py / size;
    const gy = Math.floor(ny * N);
    for (let px = 0; px < size; px++) {
      const nx = px / size;
      const gx = Math.floor(nx * N);

      let d1 = 999, d2 = 999;
      let best = pts[0];

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const cx = (gx + dx + N) % N;
          const cy = (gy + dy + N) % N;
          const p = pts[cy * N + cx];
          let rx = p.x - nx;
          let ry = p.y - ny;
          if (rx > 0.5) rx -= 1;
          if (rx < -0.5) rx += 1;
          if (ry > 0.5) ry -= 1;
          if (ry < -0.5) ry += 1;
          const dist = Math.hypot(rx, ry);
          if (dist < d1) {
            d2 = d1;
            d1 = dist;
            best = p;
          } else if (dist < d2) {
            d2 = dist;
          }
        }
      }

      const edgeDist = d2 - d1;
      const isMortar = edgeDist < 0.0055;
      const grain = ((Math.sin(px * 1.7 + py * 2.3) + Math.cos(px * 3.1 - py * 1.9)) * 5) | 0;

      const idx = (py * size + px) * 4;
      if (isMortar) {
        const m = 186 + grain;
        img.data[idx] = m;
        img.data[idx + 1] = m - 3;
        img.data[idx + 2] = m - 10;
        img.data[idx + 3] = 255;

        bimg.data[idx] = bimg.data[idx + 1] = bimg.data[idx + 2] = 95;
        bimg.data[idx + 3] = 255;
      } else {
        const edgeDarken = edgeDist < 0.013 ? -10 : 0;
        const v = best.shade + grain + edgeDarken;
        img.data[idx] = Math.max(40, Math.min(130, v + best.warm));
        img.data[idx + 1] = Math.max(45, Math.min(135, v + 4));
        img.data[idx + 2] = Math.max(50, Math.min(145, v + 11));
        img.data[idx + 3] = 255;

        const bv = 190 + grain * 2;
        bimg.data[idx] = bimg.data[idx + 1] = bimg.data[idx + 2] = bv;
        bimg.data[idx + 3] = 255;
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  bctx.putImageData(bimg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeatX, repeatY);

  return { map, bumpMap };
}

/**
 * Beige/tan cut-stone walkway bands inside the Plaza de Armas.
 */
export function createBeigePaverTexture(repeatX = 4, repeatY = 18) {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rand = seededRand(881);

  ctx.fillStyle = '#bfb4a2';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rh = size / rows;
  const cw = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const shade = 178 + Math.floor(rand() * 22);
      ctx.fillStyle = `rgb(${shade + 12}, ${shade + 2}, ${shade - 12})`;
      ctx.fillRect(col * cw + offset + 2, r * rh + 2, cw - 3, rh - 3);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Light-gray concrete roadway slabs with expansion joints (CA-109 & Jirón Unión).
 */
export function createConcreteRoadTexture(repeatX = 4, repeatY = 20) {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rand = seededRand(109);

  ctx.fillStyle = '#a2a39e';
  ctx.fillRect(0, 0, size, size);

  // Subtle surface aggregate grain
  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 140 + Math.floor(rand() * 38);
    ctx.fillStyle = `rgba(${v},${v},${v - 3},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Faint tire wear tracks
  ctx.fillStyle = 'rgba(85, 88, 92, 0.08)';
  ctx.fillRect(size * 0.22, 0, size * 0.14, size);
  ctx.fillRect(size * 0.64, 0, size * 0.14, size);

  // Concrete expansion joints
  ctx.strokeStyle = 'rgba(72, 74, 70, 0.55)';
  ctx.lineWidth = 3;
  for (let y = 0; y <= size; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(78, 80, 76, 0.42)';
  ctx.beginPath();
  ctx.moveTo(size * 0.5, 0);
  ctx.lineTo(size * 0.5, size);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Andean clay barrel roof tiles ("teja").
 */
export function createTerracottaRoofTexture(repeatX = 6, repeatY = 3) {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rand = seededRand(77);

  ctx.fillStyle = '#9b4328';
  ctx.fillRect(0, 0, size, size);

  const cols = 12;
  const rows = 10;
  const cw = size / cols;
  const rh = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cw;
      const y = r * rh;
      const shift = Math.floor((rand() - 0.5) * 28);
      const grad = ctx.createLinearGradient(x, y, x + cw, y);
      grad.addColorStop(0, `rgb(${115 + shift}, ${46 + Math.floor(shift * 0.4)}, ${28})`);
      grad.addColorStop(0.45, `rgb(${194 + shift}, ${88 + Math.floor(shift * 0.5)}, ${50})`);
      grad.addColorStop(1, `rgb(${102 + shift}, ${40}, ${24})`);
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, cw, rh - 1.5);

      ctx.fillStyle = 'rgba(40, 15, 8, 0.45)';
      ctx.fillRect(x, y + rh - 2, cw, 2);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Corrugated galvanized metal roofing ("calamina").
 */
export function createCalaminaTexture(repeatX = 6, repeatY = 3) {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const ribs = 24;
  const rw = size / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * rw;
    const g = ctx.createLinearGradient(x, 0, x + rw, 0);
    g.addColorStop(0, '#687078');
    g.addColorStop(0.5, '#adb5bd');
    g.addColorStop(1, '#616970');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, rw, size);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Black construction shade netting ("malla negra") seen on the SE colonial facade.
 */
export function createBlackNettingTexture() {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rand = seededRand(303);

  ctx.fillStyle = '#1b1f25';
  ctx.fillRect(0, 0, size, size);

  // Vertical & diagonal drape folds
  for (let x = 0; x < size; x += 2) {
    const wave = Math.sin(x * 0.14) * 10 + Math.cos(x * 0.05) * 8;
    const v = Math.max(12, Math.min(54, Math.floor(28 + wave)));
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(x, 0, 2, size);
  }

  // Fine mesh crosshatch
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let y = 0; y < size; y += 4) {
    ctx.fillRect(0, y, size, 1);
  }
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = `rgba(255,255,255,${(rand() * 0.04).toFixed(3)})`;
    ctx.fillRect(rand() * size, rand() * size, 3, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Subtle plaster/stucco bump map for Andean colonial facades.
 */
export function createStuccoBumpTexture() {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rand = seededRand(515);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 4500; i++) {
    const v = 105 + Math.floor(rand() * 48);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 3, 2 + rand() * 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

/**
 * Equirectangular sky dome texture matching Celendín's overcast/cloudy sky,
 * with bright sunny and sunset variants.
 */
export function createSkyTexture(mode = 'overcast') {
  const w = 1024;
  const h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rand = seededRand(mode === 'overcast' ? 911 : mode === 'sunset' ? 404 : 202);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (mode === 'overcast') {
    grad.addColorStop(0, '#9aa7b6');
    grad.addColorStop(0.28, '#bcc6d2');
    grad.addColorStop(0.49, '#dce3ea');
    grad.addColorStop(0.55, '#cad2da');
    grad.addColorStop(1, '#78828e');
  } else if (mode === 'sunny') {
    grad.addColorStop(0, '#2a6bb8');
    grad.addColorStop(0.32, '#5c9de0');
    grad.addColorStop(0.5, '#b8dbf5');
    grad.addColorStop(1, '#7ca3c4');
  } else if (mode === 'sunset') {
    grad.addColorStop(0, '#2b3d63');
    grad.addColorStop(0.28, '#7a5e82');
    grad.addColorStop(0.46, '#e58e58');
    grad.addColorStop(0.52, '#f9c784');
    grad.addColorStop(1, '#3d3448');
  } else {
    // night
    grad.addColorStop(0, '#070c18');
    grad.addColorStop(0.45, '#111b30');
    grad.addColorStop(0.55, '#19263d');
    grad.addColorStop(1, '#060911');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (mode === 'overcast') {
    // Soft blue highland sky pocket (like SW horizon in step_4.png)
    const bluePocket = ctx.createRadialGradient(w * 0.18, h * 0.36, 12, w * 0.18, h * 0.36, 190);
    bluePocket.addColorStop(0, 'rgba(84, 146, 218, 0.55)');
    bluePocket.addColorStop(1, 'rgba(84, 146, 218, 0)');
    ctx.fillStyle = bluePocket;
    ctx.fillRect(0, 0, w, h * 0.55);

    // Layered stratocumulus clouds with realistic contrast (matching Street View abr 2026)
    for (let i = 0; i < 260; i++) {
      const cx = rand() * w;
      const cy = rand() * h * 0.49;
      const rx = 35 + rand() * 135;
      const ry = 12 + rand() * 38;
      const bright = rand() > 0.48;
      const g = ctx.createRadialGradient(cx, cy, 3, cx, cy, rx);
      g.addColorStop(0, bright ? 'rgba(250,252,255,0.52)' : 'rgba(108,118,132,0.44)');
      g.addColorStop(1, 'rgba(190,198,208,0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (mode === 'sunny' || mode === 'sunset') {
    for (let i = 0; i < 70; i++) {
      const cx = rand() * w;
      const cy = h * 0.12 + rand() * h * 0.33;
      const rx = 35 + rand() * 110;
      const ry = 10 + rand() * 28;
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
      g.addColorStop(0, mode === 'sunset' ? 'rgba(255,205,165,0.42)' : 'rgba(255,255,255,0.52)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Stars for night mode
    for (let i = 0; i < 320; i++) {
      const x = rand() * w;
      const y = rand() * h * 0.48;
      const a = 0.25 + rand() * 0.75;
      ctx.fillStyle = `rgba(235, 244, 255, ${a.toFixed(2)})`;
      ctx.fillRect(x, y, rand() > 0.85 ? 2 : 1, rand() > 0.85 ? 2 : 1);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  return tex;
}
