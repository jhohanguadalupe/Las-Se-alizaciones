import * as THREE from 'three';
import { GRID_ANGLE_RAD } from '../geo/geoMath.js';

/**
 * Builds the detailed hero architecture surrounding the Plaza de Armas de Celendín
 * and the 345 Jirón Unión / CA-109 intersection, matching Street View (abr 2026).
 */
export function buildHeroBuildings(scene, textures) {
  const root = new THREE.Group();
  root.name = 'HeroArchitecture';

  const stuccoMats = {
    white: makeWallMat(0xf0f1ed, textures),
    cream: makeWallMat(0xebe3d3, textures),
    skyBlue: makeWallMat(0x88add6, textures),
    paleBlue: makeWallMat(0xa5bed9, textures),
    ochre: makeWallMat(0xd6b588, textures),
    terracottaWall: makeWallMat(0xc98a70, textures),
    brick: makeWallMat(0x9e513e, textures),
  };

  const trimLightBlue = new THREE.MeshStandardMaterial({ color: 0x7ca2d4, roughness: 0.78 });
  const trimRoyalBlue = new THREE.MeshStandardMaterial({ color: 0x134bb8, roughness: 0.72 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x4b3222, roughness: 0.8 });
  const darkGlass = new THREE.MeshStandardMaterial({ color: 0x263547, roughness: 0.14, metalness: 0.65 });
  const windowFrameDark = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.6 });
  const terracottaRoof = new THREE.MeshStandardMaterial({ map: textures.terracottaRoof, roughness: 0.8 });
  const calaminaRoof = new THREE.MeshStandardMaterial({ map: textures.calaminaRoof, roughness: 0.52, metalness: 0.35 });
  const blackNetting = new THREE.MeshStandardMaterial({
    map: textures.blackNetting,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xb7b5ae, roughness: 0.88 });
  const yellowCurb = new THREE.MeshStandardMaterial({ color: 0xc2922a, roughness: 0.82 });

  // Helper to orient a streetscape group along Celendín's exact ~4.5° colonial grid
  function makeGridGroup(wx, wz) {
    const g = new THREE.Group();
    g.position.set(wx, 0, wz);
    g.rotation.y = -GRID_ANGLE_RAD;
    root.add(g);
    return g;
  }

  // =========================================================================
  // 1. EAST SIDE OF PLAZA (SE Corner of Unión & CA-109, facing West onto Plaza)
  //    Iconic 2-story white & light-blue colonial building + black construction netting + bell tower
  // =========================================================================
  const eastGroup = makeGridGroup(22, 36);

  // Sidewalk with yellow curb along CA-109 & Unión
  addSidewalk(eastGroup, -11.5, 0, 3.2, 78, sidewalkMat, yellowCurb);

  // Main 2-story body (20m deep E-W, 74m long N-S)
  const eastBody = new THREE.Mesh(new THREE.BoxGeometry(20, 9.2, 74), stuccoMats.white);
  eastBody.position.set(0, 4.6, 0);
  eastBody.castShadow = true;
  eastBody.receiveShadow = true;
  eastGroup.add(eastBody);

  // Light-blue horizontal cornice bands (mid-floor & roofline)
  for (const cy of [4.45, 8.95]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(20.3, 0.32, 74.3), trimLightBlue);
    band.position.set(0, cy, 0);
    eastGroup.add(band);
  }

  // Pitched terracotta roof + blue-painted exposed rafters along West & North eaves
  const eastRoof = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4), terracottaRoof);
  // Build custom pitched roof prism via extruded triangle or angled planes for crisp eaves
  addGabledRoof(eastGroup, 0, 9.2, 0, 22.4, 76.2, 2.8, terracottaRoof, false);

  // Exposed blue rafters under West eave (visible in step_8_shot_2.png!)
  for (let z = -36; z <= 36; z += 1.4) {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 0.12), trimLightBlue);
    rafter.position.set(-10.55, 8.98, z);
    rafter.rotation.z = 0.24;
    eastGroup.add(rafter);
  }
  for (let x = -9.5; x <= 9.5; x += 1.4) {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 1.3), trimLightBlue);
    rafter.position.set(x, 8.98, -37.55);
    rafter.rotation.x = -0.24;
    eastGroup.add(rafter);
  }

  // West facade bays (15 bays along 74m): light-blue pilasters + royal-blue shuttered windows + corbels
  const bayCount = 15;
  const baySpacing = 74 / bayCount;
  for (let i = 0; i <= bayCount; i++) {
    const bz = -37 + i * baySpacing;
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.24, 8.9, 0.36), trimLightBlue);
    pil.position.set(-10.05, 4.45, bz);
    eastGroup.add(pil);

    if (i < bayCount) {
      const wz = bz + baySpacing * 0.5;
      // 2nd floor royal-blue shuttered window + transom + white projecting corbel sill
      addColonialBlueWindow(eastGroup, -10.02, 6.45, wz, Math.PI / 2, trimRoyalBlue, darkGlass, stuccoMats.white, i % 3 === 1);
      // 1st floor royal-blue window/door (upper half peeks above black netting!)
      addColonialBlueWindow(eastGroup, -10.02, 2.45, wz, Math.PI / 2, trimRoyalBlue, darkGlass, stuccoMats.white, false);
    }
  }

  // North facade bays (facing Jirón Unión, visible in step_8_shot_2.png left)
  for (let i = 0; i <= 4; i++) {
    const bx = -10 + i * 5.0;
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.36, 8.9, 0.24), trimLightBlue);
    pil.position.set(bx, 4.45, -37.05);
    eastGroup.add(pil);
    if (i < 4) {
      addColonialBlueWindow(eastGroup, bx + 2.5, 6.45, -37.02, Math.PI, trimRoyalBlue, darkGlass, stuccoMats.white, false);
      addColonialBlueWindow(eastGroup, bx + 2.5, 2.45, -37.02, Math.PI, trimRoyalBlue, darkGlass, stuccoMats.white, false);
    }
  }

  // Black construction shade netting ("malla negra") + wooden poles wrapping ground floor (W & N faces)
  const netW = new THREE.Mesh(new THREE.PlaneGeometry(74.2, 3.05, 24, 1), blackNetting);
  netW.rotation.y = -Math.PI / 2;
  netW.position.set(-10.42, 1.52, 0);
  netW.castShadow = true;
  eastGroup.add(netW);

  const netN = new THREE.Mesh(new THREE.PlaneGeometry(20.6, 3.05, 8, 1), blackNetting);
  netN.rotation.y = Math.PI;
  netN.position.set(-0.1, 1.52, -37.42);
  netN.castShadow = true;
  eastGroup.add(netN);

  // Wooden poles supporting the netting (neatly inside sidewalk curb)
  for (let z = -37; z <= 37; z += 4.6) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.35, 6), darkWood);
    pole.position.set(-10.42, 1.67, z);
    pole.rotation.z = 0.04;
    pole.castShadow = true;
    eastGroup.add(pole);
  }
  for (let x = -10.2; x <= 10; x += 4.5) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.35, 6), darkWood);
    pole.position.set(x, 1.67, -37.42);
    pole.rotation.x = -0.04;
    eastGroup.add(pole);
  }

  // Church Bell Tower rising behind the east colonial facade (seen in step_8_shot_3.png!)
  const bellTower = new THREE.Mesh(new THREE.BoxGeometry(6.5, 19.5, 6.5), stuccoMats.cream);
  bellTower.position.set(7.5, 9.75, 12);
  bellTower.castShadow = true;
  eastGroup.add(bellTower);
  const bellCap = new THREE.Mesh(new THREE.ConeGeometry(4.8, 3.8, 4), terracottaRoof);
  bellCap.rotation.y = Math.PI / 4;
  bellCap.position.set(7.5, 21.4, 12);
  bellCap.castShadow = true;
  eastGroup.add(bellCap);
  // Belfry arched openings
  for (const side of [
    [7.5, 16.8, 8.72, 0],
    [4.22, 16.8, 12, Math.PI / 2],
  ]) {
    const arch = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.8, 0.2), darkGlass);
    arch.position.set(side[0], side[1], side[2]);
    arch.rotation.y = side[3];
    eastGroup.add(arch);
  }

  // =========================================================================
  // 2. NW CORNER BUILDING (North side of Jirón Unión, facing South onto Plaza)
  //    White 2-story building with bright royal-blue base/dado, open blue gates, Juliet balconies
  // =========================================================================
  const nwGroup = makeGridGroup(-13.5, -24.5);
  addSidewalk(nwGroup, 0, 10.2, 22, 2.4, sidewalkMat, yellowCurb);

  // Main white 2-story structure
  const nwBody = new THREE.Mesh(new THREE.BoxGeometry(20, 7.6, 17), stuccoMats.white);
  nwBody.position.set(0, 3.8, 0);
  nwBody.castShadow = true;
  nwBody.receiveShadow = true;
  nwGroup.add(nwBody);

  // Bright royal-blue dado (lower 1.35m wrapping South & East sides, seen in step_8_shot_1.png!)
  const nwDadoS = new THREE.Mesh(new THREE.BoxGeometry(20.14, 1.4, 0.14), trimRoyalBlue);
  nwDadoS.position.set(0, 0.7, 8.53);
  nwGroup.add(nwDadoS);
  const nwDadoE = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.4, 17.14), trimRoyalBlue);
  nwDadoE.position.set(10.03, 0.7, 0);
  nwGroup.add(nwDadoE);
  // Corner blue pilaster
  const nwCornerPil = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 0.45), trimRoyalBlue);
  nwCornerPil.position.set(9.9, 3.8, 8.4);
  nwGroup.add(nwCornerPil);

  // Corrugated calamina roof overhang
  addGabledRoof(nwGroup, 0, 7.6, 0, 21.6, 18.6, 1.8, calaminaRoof, true);

  // 2nd floor Juliet balconies + blue doors (South face toward camera)
  for (const bx of [-6.5, 0, 6.5]) {
    addJulietBalcony(nwGroup, bx, 4.9, 8.55, 0, trimRoyalBlue, darkGlass);
    if (bx !== 6.5) {
      // Blue ground-floor paneled doors
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.7, 0.18), trimRoyalBlue);
      door.position.set(bx, 1.35, 8.52);
      nwGroup.add(door);
    }
  }
  // Open corner shop entrance at bx = +6.5 with open blue metal security gates + dark interior
  const shopOpening = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.75, 0.25), darkGlass);
  shopOpening.position.set(6.5, 1.38, 8.45);
  nwGroup.add(shopOpening);
  for (const gx of [5.15, 7.85]) {
    const gate = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.6, 0.08), trimRoyalBlue);
    gate.position.set(gx, 1.35, 8.65);
    nwGroup.add(gate);
  }
  // Small wooden bench outside shop
  const nwBench = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 0.45), darkWood);
  nwBench.position.set(3.2, 0.24, 9.15);
  nwGroup.add(nwBench);

  // =========================================================================
  // 3. NE CORNER BUILDING (Across CA-109, 3-story white modern + terracotta front roof + water tank)
  // =========================================================================
  const neGroup = makeGridGroup(25, -26.5);
  addSidewalk(neGroup, -1.5, 11.2, 26, 2.4, sidewalkMat, yellowCurb);

  const neBody = new THREE.Mesh(new THREE.BoxGeometry(23, 10.4, 19), stuccoMats.white);
  neBody.position.set(0, 5.2, 0);
  neBody.castShadow = true;
  neBody.receiveShadow = true;
  neGroup.add(neBody);

  // Wide horizontal dark-framed windows on floors 2 & 3 (South & West facades)
  for (const fy of [4.8, 7.9]) {
    for (const wx of [-6.8, 0, 6.8]) {
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(4.8, 1.65, 0.16),
        wx === 0 && fy === 4.8 ? darkWood : windowFrameDark
      );
      win.position.set(wx, fy, 9.52);
      neGroup.add(win);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.35, 0.18), darkGlass);
      pane.position.set(wx, fy, 9.53);
      neGroup.add(pane);
    }
    for (const wz of [-4.5, 3.8]) {
      const winW = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.65, 5.2), windowFrameDark);
      winW.position.set(-11.52, fy, wz);
      neGroup.add(winW);
      const paneW = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.35, 4.8), darkGlass);
      paneW.position.set(-11.53, fy, wz);
      neGroup.add(paneW);
    }
  }
  // Ground floor storefronts
  for (const wx of [-6.5, 0, 6.5]) {
    const shop = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.6, 0.18), darkGlass);
    shop.position.set(wx, 1.3, 9.5);
    neGroup.add(shop);
  }
  // Slanted terracotta tiled front mansard roof (seen in step_8_shot_1.png!)
  const mansard = new THREE.Mesh(new THREE.BoxGeometry(23.8, 1.9, 2.2), terracottaRoof);
  mansard.position.set(0, 10.9, 8.9);
  mansard.rotation.x = 0.45;
  mansard.castShadow = true;
  neGroup.add(mansard);
  const mansardW = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.9, 19.8), terracottaRoof);
  mansardW.position.set(-10.9, 10.9, 0);
  mansardW.rotation.z = 0.45;
  neGroup.add(mansardW);

  // White rooftop water tank ("tanque elevado")
  const waterTank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.8, 1.6, 12),
    new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.5 })
  );
  waterTank.position.set(-6.5, 11.4, 2.5);
  waterTank.castShadow = true;
  neGroup.add(waterTank);

  // North along CA-109 behind NE corner: red-brick 3-story building (seen in step_8_shot_1.png)
  const northBrick = new THREE.Mesh(new THREE.BoxGeometry(16, 10.5, 18), stuccoMats.brick);
  northBrick.position.set(-1.5, 5.25, -24);
  northBrick.castShadow = true;
  neGroup.add(northBrick);

  // =========================================================================
  // 4. REMAINING PLAZA PERIMETER BLOCKS (North along Unión, West along Dos de Mayo, South along Pardo)
  // =========================================================================
  // North side of Jirón Unión continuing West from NW corner (-24 .. -94) — prominent in step_4.png right!
  const northRowSpecs = [
    { x: -31, w: 13.5, h: 7.4, mat: stuccoMats.skyBlue, roof: terracottaRoof, balc: true, dado: trimRoyalBlue },
    { x: -45, w: 14.0, h: 7.8, mat: stuccoMats.cream, roof: terracottaRoof, balc: true, dado: darkWood },
    { x: -58, w: 11.5, h: 6.8, mat: stuccoMats.white, roof: calaminaRoof, balc: false, dado: trimLightBlue },
    { x: -71, w: 14.0, h: 7.6, mat: stuccoMats.paleBlue, roof: terracottaRoof, balc: true, dado: trimRoyalBlue },
    { x: -85, w: 13.5, h: 7.2, mat: stuccoMats.ochre, roof: terracottaRoof, balc: true, dado: darkWood },
  ];
  const northRowGroup = makeGridGroup(0, -25.5);
  addSidewalk(northRowGroup, -58, 9.6, 72, 2.4, sidewalkMat, yellowCurb);
  for (const b of northRowSpecs) {
    addColonialHouse(northRowGroup, b.x, 0, b.w, 16, b.h, Math.PI * 0, b.mat, b.roof, b.dado, darkWood, darkGlass, b.balc, 'S');
  }

  // West side of Plaza (Dos de Mayo, facing East onto Plaza)
  const westRowGroup = makeGridGroup(-105.5, 32);
  addSidewalk(westRowGroup, 9.8, 0, 2.6, 82, sidewalkMat, yellowCurb);
  const westSpecs = [
    { z: -30, w: 15, h: 7.4, mat: stuccoMats.white, roof: terracottaRoof, dado: trimRoyalBlue, balc: true },
    { z: -15, w: 14, h: 7.0, mat: stuccoMats.cream, roof: terracottaRoof, dado: darkWood, balc: true },
    { z: 0, w: 16, h: 8.2, mat: stuccoMats.skyBlue, roof: terracottaRoof, dado: trimRoyalBlue, balc: true },
    { z: 16, w: 15, h: 6.6, mat: stuccoMats.ochre, roof: calaminaRoof, dado: darkWood, balc: false },
    { z: 31, w: 15, h: 7.4, mat: stuccoMats.white, roof: terracottaRoof, dado: trimLightBlue, balc: true },
  ];
  for (const b of westSpecs) {
    addColonialHouse(westRowGroup, 0, b.z, 17, b.w, b.h, 0, b.mat, b.roof, b.dado, darkWood, darkGlass, b.balc, 'E');
  }

  // South side of Plaza (Jirón Pardo, facing North onto Plaza, including the 1-story white/blue house at south end of CA-109!)
  const southRowGroup = makeGridGroup(-43, 98);
  addSidewalk(southRowGroup, 0, -9.8, 110, 2.6, sidewalkMat, yellowCurb);
  const southSpecs = [
    { x: -42, w: 16, h: 7.2, mat: stuccoMats.cream, roof: terracottaRoof, dado: darkWood, balc: true },
    { x: -26, w: 15, h: 7.6, mat: stuccoMats.white, roof: terracottaRoof, dado: trimRoyalBlue, balc: true },
    { x: -10, w: 16, h: 6.8, mat: stuccoMats.paleBlue, roof: terracottaRoof, dado: trimRoyalBlue, balc: false },
    { x: 6, w: 15, h: 7.4, mat: stuccoMats.ochre, roof: terracottaRoof, dado: darkWood, balc: true },
    { x: 22, w: 16, h: 7.0, mat: stuccoMats.white, roof: calaminaRoof, dado: trimLightBlue, balc: false },
    // South end of CA-109 (seen dead-ahead in step_8_shot_3.png!): 1-story white with blue trim & terracotta roof
    { x: 46, w: 22, h: 4.5, mat: stuccoMats.white, roof: terracottaRoof, dado: trimRoyalBlue, balc: false },
  ];
  for (const b of southSpecs) {
    addColonialHouse(southRowGroup, b.x, 0, b.w, 17, b.h, 0, b.mat, b.roof, b.dado, darkWood, darkGlass, b.balc, 'N');
  }

  // East down Jirón Unión (visible in step_8_shot_2.png left side behind the netting)
  const eastUnionGroup = makeGridGroup(48, -1);
  for (let i = 0; i < 4; i++) {
    const ux = i * 14;
    addColonialHouse(
      eastUnionGroup,
      ux,
      0,
      13.2,
      15,
      i % 2 === 0 ? 6.4 : 4.6,
      0,
      i % 2 === 0 ? stuccoMats.cream : stuccoMats.white,
      terracottaRoof,
      darkWood,
      darkWood,
      darkGlass,
      i === 1,
      'N'
    );
  }

  // Suppress unused warning
  void eastRoof;

  scene.add(root);
  return root;
}

function makeWallMat(color, textures) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.88,
    bumpMap: textures.stuccoBump,
    bumpScale: 0.025,
  });
}

function addSidewalk(parent, x, z, w, d, sidewalkMat, curbMat) {
  const walk = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, d), sidewalkMat);
  walk.position.set(x, 0.1, z);
  walk.receiveShadow = true;
  parent.add(walk);
  const curb = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.19, d + 0.08), curbMat);
  curb.position.set(x, 0.095, z);
  parent.add(curb);
  // Top concrete above yellow edge
  const cap = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, 0.03, d - 0.16), sidewalkMat);
  cap.position.set(x, 0.205, z);
  cap.receiveShadow = true;
  parent.add(cap);
}

function addGabledRoof(parent, x, y, z, w, d, ridgeH, mat, ridgeAlongX) {
  const shape = new THREE.Shape();
  if (ridgeAlongX) {
    shape.moveTo(-d * 0.5, 0);
    shape.lineTo(0, ridgeH);
    shape.lineTo(d * 0.5, 0);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
    geo.rotateY(Math.PI / 2);
    geo.translate(x - w * 0.5, y, z);
    scaleRoofUVs(geo);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
  } else {
    shape.moveTo(-w * 0.5, 0);
    shape.lineTo(0, ridgeH);
    shape.lineTo(w * 0.5, 0);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
    geo.translate(x, y, z - d * 0.5);
    scaleRoofUVs(geo);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
  }
}

function scaleRoofUVs(geo) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + pos.getZ(i)) * 0.14, pos.getY(i) * 0.35);
  }
  uv.needsUpdate = true;
}

function addColonialBlueWindow(parent, x, y, z, rotY, blueMat, darkMat, sillMat, ajar) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  // Dark recess
  const recess = new THREE.Mesh(new THREE.BoxGeometry(1.32, 2.35, 0.14), darkMat);
  g.add(recess);

  // Outer blue frame
  const topTransom = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.52, 0.18), blueMat);
  topTransom.position.y = 0.94;
  g.add(topTransom);

  // Left & right shutter leaves
  const leftShutter = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.75, 0.12), blueMat);
  leftShutter.position.set(-0.34, -0.22, 0.05);
  g.add(leftShutter);

  const rightShutter = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.75, 0.12), blueMat);
  if (ajar) {
    rightShutter.position.set(0.55, -0.22, 0.25);
    rightShutter.rotation.y = -0.85;
  } else {
    rightShutter.position.set(0.34, -0.22, 0.05);
  }
  g.add(rightShutter);

  // White projecting corbel sill on 2nd floor windows
  if (y > 4) {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.18, 0.34), sillMat);
    sill.position.set(0, -1.24, 0.14);
    g.add(sill);
  }

  parent.add(g);
}

function addJulietBalcony(parent, x, y, z, rotY, blueMat, darkMat) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.3, 0.14), darkMat);
  g.add(door);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.42, 0.08), blueMat);
  frame.position.z = -0.02;
  g.add(frame);

  // Projecting slab & blue railing
  const slab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 0.55), blueMat);
  slab.position.set(0, -1.16, 0.25);
  g.add(slab);
  const railFront = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.85, 0.07), blueMat);
  railFront.position.set(0, -0.72, 0.5);
  g.add(railFront);

  parent.add(g);
}

function addColonialHouse(parent, x, z, w, d, h, rotY, wallMat, roofMat, dadoMat, woodMat, darkMat, hasBalcony, faceDir) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const ridgeAlongX = faceDir === 'N' || faceDir === 'S';
  addGabledRoof(g, 0, h, 0, w + 1.1, d + 1.1, 1.65, roofMat, ridgeAlongX);

  // Determine facade transform
  const fz = faceDir === 'S' ? d * 0.5 : faceDir === 'N' ? -d * 0.5 : 0;
  const fx = faceDir === 'E' ? w * 0.5 : faceDir === 'W' ? -w * 0.5 : 0;
  const fRot =
    faceDir === 'S' ? 0 : faceDir === 'N' ? Math.PI : faceDir === 'E' ? Math.PI / 2 : -Math.PI / 2;
  const span = ridgeAlongX ? w : d;

  const facade = new THREE.Group();
  facade.position.set(fx, 0, fz);
  facade.rotation.y = fRot;
  g.add(facade);

  // Lower dado stripe
  const dado = new THREE.Mesh(new THREE.BoxGeometry(span + 0.04, 1.15, 0.1), dadoMat);
  dado.position.set(0, 0.58, 0.03);
  facade.add(dado);

  // Ground floor doors/windows
  const cols = Math.max(2, Math.floor(span / 4.2));
  for (let i = 0; i < cols; i++) {
    const ox = -span * 0.34 + (cols > 1 ? (i / (cols - 1)) * span * 0.68 : 0);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.45, 0.12), dadoMat);
    door.position.set(ox, 1.25, 0.04);
    facade.add(door);

    if (h > 5.5) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.85, 0.12), darkMat);
      win.position.set(ox, 4.9, 0.04);
      facade.add(win);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.0, 0.08), woodMat);
      frame.position.set(ox, 4.9, 0.02);
      facade.add(frame);
    }
  }

  // Projecting Andean wooden balcony on 2nd floor
  if (hasBalcony && h > 5.5) {
    const bw = span * 0.62;
    const bFloor = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.16, 1.05), woodMat);
    bFloor.position.set(0, 3.85, 0.52);
    bFloor.castShadow = true;
    facade.add(bFloor);
    const bRail = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.85, 0.09), woodMat);
    bRail.position.set(0, 4.35, 1.0);
    bRail.castShadow = true;
    facade.add(bRail);
  }

  parent.add(g);
}
