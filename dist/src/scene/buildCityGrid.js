import * as THREE from 'three';
import { GRID_ANGLE_RAD, PLAZA_CENTER, pointInPolygon } from '../geo/geoMath.js';

/**
 * Renders the real OpenStreetMap street network across Celendín,
 * plus extruded urban city blocks & iconic landmarks (Coliseo Cerrado, Iglesia Virgen del Carmen, Mercado)
 * using real roof colors sampled from sat_center.png.
 */
export function buildCityGrid(scene, osmData, getHeight, textures, satCenterImg, satCenterBounds) {
  const group = new THREE.Group();
  group.name = 'CelendinCityGrid';

  // 1. Sample satellite image pixels to distinguish built rooftops vs green yards/fields
  const satCanvas = document.createElement('canvas');
  satCanvas.width = satCenterImg.width;
  satCanvas.height = satCenterImg.height;
  const sctx = satCanvas.getContext('2d', { willReadFrequently: true });
  sctx.drawImage(satCenterImg, 0, 0);
  const satPixels = sctx.getImageData(0, 0, satCanvas.width, satCanvas.height).data;

  function sampleSatRGB(x, z) {
    const u = (x - satCenterBounds.minX) / (satCenterBounds.maxX - satCenterBounds.minX);
    const v = (z - satCenterBounds.minZ) / (satCenterBounds.maxZ - satCenterBounds.minZ);
    if (u < 0.01 || u > 0.99 || v < 0.01 || v > 0.99) return null;
    const px = Math.floor(u * (satCanvas.width - 1));
    const py = Math.floor(v * (satCanvas.height - 1));
    const idx = (py * satCanvas.width + px) * 4;
    return [satPixels[idx], satPixels[idx + 1], satPixels[idx + 2]];
  }

  // 2. Build OSM road ribbons across town (outside the ultra-detailed hero Plaza intersection core)
  const outerRoadMat = new THREE.MeshStandardMaterial({
    map: textures.concreteRoad,
    color: 0xaeb0ab,
    roughness: 0.9,
    metalness: 0.02,
  });

  const roadGeos = [];
  const sidewalkGeos = [];
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xbab8b1,
    roughness: 0.96,
    map: textures.concreteRoad,
  });
  for (const road of osmData.roads) {
    const roadWidths = {
      primary: 9.5,
      secondary: 8.2,
      tertiary: 7.2,
      residential: 6.4,
      unclassified: 6.2,
      service: 4.4,
      pedestrian: 3.8,
      footway: 2.0,
      path: 1.6,
      track: 3.0,
    };
    const w = roadWidths[road.highway] ?? 6.0;
    const hasSidewalk = !['footway', 'path', 'pedestrian', 'track'].includes(road.highway);
    const pts = road.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[i + 1];
      const mx = (x1 + x2) * 0.5;
      const mz = (z1 + z2) * 0.5;
      // Skip only segments right inside the Plaza core where bespoke slabs are placed
      if (mx > -115 && mx < 32 && mz > -26 && mz < 102) continue;
      if (Math.abs(mx) > 720 || Math.abs(mz) > 720) continue;

      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 1) continue;

      const angle = Math.atan2(dx, dz);
      for (const [width, offset, target, lift] of [
        ...(hasSidewalk ? [[w + 3.0, 0, sidewalkGeos, 0.025]] : []),
        [w, 0, roadGeos, 0.065],
      ]) {
        const segGeo = new THREE.PlaneGeometry(width, len + 0.35, 1, Math.max(1, Math.floor(len / 14)));
        segGeo.rotateX(-Math.PI / 2);
        segGeo.rotateY(angle);

        const p = segGeo.attributes.position;
        for (let vi = 0; vi < p.count; vi++) {
          const vx = p.getX(vi) + mx + offset;
          const vz = p.getZ(vi) + mz;
          p.setXYZ(vi, vx, getHeight(vx, vz) + lift, vz);
        }
        segGeo.computeVertexNormals();
        target.push(segGeo);
      }
    }
  }

  // Merge outer road ribbons for single draw call
  if (roadGeos.length > 0) {
    const merged = mergeBufferGeos(roadGeos);
    const roadMesh = new THREE.Mesh(merged, outerRoadMat);
    roadMesh.receiveShadow = true;
    group.add(roadMesh);
  }
  if (sidewalkGeos.length > 0) {
    const sidewalkMesh = new THREE.Mesh(mergeBufferGeos(sidewalkGeos), sidewalkMat);
    sidewalkMesh.receiveShadow = true;
    group.add(sidewalkMesh);
  }

  // 3. Generate realistic Andean town buildings on surrounding city blocks using satellite roof colors
  // Grid origin aligned to Plaza de Armas center; block pitch ~95.5m E-W, ~94.2m N-S
  const cosG = Math.cos(GRID_ANGLE_RAD);
  const sinG = Math.sin(GRID_ANGLE_RAD);
  const plazaBlockCenter = { x: -42.5, z: 34.4 };

  function gridToWorld(gx, gz) {
    return {
      x: plazaBlockCenter.x + gx * cosG - gz * sinG,
      z: plazaBlockCenter.z + gx * sinG + gz * cosG,
    };
  }

  const wallColors = [0xf1efe9, 0xe8e2d5, 0xd8e4f0, 0xf2dfc4, 0xe5d5c5, 0xf5f5f2];
  const wallMats = wallColors.map(
    (c) =>
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.88,
        bumpMap: textures.stuccoBump,
        bumpScale: 0.03,
      })
  );
  const terracottaMat = new THREE.MeshStandardMaterial({
    map: textures.terracottaRoof,
    roughness: 0.82,
  });
  const calaminaMat = new THREE.MeshStandardMaterial({
    map: textures.calaminaRoof,
    roughness: 0.55,
    metalness: 0.35,
  });

  // Instanced meshes for outer town buildings (super fast 60fps!)
  const bodyMatrices = wallColors.map(() => []);
  const terraRoofMatrices = [];
  const calaminaRoofMatrices = [];

  const blockStepX = 95.5;
  const blockStepZ = 94.2;

  // Deterministic pseudo-random helper
  const hash = (a, b) => {
    const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };

  for (let bx = -5; bx <= 5; bx++) {
    for (let bz = -5; bz <= 5; bz++) {
      // Skip Plaza de Armas itself (0,0) and immediate hero perimeter plots handled by buildHeroBuildings
      if (bx === 0 && bz === 0) continue;
      // Skip Coliseo Cerrado block (bx=3, bz=-2) & Estadio (bx=7)
      if (bx === 3 && bz === -2) continue;

      const cx = bx * blockStepX;
      const cz = bz * blockStepZ;

      // Subdivide each block perimeter into lots around an inner courtyard
      const lotHalf = 36;
      const step = 14.5;
      for (let lx = -lotHalf; lx <= lotHalf; lx += step) {
        for (let lz = -lotHalf; lz <= lotHalf; lz += step) {
          // Leave inner courtyard open or sparse
          if (Math.abs(lx) < 16 && Math.abs(lz) < 16) continue;

          const wxz = gridToWorld(cx + lx, cz + lz);
          // Skip hero blocks immediately facing Plaza (within hero bounds)
          if (wxz.x > -148 && wxz.x < 68 && wxz.z > -68 && wxz.z < 142) continue;

          const rgb = sampleSatRGB(wxz.x, wxz.z);
          if (!rgb) continue;
          const [r, g, b] = rgb;
          // Skip green fields / pastures / yards
          const isGreen = g > r + 8 && g > b + 12 && r < 140;
          if (isGreen) continue;

          const rnd = hash(bx * 17 + lx, bz * 23 + lz);
          const w = 10.5 + rnd * 3.5;
          const d = 10.5 + hash(lx, lz) * 3.5;
          const stories = rnd > 0.72 ? 3 : rnd > 0.22 ? 2 : 1;
          const h = stories * 3.35 + (rnd * 0.8);
          const groundY = getHeight(wxz.x, wxz.z);

          const m = new THREE.Matrix4();
          const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -GRID_ANGLE_RAD);
          const pos = new THREE.Vector3(wxz.x, groundY + h * 0.5 - 0.5, wxz.z);
          m.compose(pos, q, new THREE.Vector3(w, h + 1, d));

          const matIdx = Math.floor(rnd * wallColors.length) % wallColors.length;
          bodyMatrices[matIdx].push(m);

          // Roof type from satellite color (warm/orange -> terracotta, bright/cool -> calamina)
          const isTerra = r > b + 16 && r > 95;
          const rm = new THREE.Matrix4();
          const rPos = new THREE.Vector3(wxz.x, groundY + h + 0.7, wxz.z);
          rm.compose(rPos, q, new THREE.Vector3(w + 0.7, 1.5, d + 0.7));
          if (isTerra) {
            terraRoofMatrices.push(rm);
          } else {
            calaminaRoofMatrices.push(rm);
          }
        }
      }
    }
  }

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitHip = new THREE.ConeGeometry(0.71, 1, 4);
  unitHip.rotateY(Math.PI / 4);

  bodyMatrices.forEach((mats, idx) => {
    if (!mats.length) return;
    const im = new THREE.InstancedMesh(unitBox, wallMats[idx], mats.length);
    im.castShadow = true;
    im.receiveShadow = true;
    mats.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    group.add(im);
  });

  if (terraRoofMatrices.length) {
    const im = new THREE.InstancedMesh(unitHip, terracottaMat, terraRoofMatrices.length);
    im.castShadow = true;
    im.receiveShadow = true;
    terraRoofMatrices.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    group.add(im);
  }
  if (calaminaRoofMatrices.length) {
    const im = new THREE.InstancedMesh(unitHip, calaminaMat, calaminaRoofMatrices.length);
    im.castShadow = true;
    im.receiveShadow = true;
    calaminaRoofMatrices.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    group.add(im);
  }

  // 4. Landmark: Coliseo Cerrado de Celendín (round silver dome visible in sat_center at ~+244, -124)
  const colPos = { x: 244, z: -124 };
  const colY = getHeight(colPos.x, colPos.z);
  const colGroup = new THREE.Group();
  colGroup.position.set(colPos.x, colY, colPos.z);
  const colBase = new THREE.Mesh(
    new THREE.CylinderGeometry(24, 24.5, 9, 32),
    new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.75 })
  );
  colBase.position.y = 4.5;
  colBase.castShadow = true;
  colGroup.add(colBase);

  const colDome = new THREE.Mesh(
    new THREE.SphereGeometry(24.2, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.44),
    new THREE.MeshStandardMaterial({ color: 0xa8b2bd, roughness: 0.35, metalness: 0.55 })
  );
  colDome.position.y = 6.5;
  colDome.scale.y = 0.52;
  colDome.castShadow = true;
  colGroup.add(colDome);
  group.add(colGroup);

  // 5. Landmark: Iglesia Virgen del Carmen (OSM -180.5, +15.9)
  const igPos = { x: -180.5, z: 15.9 };
  const igY = getHeight(igPos.x, igPos.z);
  const igGroup = new THREE.Group();
  igGroup.position.set(igPos.x, igY, igPos.z);
  igGroup.rotation.y = -GRID_ANGLE_RAD;
  const nave = new THREE.Mesh(
    new THREE.BoxGeometry(26, 10, 14),
    new THREE.MeshStandardMaterial({ color: 0xf0ece1, roughness: 0.85 })
  );
  nave.position.y = 5;
  nave.castShadow = true;
  igGroup.add(nave);
  const naveRoof = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 26.8, 3), terracottaMat);
  naveRoof.rotation.z = Math.PI / 2;
  naveRoof.rotation.x = Math.PI / 6;
  naveRoof.scale.set(1, 1, 0.55);
  naveRoof.position.y = 11.4;
  igGroup.add(naveRoof);
  const tower = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 17, 5.5),
    new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.85 })
  );
  tower.position.set(11, 8.5, 4.5);
  tower.castShadow = true;
  igGroup.add(tower);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(3.8, 4.2, 4), terracottaMat);
  spire.rotation.y = Math.PI / 4;
  spire.position.set(11, 19.1, 4.5);
  igGroup.add(spire);
  group.add(igGroup);

  // Also avoid unused warning
  void pointInPolygon;

  scene.add(group);
  return group;
}

function mergeBufferGeos(geos) {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIdx);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of geos) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    positions.set(pos.array, vOffset * 3);
    if (norm) normals.set(norm.array, vOffset * 3);
    if (uv) uvs.set(uv.array, vOffset * 2);

    if (g.index) {
      const idx = g.index.array;
      for (let i = 0; i < idx.length; i++) {
        indices[iOffset + i] = idx[i] + vOffset;
      }
      iOffset += idx.length;
    } else {
      for (let i = 0; i < pos.count; i++) {
        indices[iOffset + i] = vOffset + i;
      }
      iOffset += pos.count;
    }
    vOffset += pos.count;
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  return out;
}
