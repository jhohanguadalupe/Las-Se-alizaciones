import * as THREE from 'three';
import { GRID_ANGLE_RAD, PLAZA_CENTER } from '../geo/geoMath.js';
import { INTERSECTIONS } from './trafficConfig.js';

/**
 * Adds street-level infrastructure, parked vehicles, and a rich multi-lane
 * simulation of ~30 vehicles (box trucks, Andean stake trucks, combis, SUVs,
 * pickups, taxis, sedans, mototaxis, motorcycles, bicycles) and ~46 pedestrians
 * obeying all 4 corner traffic lights, stop lines, and zebra crosswalks.
 */
export function buildDetailsAndTraffic(scene) {
  const root = new THREE.Group();
  root.name = 'StreetDetailsAndTraffic';

  const poleMat = new THREE.MeshStandardMaterial({ color: 0xb8bab5, roughness: 0.85 });
  const wireMat = new THREE.LineBasicMaterial({ color: 0x1a1e24 });

  // 1. Concrete utility poles & overhead catenary cables around the NE Unión & CA-109 corner
  const poles = [
    [-2.5, -14.8],
    [-24.5, -16.5],
    [12.2, -14.5],
    [11.8, 12.0],
    [9.8, 42.0],
    [35.0, -13.0],
  ];
  const poleTops = [];
  for (const [px, pz] of poles) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 8.2, 8), poleMat);
    pole.position.set(px, 4.1, pz);
    pole.castShadow = true;
    root.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.1), poleMat);
    arm.position.set(px, 7.6, pz);
    root.add(arm);
    poleTops.push(new THREE.Vector3(px, 7.55, pz));
  }

  for (const [a, b] of [[0, 1], [0, 2], [2, 5], [2, 3], [3, 4], [0, 3]]) {
    for (const hOff of [0, -0.35, -0.65]) {
      const pA = poleTops[a].clone().add(new THREE.Vector3(0, hOff, 0));
      const pB = poleTops[b].clone().add(new THREE.Vector3(0, hOff, 0));
      const mid = pA.clone().lerp(pB, 0.5);
      mid.y -= 0.75 + Math.abs(hOff) * 0.3;
      const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);
      root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(12)), wireMat));
    }
  }

  // 2. Parked vehicles matching Street View (safely outside crosswalk zones)
  const parkedMoto = createMototaxi(0xf3f5f8, 0x164cb8).group;
  parkedMoto.position.set(-16.0, 0.04, -14.6);
  parkedMoto.rotation.y = Math.PI / 2 - 0.08;
  root.add(parkedMoto);

  const redCar = createCar(0x8c2d30, false).group;
  redCar.position.set(-22.5, 0.04, -15.1);
  redCar.rotation.y = Math.PI / 2 - 0.08;
  root.add(redCar);

  const silverPickup = createPickup(0xbec4c9).group;
  silverPickup.position.set(-37.0, 0.04, -16.2);
  silverPickup.rotation.y = -Math.PI / 2 - 0.08;
  root.add(silverPickup);

  for (let i = 0; i < 4; i++) {
    const bike = createMotorcycle(i % 2 === 0 ? 0x1c222a : 0x8f2424, false).group;
    bike.position.set(-2.3 + i * 0.08, 0.04, -21.5 - i * 1.35);
    bike.rotation.y = -Math.PI * 0.32;
    root.add(bike);
  }

  // 3. Multi-Lane One-Way Corridors & Plaza Loop Routes
  // Inner lane (closest to Plaza) & Outer lane (closest to buildings)
  const plazaInnerLoop = [
    { ax: 1.5, az: 81.2, bx: 7.1, bz: -9.3, interIdx: 0, axis: 'ns', stopOffset: 11.4, lane: 'inner' },
    { ax: 5.4, az: -7.4, bx: -85.2, bz: -12.8, interIdx: 1, axis: 'ew', stopOffset: 11.4, lane: 'inner' },
    { ax: -83.6, az: -14.8, bx: -89.8, bz: 76.2, interIdx: 2, axis: 'ns', stopOffset: 11.4, lane: 'inner' },
    { ax: -91.5, az: 75.6, bx: -0.2, bz: 80.6, interIdx: 3, axis: 'ew', stopOffset: 11.4, lane: 'inner' },
  ];

  const plazaOuterLoop = [
    { ax: 3.9, az: 81.2, bx: 9.4, bz: -9.3, interIdx: 0, axis: 'ns', stopOffset: 11.4, lane: 'outer' },
    { ax: 5.4, az: -10.8, bx: -85.2, bz: -16.3, interIdx: 1, axis: 'ew', stopOffset: 11.4, lane: 'outer' },
    { ax: -87.2, az: -14.8, bx: -93.4, bz: 76.2, interIdx: 2, axis: 'ns', stopOffset: 11.4, lane: 'outer' },
    { ax: -91.5, az: 79.2, bx: -0.2, bz: 84.2, interIdx: 3, axis: 'ew', stopOffset: 11.4, lane: 'outer' },
  ];

  // Through-corridors crossing two intersections
  const ca109Through = [
    { ax: -0.6, az: 146, bx: 1.5, bz: 81.2, interIdx: 3, axis: 'ns', stopOffset: 11.4, lane: 't1' },
    { ax: 1.5, az: 81.2, bx: 7.1, bz: -9.3, interIdx: 0, axis: 'ns', stopOffset: 11.4, lane: 't1' },
    { ax: 7.1, az: -9.3, bx: 11.5, bz: -80, interIdx: null, axis: 'ns', stopOffset: 0, lane: 't1' },
  ];

  const unionThrough = [
    { ax: 76, az: -6.5, bx: 5.4, bz: -10.8, interIdx: 0, axis: 'ew', stopOffset: 11.4, lane: 't2' },
    { ax: 5.4, az: -10.8, bx: -85.2, bz: -16.3, interIdx: 1, axis: 'ew', stopOffset: 11.4, lane: 't2' },
    { ax: -85.2, az: -16.3, bx: -155, bz: -20.5, interIdx: null, axis: 'ew', stopOffset: 0, lane: 't2' },
  ];

  const dosDeMayoThrough = [
    { ax: -81.8, az: -78, bx: -87.2, bz: -14.8, interIdx: 1, axis: 'ns', stopOffset: 11.4, lane: 't3' },
    { ax: -87.2, az: -14.8, bx: -93.4, bz: 76.2, interIdx: 2, axis: 'ns', stopOffset: 11.4, lane: 't3' },
    { ax: -93.4, az: 76.2, bx: -98.0, bz: 144, interIdx: null, axis: 'ns', stopOffset: 0, lane: 't3' },
  ];

  const pardoThrough = [
    { ax: -152, az: 75.0, bx: -91.5, bz: 79.2, interIdx: 2, axis: 'ew', stopOffset: 11.4, lane: 't4' },
    { ax: -91.5, az: 79.2, bx: -0.2, bz: 84.2, interIdx: 3, axis: 'ew', stopOffset: 11.4, lane: 't4' },
    { ax: -0.2, az: 84.2, bx: 72, bz: 88.8, interIdx: null, axis: 'ew', stopOffset: 0, lane: 't4' },
  ];

  const vehicleSpecs = [
    // Inner Loop (12 diverse vehicles)
    { factory: () => createBoxTruck(0xf8fafc, 0x1d4ed8), route: plazaInnerLoop, seg: 0, s: 12, maxSpeed: 7.4, len: 6.4 },
    { factory: () => createCar(0xfacc15, true), route: plazaInnerLoop, seg: 0, s: 34, maxSpeed: 9.6, len: 4.2 },
    { factory: () => createMototaxi(0x164cb8, 0xf2f4f7), route: plazaInnerLoop, seg: 0, s: 58, maxSpeed: 8.6, len: 2.3 },
    { factory: () => createCombi(0x0284c7), route: plazaInnerLoop, seg: 1, s: 14, maxSpeed: 8.4, len: 5.0 },
    { factory: () => createMotorcycle(0x0f172a, true, 0xf8fafc), route: plazaInnerLoop, seg: 1, s: 38, maxSpeed: 10.6, len: 1.8 },
    { factory: () => createSUV(0x1f2937), route: plazaInnerLoop, seg: 1, s: 62, maxSpeed: 9.5, len: 4.6 },
    { factory: () => createStakeTruck(0xb91c1c, 0x7c4a26), route: plazaInnerLoop, seg: 2, s: 16, maxSpeed: 7.2, len: 6.6 },
    { factory: () => createPickup(0xd1d5db), route: plazaInnerLoop, seg: 2, s: 42, maxSpeed: 9.8, len: 4.8 },
    { factory: () => createMototaxi(0x991b1b, 0x18181b), route: plazaInnerLoop, seg: 2, s: 66, maxSpeed: 8.5, len: 2.3 },
    { factory: () => createCar(0xfacc15, true), route: plazaInnerLoop, seg: 3, s: 15, maxSpeed: 9.5, len: 4.2 },
    { factory: () => createCombi(0x16a34a), route: plazaInnerLoop, seg: 3, s: 40, maxSpeed: 8.3, len: 5.0 },
    { factory: () => createSUV(0x065f46), route: plazaInnerLoop, seg: 3, s: 64, maxSpeed: 9.4, len: 4.6 },

    // Outer Loop (10 vehicles riding alongside inner lane!)
    { factory: () => createMototaxi(0x15803d, 0xf8fafc), route: plazaOuterLoop, seg: 0, s: 22, maxSpeed: 8.4, len: 2.3 },
    { factory: () => createPickup(0x1e293b), route: plazaOuterLoop, seg: 0, s: 48, maxSpeed: 9.6, len: 4.8 },
    { factory: () => createBicycle(0xef4444, 0x2563eb), route: plazaOuterLoop, seg: 0, s: 68, maxSpeed: 5.2, len: 1.7 },
    { factory: () => createCar(0xe2e8f0, false), route: plazaOuterLoop, seg: 1, s: 20, maxSpeed: 9.4, len: 4.2 },
    { factory: () => createMototaxi(0xea580c, 0xf8fafc), route: plazaOuterLoop, seg: 1, s: 48, maxSpeed: 8.7, len: 2.3 },
    { factory: () => createMotorcycle(0xb91c1c, true, 0x111827), route: plazaOuterLoop, seg: 2, s: 24, maxSpeed: 10.5, len: 1.8 },
    { factory: () => createCar(0x1e3a8a, false), route: plazaOuterLoop, seg: 2, s: 52, maxSpeed: 9.3, len: 4.2 },
    { factory: () => createBoxTruck(0xeab308, 0xf1f5f9), route: plazaOuterLoop, seg: 3, s: 22, maxSpeed: 7.3, len: 6.4 },
    { factory: () => createBicycle(0x0ea5e9, 0xf59e0b), route: plazaOuterLoop, seg: 3, s: 48, maxSpeed: 5.0, len: 1.7 },
    { factory: () => createMotorcycle(0x334155, true, 0xdc2626), route: plazaOuterLoop, seg: 3, s: 68, maxSpeed: 10.2, len: 1.8 },

    // Through-streets (8 additional vehicles entering & exiting the Plaza)
    { factory: () => createCombi(0xdc2626), route: ca109Through, seg: 0, s: 18, maxSpeed: 8.6, len: 5.0 },
    { factory: () => createSUV(0x78350f), route: ca109Through, seg: 1, s: 44, maxSpeed: 9.5, len: 4.6 },
    { factory: () => createBoxTruck(0x334155, 0xe2e8f0), route: unionThrough, seg: 0, s: 16, maxSpeed: 7.4, len: 6.4 },
    { factory: () => createCar(0xfacc15, true), route: unionThrough, seg: 0, s: 42, maxSpeed: 9.6, len: 4.2, accidentActor: true },
    { factory: () => createPickup(0x991b1b), route: dosDeMayoThrough, seg: 0, s: 14, maxSpeed: 9.7, len: 4.8 },
    { factory: () => createMototaxi(0x0284c7, 0xf1f5f9), route: dosDeMayoThrough, seg: 1, s: 48, maxSpeed: 8.6, len: 2.3 },
    { factory: () => createStakeTruck(0x1e40af, 0x854d0e), route: pardoThrough, seg: 0, s: 18, maxSpeed: 7.2, len: 6.6 },
    { factory: () => createCar(0x4b5563, false), route: pardoThrough, seg: 1, s: 36, maxSpeed: 9.4, len: 4.2 },
  ];

  const vehicles = vehicleSpecs.map((spec) => {
    const built = spec.factory();
    const segs = spec.route.map((seg) => ({
      ...seg,
      len: Math.hypot(seg.bx - seg.ax, seg.bz - seg.az),
    }));
    const v = {
      group: built.group,
      brakeMat: built.brakeMat,
      segs,
      segIdx: spec.seg,
      s: spec.s,
      speed: spec.maxSpeed * 0.55,
      maxSpeed: spec.maxSpeed,
      length: spec.len,
      braking: 5.5,
      accidentActor: Boolean(spec.accidentActor),
      pos: new THREE.Vector3(),
      dir: new THREE.Vector3(0, 0, -1),
      yaw: 0,
    };
    computeSegTransform(v, 0);
    root.add(v.group);
    return v;
  });

  const accidentVehicle = vehicles.find((vehicle) => vehicle.accidentActor);
  const accidentIntersection = INTERSECTIONS[0];
  const accidentCos = Math.cos(accidentIntersection.rotY);
  const accidentSin = Math.sin(accidentIntersection.rotY);
  const accidentToWorld = (lx, lz) => ({
    x: accidentIntersection.x + lx * accidentCos + lz * accidentSin,
    z: accidentIntersection.z - lx * accidentSin + lz * accidentCos,
  });
  const accidentRoutes = accidentVehicle.segs.slice(0, 2);
  // The first plaza-side zebra crossing lies west of the junction center.
  // The car's front reaches the child at this point on the crossing.
  const childLaneX = -7.2;
  const crosswalkAnchor = accidentToWorld(childLaneX + 4.2 * 0.5, 0);
  let routeOffset = 0;
  let bestRoutePoint = null;
  for (let i = 0; i < accidentRoutes.length; i++) {
    const seg = accidentRoutes[i];
    const dx = seg.bx - seg.ax;
    const dz = seg.bz - seg.az;
    const t = Math.max(0, Math.min(1,
      ((crosswalkAnchor.x - seg.ax) * dx + (crosswalkAnchor.z - seg.az) * dz) /
        (seg.len * seg.len)
    ));
    const point = { x: seg.ax + dx * t, z: seg.az + dz * t };
    const distanceSq = (point.x - crosswalkAnchor.x) ** 2 + (point.z - crosswalkAnchor.z) ** 2;
    if (!bestRoutePoint || distanceSq < bestRoutePoint.distanceSq) {
      bestRoutePoint = {
        point,
        distanceSq,
        distance: routeOffset + seg.len * t,
        segIdx: i,
        dx,
        dz,
      };
    }
    routeOffset += seg.len;
  }
  const accidentCrossingDistance = bestRoutePoint.distance;
  const accidentCarPoint = bestRoutePoint.point;
  const childCollisionZ =
    (accidentCarPoint.x - accidentIntersection.x) * accidentSin +
    (accidentCarPoint.z - accidentIntersection.z) * accidentCos;
  const accidentChildCurb = accidentToWorld(childLaneX, 10.5);
  const plazaCos = Math.cos(GRID_ANGLE_RAD);
  const plazaSin = Math.sin(GRID_ANGLE_RAD);
  const accidentPlazaToWorld = (lx, lz) => ({
    x: PLAZA_CENTER.x + lx * plazaCos + lz * plazaSin,
    z: PLAZA_CENTER.z - lx * plazaSin + lz * plazaCos,
  });
  // Begin on the central radial walkway, beside the fountain rather than
  // inside its basin, then follow the paving toward the NE street corner.
  const accidentChildStart = accidentPlazaToWorld(20, -18);
  const accidentWalkPoints = [
    accidentChildStart,
    accidentChildCurb,
  ];
  const accidentChildHit = accidentToWorld(childLaneX, childCollisionZ);
  const accidentChildSpeed = 1.45;
  const accidentApproachSpeed = 1.6;
  const accidentCarSpeed = 4.0;
  const accidentImpactKick = {
    x: (bestRoutePoint.dx / accidentRoutes[bestRoutePoint.segIdx].len) * 0.72,
    z: (bestRoutePoint.dz / accidentRoutes[bestRoutePoint.segIdx].len) * 0.72,
  };
  const accidentContactTime = Math.hypot(
    accidentChildHit.x - accidentChildCurb.x,
    accidentChildHit.z - accidentChildCurb.z
  ) / accidentChildSpeed;
  const accidentCarStartDistance = Math.max(0, accidentCrossingDistance - accidentCarSpeed * accidentContactTime);
  const accidentPed = createAnimatedPedestrian(0x2563eb, 0x293241);
  accidentPed.group.scale.setScalar(0.78);
  accidentPed.group.position.set(accidentChildStart.x, 0.22, accidentChildStart.z);
  accidentPed.group.rotation.y = Math.atan2(-accidentSin, -accidentCos);
  accidentPed.torso.rotation.x = 0.24;
  accidentPed.head.rotation.x = 0.42;
  accidentPed.head.rotation.y = -0.18;
  accidentPed.rightArm.rotation.x = -0.52;
  accidentPed.rightElbow.rotation.x = -0.9;
  accidentPed.rightArm.rotation.z = -0.18;
  const phone = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.22, 0.045),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.32, metalness: 0.35 })
  );
  phone.position.set(0, 0, 0.075);
  phone.rotation.x = 1.38;
  accidentPed.rightWrist.add(phone);
  const phoneScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.105, 0.17),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, toneMapped: false })
  );
  phoneScreen.position.set(0, 0, 0.099);
  phoneScreen.rotation.x = 1.38;
  accidentPed.rightWrist.add(phoneScreen);
  const childHaloMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x06b6d4,
    emissiveIntensity: 3.2,
    roughness: 0.25,
    metalness: 0.25,
  });
  const childHalo = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.075, 10, 28), childHaloMat);
  childHalo.position.set(0, 1.88, 0);
  childHalo.rotation.x = Math.PI / 2;
  accidentPed.group.add(childHalo);
  accidentPed.halo = childHalo;
  accidentPed.haloMat = childHaloMat;
  accidentPed.glow = new THREE.PointLight(0x22d3ee, 3.2, 4.5, 2);
  accidentPed.glow.position.set(0, 1.2, 0);
  accidentPed.group.add(accidentPed.glow);
  accidentPed.group.visible = false;
  root.add(accidentPed.group);

  const accident = { state: 'idle', elapsed: 0, home: null, walkIndex: 1 };
  const firstAccidentRouteLength = accidentRoutes[0].len;
  const accidentRouteLength = accidentRoutes.reduce((sum, seg) => sum + seg.len, 0);

  function placeAccidentCarAtDistance(distance) {
    const routeDistance = THREE.MathUtils.clamp(distance, 0, accidentRouteLength);
    if (routeDistance <= firstAccidentRouteLength) {
      accidentVehicle.segIdx = 0;
      accidentVehicle.s = routeDistance;
    } else {
      accidentVehicle.segIdx = 1;
      accidentVehicle.s = routeDistance - firstAccidentRouteLength;
    }
    computeSegTransform(accidentVehicle, 0);
  }

  function getAccidentCarDistance() {
    return accidentVehicle.segIdx === 0
      ? accidentVehicle.s
      : firstAccidentRouteLength + accidentVehicle.s;
  }

  function setAccidentMode(enabled) {
    if (enabled && accident.state === 'idle') {
      accident.home = {
        segIdx: accidentVehicle.segIdx,
        s: accidentVehicle.s,
        speed: accidentVehicle.speed,
      };
      accident.state = 'approach';
      accident.elapsed = 0;
      accident.walkIndex = 1;
      accidentVehicle.group.visible = false;
      accidentPed.group.visible = true;
      accidentPed.group.position.set(accidentChildStart.x, 0.22, accidentChildStart.z);
      const first = accidentWalkPoints[accident.walkIndex];
      accidentPed.group.rotation.set(0,
        Math.atan2(first.x - accidentChildStart.x, first.z - accidentChildStart.z), 0);
      return;
    }

    if (!enabled && accident.state !== 'idle') {
      accident.state = 'idle';
      accident.elapsed = 0;
      accidentPed.group.visible = false;
      accidentPed.group.rotation.set(0, 0, 0);
      accidentPed.group.position.set(accidentChildStart.x, 0.22, accidentChildStart.z);
      accidentPed.leftLeg.rotation.x = 0;
      accidentPed.rightLeg.rotation.x = 0;
      accidentPed.leftArm.rotation.x = 0;
      accidentPed.leftElbow.rotation.x = 0;
      if (accident.home) {
        accidentVehicle.segIdx = accident.home.segIdx;
        accidentVehicle.s = accident.home.s;
        accidentVehicle.speed = accident.home.speed;
        accidentVehicle.group.visible = true;
        accidentVehicle.brakeMat.emissiveIntensity = 0.25;
        computeSegTransform(accidentVehicle, 0);
      }
      accident.home = null;
    }
  }

  function updateAccident(dt, signalCtrl) {
    if (accident.state === 'idle') return;

    if (accident.state === 'stopped') return;

    if (accident.state === 'impact') {
      accident.elapsed += dt;
      const t = Math.min(1, accident.elapsed / 0.5);
      const eased = t * (2 - t);
      accidentPed.group.position.set(
        accidentChildHit.x + accidentImpactKick.x * eased,
        0.22 + Math.sin(Math.PI * t) * 0.28,
        accidentChildHit.z + accidentImpactKick.z * eased
      );
      accidentPed.group.rotation.z = Math.PI * 0.43 * eased;
      if (accident.elapsed >= 5) accident.state = 'stopped';
      return;
    }

    if (accident.state === 'approach') {
      accident.elapsed += dt;
      const target = accidentWalkPoints[accident.walkIndex];
      const dx = target.x - accidentPed.group.position.x;
      const dz = target.z - accidentPed.group.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance <= accidentApproachSpeed * dt || distance < 0.05) {
        accidentPed.group.position.set(target.x, 0.22, target.z);
        accident.walkIndex += 1;
        if (accident.walkIndex >= accidentWalkPoints.length) {
          accident.state = 'waiting';
          accident.elapsed = 0;
          accidentPed.group.rotation.y = Math.atan2(
            accidentChildHit.x - accidentChildCurb.x,
            accidentChildHit.z - accidentChildCurb.z
          );
          accidentPed.leftLeg.rotation.x = 0;
          accidentPed.rightLeg.rotation.x = 0;
          accidentPed.leftArm.rotation.x = 0;
          accidentPed.torso.position.y = 1.15;
          accidentPed.head.position.y = 1.62;
          return;
        }
      } else {
        accidentPed.group.position.x += (dx / distance) * accidentApproachSpeed * dt;
        accidentPed.group.position.z += (dz / distance) * accidentApproachSpeed * dt;
      }
      accidentPed.group.rotation.y = Math.atan2(dx, dz);
      accidentPed.phase = (accidentPed.phase || 0) + dt * 8.5;
      accidentPed.haloMat.emissiveIntensity = 2.6 + (Math.sin(accident.elapsed * 5) + 1) * 1.1;
      const approachSwing = Math.sin(accidentPed.phase) * 0.42;
      accidentPed.leftLeg.rotation.x = approachSwing;
      accidentPed.rightLeg.rotation.x = -approachSwing;
      accidentPed.leftArm.rotation.x = approachSwing * 0.62;
      accidentPed.torso.position.y = 1.15 + Math.abs(Math.sin(accidentPed.phase * 2)) * 0.025;
      accidentPed.head.position.y = 1.62 + Math.abs(Math.sin(accidentPed.phase * 2)) * 0.025;
      return;
    }

    if (accident.state === 'waiting') {
      const state = signalCtrl.getIntersectionState(0);
      if (
        !signalCtrl.isCautionBlink() &&
        state.ewVeh === 'green' &&
        state.ewPed === 'red' &&
        state.remaining >= Math.ceil(accidentContactTime + 2)
      ) {
        accident.state = 'walking';
        accident.elapsed = 0;
        accidentVehicle.group.visible = true;
        placeAccidentCarAtDistance(accidentCarStartDistance);
        accidentVehicle.speed = accidentCarSpeed;
        accidentVehicle.brakeMat.emissiveIntensity = 0.25;
      }
      return;
    }

    accident.elapsed += dt;
    const progress = Math.min(1, accident.elapsed / accidentContactTime);
    accidentPed.group.position.set(
      THREE.MathUtils.lerp(accidentChildCurb.x, accidentChildHit.x, progress),
      0.22,
      THREE.MathUtils.lerp(accidentChildCurb.z, accidentChildHit.z, progress)
    );
    accidentPed.phase = (accidentPed.phase || 0) + dt * 8.5;
    accidentPed.haloMat.emissiveIntensity = 2.6 + (Math.sin(accident.elapsed * 5) + 1) * 1.1;
    const legSwing = Math.sin(accidentPed.phase) * 0.42;
    accidentPed.leftLeg.rotation.x = legSwing;
    accidentPed.rightLeg.rotation.x = -legSwing;
    accidentPed.leftArm.rotation.x = legSwing * 0.62;
    accidentPed.torso.position.y = 1.15 + Math.abs(Math.sin(accidentPed.phase * 2)) * 0.025;
    accidentPed.head.position.y = 1.62 + Math.abs(Math.sin(accidentPed.phase * 2)) * 0.025;

    placeAccidentCarAtDistance(Math.min(
      accidentCrossingDistance,
      getAccidentCarDistance() + accidentVehicle.speed * dt
    ));
    computeSegTransform(accidentVehicle, dt);

    if (progress >= 1) {
      accident.state = 'impact';
      accident.elapsed = 0;
      placeAccidentCarAtDistance(accidentCrossingDistance);
      accidentVehicle.speed = 0;
      accidentVehicle.brakeMat.emissiveIntensity = 3.2;
      accidentPed.group.position.set(accidentChildHit.x, 0.22, accidentChildHit.z);
      accidentPed.group.rotation.z = Math.PI * 0.43;
      accidentPed.leftLeg.rotation.x = 0.9;
      accidentPed.rightLeg.rotation.x = -0.5;
      accidentPed.leftArm.rotation.x = -0.8;
      accidentPed.leftElbow.rotation.x = -0.4;
    }
  }

  // 4. Rule-Following Crosswalk Pedestrians (28 pedestrians across all 4 corners!)
  const crosswalkPeds = [];
  const shirtColors = [0x1d4ed8, 0x9f1239, 0x0f766e, 0xb45309, 0x4338ca, 0x374151, 0xbe185d, 0x15803d];
  const pantsColors = [0x1e293b, 0x334155, 0x1f2937, 0x3f3f46, 0x27272a];

  INTERSECTIONS.forEach((inter, interIdx) => {
    const cosR = Math.cos(inter.rotY);
    const sinR = Math.sin(inter.rotY);
    const toWorld = (lx, lz) => ({
      x: inter.x + lx * cosR + lz * sinR,
      z: inter.z - lx * sinR + lz * cosR,
    });

    // 7 pedestrians per intersection covering ALL 4 zebra crosswalk legs!
    const configs = [
      { axis: 'nsPed', a: toWorld(-6.0, -7.2), b: toWorld(6.0, -7.2), t: 0.05, dir: 1, laneOff: 0.5 },
      { axis: 'nsPed', a: toWorld(-6.0, -6.5), b: toWorld(6.0, -6.5), t: 0.92, dir: -1, laneOff: -0.4 },
      { axis: 'ewPed', a: toWorld(-7.2, -6.0), b: toWorld(-7.2, 6.0), t: 0.12, dir: 1, laneOff: 0.4 },
      { axis: 'ewPed', a: toWorld(-6.6, -6.0), b: toWorld(-6.6, 6.0), t: 0.85, dir: -1, laneOff: -0.4 },
      { axis: 'nsPed', a: toWorld(6.0, 7.2), b: toWorld(-6.0, 7.2), t: 0.25, dir: 1, laneOff: 0 },
      { axis: 'nsPed', a: toWorld(6.0, 6.5), b: toWorld(-6.0, 6.5), t: 0.72, dir: -1, laneOff: 0 },
      { axis: 'ewPed', a: toWorld(7.2, 6.0), b: toWorld(7.2, -6.0), t: 0.44, dir: 1, laneOff: 0 },
    ];

    configs.forEach((cfg, cIdx) => {
      const sCol = shirtColors[(interIdx * 5 + cIdx * 3) % shirtColors.length];
      const pCol = pantsColors[(interIdx + cIdx) % pantsColors.length];
      const ped = createAnimatedPedestrian(sCol, pCol);
      root.add(ped.group);
      crosswalkPeds.push({
        ...ped,
        interIdx,
        axis: cfg.axis,
        a: new THREE.Vector3(cfg.a.x, 0.22, cfg.a.z),
        b: new THREE.Vector3(cfg.b.x, 0.22, cfg.b.z),
        // Start on the curb and wait for the walk signal before entering the crosswalk.
        t: cfg.dir > 0 ? 0 : 1,
        dir: cfg.dir,
        phase: Math.random() * Math.PI * 2,
      });
    });
  });

  // 5. Plaza Walkers & Sidewalk Strollers (18 more people inside Plaza & sidewalks!)
  const plazaStrollers = [];
  const cosG = Math.cos(-GRID_ANGLE_RAD);
  const sinG = Math.sin(-GRID_ANGLE_RAD);
  const plazaToWorld = (lx, lz) => ({
    x: PLAZA_CENTER.x + lx * cosG + lz * sinG,
    z: PLAZA_CENTER.z - lx * sinG + lz * cosG,
  });

  const walkPaths = [
    // Diagonal NE-SW walkway
    [plazaToWorld(30, -28), plazaToWorld(10, -10)],
    [plazaToWorld(-10, 10), plazaToWorld(-30, 28)],
    // Diagonal NW-SE walkway
    [plazaToWorld(-29, -27), plazaToWorld(-10, -10)],
    [plazaToWorld(10, 10), plazaToWorld(29, 27)],
    // Cardinal N-S & E-W walkways
    [plazaToWorld(0, -32), plazaToWorld(0, -11)],
    [plazaToWorld(0, 11), plazaToWorld(0, 32)],
    [plazaToWorld(-33, 0), plazaToWorld(-11, 0)],
    [plazaToWorld(11, 0), plazaToWorld(33, 0)],
    // Plaza perimeter flagstones
    [plazaToWorld(34, -22), plazaToWorld(34, 24)],
    [plazaToWorld(-34, -22), plazaToWorld(-34, 24)],
    // North sidewalk (Jirón Unión shops)
    [{ x: -18, z: -17.8 }, { x: -58, z: -20.8 }],
    [{ x: -65, z: -21.2 }, { x: -25, z: -18.2 }],
    // East sidewalk (CA-109 along netting)
    [{ x: 11.4, z: 4 }, { x: 8.5, z: 58 }],
    [{ x: 9.0, z: 48 }, { x: 11.6, z: 10 }],
  ];

  walkPaths.forEach(([pa, pb], idx) => {
    const ped = createAnimatedPedestrian(
      shirtColors[(idx * 3 + 1) % shirtColors.length],
      pantsColors[idx % pantsColors.length]
    );
    root.add(ped.group);
    plazaStrollers.push({
      ...ped,
      a: new THREE.Vector3(pa.x, 0.24, pa.z),
      b: new THREE.Vector3(pb.x, 0.24, pb.z),
      t: (idx * 0.27) % 1,
      dir: idx % 2 === 0 ? 1 : -1,
      speed: 0.045 + (idx % 3) * 0.015,
      phase: idx * 1.1,
    });
  });

  // Two pedestrians standing on NE corner + 2 sitting/standing by Plaza fountain
  root.add(createAnimatedPedestrian(0x1c2026, 0x3b424c, -4.4, 0.24, 2.2, 0.4).group);
  root.add(createAnimatedPedestrian(0x263f66, 0x9b4d5a, -5.2, 0.24, 2.5, 0.35).group);
  const f1 = plazaToWorld(6.5, -5.5);
  const f2 = plazaToWorld(-6.2, 6.0);
  root.add(createAnimatedPedestrian(0xb45309, 0x1e293b, f1.x, 0.25, f1.z, -2.1).group);
  root.add(createAnimatedPedestrian(0x0f766e, 0x334155, f2.x, 0.25, f2.z, 0.9).group);

  scene.add(root);

  function updateTrafficAndPeds(dt, signalCtrl) {
    // 1) Update all 30 vehicles obeying signals, stop lines & vehicle-ahead spacing
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (v.accidentActor && accident.state !== 'idle') continue;
      const seg = v.segs[v.segIdx];
      let targetSpeed = v.maxSpeed;

      // Traffic Signal Rule Check (adjusted so long trucks stop behind stop bar too!)
      const stopAdjust = seg.stopOffset + (v.length * 0.5 - 1.2);
      if (seg.interIdx !== null && seg.stopOffset > 0) {
        const st = signalCtrl.getIntersectionState(seg.interIdx);
        const lightColor = seg.axis === 'ns' ? st.nsVeh : st.ewVeh;
        const distToStop = seg.len - stopAdjust - v.s;

        if (distToStop > 0 && distToStop < 32) {
          if (signalCtrl.isCautionBlink()) {
            // Flashing amber means yield and cross slowly after checking, not stop forever.
            targetSpeed = Math.min(targetSpeed, 3.2 + Math.max(0, distToStop - 5) * 0.22);
          } else if (lightColor === 'red') {
            targetSpeed = Math.min(targetSpeed, Math.sqrt(2 * v.braking * Math.max(0, distToStop - 0.35)));
          } else if (lightColor === 'yellow') {
            // Drivers already inside their stopping distance continue through the junction.
            const stoppingDistance = (v.speed * v.speed) / (2 * v.braking) + 1.5;
            if (distToStop > stoppingDistance) {
              targetSpeed = Math.min(targetSpeed, Math.sqrt(2 * v.braking * Math.max(0, distToStop - 0.35)));
            }
          }
        }
      }

      if (seg.len - v.s < 9 && seg.interIdx !== null) {
        targetSpeed = Math.min(targetSpeed, 5.8);
      }

      // Multi-lane aware car-following check (check lateral & forward offset)
      for (let j = 0; j < vehicles.length; j++) {
        if (i === j) continue;
        const other = vehicles[j];
        const dx = other.pos.x - v.pos.x;
        const dz = other.pos.z - v.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 17 || dist < 0.01) continue;

        // Forward projection & perpendicular lateral distance
        const fwd = dx * v.dir.x + dz * v.dir.z;
        const lat = Math.abs(dx * -v.dir.z + dz * v.dir.x);
        if (fwd > 0.5 && lat < 1.85) {
          const minCenterGap = (v.length + other.length) * 0.5 + 2.2;
          const usableGap = fwd - minCenterGap;
          targetSpeed = Math.min(targetSpeed, Math.sqrt(2 * v.braking * Math.max(0, usableGap)));
        }
      }

      // Vehicles taking a corner must yield to pedestrians already in that crosswalk.
      const nextSeg = v.segs[(v.segIdx + 1) % v.segs.length];
      const isTurningAtIntersection = seg.interIdx !== null && nextSeg.interIdx === seg.interIdx &&
        seg.axis !== nextSeg.axis;
      if (isTurningAtIntersection) {
        for (const ped of crosswalkPeds) {
          if (ped.interIdx !== seg.interIdx || ped.t <= 0.12 || ped.t >= 0.88) continue;
          const dx = ped.group.position.x - v.pos.x;
          const dz = ped.group.position.z - v.pos.z;
          const fwd = dx * v.dir.x + dz * v.dir.z;
          const lateral = Math.abs(dx * -v.dir.z + dz * v.dir.x);
          if (fwd > -1 && fwd < 10 && lateral < 2.1) {
            targetSpeed = Math.min(targetSpeed, Math.sqrt(2 * v.braking * Math.max(0, fwd - 1.8)));
          }
        }
      }

      const accel = targetSpeed > v.speed ? 2.2 : v.braking;
      const braking = targetSpeed < v.speed - 0.35 || targetSpeed < 0.25;
      if (v.speed < targetSpeed) {
        v.speed = Math.min(targetSpeed, v.speed + accel * dt);
      } else {
        v.speed = Math.max(targetSpeed, v.speed - accel * dt);
      }

      if (v.brakeMat) {
        v.brakeMat.emissiveIntensity = braking ? 3.2 : 0.25;
      }

      v.s += v.speed * dt;
      if (v.s >= seg.len) {
        v.s -= seg.len;
        v.segIdx = (v.segIdx + 1) % v.segs.length;
      }
      computeSegTransform(v, dt);
    }

    // 2) Update crosswalk pedestrians obeying pedestrian WALK/WAIT signals
    for (const ped of crosswalkPeds) {
      const st = signalCtrl.getIntersectionState(ped.interIdx);
      const pedLight = ped.axis === 'nsPed' ? st.nsPed : st.ewPed;

      const atStartCurb = ped.dir > 0 && ped.t <= 0.14;
      const atEndCurb = ped.dir < 0 && ped.t >= 0.86;
      const waitingAtCurb = (atStartCurb || atEndCurb) && pedLight !== 'green';

      if (waitingAtCurb) {
        ped.leftLeg.rotation.x = 0;
        ped.rightLeg.rotation.x = 0;
        ped.leftArm.rotation.x = 0;
        ped.rightArm.rotation.x = 0;
        ped.torso.position.y = 1.15;
        ped.head.position.y = 1.62;
      } else {
        const inStreet = ped.t > 0.14 && ped.t < 0.86;
        const speed = inStreet && pedLight !== 'green' ? 0.175 : 0.125;
        ped.t += ped.dir * speed * dt;
        if (ped.t >= 1) {
          ped.t = 1;
          ped.dir = -1;
        } else if (ped.t <= 0) {
          ped.t = 0;
          ped.dir = 1;
        }
        ped.phase += dt * 8.5;
        const swing = Math.sin(ped.phase) * 0.48;
        ped.leftLeg.rotation.x = swing;
        ped.rightLeg.rotation.x = -swing;
        ped.leftArm.rotation.x = swing * 0.62;
        ped.rightArm.rotation.x = -swing * 0.62;
        ped.torso.position.y = 1.15 + Math.abs(Math.sin(ped.phase * 2)) * 0.025;
        ped.head.position.y = 1.62 + Math.abs(Math.sin(ped.phase * 2)) * 0.025;
      }

      ped.group.position.lerpVectors(ped.a, ped.b, ped.t);
      const targetPos = ped.dir > 0 ? ped.b : ped.a;
      ped.group.rotation.y = Math.atan2(targetPos.x - ped.group.position.x, targetPos.z - ped.group.position.z);
    }

    // 3) Update Plaza & sidewalk strollers
    for (const st of plazaStrollers) {
      st.t += st.dir * st.speed * dt;
      if (st.t >= 1) {
        st.t = 1;
        st.dir = -1;
      } else if (st.t <= 0) {
        st.t = 0;
        st.dir = 1;
      }
      st.phase += dt * 7.5;
      const swing = Math.sin(st.phase) * 0.44;
      st.leftLeg.rotation.x = swing;
      st.rightLeg.rotation.x = -swing;
      st.leftArm.rotation.x = swing * 0.62;
      st.rightArm.rotation.x = -swing * 0.62;
      st.torso.position.y = 1.15 + Math.abs(Math.sin(st.phase * 2)) * 0.025;
      st.head.position.y = 1.62 + Math.abs(Math.sin(st.phase * 2)) * 0.025;
      st.group.position.lerpVectors(st.a, st.b, st.t);
      const tgt = st.dir > 0 ? st.b : st.a;
      st.group.rotation.y = Math.atan2(tgt.x - st.group.position.x, tgt.z - st.group.position.z);
    }
    updateAccident(dt, signalCtrl);
  }

  updateTrafficAndPeds.setAccidentMode = setAccidentMode;
  updateTrafficAndPeds.getAccidentState = () => accident.state;
  updateTrafficAndPeds.getAccidentElapsed = () => accident.elapsed;
  updateTrafficAndPeds.getAccidentFollowPose = () => ({
    x: accidentPed.group.position.x,
    y: accidentPed.group.position.y,
    z: accidentPed.group.position.z,
    yaw: accidentPed.group.rotation.y,
  });
  return updateTrafficAndPeds;
}

function computeSegTransform(v, dt) {
  const seg = v.segs[v.segIdx];
  const t = Math.max(0, Math.min(1, v.s / seg.len));
  const x = seg.ax + (seg.bx - seg.ax) * t;
  const z = seg.az + (seg.bz - seg.az) * t;
  v.pos.set(x, 0.04, z);
  v.group.position.copy(v.pos);

  const dx = (seg.bx - seg.ax) / seg.len;
  const dz = (seg.bz - seg.az) / seg.len;
  v.dir.set(dx, 0, dz);

  const desiredYaw = Math.atan2(dx, dz);
  if (dt === 0) {
    v.yaw = desiredYaw;
  } else {
    let diff = desiredYaw - v.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    v.yaw += diff * Math.min(1, dt * 8.5);
  }
  v.group.rotation.y = v.yaw;
}

/* =========================== VEHICLE FACTORIES =========================== */

function addLightsAndWheels(g, halfW, frontZ, rearZ, lightY, wheelCoords, wheelRadius, wheelWidth) {
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.4, metalness: 0.6 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 0.8 });
  const brakeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff1a1a, emissiveIntensity: 0.25 });

  for (const sx of [-halfW * 0.72, halfW * 0.72]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.06), headMat);
    hl.position.set(sx, lightY, frontZ);
    g.add(hl);

    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.06), brakeMat);
    bl.position.set(sx, lightY, rearZ);
    g.add(bl);
  }

  for (const [wx, wz] of wheelCoords) {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 12), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(wx, wheelRadius, wz);
    g.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * 0.55, wheelRadius * 0.55, wheelWidth + 0.02, 8), rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(wx, wheelRadius, wz);
    g.add(rim);
  }
  return brakeMat;
}

function createBoxTruck(cabColor, boxColor) {
  const g = new THREE.Group();
  const cabMat = new THREE.MeshStandardMaterial({ color: cabColor, roughness: 0.4, metalness: 0.25 });
  const boxMat = new THREE.MeshStandardMaterial({ color: boxColor, roughness: 0.55 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15, metalness: 0.5 });

  // Forward cab
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.85, 1.85), cabMat);
  cab.position.set(0, 1.32, 2.0);
  cab.castShadow = true;
  g.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 0.08), glassMat);
  windshield.position.set(0, 1.65, 2.93);
  g.add(windshield);

  // Large cargo furgón box
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.26, 2.35, 4.15), boxMat);
  cargo.position.set(0, 1.72, -1.05);
  cargo.castShadow = true;
  g.add(cargo);

  // Chassis frame
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.3, 6.0),
    new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.85 })
  );
  chassis.position.set(0, 0.5, -0.1);
  g.add(chassis);

  const brakeMat = addLightsAndWheels(
    g, 1.08, 2.95, -3.14, 0.72,
    [[-1.02, 2.05], [1.02, 2.05], [-1.02, -1.35], [1.02, -1.35], [-1.02, -2.25], [1.02, -2.25]],
    0.42, 0.26
  );
  return { group: g, brakeMat };
}

function createStakeTruck(cabColor, woodColor) {
  const g = new THREE.Group();
  const cabMat = new THREE.MeshStandardMaterial({ color: cabColor, roughness: 0.45, metalness: 0.25 });
  const woodMat = new THREE.MeshStandardMaterial({ color: woodColor, roughness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15 });
  const tarpMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.8 });

  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.75, 1.85), cabMat);
  cab.position.set(0, 1.28, 2.05);
  cab.castShadow = true;
  g.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.68, 0.08), glassMat);
  windshield.position.set(0, 1.6, 2.98);
  g.add(windshield);

  // Wooden stake bed ("baranda") + tarpaulin load
  const bed = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.25, 4.2), woodMat);
  bed.position.set(0, 1.25, -1.05);
  bed.castShadow = true;
  g.add(bed);

  const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.7, 3.8), tarpMat);
  cargo.position.set(0, 1.95, -1.05);
  cargo.castShadow = true;
  g.add(cargo);

  const brakeMat = addLightsAndWheels(
    g, 1.05, 3.0, -3.16, 0.72,
    [[-1.0, 2.1], [1.0, 2.1], [-1.0, -1.3], [1.0, -1.3], [-1.0, -2.2], [1.0, -2.2]],
    0.42, 0.26
  );
  return { group: g, brakeMat };
}

function createCombi(stripeColor) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.5 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1a2634, roughness: 0.15, metalness: 0.5 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.86, 1.55, 4.7), bodyMat);
  body.position.y = 1.08;
  body.castShadow = true;
  g.add(body);

  // Colored route stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.89, 0.22, 4.72), stripeMat);
  stripe.position.y = 0.86;
  g.add(stripe);

  // Side windows & front windshield
  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(1.89, 0.56, 3.7), glassMat);
  sideWin.position.set(0, 1.38, -0.1);
  g.add(sideWin);

  const frontWin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.62, 0.08), glassMat);
  frontWin.position.set(0, 1.38, 2.34);
  g.add(frontWin);

  // Roof rack
  const rack = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.12, 3.2),
    new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.6 })
  );
  rack.position.set(0, 1.92, -0.3);
  g.add(rack);

  const brakeMat = addLightsAndWheels(
    g, 0.92, 2.36, -2.36, 0.66,
    [[-0.88, 1.55], [0.88, 1.55], [-0.88, -1.55], [0.88, -1.55]],
    0.32, 0.2
  );
  return { group: g, brakeMat };
}

function createSUV(color) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x16222f, roughness: 0.12, metalness: 0.55 });

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.74, 4.4), bodyMat);
  lower.position.y = 0.64;
  lower.castShadow = true;
  g.add(lower);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.66, 2.7), glassMat);
  cabin.position.set(0, 1.3, -0.25);
  cabin.castShadow = true;
  g.add(cabin);

  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.08, 2.5), bodyMat);
  roofCap.position.set(0, 1.65, -0.25);
  g.add(roofCap);

  const brakeMat = addLightsAndWheels(
    g, 0.92, 2.21, -2.21, 0.68,
    [[-0.88, 1.38], [0.88, 1.38], [-0.88, -1.38], [0.88, -1.38]],
    0.34, 0.22
  );
  return { group: g, brakeMat };
}

function createMototaxi(bodyColor, roofColor) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.45, metalness: 0.2 });
  const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.6 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.9 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1d2b38, roughness: 0.15, metalness: 0.4 });
  const brakeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff1a1a, emissiveIntensity: 0.25 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.62, 2.1), bodyMat);
  base.position.set(0, 0.46, 0);
  base.castShadow = true;
  g.add(base);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.1, 1.85), roofMat);
  roof.position.set(0, 1.56, -0.05);
  roof.castShadow = true;
  g.add(roof);

  for (const [px, pz] of [[-0.52, -0.88], [0.52, -0.88], [-0.52, 0.75], [0.52, 0.75]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 6), roofMat);
    p.position.set(px, 1.15, pz);
    g.add(p);
  }
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.65, 0.05), glassMat);
  windshield.position.set(0, 1.12, 0.85);
  windshield.rotation.x = -0.18;
  g.add(windshield);

  for (const bx of [-0.4, 0.4]) {
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.05), brakeMat);
    bl.position.set(bx, 0.56, -1.06);
    g.add(bl);
  }

  for (const [wx, wz] of [[-0.56, -0.72], [0.56, -0.72], [0, 0.88]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 10), tireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.22, wz);
    g.add(w);
  }
  return { group: g, brakeMat };
}

function createCar(color, isTaxi = false) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1a2632, roughness: 0.15, metalness: 0.5 });

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.65, 4.1), bodyMat);
  lower.position.y = 0.52;
  lower.castShadow = true;
  g.add(lower);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.58, 2.3), glassMat);
  cabin.position.set(0, 1.12, -0.2);
  cabin.castShadow = true;
  g.add(cabin);

  if (isTaxi) {
    const topper = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.18, 0.24),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    topper.position.set(0, 1.48, 0.15);
    g.add(topper);
  }

  const brakeMat = addLightsAndWheels(
    g, 0.85, 2.06, -2.06, 0.6,
    [[-0.82, 1.3], [0.82, 1.3], [-0.82, -1.3], [0.82, -1.3]],
    0.28, 0.18
  );
  return { group: g, brakeMat };
}

function createPickup(color) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e2b36, roughness: 0.15 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.72, 4.7), bodyMat);
  chassis.position.y = 0.62;
  chassis.castShadow = true;
  g.add(chassis);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.65, 1.9), glassMat);
  cab.position.set(0, 1.28, 0.55);
  cab.castShadow = true;
  g.add(cab);

  const brakeMat = addLightsAndWheels(
    g, 0.92, 2.36, -2.36, 0.68,
    [[-0.9, 1.45], [0.9, 1.45], [-0.9, -1.45], [0.9, -1.45]],
    0.34, 0.22
  );
  return { group: g, brakeMat };
}

function createMotorcycle(color, withRider, helmetColor = 0xf8fafc) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.4 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.9 });
  const brakeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff1a1a, emissiveIntensity: 0.2 });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.45, 1.45), bodyMat);
  frame.position.y = 0.58;
  frame.castShadow = true;
  g.add(frame);

  for (const wz of [-0.62, 0.62]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 10), tireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(0, 0.28, wz);
    g.add(w);
  }

  if (withRider) {
    const jacket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.16, 0.58, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 })
    );
    jacket.position.set(0, 1.05, -0.08);
    jacket.rotation.x = 0.25;
    jacket.castShadow = true;
    g.add(jacket);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 10, 10),
      new THREE.MeshStandardMaterial({ color: helmetColor, roughness: 0.3 })
    );
    helmet.position.set(0, 1.48, 0.05);
    g.add(helmet);
  }

  return { group: g, brakeMat };
}

function createBicycle(frameColor, shirtColor) {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.45 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.9 });

  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.25, 1.1), frameMat);
  bar.position.y = 0.52;
  g.add(bar);

  for (const wz of [-0.52, 0.52]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 12), tireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(0, 0.3, wz);
    g.add(w);
  }

  const rider = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.14, 0.62, 8),
    new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.85 })
  );
  rider.position.set(0, 1.05, -0.05);
  rider.rotation.x = 0.22;
  rider.castShadow = true;
  g.add(rider);

  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
  );
  helmet.position.set(0, 1.46, 0.08);
  g.add(helmet);

  return { group: g, brakeMat: null };
}

function createAnimatedPedestrian(topColor, bottomColor, x = 0, y = 0, z = 0, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const legMat = new THREE.MeshStandardMaterial({ color: bottomColor, roughness: 0.88 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.84 });
  const createLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.09, 0.78, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.78, 9), legMat);
    leg.position.y = -0.39;
    leg.castShadow = true;
    hip.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.085, 0.27), shoeMat);
    shoe.position.set(0, -0.74, 0.065);
    shoe.castShadow = true;
    hip.add(shoe);
    g.add(hip);
    return hip;
  };
  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);

  const armMat = new THREE.MeshStandardMaterial({ color: topColor, roughness: 0.82 });
  const handMat = new THREE.MeshStandardMaterial({ color: 0xc99c7c, roughness: 0.78 });
  const createArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.23, 1.4, 0);
    shoulder.rotation.z = side * -0.045;

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.064, 0.42, 9), armMat);
    upperArm.position.y = -0.21;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.42;
    shoulder.add(elbow);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.34, 9), armMat);
    forearm.position.y = -0.17;
    forearm.castShadow = true;
    elbow.add(forearm);

    const wrist = new THREE.Group();
    wrist.position.y = -0.34;
    elbow.add(wrist);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.073, 10, 8), handMat);
    hand.scale.set(0.82, 1, 0.72);
    wrist.add(hand);
    g.add(shoulder);
    return { shoulder, elbow, wrist };
  };
  const leftArmParts = createArm(-1);
  const rightArmParts = createArm(1);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.16, 0.65, 8),
    new THREE.MeshStandardMaterial({ color: topColor, roughness: 0.85 })
  );
  torso.position.y = 1.15;
  torso.castShadow = true;
  g.add(torso);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xc99c7c, roughness: 0.75 })
  );
  head.position.y = 1.62;
  head.castShadow = true;
  g.add(head);

  return {
    group: g,
    leftLeg,
    rightLeg,
    leftArm: leftArmParts.shoulder,
    rightArm: rightArmParts.shoulder,
    leftElbow: leftArmParts.elbow,
    rightElbow: rightArmParts.elbow,
    leftWrist: leftArmParts.wrist,
    rightWrist: rightArmParts.wrist,
    torso,
    head,
    phase: 0,
  };
}
