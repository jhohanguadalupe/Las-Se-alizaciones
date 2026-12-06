/**
 * Geographic coordinate utilities & DEM terrain height sampler for Celendín.
 * Origin (0, 0, 0) corresponds to Street View (-6.8651211, -78.1450811, 2624.57m ASL).
 * Three.js axes: +X = East, +Y = Up, +Z = South.
 */

export const ORIGIN = {
  lat: -6.8651211,
  lon: -78.1450811,
  elevationASL: 2624.57,
  streetViewHeadingDeg: 245.63088,
  streetViewPitchDeg: 7.52854,
  streetViewFovDeg: 78, // comfortable wide-angle perspective matching Google Maps 90y crop
};

// Plaza de Armas polygon center & grid rotation (~4.55 deg clockwise from true E-W)
export const PLAZA_CENTER = { x: -42.5, z: 34.4 };
export const GRID_ANGLE_RAD = -0.078; // Jirón Unión runs roughly +X, slightly -Z->+Z eastward

export function createDemSampler(demData) {
  const { spanM, gridN, heights } = demData;
  const half = spanM / 2;

  function rawHeight(x, z) {
    const u = ((x + half) / spanM) * (gridN - 1);
    const v = ((z + half) / spanM) * (gridN - 1);
    const ix = Math.max(0, Math.min(gridN - 2, Math.floor(u)));
    const iz = Math.max(0, Math.min(gridN - 2, Math.floor(v)));
    const fx = Math.max(0, Math.min(1, u - ix));
    const fz = Math.max(0, Math.min(1, v - iz));
    const h00 = heights[iz * gridN + ix];
    const h10 = heights[iz * gridN + ix + 1];
    const h01 = heights[(iz + 1) * gridN + ix];
    const h11 = heights[(iz + 1) * gridN + ix + 1];
    return h00 * (1 - fx) * (1 - fz) + h10 * fx * (1 - fz) + h01 * (1 - fx) * fz + h11 * fx * fz;
  }

  // Smoothly level the central Plaza & immediate intersection core (~125m radius)
  // so curbs, concrete road slabs, and building foundations sit flush without DEM staircase artifacts,
  // while blending naturally into the real Andean slopes outside 125m.
  return function getHeight(x, z) {
    const dx = x - PLAZA_CENTER.x;
    const dz = z - PLAZA_CENTER.z;
    const dist = Math.hypot(dx, dz);
    const flatInner = 115;
    const blendOuter = 230;
    const demH = rawHeight(x, z);
    if (dist <= flatInner) return 0;
    if (dist >= blendOuter) return demH;
    const t = (dist - flatInner) / (blendOuter - flatInner);
    const smooth = t * t * (3 - 2 * t);
    return demH * smooth;
  };
}

/**
 * Convert geographic azimuth (0=N, 90=E, 180=S, 270=W) and pitch (+up/-down)
 * into a normalized Three.js direction vector (+X=East, +Y=Up, +Z=South).
 */
export function headingPitchToDir(headingDeg, pitchDeg) {
  const h = (headingDeg * Math.PI) / 180;
  const p = (pitchDeg * Math.PI) / 180;
  const cosP = Math.cos(p);
  return {
    x: Math.sin(h) * cosP,
    y: Math.sin(p),
    z: -Math.cos(h) * cosP,
  };
}

export function dirToHeadingDeg(dx, dz) {
  let deg = (Math.atan2(dx, -dz) * 180) / Math.PI;
  if (deg < 0) deg += 360;
  return deg;
}

export function pointInPolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1];
    const xj = poly[j][0], zj = poly[j][1];
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
