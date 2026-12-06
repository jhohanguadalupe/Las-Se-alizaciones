import * as THREE from 'three';
import { GRID_ANGLE_RAD, PLAZA_CENTER } from '../geo/geoMath.js';

/**
 * Builds the Plaza de Armas de Celendín with exact OSM polygon bounds,
 * piedra laja flagstones, beige stone walkways, mustard-yellow curbs,
 * east CA-109 divider strip, fenced lawn beds, central fountain,
 * Araucaria pine, palms, trimmed cypresses, benches, and colonial lampposts.
 */
export function buildPlaza(scene, textures) {
  const group = new THREE.Group();
  group.name = 'PlazaDeArmas';

  const lampBulbs = [];

  // 1. Concrete street deck surrounding the Plaza & intersection core
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.concreteRoad,
    color: 0xb2b3ae,
    roughness: 0.88,
    metalness: 0.03,
  });

  // Main intersection & perimeter road slab (covers Unión, CA-109, Pardo, Dos de Mayo & all 4 intersections)
  const coreRoad = new THREE.Mesh(new THREE.PlaneGeometry(156, 148), roadMat);
  coreRoad.rotation.x = -Math.PI / 2;
  coreRoad.rotation.z = -GRID_ANGLE_RAD;
  coreRoad.position.set(PLAZA_CENTER.x - 1, 0.035, PLAZA_CENTER.z + 1);
  coreRoad.receiveShadow = true;
  group.add(coreRoad);

  // Subtle worn yellow curb-edge road paint along east side of Plaza (CA-109) & north (Unión)
  const wornPaintMat = new THREE.MeshStandardMaterial({
    color: 0xd0a233,
    roughness: 0.85,
    transparent: true,
    opacity: 0.72,
  });

  // 2. Exact OSM Plaza de Armas polygon (chamfered corners)
  // Shape uses (x, -z) because rotateX(-PI/2) maps local +Y -> -Z
  const plazaPts = [
    [-78.6, -3.7],
    [-74.33, -6.71],
    [-4.43, -2.36],
    [-0.4, 1.15],
    [-5.17, 72.47],
    [-8.61, 75.49],
    [-82.01, 69.92],
    [-84.97, 65.81],
  ];

  // Slightly inset rounded-feeling chamfered polygon for crisp curb
  const shape = new THREE.Shape();
  shape.moveTo(plazaPts[0][0], -plazaPts[0][1]);
  for (let i = 1; i < plazaPts.length; i++) {
    shape.lineTo(plazaPts[i][0], -plazaPts[i][1]);
  }
  shape.closePath();

  const plazaExtrude = new THREE.ExtrudeGeometry(shape, {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  plazaExtrude.rotateX(-Math.PI / 2);

  // Compute world-scale UVs for top flagstone face so stones are ~35-45cm each
  const pPos = plazaExtrude.attributes.position;
  const pUv = plazaExtrude.attributes.uv;
  for (let i = 0; i < pPos.count; i++) {
    const vx = pPos.getX(i);
    const vz = pPos.getZ(i);
    pUv.setXY(i, vx * 0.11, vz * 0.11);
  }
  pUv.needsUpdate = true;

  const flagstoneMat = new THREE.MeshStandardMaterial({
    map: textures.flagstone.map,
    bumpMap: textures.flagstone.bumpMap,
    bumpScale: 0.035,
    roughness: 0.86,
    metalness: 0.04,
  });
  const yellowCurbMat = new THREE.MeshStandardMaterial({
    color: 0xc2922a,
    roughness: 0.82,
    bumpMap: textures.stuccoBump,
    bumpScale: 0.02,
  });

  // Materials array on ExtrudeGeometry: [0]=top/bottom caps, [1]=vertical curb sides
  const plazaDeck = new THREE.Mesh(plazaExtrude, [flagstoneMat, yellowCurbMat]);
  plazaDeck.position.y = 0.02;
  plazaDeck.receiveShadow = true;
  plazaDeck.castShadow = true;
  group.add(plazaDeck);

  // Faint yellow edge stripe on concrete right outside the NE & E curb (seen in step_4.png)
  const edgeStripe = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 70), wornPaintMat);
  edgeStripe.rotation.x = -Math.PI / 2;
  edgeStripe.rotation.z = -GRID_ANGLE_RAD;
  edgeStripe.position.set(0.3, 0.045, 36);
  group.add(edgeStripe);

  // 3. Narrow yellow-curbed concrete median divider along CA-109 (step_8_shot_3.png)
  // Parallel to Plaza east curb (from (-0.4, 1.15) to (-5.17, 72.47) -> slope dx/dz ≈ -0.0669)
  const dividerGroup = new THREE.Group();
  const divBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 56), yellowCurbMat);
  divBody.position.set(0, 0.12, 0);
  divBody.castShadow = true;
  divBody.receiveShadow = true;
  dividerGroup.add(divBody);
  const divCap = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.03, 55.8),
    new THREE.MeshStandardMaterial({ color: 0xb6b2a6, roughness: 0.85 })
  );
  divCap.position.set(0, 0.265, 0);
  dividerGroup.add(divCap);
  dividerGroup.position.set(0.35, 0.0, 41);
  dividerGroup.rotation.y = -0.0665;
  group.add(dividerGroup);

  // Painted yellow line alongside the median
  const medLine = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 58), wornPaintMat);
  medLine.rotation.x = -Math.PI / 2;
  medLine.rotation.z = -0.0665;
  medLine.position.set(1.55, 0.045, 41);
  group.add(medLine);

  // 4. Plaza local coordinate group centered at PLAZA_CENTER (rotated to match street grid)
  const localPlaza = new THREE.Group();
  localPlaza.position.set(PLAZA_CENTER.x, 0.255, PLAZA_CENTER.z);
  localPlaza.rotation.y = -GRID_ANGLE_RAD;
  group.add(localPlaza);

  const beigeMat = new THREE.MeshStandardMaterial({
    map: textures.beigePaver,
    roughness: 0.82,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // Beige stone radial walkways (N-S, E-W, and two diagonals NE-SW, NW-SE)
  const cardinalWalks = [
    { w: 4.2, l: 70, rot: 0 },
    { w: 4.2, l: 72, rot: Math.PI / 2 },
    { w: 4.0, l: 90, rot: Math.PI / 4 },
    { w: 4.0, l: 90, rot: -Math.PI / 4 },
  ];
  for (const wk of cardinalWalks) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wk.w, wk.l), beigeMat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = wk.rot;
    m.position.y = 0.012;
    m.receiveShadow = true;
    localPlaza.add(m);
  }

  // Central octagonal beige stone medallion
  const centerCircle = new THREE.Mesh(new THREE.CircleGeometry(11.5, 24), beigeMat);
  centerCircle.rotation.x = -Math.PI / 2;
  centerCircle.position.y = 0.022;
  centerCircle.receiveShadow = true;
  localPlaza.add(centerCircle);

  // Central Monument / Tiered Stone Fountain
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6d2c8, roughness: 0.78 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x5c646d, roughness: 0.75 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x2d6d7e,
    roughness: 0.14,
    metalness: 0.25,
  });

  const basinOuter = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.1, 0.55, 8), stoneMat);
  basinOuter.position.y = 0.28;
  basinOuter.castShadow = true;
  basinOuter.receiveShadow = true;
  localPlaza.add(basinOuter);

  const water = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.3, 0.48, 16), waterMat);
  water.position.y = 0.34;
  localPlaza.add(water);

  const ped1 = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 1.6, 8), darkStoneMat);
  ped1.position.y = 1.05;
  ped1.castShadow = true;
  localPlaza.add(ped1);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 0.9, 0.55, 16), stoneMat);
  bowl.position.y = 1.95;
  bowl.castShadow = true;
  localPlaza.add(bowl);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.72, 2.8, 8), stoneMat);
  spire.position.y = 3.55;
  spire.castShadow = true;
  localPlaza.add(spire);

  // 5. Eight fenced trapezoidal lawn quadrants (matching sat_center.png & step_4.png)
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x3b6e2c, roughness: 0.94 });
  const whiteCurbMat = new THREE.MeshStandardMaterial({ color: 0xe9ecee, roughness: 0.8 });
  const ironFenceMat = new THREE.MeshStandardMaterial({ color: 0x26332d, roughness: 0.55, metalness: 0.4 });
  const redFlowerMat = new THREE.MeshStandardMaterial({ color: 0x8f242c, roughness: 0.9 });
  const cypressMat = new THREE.MeshStandardMaterial({ color: 0x2d5424, roughness: 0.9 });
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x325e26, roughness: 0.92 });

  // Place 8 wedge planters around center (angles centered between the 8 radial walkways)
  for (let q = 0; q < 8; q++) {
    const a0 = (q * Math.PI) / 4 + 0.085;
    const a1 = ((q + 1) * Math.PI) / 4 - 0.085;
    const rIn = 12.6;
    const rOut = 28.5;

    const pts = [
      [Math.cos(a0) * rIn, Math.sin(a0) * rIn],
      [Math.cos(a0) * rOut, Math.sin(a0) * rOut],
      [Math.cos(a1) * rOut, Math.sin(a1) * rOut],
      [Math.cos(a1) * rIn, Math.sin(a1) * rIn],
    ];

    const bedShape = new THREE.Shape();
    bedShape.moveTo(pts[0][0], -pts[0][1]);
    for (let i = 1; i < pts.length; i++) bedShape.lineTo(pts[i][0], -pts[i][1]);
    bedShape.closePath();

    const bedGeo = new THREE.ExtrudeGeometry(bedShape, { depth: 0.24, bevelEnabled: false });
    bedGeo.rotateX(-Math.PI / 2);
    const bed = new THREE.Mesh(bedGeo, [grassMat, whiteCurbMat]);
    bed.position.y = 0.01;
    bed.receiveShadow = true;
    localPlaza.add(bed);

    // Decorative low white posts + dark iron rail around outer edges
    for (let i = 0; i < pts.length; i++) {
      const [xA, zA] = pts[i];
      const [xB, zB] = pts[(i + 1) % pts.length];
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.62, 0.22), whiteCurbMat);
      post.position.set(xA, 0.31, zA);
      post.castShadow = true;
      localPlaza.add(post);

      const segLen = Math.hypot(xB - xA, zB - zA);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, segLen), ironFenceMat);
      rail.position.set((xA + xB) * 0.5, 0.44, (zA + zB) * 0.5);
      rail.rotation.y = Math.atan2(xB - xA, zB - zA);
      localPlaza.add(rail);
    }

    // Center of each quadrant for flowerbed + cypress shrubs
    const amid = (a0 + a1) * 0.5;
    const rMid = (rIn + rOut) * 0.52;
    const qx = Math.cos(amid) * rMid;
    const qz = Math.sin(amid) * rMid;

    // Circular red flower bed in several quadrants (as seen in step_4.png)
    if (q % 2 === 0) {
      const fBed = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.95, 0.28, 16), redFlowerMat);
      fBed.position.set(qx, 0.22, qz);
      localPlaza.add(fBed);
    }

    // Trimmed conical cypresses & rectangular hedges
    const cyp = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.2, 10), cypressMat);
    cyp.position.set(Math.cos(amid) * (rIn + 2.4), 1.32, Math.sin(amid) * (rIn + 2.4));
    cyp.castShadow = true;
    localPlaza.add(cyp);

    if (q % 2 === 1) {
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.85, 2.4), hedgeMat);
      hedge.position.set(qx, 1.1, qz);
      hedge.rotation.y = -amid;
      hedge.castShadow = true;
      localPlaza.add(hedge);
    }
  }

  // 6. Iconic Plaza Trees matching sat_center.png & step_4.png!
  // Coordinate reminder inside localPlaza: +X=East, +Z=South, -X=West, -Z=North
  // NE quadrant (viewed directly in step_4.png looking WSW from NE corner):
  // - Huge iconic Araucaria / Pine tree at (+14, -12)
  addAraucariaTree(localPlaza, 15.5, -13.5, 17.5);
  // - Tall slender Andean Palms visible in step_4.png & step_8_shot_3.png
  addTallPalm(localPlaza, 23.0, -21.0, 14.5);
  addTallPalm(localPlaza, 21.5, 17.5, 15.0);
  addTallPalm(localPlaza, -19.5, -21.5, 13.5);
  addTallPalm(localPlaza, -23.0, 18.0, 14.0);
  addTallPalm(localPlaza, -2.0, 26.0, 13.0);
  // - Shorter lush fan palms (like the one right behind the NE pedestrians in step_4.png)
  addFanPalm(localPlaza, 16.5, 12.5, 5.2);
  addFanPalm(localPlaza, 24.5, -7.5, 4.6);
  addFanPalm(localPlaza, -14.0, 19.0, 4.8);
  addFanPalm(localPlaza, -16.5, -9.5, 5.0);
  // - Additional leafy canopy trees on S and W sides (visible in sat_center.png)
  addBroadleafTree(localPlaza, 6.0, -22.5, 9.5);
  addBroadleafTree(localPlaza, -11.0, 23.5, 8.8);
  addBroadleafTree(localPlaza, -25.0, -5.0, 8.2);
  addBroadleafTree(localPlaza, 25.0, 5.5, 7.6);

  // 7. Park Benches & Ornate Dark-Iron Colonial Lampposts
  const benchPositions = [
    [13, 0, Math.PI / 2],
    [-13, 0, Math.PI / 2],
    [0, 13, 0],
    [0, -13, 0],
    [22, -22, -Math.PI / 4],
    [-22, 22, -Math.PI / 4],
    [22, 22, Math.PI / 4],
    [-22, -22, Math.PI / 4],
  ];
  for (const [bx, bz, rot] of benchPositions) {
    addParkBench(localPlaza, bx, bz, rot);
  }

  // Ornate lampposts around perimeter & inner circle
  const lampCoords = [
    [33, -29], [33, 0], [33, 29],
    [0, -32], [0, 32],
    [-33, -29], [-33, 0], [-33, 29],
    [11, -11], [-11, -11], [11, 11], [-11, 11],
  ];
  for (const [lx, lz] of lampCoords) {
    const bulb = addColonialLamppost(localPlaza, lx, lz);
    lampBulbs.push(bulb);
  }

  scene.add(group);
  return { group, lampBulbs };
}

function addAraucariaTree(parent, x, z, height) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  // Trunk with white-painted base (seen clearly in step_4.png!)
  const whiteBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.52, 2.0, 10),
    new THREE.MeshStandardMaterial({ color: 0xeaece8, roughness: 0.9 })
  );
  whiteBase.position.y = 1.0;
  whiteBase.castShadow = true;
  g.add(whiteBase);

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x4b3b2c, roughness: 0.95 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.4, height - 2, 10), barkMat);
  trunk.position.y = (height - 2) * 0.5 + 1.8;
  trunk.castShadow = true;
  g.add(trunk);

  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2a4522, roughness: 0.92 });
  const foliageDark = new THREE.MeshStandardMaterial({ color: 0x1e3418, roughness: 0.94 });

  // Layered organic evergreen pine boughs (irregular feathery silhouette like step_4.png)
  const tiers = 13;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const y = 3.0 + t * (height - 3.6);
    const rad = (1 - t * 0.58) * 3.8 + Math.sin(i * 2.1) * 0.45;
    const count = 6 + (i % 3);
    for (let k = 0; k < count; k++) {
      const ang = (k / count) * Math.PI * 2 + i * 0.92;
      const boughLen = rad * (0.68 + ((i * 7 + k * 3) % 5) * 0.09);
      const bough = new THREE.Mesh(
        new THREE.ConeGeometry(boughLen * 0.48, boughLen * 1.45, 5),
        (i + k) % 2 === 0 ? foliageMat : foliageDark
      );
      bough.position.set(Math.cos(ang) * boughLen * 0.45, y, Math.sin(ang) * boughLen * 0.45);
      bough.rotation.y = -ang + Math.PI / 2;
      bough.rotation.x = Math.PI * 0.46 + ((k % 3) - 1) * 0.14;
      bough.castShadow = true;
      g.add(bough);
    }
  }
  parent.add(g);
}

function addTallPalm(parent, x, z, height) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7e7264, roughness: 0.92 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, height, 10), trunkMat);
  trunk.position.y = height * 0.5;
  trunk.castShadow = true;
  g.add(trunk);

  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x3b6327,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });

  // Crown of arching palm fronds
  const fronds = 12;
  for (let i = 0; i < fronds; i++) {
    const ang = (i / fronds) * Math.PI * 2;
    const tilt = i % 2 === 0 ? 0.55 : 0.95;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.65, 3.4, 4), frondMat);
    frond.scale.set(0.35, 1, 1.3);
    frond.position.set(Math.cos(ang) * 1.3, height - 0.1 - tilt * 0.35, Math.sin(ang) * 1.3);
    frond.rotation.y = -ang + Math.PI / 2;
    frond.rotation.x = tilt + Math.PI / 2;
    frond.castShadow = true;
    g.add(frond);
  }
  parent.add(g);
}

function addFanPalm(parent, x, z, height) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.38, height * 0.45, 8),
    new THREE.MeshStandardMaterial({ color: 0x5f4b38, roughness: 0.95 })
  );
  trunk.position.y = height * 0.22;
  g.add(trunk);

  const frondMat = new THREE.MeshStandardMaterial({ color: 0x3a6a24, roughness: 0.86 });
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2;
    const pitch = 0.45 + (i % 3) * 0.32;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.9, 5), frondMat);
    leaf.scale.set(0.28, 1, 1.15);
    leaf.position.set(Math.cos(ang) * 1.25, height * 0.45 + Math.cos(pitch) * 0.8, Math.sin(ang) * 1.25);
    leaf.rotation.y = -ang + Math.PI / 2;
    leaf.rotation.x = Math.PI / 2 + pitch - 0.3;
    leaf.castShadow = true;
    g.add(leaf);
  }
  parent.add(g);
}

function addBroadleafTree(parent, x, z, height) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.32, height * 0.45, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c4734, roughness: 0.95 })
  );
  trunk.position.y = height * 0.22;
  trunk.castShadow = true;
  g.add(trunk);

  const mat = new THREE.MeshStandardMaterial({ color: 0x375c2b, roughness: 0.9 });
  const puffs = [
    [0, height * 0.62, 0, 2.4],
    [1.3, height * 0.56, 0.8, 1.8],
    [-1.2, height * 0.58, -0.7, 1.9],
    [0.2, height * 0.78, -0.3, 1.7],
  ];
  for (const [px, py, pz, r] of puffs) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat);
    m.position.set(px, py, pz);
    m.castShadow = true;
    g.add(m);
  }
  parent.add(g);
}

function addParkBench(parent, x, z, rotY) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a5130, roughness: 0.8 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.5, metalness: 0.5 });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.52), woodMat);
  seat.position.y = 0.48;
  seat.castShadow = true;
  g.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.44, 0.07), woodMat);
  back.position.set(0, 0.78, -0.22);
  back.rotation.x = -0.15;
  back.castShadow = true;
  g.add(back);

  for (const lx of [-0.75, 0.75]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.48), ironMat);
    leg.position.set(lx, 0.24, 0);
    g.add(leg);
  }
  parent.add(g);
}

function addColonialLamppost(parent, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e2524, roughness: 0.45, metalness: 0.65 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.85, 8), ironMat);
  base.position.y = 0.42;
  g.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 3.6, 8), ironMat);
  pole.position.y = 2.6;
  pole.castShadow = true;
  g.add(pole);

  const lanternFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.46, 6), ironMat);
  lanternFrame.position.y = 4.6;
  g.add(lanternFrame);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d1,
    emissive: 0xffc864,
    emissiveIntensity: 0.15,
    roughness: 0.2,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), bulbMat);
  bulb.position.y = 4.55;
  g.add(bulb);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.24, 6), ironMat);
  cap.position.y = 4.95;
  g.add(cap);

  parent.add(g);
  return bulbMat;
}
