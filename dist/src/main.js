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
import { createSignalController, INTERSECTIONS } from './scene/trafficConfig.js';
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
  const heroArchitecture = buildHeroBuildings(scene, textures);
  const trafficSignage = buildTrafficMarkingsAndSigns(scene);
  const signalCtrl = createSignalController();
  const updateTrafficLights = buildTrafficLights(scene);
  const updateTraffic = buildDetailsAndTraffic(scene);
  const guideImages = { ...trafficSignage.userData.guideImages, ...heroArchitecture.userData.guideImages };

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
      camera.position.set(tx + 132, getHeight(tx, tz) + 154, tz + 138);
      orbit.update();
      helpPill.textContent = 'Arrastra para orbitar 3D · Rueda para zoom · Clic derecho para mover';
    } else if (mode === 'panorama') {
      orbit.enabled = true;
      camera.fov = 58;
      camera.updateProjectionMatrix();
      orbit.target.set(PLAZA_CENTER.x, getHeight(PLAZA_CENTER.x, PLAZA_CENTER.z) + 2, PLAZA_CENTER.z);
      camera.position.set(PLAZA_CENTER.x + 38, getHeight(PLAZA_CENTER.x, PLAZA_CENTER.z) + 58, PLAZA_CENTER.z + 42);
      orbit.update();
      helpPill.textContent = 'Vista elevada de la Plaza de Armas · Arrastra para orbitar';
    }
  }

  function focusArchitecturePlace(objectName, localTarget, localCamera, helpText) {
    const anchor = heroArchitecture.getObjectByName(objectName);
    if (!anchor) return;
    scene.updateMatrixWorld(true);
    const target = anchor.localToWorld(localTarget.clone());
    const cameraPosition = anchor.localToWorld(localCamera.clone());
    activeMode = 'aerial';
    orbit.enabled = true;
    camera.fov = 52;
    camera.updateProjectionMatrix();
    orbit.target.copy(target);
    camera.position.copy(cameraPosition);
    camera.lookAt(target);
    orbit.update();
    document.querySelectorAll('#camera-modes .hud-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === 'aerial');
    });
    helpPill.textContent = `${helpText} · Arrastra para orbitar y usa la rueda para acercar`;
  }

  function focusGuideTarget(targetName) {
    const anchor = scene.getObjectByName(targetName);
    if (!anchor) return;
    signGuideModal.hidden = true;
    signGuideTrigger.focus();
    scene.updateMatrixWorld(true);

    const target = anchor.getWorldPosition(new THREE.Vector3());
    if (targetName.startsWith('TrafficSign_')) target.y += 2.45;
    else if (targetName.startsWith('SchoolZoneSign')) target.y += 3.5;
    else if (targetName === 'Guide_SchoolCrossingIE') target.y += 3.55;
    else if (targetName.startsWith('Guide_Construction')) target.y += 0.1;
    else if (targetName === 'Guide_Crosswalk') target.y += 0.1;
    else if (targetName === 'Guide_StopLine' || targetName === 'Guide_RigidZone') target.y += 0.2;

    const orientation = anchor.getWorldQuaternion(new THREE.Quaternion());
    const faceDirection = new THREE.Vector3(0, 0, 1).applyQuaternion(orientation);
    faceDirection.y = 0;
    if (faceDirection.lengthSq() < 0.05) faceDirection.set(0, 0, 1);
    faceDirection.normalize();

    const isGroundMarking = [
      'Guide_Crosswalk', 'Guide_StopLine', 'Guide_RigidZone',
      'Guide_DirectionalArrow', 'Guide_LaneDivider',
    ].includes(targetName);
    const isPedestrianRoadSign = targetName === 'TrafficSign_pedestrian_NE';
    const isSchoolCrossingSign = targetName === 'Guide_SchoolCrossingIE';
    const isSchoolPareSign = targetName === 'Guide_SchoolPareIE';
    activeMode = 'aerial';
    orbit.enabled = true;
    camera.fov = isGroundMarking ? 48 : (isPedestrianRoadSign || isSchoolCrossingSign || isSchoolPareSign) ? 52 : 43;
    camera.updateProjectionMatrix();
    orbit.target.copy(target);
    if (isGroundMarking) {
      camera.position.copy(target).add(new THREE.Vector3(7.5, 11, 8.5));
    } else if (isPedestrianRoadSign) {
      // Show the pedestrian warning sign in its crossing context, from a
      // raised three-quarter view with enough distance to include the curb.
      camera.position.copy(target).addScaledVector(faceDirection, 19).add(new THREE.Vector3(5, 8, 0));
    } else if (isSchoolCrossingSign) {
      camera.position.copy(target).addScaledVector(faceDirection, 14).add(new THREE.Vector3(4, 7, 0));
    } else if (isSchoolPareSign) {
      camera.position.copy(target).addScaledVector(faceDirection, 14).add(new THREE.Vector3(4, 7, 0));
    } else {
      camera.position.copy(target).addScaledVector(faceDirection, 7.5).add(new THREE.Vector3(0, 1.25, 0));
    }
    camera.lookAt(target);
    orbit.update();
    signFocusPoint.copy(target);
    signFocusUntil = performance.now() + 7000;
    signFocusIndicator.hidden = false;
    document.querySelectorAll('#camera-modes .hud-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === 'aerial');
    });
    helpPill.textContent = 'Vista de señalización · Arrastra para orbitar y usa la rueda para acercar';
  }

  document.getElementById('btn-go-construction').addEventListener('click', () => {
    focusArchitecturePlace(
      'PlazaSchoolConstructionSite',
      new THREE.Vector3(9.2, 4.0, 0),
      new THREE.Vector3(18, 12, -23),
      'Zona de construcción del colegio'
    );
  });
  document.getElementById('btn-go-school').addEventListener('click', () => {
    focusArchitecturePlace(
      'SchoolCornerSite',
      new THREE.Vector3(8.6, 3.7, 0),
      new THREE.Vector3(34, 14, 19),
      'Vista de la fachada y los letreros escolares'
    );
  });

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

  const signGuideModal = document.getElementById('sign-guide-modal');
  const signGuideTrigger = document.getElementById('btn-sign-guide');
  const signGuideClose = document.getElementById('sign-guide-close');
  const signFocusIndicator = document.getElementById('sign-focus-indicator');
  const signFocusPoint = new THREE.Vector3();
  const signFocusScreenPoint = new THREE.Vector3();
  let signFocusUntil = 0;
  const closeSignGuide = () => {
    signGuideModal.hidden = true;
    signGuideTrigger.focus();
  };
  const guideTargets = [
    'TrafficSign_pedestrian_NE',
    'TrafficSign_speed_NE',
    'TrafficSign_noParking_NE',
    'TrafficSign_oneWayLeft',
    'Guide_StopLine',
    'SchoolZoneSignOppositeCorner',
    'Guide_ConstructionStart',
    'Guide_VehicleSignal',
    'Guide_Crosswalk',
  ];
  const addGuideViewButton = (card, targetName) => {
    const title = card.querySelector('h3');
    if (!title) return;
    const heading = document.createElement('div');
    heading.className = 'sign-guide-card-heading';
    title.before(heading);
    heading.append(title);
    const view = document.createElement('button');
    view.className = 'sign-guide-view';
    view.type = 'button';
    view.dataset.guideTarget = targetName;
    view.innerHTML = '<span aria-hidden="true">↗</span> Ver';
    heading.append(view);
  };
  const guideGrid = document.getElementById('sign-guide-grid');
  const existingGuideCards = [...guideGrid.querySelectorAll('.sign-guide-card')];
  existingGuideCards.forEach((card, index) => addGuideViewButton(card, guideTargets[index]));
  const existingImageKeys = ['pedestrian', 'speed30', 'noParking', 'oneWayLeft', null, 'schoolZone', 'constructionStart', null, null];
  existingGuideCards.forEach((card, index) => {
    const imageKey = existingImageKeys[index];
    if (!imageKey) return;
    const art = card.querySelector('.sign-guide-art');
    const image = document.createElement('img');
    image.className = 'sign-guide-photo';
    image.dataset.guideImage = imageKey;
    art.replaceChildren(image);
  });
  const stopLineArt = existingGuideCards[4]?.querySelector('.sign-guide-art');
  if (stopLineArt) {
    stopLineArt.innerHTML = '<svg viewBox="0 0 120 100"><rect x="8" y="10" width="104" height="80" rx="8" fill="#525b65"/><path d="M18 66h84" stroke="#fff" stroke-width="9"/><path d="M23 34h18m10 0h18m10 0h18" stroke="#d1d8df" stroke-width="4" stroke-dasharray="7 6"/></svg>';
  }

  const guideExtraCards = [
    {
      title: 'Señal de PARE',
      description: 'Ordena detenerse por completo antes de continuar, cediendo el paso a peatones y al tránsito de la intersección.',
      image: 'schoolPare', target: 'Guide_SchoolPareIE',
    },
    {
      title: 'Cruce escolar · peatones',
      description: 'Advierte a los conductores que estudiantes y adultos pueden cruzar cerca de la institución educativa.',
      image: 'schoolCrossing', target: 'Guide_SchoolCrossingIE',
    },
    {
      title: 'Sentido único · flecha derecha',
      description: 'Indica que los vehículos deben avanzar únicamente hacia la derecha.',
      image: 'oneWayRight', target: 'TrafficSign_oneWayRight',
    },
    {
      title: 'Precaución · entrada y salida',
      description: 'Avisa que entran y salen equipos o vehículos de la zona de obra.',
      image: 'constructionCaution', target: 'Guide_ConstructionCaution',
    },
    {
      title: 'Semáforo peatonal',
      description: 'Indica cuándo esperar y cuándo cruzar por el paso peatonal.',
      icon: '<svg viewBox="0 0 120 100"><rect x="29" y="8" width="62" height="84" rx="13" fill="#202833" stroke="#111" stroke-width="5"/><circle cx="60" cy="32" r="15" fill="#d8e0e8"/><path d="M60 48v21m0-14-13 11m13-11 13 10m-13 5-11 15m11-15 12 15" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>', target: 'Guide_PedestrianSignal',
    },
    {
      title: 'Flechas de dirección',
      description: 'Las flechas pintadas indican los sentidos de circulación permitidos en cada calle.',
      icon: '<svg viewBox="0 0 120 100"><rect x="9" y="8" width="102" height="84" rx="8" fill="#555e68"/><path d="M60 22v52m-19-18 19 19 19-19" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></svg>', target: 'Guide_DirectionalArrow',
    },
    {
      title: 'Línea divisoria de carril',
      description: 'Las líneas discontinuas separan carriles y orientan el flujo de vehículos.',
      icon: '<svg viewBox="0 0 120 100"><rect x="9" y="8" width="102" height="84" rx="8" fill="#555e68"/><path d="M60 16v18m0 12v18m0 12v18" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>', target: 'Guide_LaneDivider',
    },
    {
      title: 'Zona rígida',
      description: 'La marca amarilla junto a la esquina señala un área que debe mantenerse libre.',
      icon: '<svg viewBox="0 0 120 100"><rect x="9" y="8" width="102" height="84" rx="8" fill="#555e68"/><path d="M28 20v60h64" fill="none" stroke="#ffd21f" stroke-width="9" stroke-linejoin="round"/><path d="M40 69h40" stroke="#fff" stroke-width="4" stroke-dasharray="8 6"/></svg>', target: 'Guide_RigidZone',
    },
    {
      title: 'Placa de nombre de calle',
      description: 'Identifica las calles y avenidas que se encuentran en la intersección.',
      image: 'streetPlaque', target: 'Guide_StreetPlaque',
    },
  ];
  for (const item of guideExtraCards) {
    const card = document.createElement('article');
    card.className = 'sign-guide-card';
    const art = document.createElement('div');
    art.className = 'sign-guide-art';
    art.setAttribute('aria-hidden', 'true');
    if (item.image) {
      const img = document.createElement('img');
      img.className = 'sign-guide-photo';
      img.dataset.guideImage = item.image;
      art.append(img);
    } else {
      art.innerHTML = item.icon;
    }
    const copy = document.createElement('div');
    const heading = document.createElement('div');
    heading.className = 'sign-guide-card-heading';
    const title = document.createElement('h3');
    title.textContent = item.title;
    const view = document.createElement('button');
    view.className = 'sign-guide-view';
    view.type = 'button';
    view.dataset.guideTarget = item.target;
    view.innerHTML = '<span aria-hidden="true">↗</span> Ver';
    heading.append(title, view);
    const description = document.createElement('p');
    description.textContent = item.description;
    copy.append(heading, description);
    card.append(art, copy);
    guideGrid.append(card);
  }

  const guideImageEls = document.querySelectorAll('[data-guide-image]');
  guideImageEls.forEach((img) => {
    const source = guideImages[img.dataset.guideImage];
    if (source) {
      img.src = source;
      img.alt = 'Imagen exacta de la señal del mapa';
    }
  });

  signGuideTrigger.addEventListener('click', () => {
    signGuideModal.hidden = false;
    signGuideClose.focus();
  });
  signGuideClose.addEventListener('click', closeSignGuide);
  signGuideModal.addEventListener('click', (event) => {
    if (event.target === signGuideModal) closeSignGuide();
  });
  signGuideModal.addEventListener('click', (event) => {
    const view = event.target.closest('[data-guide-target]');
    if (!view) return;
    focusGuideTarget(view.dataset.guideTarget);
  });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !signGuideModal.hidden) closeSignGuide();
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
  const phaseNe = document.getElementById('phase-ne');
  const phaseNw = document.getElementById('phase-nw');
  const btnCaution = document.getElementById('btn-caution-blink');
  const btnAccident = document.getElementById('btn-accident');
  const accidentStatus = document.getElementById('accident-status');
  const safetyModal = document.getElementById('safety-modal');
  const safetyClose = document.getElementById('safety-close');
  let displayedAccidentState = null;
  let cameraBeforeAccident = null;
  let safetyPromptDismissed = false;
  const accidentCameraPosition = new THREE.Vector3();
  const accidentCameraTarget = new THREE.Vector3();

  function positionAccidentCamera(dt, snap = false) {
    const pose = updateTraffic.getAccidentFollowPose();
    const forwardX = Math.sin(pose.yaw);
    const forwardZ = Math.cos(pose.yaw);
    const rightX = Math.cos(pose.yaw);
    const rightZ = -Math.sin(pose.yaw);
    accidentCameraPosition.set(
      pose.x + forwardX * 2.2 + rightX * 4.8,
      pose.y + 2.35,
      pose.z + forwardZ * 2.2 + rightZ * 4.8
    );
    accidentCameraTarget.set(
      pose.x + forwardX * 0.3,
      pose.y + 1.0,
      pose.z + forwardZ * 0.3
    );
    const blend = snap ? 1 : 1 - Math.exp(-dt * 6.5);
    camera.position.lerp(accidentCameraPosition, blend);
    camera.lookAt(accidentCameraTarget);
  }

  function focusAccidentScene() {
    activeMode = 'aerial';
    orbit.enabled = false;
    camera.fov = 70;
    camera.updateProjectionMatrix();
    positionAccidentCamera(0, true);
    document.querySelectorAll('#camera-modes .hud-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === 'aerial');
      btn.disabled = true;
    });
    helpPill.textContent = 'Siguiendo al niño desde la plaza';
  }

  function restoreCameraAfterAccident() {
    if (!cameraBeforeAccident) return;
    const previous = cameraBeforeAccident;
    cameraBeforeAccident = null;
    setCameraMode(previous.mode);
    activeMode = previous.mode;
    svPos.copy(previous.svPos);
    svYaw = previous.svYaw;
    svPitch = previous.svPitch;
    camera.fov = previous.fov;
    camera.updateProjectionMatrix();
    camera.position.copy(previous.position);
    orbit.target.copy(previous.target);
    orbit.enabled = previous.orbitEnabled;
    orbit.update();
    document.querySelectorAll('#camera-modes .hud-btn').forEach((btn) => {
      btn.disabled = false;
    });
  }

  function updateAccidentHud() {
    const state = updateTraffic.getAccidentState();
    if (state === displayedAccidentState) return;
    displayedAccidentState = state;
    const statusLabels = {
      idle: 'Tránsito normal',
      approach: 'El niño camina desde el centro de la plaza',
      waiting: 'Primer cruce preparado · peatón en rojo',
      walking: 'Cruzando la primera calle · peatón en rojo',
      impact: 'Impacto simulado · deteniendo en 5 s',
      stopped: 'Simulación detenida · pulsa reiniciar',
    };
    accidentStatus.textContent = statusLabels[state];
    btnAccident.textContent = state === 'idle'
      ? 'Simular accidente'
      : state === 'stopped'
        ? 'Reiniciar simulación'
        : 'Cancelar simulación';
    btnAccident.classList.toggle('active', state !== 'idle');
    btnAccident.setAttribute('aria-pressed', String(state !== 'idle'));
    const controlsLocked = state !== 'idle';
    document.getElementById('btn-phase-next').disabled = controlsLocked;
    btnCaution.disabled = controlsLocked;
    document.getElementById('btn-go-construction').disabled = controlsLocked;
    document.getElementById('btn-go-school').disabled = controlsLocked;
    document.querySelectorAll('#camera-modes .hud-btn').forEach((btn) => {
      btn.disabled = controlsLocked;
    });
  }

  function updateSafetyPrompt() {
    const state = updateTraffic.getAccidentState();
    const visibleState = state === 'impact' || state === 'stopped';
    const shouldShow = visibleState && updateTraffic.getAccidentElapsed() >= 3 && !safetyPromptDismissed;
    safetyModal.hidden = !shouldShow;
  }

  safetyClose.addEventListener('click', () => {
    safetyPromptDismissed = true;
    safetyModal.hidden = true;
  });

  btnAccident.addEventListener('click', () => {
    const starting = updateTraffic.getAccidentState() === 'idle';
    if (starting) {
      cameraBeforeAccident = {
        mode: activeMode,
        svPos: svPos.clone(),
        svYaw,
        svPitch,
        fov: camera.fov,
        position: camera.position.clone(),
        target: orbit.target.clone(),
        orbitEnabled: orbit.enabled,
      };
      safetyPromptDismissed = false;
      safetyModal.hidden = true;
      updateTraffic.setAccidentMode(true);
      signalCtrl.setAccidentMode(true);
      btnCaution.classList.remove('active');
      focusAccidentScene();
    } else {
      updateTraffic.setAccidentMode(false);
      signalCtrl.setAccidentMode(false);
      safetyPromptDismissed = false;
      safetyModal.hidden = true;
      restoreCameraAfterAccident();
    }
    updateAccidentHud();
    updateSafetyPrompt();
  });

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

    if (updateTraffic.getAccidentState() !== 'stopped') {
      signalCtrl.update(dt);
      updateTrafficLights(signalCtrl);
      updateTraffic(dt, signalCtrl);
      if (updateTraffic.getAccidentState() === 'stopped') {
        signalCtrl.setAccidentMode(false);
        updateTrafficLights(signalCtrl);
      }
    }
    heroArchitecture.userData.update?.(dt);
    updateAccidentHud();
    updateSafetyPrompt();

    const stNE = signalCtrl.getIntersectionState(0);
    const stNW = signalCtrl.getIntersectionState(1);
    ledNeNs.className = `led ${stNE.nsVeh}`;
    ledNeEw.className = `led ${stNE.ewVeh}`;
    ledNwNs.className = `led ${stNW.nsVeh}`;
    ledNwEw.className = `led ${stNW.ewVeh}`;
    timerNe.textContent = stNE.remaining > 0 ? `${stNE.remaining}s` : 'ALT';
    timerNw.textContent = stNW.remaining > 0 ? `${stNW.remaining}s` : 'ALT';
    phaseNe.textContent = stNE.phaseLabel;
    phaseNw.textContent = stNW.phaseLabel;

    if (updateTraffic.getAccidentState() !== 'idle') {
      positionAccidentCamera(dt);
    } else if (activeMode === 'streetview' || activeMode === 'walk') {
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
    if (performance.now() < signFocusUntil) {
      signFocusScreenPoint.copy(signFocusPoint).project(camera);
      const inFrame = signFocusScreenPoint.z >= -1 && signFocusScreenPoint.z <= 1
        && Math.abs(signFocusScreenPoint.x) <= 1 && Math.abs(signFocusScreenPoint.y) <= 1;
      if (inFrame) {
        signFocusIndicator.style.left = `${(signFocusScreenPoint.x * 0.5 + 0.5) * window.innerWidth}px`;
        signFocusIndicator.style.top = `${(-signFocusScreenPoint.y * 0.5 + 0.5) * window.innerHeight - 3}px`;
        signFocusIndicator.hidden = false;
      } else {
        signFocusIndicator.hidden = true;
      }
    } else {
      signFocusIndicator.hidden = true;
    }
    renderer.render(scene, camera);
  }

  animate();
}

init().catch((err) => {
  console.error(err);
  loadingStatus.textContent = `Error al cargar el mapa 3D: ${err.message}`;
});
