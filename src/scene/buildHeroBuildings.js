import * as THREE from 'three';
import { GRID_ANGLE_RAD } from '../geo/geoMath.js';

/**
 * Builds the detailed hero architecture surrounding the Plaza de Armas de Celendín
 * and the 345 Jirón Unión / CA-109 intersection, matching Street View (abr 2026).
 */
export function buildHeroBuildings(scene, textures) {
  const root = new THREE.Group();
  root.name = 'HeroArchitecture';
  root.userData.guideImages = {};
  let constructionUpdate = () => {};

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

  // The blue ground-floor facade stays unobstructed, matching the reference photo.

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
  addSidewalk(neGroup, 0, 11.2, 36, 2.4, sidewalkMat, yellowCurb);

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
  // Leave the marked corner lot open for the school's frontage and return sidewalk.
  addSidewalk(northRowGroup, -48, 9.6, 60, 2.4, sidewalkMat, yellowCurb);
  for (const b of northRowSpecs) {
    // This last house is the green marked lot; the school replaces it and the adjacent frontage.
    if (b.x === -85) continue;
    addColonialHouse(northRowGroup, b.x, 0, b.w, 16, b.h, Math.PI * 0, b.mat, b.roof, b.dado, darkWood, darkGlass, b.balc, 'S');
  }
  const schoolSiteGroup = new THREE.Group();
  schoolSiteGroup.name = 'SchoolCornerSite';
  // Pull the long footprint back so its street edge aligns with the neighboring houses.
  schoolSiteGroup.position.set(-103, 0, -23);
  // Match the orientation of the houses across the street at the marked corner.
  schoolSiteGroup.rotation.y = 0;
  addSidewalk(schoolSiteGroup, 10.8, 0, 2.4, 34, sidewalkMat, yellowCurb);
  northRowGroup.add(schoolSiteGroup);
  buildSchoolBuilding(schoolSiteGroup, 0, terracottaRoof, darkGlass);
  const schoolFrontSign = addSchoolRoadSign(schoolSiteGroup, -14.5, 'SchoolZoneSign');
  addSchoolRoadSign(schoolSiteGroup, 14.5, 'SchoolZoneSignOppositeCorner');
  const schoolCrossingSign = addSchoolCrossingSign(schoolSiteGroup, 13.5, 0);
  root.userData.guideImages.schoolCrossing = schoolCrossingSign.userData.guideImage;
  root.userData.guideImages.schoolPare = schoolCrossingSign.userData.pareImage;
  const schoolSignFace = schoolFrontSign.getObjectByName('SchoolZoneSignFace');
  root.userData.guideImages.schoolZone = schoolSignFace.material.map.image.toDataURL('image/png');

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
  // Keep the separate construction house on the blue facade west of the plaza.
  constructionUpdate = addConstructionSite(westRowGroup, 8.2, 0);
  const constructionSite = root.getObjectByName('PlazaSchoolConstructionSite');
  Object.assign(root.userData.guideImages, constructionSite.userData.guideImages);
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
  root.userData.update = constructionUpdate;
  return root;
}

function buildSchoolBuilding(parent, centerZ, roofMat, darkGlass) {
  const school = new THREE.Group();
  school.name = 'SchoolOnOpenPlazaCorner';
  school.position.z = centerZ;
  parent.add(school);

  const cream = new THREE.MeshStandardMaterial({ color: 0xf0eee5, roughness: 0.88 });
  const schoolRed = new THREE.MeshStandardMaterial({ color: 0xa94236, roughness: 0.82 });
  const trimRed = new THREE.MeshStandardMaterial({ color: 0x8f302b, roughness: 0.78 });
  const foundation = new THREE.MeshStandardMaterial({ color: 0x777d7b, roughness: 0.92 });

  const length = 32;
  const originalDepth = 17;
  const backExtension = 16;
  const depth = originalDepth + backExtension;
  const bodyCenterX = -backExtension / 2;
  const height = 7.4;
  const frontX = bodyCenterX + depth / 2 + 0.08;
  const body = new THREE.Mesh(new THREE.BoxGeometry(depth, height, length), cream);
  body.position.set(bodyCenterX, height / 2, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  school.add(body);
  addSchoolEntranceGate(school, bodyCenterX, length / 2, depth);
  // Extend only the rear side; keep the entrance facade at its existing frontage.
  addGabledRoof(school, bodyCenterX, height, 0, depth + 1, length + 1.1, 2.0, roofMat, false);

  // Long cream facade with the red structural rhythm shown in the reference.
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, length), foundation);
  plinth.position.set(frontX, 0.32, 0);
  school.add(plinth);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, length + 0.15), schoolRed);
  belt.position.set(frontX, height - 0.38, 0);
  school.add(belt);
  for (let z = -16.5; z <= 16.5; z += 3.3) {
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.26, height - 0.62, 0.34), schoolRed);
    pilaster.position.set(frontX + 0.03, (height + 0.58) / 2, z);
    pilaster.castShadow = true;
    school.add(pilaster);
  }

  const bayCenters = [];
  for (let z = -14; z <= 14; z += 3.5) bayCenters.push(z);
  bayCenters.forEach((z) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.2, 2.05), trimRed);
    frame.position.set(frontX + 0.1, 2.65, z);
    school.add(frame);
    const window = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.78, 1.62), darkGlass);
    window.position.set(frontX + 0.23, 2.65, z);
    school.add(window);
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.27, 1.8, 0.09), cream);
    mullion.position.set(frontX + 0.36, 2.65, z);
    school.add(mullion);
  });

  // School name plaque above the entrance, facing the plaza street.
  const plaque = new THREE.Group();
  plaque.position.set(frontX + 0.2, 6.55, 0);
  plaque.rotation.y = Math.PI / 2;
  const plaqueBack = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.88, 0.14), schoolRed);
  plaque.add(plaqueBack);
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 180;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f4efe4';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#8f302b';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 888, 168);
  ctx.fillStyle = '#8f302b';
  ctx.textAlign = 'center';
  ctx.font = 'bold 54px Segoe UI, sans-serif';
  ctx.fillText('INSTITUCIÓN EDUCATIVA', 450, 112, 840);
  const plaqueTexture = new THREE.CanvasTexture(canvas);
  plaqueTexture.colorSpace = THREE.SRGBColorSpace;
  const plaqueFace = new THREE.Mesh(
    new THREE.PlaneGeometry(6.15, 0.72),
    new THREE.MeshStandardMaterial({ map: plaqueTexture, roughness: 0.78 })
  );
  plaqueFace.position.z = 0.09;
  plaque.add(plaqueFace);
  school.add(plaque);

  return school;
}

function addSchoolRoadSign(parent, z, name = 'SchoolZoneSign') {
  const sign = new THREE.Group();
  sign.name = name;
  // On the street-facing sidewalk at the leading corner of the school frontage.
  sign.position.set(10.45, 0, z);
  sign.rotation.y = Math.PI / 2;
  const postMat = new THREE.MeshStandardMaterial({ color: 0x81502b, roughness: 0.86 });
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.85, 0.18), postMat);
  post.position.y = 0.92;
  sign.add(post);
  const boardTextureCanvas = document.createElement('canvas');
  boardTextureCanvas.width = 900;
  boardTextureCanvas.height = 1000;
  const ctx = boardTextureCanvas.getContext('2d');
  ctx.fillStyle = '#101010';
  ctx.beginPath();
  ctx.moveTo(450, 12); ctx.lineTo(872, 210); ctx.lineTo(872, 966);
  ctx.lineTo(28, 966); ctx.lineTo(28, 210); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffdf00';
  ctx.beginPath();
  ctx.moveTo(450, 35); ctx.lineTo(850, 225); ctx.lineTo(850, 942);
  ctx.lineTo(50, 942); ctx.lineTo(50, 225); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#101010';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(450, 60); ctx.lineTo(824, 238); ctx.lineTo(824, 916);
  ctx.lineTo(76, 916); ctx.lineTo(76, 238); ctx.closePath(); ctx.stroke();

  // Crossing stripes and two clear child pictograms, inspired by the user's sign.
  ctx.fillStyle = '#fffdf2';
  for (let i = 0; i < 6; i++) ctx.fillRect(118 + i * 116, 558, 72, 22);
  const drawChild = (x, shirt, skirt = false) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#171717'; ctx.lineWidth = 18;
    ctx.fillStyle = '#9a552e'; ctx.beginPath(); ctx.arc(x, 300, 72, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f2b98d'; ctx.beginPath(); ctx.arc(x, 321, 55, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#171717'; ctx.beginPath(); ctx.arc(x - 20, 317, 7, 0, Math.PI * 2); ctx.arc(x + 20, 317, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x, 340, 16, 0.1, Math.PI - 0.1); ctx.stroke();
    ctx.fillStyle = shirt; ctx.beginPath(); ctx.roundRect(x - 55, 386, 110, 115, 22); ctx.fill(); ctx.stroke();
    // Backpack straps
    ctx.strokeStyle = '#254d9f'; ctx.lineWidth = 20; ctx.beginPath(); ctx.moveTo(x - 48, 402); ctx.lineTo(x - 35, 485); ctx.stroke();
    if (skirt) {
      ctx.fillStyle = '#174c9d'; ctx.beginPath(); ctx.moveTo(x - 48, 500); ctx.lineTo(x + 48, 500); ctx.lineTo(x + 70, 557); ctx.lineTo(x - 70, 557); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = '#174c9d'; ctx.fillRect(x - 48, 500, 42, 57); ctx.fillRect(x + 6, 500, 42, 57);
    }
    ctx.strokeStyle = '#171717'; ctx.lineWidth = 21; ctx.beginPath();
    ctx.moveTo(x - 23, 554); ctx.lineTo(x - 37, 594); ctx.lineTo(x - 60, 594);
    ctx.moveTo(x + 24, 554); ctx.lineTo(x + 38, 594); ctx.lineTo(x + 61, 594); ctx.stroke();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(x - 67, 597, 30, 13, 0, 0, Math.PI * 2); ctx.ellipse(x + 68, 597, 30, 13, 0, 0, Math.PI * 2); ctx.fill();
  };
  drawChild(330, '#f7f3e8');
  drawChild(570, '#f7f3e8', true);
  ctx.fillStyle = '#101010';
  ctx.textAlign = 'center';
  ctx.font = '900 100px Segoe UI, Arial, sans-serif';
  ctx.fillText('ZONA', 450, 704);
  ctx.font = '900 92px Segoe UI, Arial, sans-serif';
  ctx.fillText('ESCOLAR', 450, 817);
  const texture = new THREE.CanvasTexture(boardTextureCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(3.05, 3.38),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.68, emissive: 0x252000 })
  );
  board.name = 'SchoolZoneSignFace';
  board.position.set(0, 3.52, 0);
  sign.add(board);
  const backplate = new THREE.Mesh(new THREE.BoxGeometry(3.1, 3.43, 0.1), postMat);
  backplate.position.set(0, 3.52, -0.055);
  sign.add(backplate);
  parent.add(sign);
  return sign;
}

function addSchoolEntranceGate(parent, sideWallCenterX, sideWallZ, sideWallLength) {
  const gate = new THREE.Group();
  gate.name = 'SchoolMainEntranceGate';
  // Face outward from whichever short end wall holds the entrance.
  const side = Math.sign(sideWallZ) || 1;
  gate.position.set(sideWallCenterX, 0, sideWallZ + side * 0.16);
  gate.rotation.y = side * Math.PI / 2;

  const trim = new THREE.MeshStandardMaterial({ color: 0x8f302b, roughness: 0.78 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x32383d, roughness: 0.55, metalness: 0.48 });
  const recess = new THREE.MeshStandardMaterial({ color: 0x111519, roughness: 0.94 });
  const concrete = new THREE.MeshStandardMaterial({ color: 0x888b88, roughness: 0.9 });
  const openingWidth = Math.min(5.8, sideWallLength * 0.22);
  const openingHeight = 3.35;

  // Dark inset and red masonry frame make the gate read as a real opening in
  // the previously blank wall, rather than a gate panel pasted onto it.
  const inset = new THREE.Mesh(new THREE.BoxGeometry(0.08, openingHeight, openingWidth), recess);
  inset.position.set(0.1, openingHeight / 2 + 0.12, 0);
  gate.add(inset);
  const jambs = [-1, 1].map((side) => {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.22, openingHeight + 0.4, 0.24), trim);
    jamb.position.set(-0.055, (openingHeight + 0.4) / 2 + 0.12, side * (openingWidth / 2 + 0.12));
    jamb.castShadow = true;
    gate.add(jamb);
    return jamb;
  });
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, openingWidth + 0.48), trim);
  lintel.position.set(-0.055, openingHeight + 0.37, 0);
  lintel.castShadow = true;
  gate.add(lintel);

  const plaqueCanvas = document.createElement('canvas');
  plaqueCanvas.width = 900;
  plaqueCanvas.height = 180;
  const plaqueCtx = plaqueCanvas.getContext('2d');
  plaqueCtx.fillStyle = '#f4efe4';
  plaqueCtx.fillRect(0, 0, plaqueCanvas.width, plaqueCanvas.height);
  plaqueCtx.strokeStyle = '#8f302b';
  plaqueCtx.lineWidth = 12;
  plaqueCtx.strokeRect(6, 6, 888, 168);
  plaqueCtx.fillStyle = '#6f2925';
  plaqueCtx.font = 'bold 55px Segoe UI, Arial, sans-serif';
  plaqueCtx.textAlign = 'center';
  plaqueCtx.textBaseline = 'middle';
  plaqueCtx.fillText('INSTITUCIÓN EDUCATIVA', 450, 92, 820);
  const plaqueTexture = new THREE.CanvasTexture(plaqueCanvas);
  plaqueTexture.colorSpace = THREE.SRGBColorSpace;
  const plaqueBack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.0, openingWidth + 0.45), trim);
  plaqueBack.position.set(-0.055, 4.62, 0);
  gate.add(plaqueBack);
  const plaqueFace = new THREE.Mesh(
    new THREE.PlaneGeometry(openingWidth + 0.25, 0.82),
    new THREE.MeshStandardMaterial({ map: plaqueTexture, roughness: 0.78, side: THREE.DoubleSide })
  );
  plaqueFace.rotation.y = -Math.PI / 2;
  plaqueFace.position.set(-0.16, 4.62, 0);
  gate.add(plaqueFace);

  for (const side of [-1, 1]) {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.11, openingHeight - 0.22, openingWidth / 2 - 0.12), metal);
    leaf.position.set(-0.105, openingHeight / 2 + 0.12, side * (openingWidth / 4));
    leaf.castShadow = true;
    gate.add(leaf);
    for (let i = 0; i <= 6; i++) {
      const z = side * (0.12 + i * ((openingWidth / 2 - 0.24) / 6));
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.075, openingHeight - 0.34, 0.055), metal);
      bar.position.set(-0.19, openingHeight / 2 + 0.12, z);
      bar.castShadow = true;
      gate.add(bar);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, openingWidth / 2 - 0.2), metal);
    rail.position.set(-0.19, openingHeight / 2 + 0.12, side * (openingWidth / 4));
    gate.add(rail);
  }
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.4, 0.07), trim);
  handle.position.set(-0.22, 1.45, 0);
  gate.add(handle);

  const landing = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.16, openingWidth + 0.85), concrete);
  landing.position.set(-0.78, 0.08, 0);
  landing.receiveShadow = true;
  gate.add(landing);
  parent.add(gate);
}

function addSchoolCrossingSign(parent, x, z) {
  const sign = new THREE.Group();
  sign.name = 'Guide_SchoolCrossingIE';
  // At the midpoint of the school's frontage, just inside the road beside the curb.
  sign.position.set(x, 0, z);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x17191b, roughness: 0.72, metalness: 0.18 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf3f3ef, roughness: 0.78 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 6.0, 10), poleMat);
  pole.position.set(0, 2.98, -0.12);
  pole.castShadow = true;
  sign.add(pole);
  for (const y of [0.48, 1.14]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.36, 10), whiteMat);
    band.position.set(0, y, -0.12);
    band.castShadow = true;
    sign.add(band);
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.moveTo(256, 10); ctx.lineTo(502, 256); ctx.lineTo(256, 502); ctx.lineTo(10, 256);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f6f5ef';
  ctx.beginPath();
  ctx.moveTo(256, 31); ctx.lineTo(481, 256); ctx.lineTo(256, 481); ctx.lineTo(31, 256);
  ctx.closePath(); ctx.fill();
  const limb = (points, width = 19) => {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.strokeStyle = '#111'; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
  };
  // Child on the left, adult on the right, holding hands as in the reference sign.
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(178, 197, 25, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(315, 137, 32, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(153, 238); ctx.lineTo(195, 235); ctx.lineTo(218, 294); ctx.lineTo(195, 312); ctx.lineTo(150, 287); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(284, 185); ctx.lineTo(350, 194); ctx.lineTo(365, 285); ctx.lineTo(337, 303); ctx.lineTo(282, 273); ctx.closePath(); ctx.fill();
  limb([[162, 250], [126, 282], [108, 310]], 17);
  limb([[194, 250], [230, 269], [271, 246]], 17);
  limb([[289, 211], [256, 235], [229, 260]], 20);
  limb([[348, 211], [390, 236], [414, 222]], 20);
  limb([[164, 293], [155, 345], [127, 381]], 18);
  limb([[188, 299], [212, 343], [229, 374]], 18);
  limb([[302, 283], [285, 347], [265, 393]], 23);
  limb([[340, 289], [370, 342], [401, 379]], 23);
  // Small shoulder bag on the adult silhouette.
  ctx.strokeStyle = '#111'; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(345, 201); ctx.lineTo(386, 250); ctx.stroke();
  ctx.fillStyle = '#111'; ctx.fillRect(365, 244, 43, 46);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  sign.userData.guideImage = canvas.toDataURL('image/png');
  const backing = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 0.09), poleMat);
  backing.position.set(0, 3.55, -0.055);
  backing.castShadow = true;
  sign.add(backing);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(1.62, 1.62),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.62, side: THREE.DoubleSide, emissive: 0x101010 })
  );
  face.position.set(0, 3.55, 0.0);
  face.castShadow = true;
  sign.add(face);

  const pareCanvas = document.createElement('canvas');
  pareCanvas.width = 512;
  pareCanvas.height = 512;
  const pareCtx = pareCanvas.getContext('2d');
  const drawOctagon = (ctx, inset) => {
    const cut = 122;
    const min = inset;
    const max = 512 - inset;
    ctx.beginPath();
    ctx.moveTo(min + cut, min); ctx.lineTo(max - cut, min); ctx.lineTo(max, min + cut);
    ctx.lineTo(max, max - cut); ctx.lineTo(max - cut, max); ctx.lineTo(min + cut, max);
    ctx.lineTo(min, max - cut); ctx.lineTo(min, min + cut); ctx.closePath();
  };
  pareCtx.fillStyle = '#fff'; drawOctagon(pareCtx, 8); pareCtx.fill();
  pareCtx.fillStyle = '#d8272f'; drawOctagon(pareCtx, 28); pareCtx.fill();
  pareCtx.strokeStyle = '#fff'; pareCtx.lineWidth = 12; drawOctagon(pareCtx, 42); pareCtx.stroke();
  pareCtx.fillStyle = '#fff';
  pareCtx.font = '900 112px Segoe UI, Arial, sans-serif';
  pareCtx.textAlign = 'center'; pareCtx.textBaseline = 'middle';
  pareCtx.fillText('PARE', 256, 260);
  const pareTexture = new THREE.CanvasTexture(pareCanvas);
  pareTexture.colorSpace = THREE.SRGBColorSpace;
  sign.userData.pareImage = pareCanvas.toDataURL('image/png');
  const octagonShape = new THREE.Shape();
  const s = 0.76;
  const cut = 0.34;
  octagonShape.moveTo(-s + cut, -s); octagonShape.lineTo(s - cut, -s);
  octagonShape.lineTo(s, -s + cut); octagonShape.lineTo(s, s - cut);
  octagonShape.lineTo(s - cut, s); octagonShape.lineTo(-s + cut, s);
  octagonShape.lineTo(-s, s - cut); octagonShape.lineTo(-s, -s + cut); octagonShape.closePath();
  const pareBacking = new THREE.Mesh(new THREE.ShapeGeometry(octagonShape), whiteMat);
  pareBacking.position.set(0, 5.48, -0.08);
  pareBacking.castShadow = true;
  sign.add(pareBacking);
  const pareFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 1.55),
    new THREE.MeshBasicMaterial({ map: pareTexture, transparent: true, side: THREE.DoubleSide, toneMapped: false })
  );
  pareFace.position.set(0, 5.48, -0.035);
  pareFace.castShadow = true;
  sign.add(pareFace);
  const pareGuide = new THREE.Object3D();
  pareGuide.name = 'Guide_SchoolPareIE';
  pareGuide.position.set(x, 5.48, z);
  parent.add(pareGuide);
  parent.add(sign);
  return sign;
}

function addConstructionSite(parent, houseHeight, centerZ = 0) {
  const site = new THREE.Group();
  site.name = 'PlazaSchoolConstructionSite';
  site.userData.guideImages = {};
  site.position.z = centerZ;
  parent.add(site);

  const steel = new THREE.MeshStandardMaterial({ color: 0x59636b, roughness: 0.58, metalness: 0.55 });
  const brick = new THREE.MeshStandardMaterial({ color: 0xa9513c, roughness: 0.94 });
  const mortar = new THREE.MeshStandardMaterial({ color: 0xd8cbb8, roughness: 1 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x916439, roughness: 0.9 });

  // Exposed brick and rebar on one section of the blue house show active work.
  const unfinished = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.35, 5.1), brick);
  unfinished.position.set(8.62, Math.min(houseHeight - 1.4, 5.25), -4.75);
  unfinished.castShadow = true;
  unfinished.receiveShadow = true;
  site.add(unfinished);
  for (let row = 0; row < 5; row++) {
    const y = unfinished.position.y - 0.96 + row * 0.46;
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.035, 5.12), mortar);
    seam.position.set(8.71, y, -4.75);
    site.add(seam);
    for (let col = 0; col < 5; col++) {
      const joint = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.035), mortar);
      joint.position.set(8.72, y + 0.21, -6.7 + col * 1.02 + (row % 2) * 0.48);
      if (joint.position.z < -2.05) site.add(joint);
    }
  }
  const rebarMat = new THREE.MeshStandardMaterial({ color: 0x575b5e, roughness: 0.45, metalness: 0.75 });
  for (let z = -6.65; z <= -2.7; z += 0.8) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.85, 7), rebarMat);
    rod.position.set(8.63, unfinished.position.y + 1.6, z);
    site.add(rod);
  }

  // A scaffold hugs the facade and stays on the existing sidewalk.
  const scaffoldXs = [8.96, 10.02];
  const scaffoldZs = [-7.3, -3.65, 0, 3.65, 7.3];
  for (const x of scaffoldXs) {
    for (const z of scaffoldZs) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, houseHeight + 0.35, 8), steel);
      post.position.set(x, (houseHeight + 0.35) / 2, z);
      post.castShadow = true;
      site.add(post);
    }
    for (const y of [1.5, 3.55, 5.65, 7.65]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 14.6, 8), steel);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(x, y, 0);
      site.add(rail);
    }
  }
  for (let i = 0; i < scaffoldZs.length - 1; i++) {
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 4.15, 7), steel);
    brace.position.set(9.48, 1.95, scaffoldZs[i] + 1.8);
    brace.rotation.set(Math.PI / 2, 0, 0.62);
    site.add(brace);
  }
  const platform = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.13, 7.0), wood);
  platform.position.set(9.48, 3.58, 0);
  platform.castShadow = true;
  site.add(platform);
  const guardRail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.9, 7.0), steel);
  guardRail.position.set(10.02, 4.08, 0);
  site.add(guardRail);

  // Stack of masonry blocks and spare boards near the wall.
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4 - (row === 2 ? 1 : 0); col++) {
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.2), brick);
      block.position.set(9.0 + row * 0.05, 0.32 + row * 0.21, 4.25 + col * 0.23);
      block.castShadow = true;
      site.add(block);
    }
  }
  const boards = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 1.8), wood);
  boards.position.set(9.75, 0.32, -4.8);
  site.add(boards);

  const workers = [
    makeConstructionWorker(9.48, -2.55, 0),
    makeConstructionWorker(9.55, 2.35, 1),
  ];
  for (const worker of workers) {
    worker.group.rotation.y = -Math.PI / 2;
    worker.group.position.y = 0.22;
    site.add(worker.group);
  }

  // Two sturdy A-frame work-zone boards face toward the plaza street.
  const makeSignTexture = (title, line1, line2) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffd42a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#171717';
    ctx.lineWidth = 24;
    ctx.strokeRect(12, 12, 1000, 616);
    ctx.fillStyle = '#141414';
    ctx.textAlign = 'center';
    ctx.font = '900 82px Segoe UI, sans-serif';
    ctx.fillText(title, 512, 120, 940);
    ctx.font = '800 54px Segoe UI, sans-serif';
    ctx.fillText(line1, 512, 200, 940);
    ctx.fillText(line2, 512, 266, 940);
    ctx.beginPath();
    ctx.moveTo(512, 338);
    ctx.lineTo(614, 535);
    ctx.lineTo(410, 535);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd42a';
    ctx.font = '900 112px Segoe UI, sans-serif';
    ctx.fillText('!', 512, 516);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  };
  const signSpecs = [
    { z: -11.2, title: 'INICIO DE OBRA', line1: 'TRABAJOS EN', line2: 'CONSTRUCCIÓN' },
    { z: 11.2, title: 'PRECAUCIÓN', line1: 'ENTRADA Y SALIDA', line2: 'DE EQUIPO' },
  ];
  for (const spec of signSpecs) {
    const sign = new THREE.Group();
    sign.name = spec.title === 'INICIO DE OBRA' ? 'Guide_ConstructionStart' : 'Guide_ConstructionCaution';
    sign.position.set(10.0, 1.8, spec.z);
    sign.rotation.y = Math.PI / 2;
    const signTexture = makeSignTexture(spec.title, spec.line1, spec.line2);
    site.userData.guideImages[spec.title === 'INICIO DE OBRA' ? 'constructionStart' : 'constructionCaution'] = signTexture.image.toDataURL('image/png');
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(3.0, 1.875),
      new THREE.MeshStandardMaterial({ map: signTexture, roughness: 0.78 })
    );
    face.castShadow = true;
    sign.add(face);
    // Slim A-frame legs support the panel without covering its message.
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.7, 8), steel);
      post.position.set(side * 1.22, -0.9, 0);
      post.rotation.z = side * 0.12;
      post.castShadow = true;
      sign.add(post);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.16), steel);
      foot.position.set(side * 1.22, -1.68, 0);
      sign.add(foot);
    }
    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.5, 8), steel);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.set(0, -0.9, 0);
    sign.add(crossbar);
    site.add(sign);
  }

  const dark = new THREE.MeshStandardMaterial({ color: 0x343b43, roughness: 0.76 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xff941a, roughness: 0.65 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf5f7f8, roughness: 0.72 });
  for (const z of [-7.7, -5.9, 5.9, 7.7]) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.29, 0.1, 8), dark);
    base.position.set(10.45, 0.26, z);
    site.add(base);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.2, 0.58, 8), orange);
    cone.position.set(10.45, 0.59, z);
    cone.castShadow = true;
    site.add(cone);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.11, 8), white);
    stripe.position.set(10.45, 0.61, z);
    site.add(stripe);
  }

  return (dt) => {
    for (const worker of workers) {
      worker.phase += dt * worker.speed;
      worker.rightArm.rotation.x = worker.rightBase + Math.sin(worker.phase) * 0.48;
      worker.rightElbow.rotation.x = -0.55 + Math.max(0, Math.sin(worker.phase)) * 0.35;
      worker.leftArm.rotation.x = worker.leftBase + Math.sin(worker.phase + 1.4) * 0.12;
      worker.group.position.y = 0.22 + Math.abs(Math.sin(worker.phase * 2)) * 0.035;
    }
  };
}

function makeConstructionWorker(x, z, workerIndex) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.scale.setScalar(0.82);
  const vest = new THREE.MeshStandardMaterial({ color: 0xff8d1a, roughness: 0.8 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xb9805f, roughness: 0.83 });
  const trousers = new THREE.MeshStandardMaterial({ color: 0x263747, roughness: 0.9 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: workerIndex ? 0xffdf32 : 0xffca28, roughness: 0.42 });
  const reflective = new THREE.MeshStandardMaterial({ color: 0xf5fafb, emissive: 0x65777d, emissiveIntensity: 0.18 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.9 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.27), vest);
  torso.position.y = 1.15;
  torso.castShadow = true;
  group.add(torso);
  for (const side of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.58, 0.285), reflective);
    stripe.position.set(side * 0.11, 1.15, 0);
    group.add(stripe);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.58, 0.18), trousers);
    leg.position.set(side * 0.12, 0.55, 0);
    leg.castShadow = true;
    group.add(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.27), bootMat);
    boot.position.set(side * 0.12, 0.13, 0.06);
    group.add(boot);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), skin);
  head.position.y = 1.68;
  head.castShadow = true;
  group.add(head);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 7, 0, Math.PI * 2, 0, Math.PI / 2), helmetMat);
  helmet.position.y = 1.77;
  helmet.scale.y = 0.68;
  group.add(helmet);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.045, 12), helmetMat);
  brim.position.y = 1.74;
  group.add(brim);

  const makeArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.28, 1.39, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.4, 8), vest);
    upper.position.y = -0.2;
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.4;
    shoulder.add(elbow);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.05, 0.32, 8), vest);
    lower.position.y = -0.16;
    elbow.add(lower);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), skin);
    hand.position.y = -0.34;
    elbow.add(hand);
    group.add(shoulder);
    return { shoulder, elbow };
  };
  const left = makeArm(-1);
  const right = makeArm(1);
  if (workerIndex === 0) {
    const tool = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.035), new THREE.MeshStandardMaterial({ color: 0x9aa3a8, metalness: 0.55, roughness: 0.45 }));
    tool.position.set(0, -0.4, 0.06);
    right.elbow.add(tool);
  } else {
    const carriedBrick = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.2), new THREE.MeshStandardMaterial({ color: 0xa9513c, roughness: 0.94 }));
    carriedBrick.position.set(0, -0.4, 0.06);
    left.elbow.add(carriedBrick);
  }
  return {
    group,
    rightArm: right.shoulder,
    rightElbow: right.elbow,
    leftArm: left.shoulder,
    phase: workerIndex * 1.7,
    speed: workerIndex ? 3.2 : 4.1,
    rightBase: workerIndex ? -0.42 : -0.74,
    leftBase: workerIndex ? -0.54 : -0.24,
  };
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
