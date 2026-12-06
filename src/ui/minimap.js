import { dirToHeadingDeg } from '../geo/geoMath.js';

/**
 * Interactive Google-Maps-style 2D minimap showing real OSM roads,
 * Plaza de Armas, live camera position + FOV cone, and click-to-teleport.
 */
export function createMinimap(canvas, osmData, onTeleport) {
  const ctx = canvas.getContext('2d');
  let expanded = false;

  // View extent in local meters around Plaza de Armas
  const range = { minX: -220, maxX: 150, minZ: -120, maxZ: 170 };

  function worldToCanvas(x, z) {
    const w = canvas.width;
    const h = canvas.height;
    return [
      ((x - range.minX) / (range.maxX - range.minX)) * w,
      ((z - range.minZ) / (range.maxZ - range.minZ)) * h,
    ];
  }

  function canvasToWorld(cx, cy) {
    const rect = canvas.getBoundingClientRect();
    const nx = (cx - rect.left) / rect.width;
    const ny = (cy - rect.top) / rect.height;
    return {
      x: range.minX + nx * (range.maxX - range.minX),
      z: range.minZ + ny * (range.maxZ - range.minZ),
    };
  }

  canvas.addEventListener('click', (e) => {
    const pt = canvasToWorld(e.clientX, e.clientY);
    onTeleport(pt.x, pt.z);
  });

  function setExpanded(flag) {
    expanded = flag;
    canvas.width = expanded ? 340 : 240;
    canvas.height = expanded ? 250 : 175;
  }

  function render(camPos, camDir) {
    const w = canvas.width;
    const h = canvas.height;

    // Background city map tint
    ctx.fillStyle = '#e8ecf0';
    ctx.fillRect(0, 0, w, h);

    // Plaza de Armas park fill
    const plaza = osmData.parks.find((p) => p.name.includes('Plaza'));
    if (plaza) {
      ctx.beginPath();
      plaza.pts.forEach(([px, pz], idx) => {
        const [cx, cy] = worldToCanvas(px, pz);
        if (idx === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.closePath();
      ctx.fillStyle = '#bfe3b4';
      ctx.fill();
      ctx.strokeStyle = '#6db362';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Draw OSM roads
    for (const r of osmData.roads) {
      ctx.beginPath();
      r.pts.forEach(([px, pz], idx) => {
        const [cx, cy] = worldToCanvas(px, pz);
        if (idx === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.strokeStyle = r.highway === 'secondary' ? '#fbd38d' : '#ffffff';
      ctx.lineWidth = r.highway === 'secondary' ? 5.5 : 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Subtle Street View coverage cyan line around Plaza
      if (['Jirón Unión', 'Jirón José Gálvez', 'Jirón Pardo', 'Jirón Dos de Mayo'].includes(r.name)) {
        ctx.strokeStyle = 'rgba(14, 165, 233, 0.45)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }

    // Labels
    ctx.fillStyle = '#1f2937';
    ctx.font = 'bold 9.5px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    const [pcx, pcy] = worldToCanvas(-42, 34);
    ctx.fillStyle = '#166534';
    ctx.fillText('Plaza de Armas', pcx, pcy - 2);
    ctx.fillText('de Celendín', pcx, pcy + 9);

    ctx.fillStyle = '#334155';
    ctx.font = '8.5px "Segoe UI", sans-serif';
    const [ux, uz] = worldToCanvas(-42, -14);
    ctx.fillText('Jr. Unión', ux, uz - 4);
    const [gx, gz] = worldToCanvas(18, 36);
    ctx.fillText('CA-109', gx + 10, gz);

    // Camera FOV cone + Pegman dot
    const [camX, camY] = worldToCanvas(camPos.x, camPos.z);
    const heading = dirToHeadingDeg(camDir.x, camDir.z);
    const rad = ((heading - 90) * Math.PI) / 180;

    ctx.save();
    ctx.translate(camX, camY);
    ctx.rotate(rad);
    const cone = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
    cone.addColorStop(0, 'rgba(37, 99, 235, 0.55)');
    cone.addColorStop(1, 'rgba(37, 99, 235, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 26, -0.55, 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Camera dot
    ctx.beginPath();
    ctx.arc(camX, camY, 4.8, 0, Math.PI * 2);
    ctx.fillStyle = '#f59e0b';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  }

  return { render, setExpanded };
}
