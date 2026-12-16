import * as THREE from 'three';
import { GRID_ANGLE_RAD } from '../geo/geoMath.js';
import { INTERSECTIONS } from './trafficConfig.js';

/**
 * Adds Peruvian MTC horizontal road markings (zebra crosswalks, stop lines,
 * directional lane arrows, dashed dividers) and vertical traffic signs
 * ("UNA VÍA", "CRUCE PEATONAL", "VEL. MÁX 30", "PROHIBIDO ESTACIONAR", street plaques)
 * across all 4 corners of the Plaza de Armas.
 */
export function buildTrafficMarkingsAndSigns(scene) {
  const root = new THREE.Group();
  root.name = 'TrafficMarkingsAndSigns';

  const paintWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f3f5,
    roughness: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const paintYellowMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.75,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const roadY = 0.048;

  // Create crisp textures for Peruvian vertical traffic signs & pavement arrows
  const signTex = {
    oneWayRight: makeOneWayTexture(true),
    oneWayLeft: makeOneWayTexture(false),
    pedCrossing: makePedestrianDiamondTexture(),
    speed30: makeSpeedLimitTexture('30'),
    noParking: makeNoParkingTexture(),
    pare: makePareTexture(),
  };
  let streetPlaqueGuideTexture = null;

  const arrowTex = makePavementArrowTexture();
  const arrowMat = new THREE.MeshStandardMaterial({
    map: arrowTex,
    transparent: true,
    roughness: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

  // 1. Zebra Crosswalks + Stop Bars + Vertical Signs at all 4 intersections
  for (const inter of INTERSECTIONS) {
    const ig = new THREE.Group();
    ig.name = `TrafficIntersection_${inter.id}`;
    ig.position.set(inter.x, 0, inter.z);
    ig.rotation.y = inter.rotY;
    root.add(ig);

    // 4 Zebra Crosswalks framing the intersection box
    // North & South legs (spanning E-W road width ~8.6m)
    addZebraCrosswalk(ig, 0, -7.2, 8.2, 2.8, false, roadY, paintWhiteMat);
    addZebraCrosswalk(ig, 0, 7.2, 8.2, 2.8, false, roadY, paintWhiteMat);
    // East & West legs (spanning N-S road width ~8.6m)
    addZebraCrosswalk(ig, 7.2, 0, 8.2, 2.8, true, roadY, paintWhiteMat);
    addZebraCrosswalk(ig, -7.2, 0, 8.2, 2.8, true, roadY, paintWhiteMat);

    // Solid white Stop Line ("Línea de Pare") before each incoming crosswalk
    if (inter.nsIncoming === 'S') {
      addStopLine(ig, 0, 9.7, 8.4, false, roadY, paintWhiteMat);
    } else {
      addStopLine(ig, 0, -9.7, 8.4, false, roadY, paintWhiteMat);
    }

    if (inter.ewIncoming === 'E') {
      addStopLine(ig, 9.7, 0, 8.4, true, roadY, paintWhiteMat);
    } else {
      addStopLine(ig, -9.7, 0, 8.4, true, roadY, paintWhiteMat);
    }

    // Yellow "ZONA RÍGIDA" edge box lines near corner curbs
    for (const [cx, cz] of [[-5.6, -5.6], [5.6, -5.6], [-5.6, 5.6], [5.6, 5.6]]) {
      const cornerMark = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 2.2), paintYellowMat);
      cornerMark.rotation.x = -Math.PI / 2;
      cornerMark.position.set(cx, roadY, cz);
      ig.add(cornerMark);
    }

    if (inter.id === 'NE') {
      addGuideAnchor(ig, 'Guide_Crosswalk', 0, roadY + 0.03, 7.2);
      addGuideAnchor(ig, 'Guide_StopLine', 0, roadY + 0.04, 9.7);
      addGuideAnchor(ig, 'Guide_RigidZone', 5.6, roadY + 0.05, 5.6);
    }

    // Vertical MTC Signage at each corner
    // Pedestrian Crossing Diamond facing approaching drivers on N-S & E-W
    if (inter.nsIncoming === 'S') {
      // Give the NE plaza-side storefront arcade a clear setback; keep the
      // pedestrian warning sign out on the open sidewalk instead of against
      // the blue building facade.
      const pedestrianSignX = inter.id === 'NE' ? 0.5 : 5.8;
      addTrafficSign(ig, pedestrianSignX, 10.6, Math.PI * 0, signTex.pedCrossing, 'diamond', `TrafficSign_pedestrian_${inter.id}`);
      addTrafficSign(ig, -5.8, 10.6, 0, signTex.speed30, 'circle', `TrafficSign_speed_${inter.id}`);
    } else {
      addTrafficSign(ig, -5.8, -10.6, Math.PI, signTex.pedCrossing, 'diamond', `TrafficSign_pedestrian_${inter.id}`);
      addTrafficSign(ig, 5.8, -10.6, Math.PI, signTex.speed30, 'circle', `TrafficSign_speed_${inter.id}`);
    }

    if (inter.ewIncoming === 'E') {
      const facadeClearX = inter.id === 'NE' ? 2.5 : 10.6;
      addTrafficSign(ig, facadeClearX, -5.8, -Math.PI / 2, signTex.pedCrossing, 'diamond', `TrafficSign_pedestrianEW_${inter.id}`);
      addTrafficSign(ig, facadeClearX, 5.8, -Math.PI / 2, signTex.noParking, 'rect', `TrafficSign_noParking_${inter.id}`);
    } else {
      addTrafficSign(ig, -10.6, 5.8, Math.PI / 2, signTex.pedCrossing, 'diamond', `TrafficSign_pedestrianEW_${inter.id}`);
      addTrafficSign(ig, -10.6, -5.8, Math.PI / 2, signTex.noParking, 'rect', `TrafficSign_noParking_${inter.id}`);
    }

    // "UNA VÍA" signs on Plaza corners showing one-way street direction
    if (inter.id === 'NE') {
      addTrafficSign(ig, -5.8, 6.2, Math.PI * 0.25, signTex.oneWayLeft, 'wideRect', 'TrafficSign_oneWayLeft');
      streetPlaqueGuideTexture = addStreetPlaque(ig, -5.8, 6.2, 2.95, 'JR. UNIÓN · CA-109', 'Guide_StreetPlaque').material.map;
    } else if (inter.id === 'NW') {
      addTrafficSign(ig, 5.8, 6.2, -Math.PI * 0.25, signTex.oneWayLeft, 'wideRect', `TrafficSign_oneWayLeft_${inter.id}`);
      addStreetPlaque(ig, 5.8, 6.2, 2.95, 'JR. UNIÓN · DOS DE MAYO');
    } else if (inter.id === 'SW') {
      addTrafficSign(ig, 5.8, -6.2, -Math.PI * 0.75, signTex.oneWayRight, 'wideRect', 'TrafficSign_oneWayRight');
      addStreetPlaque(ig, 5.8, -6.2, 2.95, 'JR. PARDO · DOS DE MAYO');
    } else if (inter.id === 'SE') {
      addTrafficSign(ig, -5.8, -6.2, Math.PI * 0.75, signTex.oneWayRight, 'wideRect', `TrafficSign_oneWayRight_${inter.id}`);
      addStreetPlaque(ig, -5.8, -6.2, 2.95, 'JR. PARDO · CA-109');
    }
  }

  // 2. Pavement Directional Arrows & Dashed Lane Dividers along all 4 Plaza streets
  const gridGroup = new THREE.Group();
  gridGroup.position.set(-42.5, 0, 34.4);
  gridGroup.rotation.y = -GRID_ANGLE_RAD;
  root.add(gridGroup);
  addGuideAnchor(gridGroup, 'Guide_LaneDivider', 0, roadY, -45.2);
  addGuideAnchor(gridGroup, 'Guide_DirectionalArrow', 24, roadY + 0.02, -45.2);

  // Dashed lane dividers along middle of the 4 streets
  addDashedLine(gridGroup, 0, -45.2, 62, 0, roadY, paintWhiteMat); // Unión (North)
  addDashedLine(gridGroup, 0, 44.5, 62, 0, roadY, paintWhiteMat); // Pardo (South)
  addDashedLine(gridGroup, 48.0, 0, 62, Math.PI / 2, roadY, paintWhiteMat); // CA-109 (East)
  addDashedLine(gridGroup, -46.2, 0, 62, Math.PI / 2, roadY, paintWhiteMat); // Dos de Mayo (West)

  // Large white directional arrows showing 1-way flow
  // Jirón Unión (Westbound = rotZ +PI/2)
  for (const ax of [24, -18, 66]) {
    addPavementArrow(gridGroup, ax, -45.2, Math.PI / 2, roadY, arrowMat);
  }
  // Jirón Pardo (Eastbound = rotZ -PI/2)
  for (const ax of [-22, 20, -68]) {
    addPavementArrow(gridGroup, ax, 44.5, -Math.PI / 2, roadY, arrowMat);
  }
  // CA-109 / José Gálvez (Northbound = rotZ 0)
  for (const az of [22, -18, 66]) {
    addPavementArrow(gridGroup, 48.0, az, 0, roadY, arrowMat);
  }
  // Dos de Mayo (Southbound = rotZ PI)
  for (const az of [-22, 18, -66]) {
    addPavementArrow(gridGroup, -46.2, az, Math.PI, roadY, arrowMat);
  }

  scene.add(root);
  const imageData = (texture) => texture.image.toDataURL('image/png');
  root.userData.guideImages = {
    pedestrian: imageData(signTex.pedCrossing),
    speed30: imageData(signTex.speed30),
    noParking: imageData(signTex.noParking),
    oneWayLeft: imageData(signTex.oneWayLeft),
    oneWayRight: imageData(signTex.oneWayRight),
    streetPlaque: streetPlaqueGuideTexture.image.toDataURL('image/png'),
  };
  return root;
}

function addGuideAnchor(parent, name, x, y, z) {
  const anchor = new THREE.Object3D();
  anchor.name = name;
  anchor.position.set(x, y, z);
  parent.add(anchor);
  return anchor;
}

function addZebraCrosswalk(parent, cx, cz, span, depth, verticalBars, y, mat) {
  const barWidth = 0.52;
  const gap = 0.52;
  const step = barWidth + gap;
  const count = Math.floor(span / step);
  const start = -((count - 1) * step) * 0.5;

  for (let i = 0; i < count; i++) {
    const off = start + i * step;
    const bar = new THREE.Mesh(
      new THREE.PlaneGeometry(verticalBars ? depth : barWidth, verticalBars ? barWidth : depth),
      mat
    );
    bar.rotation.x = -Math.PI / 2;
    bar.position.set(verticalBars ? cx : cx + off, y, verticalBars ? cz + off : cz);
    bar.receiveShadow = true;
    parent.add(bar);
  }
}

function addStopLine(parent, cx, cz, span, alongZ, y, mat) {
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(alongZ ? 0.45 : span, alongZ ? span : 0.45),
    mat
  );
  line.rotation.x = -Math.PI / 2;
  line.position.set(cx, y, cz);
  parent.add(line);
}

function addDashedLine(parent, cx, cz, totalLen, rotY, y, mat) {
  const g = new THREE.Group();
  g.position.set(cx, y, cz);
  g.rotation.y = rotY;
  const dashLen = 2.6;
  const gap = 2.6;
  const count = Math.floor(totalLen / (dashLen + gap));
  const start = -((count - 1) * (dashLen + gap)) * 0.5;
  for (let i = 0; i < count; i++) {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(dashLen, 0.14), mat);
    d.rotation.x = -Math.PI / 2;
    d.position.x = start + i * (dashLen + gap);
    g.add(d);
  }
  parent.add(g);
}

function addPavementArrow(parent, x, z, rotY, y, mat) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3.6), mat);
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = rotY;
  m.position.set(x, y, z);
  parent.add(m);
}

function addTrafficSign(parent, x, z, rotY, tex, shapeType, name = '') {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, 0.2, z);
  g.rotation.y = rotY;

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.045, 2.7, 8),
    new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.45, metalness: 0.6 })
  );
  // Mount the pole behind the sign face so it does not split or hide the symbol.
  pole.position.set(0, 1.35, -0.1);
  pole.castShadow = true;
  g.add(pole);

  const plateMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 });
  const backMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.5, metalness: 0.4 });

  let plate;
  if (shapeType === 'diamond') {
    plate = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.58, 0.03), [
      backMat, backMat, backMat, backMat, plateMat, backMat,
    ]);
    plate.rotation.z = Math.PI / 4;
  } else if (shapeType === 'circle') {
    // Keep the printed face in the XY plane so digits remain upright; a
    // rotated cylinder cap turns the texture sideways relative to the road.
    plate = new THREE.Group();
    const backing = new THREE.Mesh(new THREE.CircleGeometry(0.33, 32), backMat);
    backing.position.z = -0.025;
    backing.castShadow = true;
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.32, 32), plateMat);
    face.position.z = 0.012;
    face.castShadow = true;
    plate.add(backing, face);
  } else if (shapeType === 'wideRect') {
    plate = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.32, 0.03), [
      backMat, backMat, backMat, backMat, plateMat, backMat,
    ]);
  } else {
    plate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.72, 0.03), [
      backMat, backMat, backMat, backMat, plateMat, backMat,
    ]);
  }
  plate.position.y = 2.45;
  plate.castShadow = true;
  g.add(plate);
  parent.add(g);
}

function addStreetPlaque(parent, x, z, y, text, name = '') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f3f7a';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 56);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, side: THREE.DoubleSide });
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.24), mat);
  plaque.name = name;
  plaque.position.set(x, y, z);
  parent.add(plaque);
  return plaque;
}

function makeCanvasTex(drawFn, w = 256, h = 256) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  drawFn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeOneWayTexture(pointsRight) {
  return makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, w - 12, h - 12);

    ctx.fillStyle = '#ffffff';
    ctx.save();
    if (!pointsRight) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.beginPath();
    ctx.moveTo(30, h * 0.36);
    ctx.lineTo(w * 0.62, h * 0.36);
    ctx.lineTo(w * 0.62, h * 0.16);
    ctx.lineTo(w - 28, h * 0.5);
    ctx.lineTo(w * 0.62, h * 0.84);
    ctx.lineTo(w * 0.62, h * 0.64);
    ctx.lineTo(30, h * 0.64);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, 256, 104);
}

function makePedestrianDiamondTexture() {
  return makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 12;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // Canvas rotation uses downward-positive Y; positive 45° compensates for
    // the plate's +45° world rotation and keeps the pedestrian upright.
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#111827';
    // Head
    ctx.beginPath();
    ctx.arc(0, -48, 13, 0, Math.PI * 2);
    ctx.fill();
    // Body & striding legs
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#111827';
    ctx.beginPath();
    ctx.moveTo(0, -32);
    ctx.lineTo(0, 12);
    ctx.lineTo(-22, 48);
    ctx.moveTo(0, 12);
    ctx.lineTo(24, 48);
    ctx.moveTo(-22, -16);
    ctx.lineTo(22, -4);
    ctx.stroke();
    // Crosswalk dashes
    ctx.fillRect(-52, 56, 20, 10);
    ctx.fillRect(-10, 56, 20, 10);
    ctx.fillRect(32, 56, 20, 10);
    ctx.restore();
  });
}

function makeSpeedLimitTexture(num) {
  return makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w * 0.42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 104px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(num, w / 2, h / 2 + 4);
  });
}

function makeNoParkingTexture() {
  return makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.42, 74, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 92px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('E', w / 2, h * 0.43);

    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 52, h * 0.42 - 52);
    ctx.lineTo(w / 2 + 52, h * 0.42 + 52);
    ctx.stroke();

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 26px "Segoe UI", sans-serif';
    ctx.fillText('ZONA RÍGIDA', w / 2, h * 0.84);
  }, 256, 320);
}

function makePareTexture() {
  return makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 72px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PARE', w / 2, h / 2);
  });
}

function makePavementArrowTexture() {
  return makeCanvasTex((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(242, 244, 247, 0.92)';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 16);
    ctx.lineTo(w * 0.84, h * 0.34);
    ctx.lineTo(w * 0.62, h * 0.34);
    ctx.lineTo(w * 0.62, h - 18);
    ctx.lineTo(w * 0.38, h - 18);
    ctx.lineTo(w * 0.38, h * 0.34);
    ctx.lineTo(w * 0.16, h * 0.34);
    ctx.closePath();
    ctx.fill();
  }, 128, 256);
}
