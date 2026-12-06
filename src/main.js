import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

import {
  ORIGIN,
  PLAZA_CENTER,
  createDemSampler,
  dirToHeadingDeg,
  headingPitchToDir,
} from './geo/geoMath.js';
import {
  createBeigePaverTexture,
  createBlackNettingTexture,
  createCalaminaTexture,
  createConcreteRoadTexture,
  createFlagstoneTextures,
  createSkyTexture,
  createStuccoBumpTexture,
  createTerracottaRoofTexture,
} from './textures/proceduralTextures.js';
import { buildTerrain } from './scene/buildTerrain.js';
import { buildCityGrid } from './scene/buildCityGrid.js';
import { buildPlaza } from './scene/buildPlaza.js';
import { buildHeroBuildings } from './scene/buildHeroBuildings.js';
import { buildTrafficMarkingsAndSigns } from './scene/buildTrafficMarkingsAndSigns.js';
import { buildTrafficLights } from './scene/buildTrafficLights.js';
import { createSignalController } from './scene/trafficConfig.js';
import { buildDetailsAndTraffic } from './scene/buildDetailsAndTraffic.js';
import { createMinimap } from './ui/minimap.js';

const canvas = document.getElementById('scene-canvas');
const loadingOverlay = document.getElementById('loading-overlay');
const loadingStatus = document.getElementById('loading-status');
const hudHeading = document.getElementById('hud-heading');
const compassNeedle = document.getElementById('compass-needle');
const helpPill = document.getElementById('help-pill');
const minimapCard = document.getElementById('minimap-card');
const minimapCanvas = document.getElementById('minimap-canvas');

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function init() {
  loadingStatus.textContent = 'Cargando DEM de elevación, ortofoto satelital y vectores OSM…';

  const [demData, osmData, satMeta, satCenterImg, satValleyImg] = await Promise.all([
    fetch('./geo/dem.json').then((r) => r.json()),
    fetch('./geo/osm_celendin.json').then((r) => r.json()),
    fetch('./geo/sat_meta.json').then((r) => r.json()),
    loadImage('./geo/sat_center.png'),
    loadImage('./geo/sat_valley.png'),
  ]);

  const getHeight = createDemSampler(demData);

  // Renderer
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  // Scene & Camera
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    ORIGIN.streetViewFovDeg,
    window.innerWidth / window.innerHeight,
    0.2,
    4500
  );

  // Textures
  loadingStatus.textContent = 'Generando texturas de piedra laja, concreto, tejas y fachada…';
  const textures = {
    flagstone: createFlagstoneTextures(1, 1),
    beigePaver: createBeigePaverTexture(3, 18),
    concreteRoad: createConcreteRoadTexture(12, 12),
    terracottaRoof: createTerracottaRoofTexture(5, 3),
    calaminaRoof: createCalaminaTexture(6, 3),
    blackNetting: createBlackNettingTexture(),
    stuccoBump: createStuccoBumpTexture(),
  };

  const satCenterTex = new THREE.Texture(satCenterImg);
  satCenterTex.colorSpace = THREE.SRGBColorSpace;
  satCenterTex.anisotropy = 8;
  satCenterTex.needsUpdate = true;

  const satValleyTex = new THREE.Texture(satValleyImg);
  satValleyTex.colorSpace = THREE.SRGBColorSpace;
  satValleyTex.anisotropy = 4;
  satValleyTex.needsUpdate = true;

  // Sky textures per weather mode
  const skyTextures = {
    overcast: createSkyTexture('overcast'),
    sunny: createSkyTexture('sunny'),
    sunset: createSkyTexture('sunset'),
    night: createSkyTexture('night'),
  };

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0xdce5f0, 0x585a53, 1.3);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xf6f8fb, 1.15);
  sunLight.position.set(-140, 210, 95);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 650;
  sunLight.shadow.camera.left = -165;
  sunLight.shadow.camera.right = 165;
  sunLight.shadow.camera.top = 165;
  sunLight.shadow.camera.bottom = -165;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  // Plaza night warm glow light
  const plazaNightLight = new THREE.PointLight(0xffbe6b, 0, 140, 1.4);
  plazaNightLight.position.set(PLAZA_CENTER.x, 12, PLAZA_CENTER.z);
  scene.add(plazaNightLight);

  // Build 3D World
  loadingStatus.textContent = 'Construyendo relieve andino, Plaza de Armas y semáforos…';
  buildTerrain(scene, getHeight, satCenterTex, satValleyTex, satMeta);
  buildCityGrid(scene, osmData, getHeight, textures, satCenterImg, satMeta.satCenterBounds);
  const { lampBulbs } = buildPlaza(scene, textures);
  buildHeroBuildings(scene, textures);
  buildTrafficMarkingsAndSigns(scene);
  const signalCtrl = createSignalController();
  const updateTrafficLights = buildTrafficLights(scene);
  const updateTraffic = buildDetailsAndTraffic(scene);

  // Weather controller
  function applyWeather(mode) {
    scene.background = skyTextures[mode];
    if (mode === 'overcast') {
      scene.fog = new THREE.FogExp2(0xc4cdd6, 0.00052);
      hemiLight.color.setHex(0xdce5f0);
      hemiLight.groundColor.setHex(0x5b5d56);
      hemiLight.intensity = 1.32;
      sunLight.color.setHex(0xf4f7fa);
      sunLight.intensity = 1.05;
      sunLight.position.set(-140, 220, 95);
      plazaNightLight.intensity = 0;
      renderer.toneMappingExposure = 1.05;
      lampBulbs.forEach((m) => (m.emissiveIntensity = 0.12));
    } else if (mode === 'sunny') {
      scene.fog = new THREE.FogExp2(0xa6cae6, 0.00034);
      hemiLight.color.setHex(0x8bc3f5);
      hemiLight.groundColor.setHex(0x6b604e);
      hemiLight.intensity = 0.85;
      sunLight.color.setHex(0xfff6e0);
      sunLight.intensity = 2.65;
      sunLight.position.set(160, 260, -85);
      plazaNightLight.intensity = 0;
      renderer.toneMappingExposure = 1.08;
      lampBulbs.forEach((m) => (m.emissiveIntensity = 0.05));
    } else if (mode === 'sunset') {
      scene.fog = new THREE.FogExp2(0xbd8d7f, 0.00048);
      hemiLight.color.setHex(0xd4968c);
      hemiLight.groundColor.setHex(0x4a3c35);
      hemiLight.intensity = 0.9;
      sunLight.color.setHex(0xff9b52);
      sunLight.intensity = 2.25;
      sunLight.position.set(-240, 58, 75);
      plazaNightLight.intensity = 24;
      renderer.toneMappingExposure = 1.05;
      lampBulbs.forEach((m) => (m.emissiveIntensity = 1.6));
    } else if (mode === 'night') {
      scene.fog = new THREE.FogExp2(0x0b1220, 0.00075);
      hemiLight.color.setHex(0x284068);
      hemiLight.groundColor.setHex(0x141820);
      hemiLight.intensity = 0.55;
      sunLight.color.setHex(0x6888c0);
      sunLight.intensity = 0.45;
      sunLight.position.set(120, 180, 110);
      plazaNightLight.intensity = 95;
      renderer.toneMappingExposure = 1.25;
      lampBulbs.forEach((m) => (m.emissiveIntensity = 3.2));
    }
  }
  applyWeather('overcast');

  // Camera & Controls state
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.enableDamping = true;
  orbit.dampingFactor = 0.07;
  orbit.maxPolarAngle = Math.PI * 0.488;
  orbit.maxDistance = 1200;
  orbit.minDistance = 4;

  let activeMode = 'streetview';
  let svYaw = ORIGIN.streetViewHeadingDeg;
  let svPitch = ORIGIN.streetViewPitchDeg;
  let svPos = new THREE.Vector3(0.4, 2.35, -0.8);
  let isDraggingLook = false;
  let lastPointer = { x: 0, y: 0 };
  const keys = new Set();

  function setCameraMode(mode, teleportXZ = null) {
    activeMode = mode;
    document.querySelectorAll('#camera-modes .hud-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    if (mode === 'streetview' || mode === 'walk') {
      orbit.enabled = false;
      camera.fov = mode === 'streetview' ? ORIGIN.streetViewFovDeg : 68;
      camera.updateProjectionMatrix();
      if (teleportXZ) {
        svPos.set(teleportXZ.x, getHeight(teleportXZ.x, teleportXZ.z) + 2.2, teleportXZ.z);
      } else if (mode === 'streetview') {
        svPos.set(0.4, 2.35, -0.8);
        svYaw = ORIGIN.streetViewHeadingDeg;
        svPitch = ORIGIN.streetViewPitchDeg;
      }
      helpPill.textContent =
        mode === 'streetview'
          ? 'Arrastra para mirar 360° · Rueda para zoom · WASD para caminar'
          : 'WASD o Flechas para caminar · Arrastra para mirar · Clic en minimapa para saltar';
    } else if (mode === 'aerial') {
      orbit.enabled = true;
      camera.fov = 52;
      camera.updateProjectionMatrix();
      const tx = teleportXZ ? teleportXZ.x : PLAZA_CENTER.x;
      const tz = teleportXZ ? teleportXZ.z : PLAZA_CENTER.z;
      orbit.target.set(tx, getHeight(tx, tz) + 5, tz);
      camera.position.set(tx + 128, 64, tz + 132);
      orbit.update();
      helpPill.textContent = 'Arrastra para orbitar 3D · Rueda para zoom · Clic derecho para mover';
    } else if (mode === 'panorama') {
      orbit.enabled = true;
      camera.fov = 58;
      camera.updateProjectionMatrix();
      orbit.target.set(PLAZA_CENTER.x, 3, PLAZA_CENTER.z);
      camera.position.set(16, 28, -14);
      orbit.update();
      helpPill.textContent = 'Vista sobre la intersección 345 Unión · Arrastra para orbitar';
    }
  }

  // Pointer drag for Street View & Walk first-person 360 look
  canvas.addEventListener('pointerdown', (e) => {
    if (activeMode === 'streetview' || activeMode === 'walk') {
      isDraggingLook = true;
      lastPointer = { x: e.clientX, y: e.clientY };
    }
  });
  window.addEventListener('pointermove', (e) => {
    if (!isDraggingLook || (activeMode !== 'streetview' && activeMode !== 'walk')) return;
    const dx = e.clientX - lastPointer.x;
    const dy = e.clientY - lastPointer.y;
    lastPointer = { x: e.clientX, y: e.clientY };
    svYaw = (svYaw - dx * 0.22 + 360) % 360;
    svPitch = Math.max(-75, Math.min(75, svPitch + dy * 0.18));
  });
  window.addEventListener('pointerup', () => {
    isDraggingLook = false;
  });

  // Wheel zoom in Street View / Walk
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (activeMode === 'streetview' || activeMode === 'walk') {
        e.preventDefault();
        camera.fov = Math.max(30, Math.min(95, camera.fov + e.deltaY * 0.04));
        camera.updateProjectionMatrix();
      }
    },
    { passive: false }
  );

  // Keyboard WASD / Arrow movement
  window.addEventListener('keydown', (e) => keys.add(e.code));
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  // HUD Button bindings
  document.querySelectorAll('#camera-modes .hud-btn').forEach((btn) => {
    btn.addEventListener('click', () => setCameraMode(btn.dataset.mode));
  });
  document.querySelectorAll('#weather-modes .hud-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#weather-modes .hud-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      applyWeather(btn.dataset.weather);
    });
  });

  document.getElementById('compass-card').addEventListener('click', () => {
    if (activeMode === 'streetview' || activeMode === 'walk') {
      svYaw = 0;
      svPitch = 4;
    } else {
      const dist = camera.position.distanceTo(orbit.target);
      camera.position.set(orbit.target.x, camera.position.y, orbit.target.z + dist * 0.75);
      orbit.update();
    }
  });

  // Traffic signal controls
  const ledNeNs = document.getElementById('led-ne-ns');
  const ledNeEw = document.getElementById('led-ne-ew');
  const ledNwNs = document.getElementById('led-nw-ns');
  const ledNwEw = document.getElementById('led-nw-ew');
  const timerNe = document.getElementById('timer-ne');
  const timerNw = document.getElementById('timer-nw');
  const btnCaution = document.getElementById('btn-caution-blink');

  document.getElementById('btn-phase-next').addEventListener('click', () => {
    signalCtrl.advancePhase();
    btnCaution.classList.remove('active');
  });
  btnCaution.addEventListener('click', () => {
    const next = !signalCtrl.isCautionBlink();
    signalCtrl.setCautionBlink(next);
    btnCaution.classList.toggle('active', next);
  });

  // Minimap
  const minimap = createMinimap(minimapCanvas, osmData, (wx, wz) => {
    setCameraMode(activeMode === 'aerial' ? 'aerial' : 'walk', { x: wx, z: wz });
  });

  let miniExpanded = false;
  document.getElementById('minimap-expand').addEventListener('click', () => {
    miniExpanded = !miniExpanded;
    minimapCard.classList.toggle('expanded', miniExpanded);
    minimap.setExpanded(miniExpanded);
  });

  // Initialize in exact Street View pose!
  setCameraMode('streetview');

  // Resize handler
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Fade out loading overlay
  loadingOverlay.classList.add('hidden');

  // Animation loop
  const clock = new THREE.Clock();
  const camDir = new THREE.Vector3();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.08);

    signalCtrl.update(dt);
    updateTrafficLights(signalCtrl);
    updateTraffic(dt, signalCtrl);

    const stNE = signalCtrl.getIntersectionState(0);
    const stNW = signalCtrl.getIntersectionState(1);
    ledNeNs.className = `led ${stNE.nsVeh}`;
    ledNeEw.className = `led ${stNE.ewVeh}`;
    ledNwNs.className = `led ${stNW.nsVeh}`;
    ledNwEw.className = `led ${stNW.ewVeh}`;
    timerNe.textContent = stNE.remaining > 0 ? `${stNE.remaining}s` : 'ALT';
    timerNw.textContent = stNW.remaining > 0 ? `${stNW.remaining}s` : 'ALT';

    if (activeMode === 'streetview' || activeMode === 'walk') {
      const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 16 : 7.5) * dt;
      const forward = headingPitchToDir(svYaw, 0);
      const right = headingPitchToDir(svYaw + 90, 0);
      let moved = false;

      if (keys.has('KeyW') || keys.has('ArrowUp')) {
        svPos.x += forward.x * speed;
        svPos.z += forward.z * speed;
        moved = true;
      }
      if (keys.has('KeyS') || keys.has('ArrowDown')) {
        svPos.x -= forward.x * speed;
        svPos.z -= forward.z * speed;
        moved = true;
      }
      if (keys.has('KeyD') || keys.has('ArrowRight')) {
        svPos.x += right.x * speed;
        svPos.z += right.z * speed;
        moved = true;
      }
      if (keys.has('KeyA') || keys.has('ArrowLeft')) {
        svPos.x -= right.x * speed;
        svPos.z -= right.z * speed;
        moved = true;
      }

      if (moved) {
        svPos.y = getHeight(svPos.x, svPos.z) + 2.2;
      }

      camera.position.copy(svPos);
      const d = headingPitchToDir(svYaw, svPitch);
      camera.lookAt(svPos.x + d.x * 10, svPos.y + d.y * 10, svPos.z + d.z * 10);
    } else {
      orbit.update();
    }

    // Update Compass, Heading pill & Minimap
    camera.getWorldDirection(camDir);
    const heading = dirToHeadingDeg(camDir.x, camDir.z);
    const pitch = (Math.asin(Math.max(-1, Math.min(1, camDir.y))) * 180) / Math.PI;
    const cardinal = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(heading / 45) % 8];
    hudHeading.textContent = `Rumbo ${heading.toFixed(1)}° ${cardinal} · Pitch ${pitch >= 0 ? '+' : ''}${pitch.toFixed(1)}°`;
    compassNeedle.style.transform = `rotate(${-heading}deg)`;

    minimap.render(camera.position, camDir);
    renderer.render(scene, camera);
  }

  animate();
}

init().catch((err) => {
  console.error(err);
  loadingStatus.textContent = `Error al cargar el mapa 3D: ${err.message}`;
});
