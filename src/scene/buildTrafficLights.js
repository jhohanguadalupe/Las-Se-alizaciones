import * as THREE from 'three';
import { INTERSECTIONS } from './trafficConfig.js';

/**
 * Builds bright, high-visibility cantilever mast-arm vehicular traffic lights (Rojo / Ámbar / Verde)
 * and pedestrian WALK/WAIT signals at all 4 corners of the Plaza de Armas,
 * using unlit high-luminance lenses + additive radial glow halo sprites so signals pop clearly
 * in both Street View and Aerial 3D views.
 */
export function buildTrafficLights(scene) {
  const root = new THREE.Group();
  root.name = 'PlazaTrafficLights';

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.42, metalness: 0.65 });
  const yellowAccentMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.55, metalness: 0.35 });
  const controlBoxMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.5, metalness: 0.4 });

  // Soft radial glow sprite texture for bright lens halos
  const glowTex = makeGlowTexture();

  const intersectionLights = INTERSECTIONS.map(() => ({
    nsVeh: [],
    ewVeh: [],
    nsPed: [],
    ewPed: [],
  }));

  INTERSECTIONS.forEach((inter, idx) => {
    const ig = new THREE.Group();
    ig.name = `TrafficLights_${inter.id}`;
    ig.position.set(inter.x, 0, inter.z);
    ig.rotation.y = inter.rotY;
    root.add(ig);

    const store = intersectionLights[idx];

    const nsZ = inter.nsIncoming === 'S' ? -5.8 : 5.8;
    const nsX = inter.nsIncoming === 'S' ? -5.6 : 5.6;
    const nsFaceRot = inter.nsIncoming === 'S' ? 0 : Math.PI;

    const ewX = inter.ewIncoming === 'E' ? -5.8 : 5.8;
    const ewZ = inter.ewIncoming === 'E' ? 5.6 : -5.6;
    const ewFaceRot = inter.ewIncoming === 'E' ? Math.PI / 2 : -Math.PI / 2;

    // 1. N-S Axis Cantilever Mast-Arm + Secondary Pedestal
    const nsRig = buildMastArmSignal({
      x: nsX,
      z: nsZ,
      armDirX: nsX < 0 ? 1 : -1,
      armDirZ: 0,
      headFaceRotY: nsFaceRot,
      poleMat,
      yellowAccentMat,
      housingMat,
      includeControlBox: true,
      controlBoxMat,
      glowTex,
    });
    if (inter.id === 'NE') {
      const vehicleGuide = new THREE.Object3D();
      vehicleGuide.name = 'Guide_VehicleSignal';
      vehicleGuide.position.set(nsX + (nsX < 0 ? 3.6 : -3.6), 5.05, nsZ);
      vehicleGuide.rotation.y = nsFaceRot;
      ig.add(vehicleGuide);
    }
    ig.add(nsRig.group);
    store.nsVeh.push(nsRig.lenses);

    const nsSec = buildPedestalSignal({
      x: -nsX,
      z: nsZ,
      faceRotY: nsFaceRot,
      poleMat,
      housingMat,
      glowTex,
    });
    ig.add(nsSec.group);
    store.nsVeh.push(nsSec.lenses);

    // 2. E-W Axis Cantilever Mast-Arm + Secondary Pedestal
    const ewRig = buildMastArmSignal({
      x: ewX,
      z: ewZ,
      armDirX: 0,
      armDirZ: ewZ < 0 ? 1 : -1,
      headFaceRotY: ewFaceRot,
      poleMat,
      yellowAccentMat,
      housingMat,
      includeControlBox: false,
      controlBoxMat,
      glowTex,
    });
    ig.add(ewRig.group);
    store.ewVeh.push(ewRig.lenses);

    const ewSec = buildPedestalSignal({
      x: ewX,
      z: -ewZ,
      faceRotY: ewFaceRot,
      poleMat,
      housingMat,
      glowTex,
    });
    ig.add(ewSec.group);
    store.ewVeh.push(ewSec.lenses);

    // 3. Pedestrian WALK/WAIT Signals on all 4 corners facing crosswalks
    const pedNS1 = buildPedestrianHead(5.6, 2.65, -5.6, -Math.PI / 2, housingMat, glowTex);
    if (inter.id === 'NE') pedNS1.group.name = 'Guide_PedestrianSignal';
    const pedNS2 = buildPedestrianHead(-5.6, 2.65, 5.6, Math.PI / 2, housingMat, glowTex);
    ig.add(pedNS1.group, pedNS2.group);
    store.nsPed.push(pedNS1.lenses, pedNS2.lenses);

    const pedEW1 = buildPedestrianHead(5.6, 2.65, 5.6, Math.PI, housingMat, glowTex);
    const pedEW2 = buildPedestrianHead(-5.6, 2.65, -5.6, 0, housingMat, glowTex);
    ig.add(pedEW1.group, pedEW2.group);
    store.ewPed.push(pedEW1.lenses, pedEW2.lenses);
  });

  scene.add(root);

  return function updateTrafficLightVisuals(signalCtrl) {
    for (let i = 0; i < INTERSECTIONS.length; i++) {
      const st = signalCtrl.getIntersectionState(i);
      const store = intersectionLights[i];

      for (const l of store.nsVeh) setVehicularState(l, st.nsVeh);
      for (const l of store.ewVeh) setVehicularState(l, st.ewVeh);
      for (const l of store.nsPed) setPedestrianState(l, st.nsPed);
      for (const l of store.ewPed) setPedestrianState(l, st.ewPed);
    }
  };
}

function setVehicularState(lenses, state) {
  const isRed = state === 'red';
  const isYel = state === 'yellow';
  const isGrn = state === 'green';

  lenses.red.mat.color.setHex(isRed ? 0xff3b3b : 0x2c0909);
  lenses.red.glow.visible = isRed;
  lenses.red.beacon.visible = isRed;

  lenses.yellow.mat.color.setHex(isYel ? 0xffcc1a : 0x302204);
  lenses.yellow.glow.visible = isYel;
  lenses.yellow.beacon.visible = isYel;

  lenses.green.mat.color.setHex(isGrn ? 0x22ff7a : 0x062914);
  lenses.green.glow.visible = isGrn;
  lenses.green.beacon.visible = isGrn;
}

function setPedestrianState(lenses, state) {
  const isRed = state === 'red';
  const isGrn = state === 'green';

  lenses.red.mat.color.setHex(isRed ? 0xff3b3b : 0x2a0808);
  lenses.red.glow.visible = isRed;

  lenses.green.mat.color.setHex(isGrn ? 0x24ff80 : 0x062914);
  lenses.green.glow.visible = isGrn;
}

function buildMastArmSignal({
  x,
  z,
  armDirX,
  armDirZ,
  headFaceRotY,
  poleMat,
  yellowAccentMat,
  housingMat,
  includeControlBox,
  controlBoxMat,
  glowTex,
}) {
  const g = new THREE.Group();
  g.position.set(x, 0.2, z);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 5.7, 10), poleMat);
  pole.position.y = 2.85;
  pole.castShadow = true;
  g.add(pole);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.17, 0.65, 10), yellowAccentMat);
  collar.position.y = 1.1;
  g.add(collar);

  if (includeControlBox) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.3), controlBoxMat);
    box.position.set(0, 1.4, -0.25);
    box.castShadow = true;
    g.add(box);
  }

  const armLen = 4.4;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, armLen, 8), poleMat);
  arm.position.set(armDirX * (armLen * 0.5), 5.45, armDirZ * (armLen * 0.5));
  if (armDirX !== 0) arm.rotation.z = Math.PI / 2;
  else arm.rotation.x = Math.PI / 2;
  arm.castShadow = true;
  g.add(arm);

  const headOverhang = buildThreeAspectHead(housingMat, yellowAccentMat, glowTex, 1.08);
  headOverhang.group.position.set(armDirX * 3.6, 5.05, armDirZ * 3.6);
  headOverhang.group.rotation.y = headFaceRotY;
  g.add(headOverhang.group);

  return { group: g, lenses: headOverhang.lenses };
}

function buildPedestalSignal({ x, z, faceRotY, poleMat, housingMat, glowTex }) {
  const g = new THREE.Group();
  g.position.set(x, 0.2, z);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 3.25, 8), poleMat);
  pole.position.y = 1.62;
  pole.castShadow = true;
  g.add(pole);

  const head = buildThreeAspectHead(housingMat, null, glowTex, 0.9);
  head.group.position.set(0, 3.15, 0);
  head.group.rotation.y = faceRotY;
  g.add(head.group);

  return { group: g, lenses: head.lenses };
}

function buildThreeAspectHead(housingMat, borderMat, glowTex, scale = 1) {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  // Backplate with crisp high-visibility trim
  const backplate = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 1.42, 0.05),
    borderMat || housingMat
  );
  backplate.position.z = -0.14;
  g.add(backplate);

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.28, 0.32), housingMat);
  box.castShadow = true;
  g.add(box);

  function makeLens(y, glowHex, darkHex) {
    // Unlit MeshBasicMaterial renders crisp, saturated pure light independent of shadow angle
    const mat = new THREE.MeshBasicMaterial({ color: darkHex, toneMapped: false });
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 14), mat);
    lens.scale.set(1, 1, 0.5);
    lens.position.set(0, y, 0.155);
    g.add(lens);

    // Bright additive radial halo sprite facing camera (visible even from afar!)
    const glowMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: glowHex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const glow = new THREE.Sprite(glowMat);
    glow.scale.set(1.35, 1.35, 1);
    glow.position.set(0, y, 0.25);
    glow.visible = false;
    g.add(glow);

    // Subtle aerial-visible top beacon dot so active signal is clear even from straight overhead
    const beaconMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: glowHex,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const beacon = new THREE.Sprite(beaconMat);
    beacon.scale.set(1.5, 1.5, 1);
    beacon.position.set(0, 0.78, 0);
    beacon.visible = false;
    g.add(beacon);

    // Protective visor
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.165, 0.18, 12, 1, true, -Math.PI * 0.5, Math.PI),
      housingMat
    );
    visor.rotation.x = Math.PI / 2;
    visor.position.set(0, y + 0.01, 0.23);
    g.add(visor);

    return { mat, glow, beacon };
  }

  const red = makeLens(0.39, 0xff3b3b, 0x2c0909);
  const yellow = makeLens(0, 0xffcc1a, 0x302204);
  const green = makeLens(-0.39, 0x22ff7a, 0x062914);

  return { group: g, lenses: { red, yellow, green } };
}

function buildPedestrianHead(x, y, z, rotY, housingMat, glowTex) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  // Pedestrian signal mast reaches the sidewalk and supports the housing.
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3c454e, roughness: 0.5, metalness: 0.58 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 2.35, 10), poleMat);
  pole.position.y = -1.49;
  pole.castShadow = true;
  pole.receiveShadow = true;
  g.add(pole);

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.68, 0.24), housingMat);
  box.castShadow = true;
  g.add(box);

  const redMat = new THREE.MeshBasicMaterial({ color: 0x2a0808, toneMapped: false });
  const greenMat = new THREE.MeshBasicMaterial({ color: 0x062914, toneMapped: false });

  const top = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), redMat);
  top.position.set(0, 0.15, 0.125);
  g.add(top);

  const bot = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), greenMat);
  bot.position.set(0, -0.15, 0.125);
  g.add(bot);

  const redGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xff3b3b,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  redGlow.scale.set(0.95, 0.95, 1);
  redGlow.position.set(0, 0.15, 0.18);
  g.add(redGlow);

  const greenGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0x24ff80,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  greenGlow.scale.set(0.95, 0.95, 1);
  greenGlow.position.set(0, -0.15, 0.18);
  g.add(greenGlow);

  return {
    group: g,
    lenses: {
      red: { mat: redMat, glow: redGlow },
      green: { mat: greenMat, glow: greenGlow },
    },
  };
}

function makeGlowTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.22, 'rgba(255, 255, 255, 0.78)');
  g.addColorStop(0.55, 'rgba(255, 255, 255, 0.24)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
