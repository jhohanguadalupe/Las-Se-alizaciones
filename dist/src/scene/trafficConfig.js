import { GRID_ANGLE_RAD } from '../geo/geoMath.js';

/**
 * Shared intersection geometry & real-world traffic signal phase controller
 * for the 4 corners of the Plaza de Armas de Celendín.
 *
 * One-way flow matching OSM + Street View:
 *  - Jirón José Gálvez (CA-109, East): Northbound (-Z)
 *  - Jirón Unión (North): Westbound (-X)
 *  - Jirón Dos de Mayo (West): Southbound (+Z)
 *  - Jirón Pardo (South): Eastbound (+X)
 */

export const INTERSECTIONS = [
  {
    id: 'NE',
    name: 'Jr. Unión & CA-109 (José Gálvez)',
    x: 5.4,
    z: -9.3,
    rotY: -GRID_ANGLE_RAD,
    phaseOffset: 0, // Starts with N-S Green
    // Plaza corner sits SW of intersection; poles placed on corners cleanly clear of roadway
    polePos: { x: -4.2, z: 3.2 },
    nsIncoming: 'S', // Traffic comes from South (CA-109 Northbound)
    ewIncoming: 'E', // Traffic comes from East (Unión Westbound)
  },
  {
    id: 'NW',
    name: 'Jr. Unión & Jr. Dos de Mayo',
    x: -85.2,
    z: -14.8,
    rotY: -GRID_ANGLE_RAD,
    phaseOffset: 15.5, // Alternates smoothly with NE/SW
    polePos: { x: -75.8, z: -4.8 },
    nsIncoming: 'N', // Traffic comes from North (Dos de Mayo Southbound)
    ewIncoming: 'E', // Traffic comes from East (Unión Westbound)
  },
  {
    id: 'SW',
    name: 'Jr. Pardo & Jr. Dos de Mayo',
    x: -91.5,
    z: 76.2,
    rotY: -GRID_ANGLE_RAD,
    phaseOffset: 0,
    polePos: { x: -82.0, z: 66.5 },
    nsIncoming: 'N', // Traffic comes from North (Dos de Mayo Southbound)
    ewIncoming: 'W', // Traffic comes from West (Pardo Eastbound)
  },
  {
    id: 'SE',
    name: 'Jr. Pardo & CA-109 (José Gálvez)',
    x: -0.2,
    z: 81.2,
    rotY: -GRID_ANGLE_RAD,
    phaseOffset: 15.5,
    polePos: { x: -8.8, z: 72.0 },
    nsIncoming: 'S', // Traffic comes from South (CA-109 Northbound)
    ewIncoming: 'W', // Traffic comes from West (Pardo Eastbound)
  },
];

// Real-world signal timings (seconds)
const T_GREEN = 11.0;
const T_YELLOW = 3.0;
const T_ALL_RED = 1.5;
const HALF_CYCLE = T_GREEN + T_YELLOW + T_ALL_RED; // 15.5s
const FULL_CYCLE = HALF_CYCLE * 2; // 31.0s

export function createSignalController() {
  let simTime = 0;
  let cautionBlink = false;

  function computeState(localTime) {
    if (cautionBlink) {
      const blinkOn = Math.floor(simTime * 2) % 2 === 0;
      return {
        nsVeh: blinkOn ? 'yellow' : 'off',
        ewVeh: blinkOn ? 'yellow' : 'off',
        nsPed: 'off', // Pedestrians crossing N-S street
        ewPed: 'off', // Pedestrians crossing E-W street
        remaining: 0,
        phaseLabel: 'Ámbar Intermitente',
      };
    }

    const t = ((localTime % FULL_CYCLE) + FULL_CYCLE) % FULL_CYCLE;
    if (t < T_GREEN) {
      const rem = T_GREEN - t;
      return {
        nsVeh: 'green',
        ewVeh: 'red',
        // When N-S cars have green, pedestrians walking parallel (crossing E-W streets) have green!
        ewPed: rem > 2.8 ? 'green' : Math.floor(simTime * 4) % 2 === 0 ? 'green' : 'off',
        nsPed: 'red',
        remaining: Math.ceil(rem),
        phaseLabel: 'Verde N–S',
      };
    }
    if (t < T_GREEN + T_YELLOW) {
      const rem = T_GREEN + T_YELLOW - t;
      return {
        nsVeh: 'yellow',
        ewVeh: 'red',
        ewPed: 'red',
        nsPed: 'red',
        remaining: Math.ceil(rem),
        phaseLabel: 'Ámbar N–S',
      };
    }
    if (t < HALF_CYCLE) {
      const rem = HALF_CYCLE - t;
      return {
        nsVeh: 'red',
        ewVeh: 'red',
        ewPed: 'red',
        nsPed: 'red',
        remaining: Math.ceil(rem),
        phaseLabel: 'Despeje Total',
      };
    }

    const t2 = t - HALF_CYCLE;
    if (t2 < T_GREEN) {
      const rem = T_GREEN - t2;
      return {
        nsVeh: 'red',
        ewVeh: 'green',
        nsPed: rem > 2.8 ? 'green' : Math.floor(simTime * 4) % 2 === 0 ? 'green' : 'off',
        ewPed: 'red',
        remaining: Math.ceil(rem),
        phaseLabel: 'Verde E–O',
      };
    }
    if (t2 < T_GREEN + T_YELLOW) {
      const rem = T_GREEN + T_YELLOW - t2;
      return {
        nsVeh: 'red',
        ewVeh: 'yellow',
        nsPed: 'red',
        ewPed: 'red',
        remaining: Math.ceil(rem),
        phaseLabel: 'Ámbar E–O',
      };
    }
    const rem = FULL_CYCLE - t;
    return {
      nsVeh: 'red',
      ewVeh: 'red',
      nsPed: 'red',
      ewPed: 'red',
      remaining: Math.ceil(rem),
      phaseLabel: 'Despeje Total',
    };
  }

  return {
    update(dt) {
      simTime += dt;
    },
    getIntersectionState(idx) {
      const inter = INTERSECTIONS[idx];
      return computeState(simTime + inter.phaseOffset);
    },
    advancePhase() {
      cautionBlink = false;
      // Jump cleanly to next phase start (triggers yellow/all-red or immediate next half cycle)
      const mod = simTime % HALF_CYCLE;
      if (mod < T_GREEN - 0.5) {
        simTime += T_GREEN - mod; // Jump straight into Amber transition so user sees real Amber->Red->Green!
      } else {
        simTime += HALF_CYCLE - mod + 0.05;
      }
    },
    setCautionBlink(flag) {
      cautionBlink = flag;
    },
    isCautionBlink() {
      return cautionBlink;
    },
  };
}
