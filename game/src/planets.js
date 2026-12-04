// The bodies of the Velora Reach: their orbits, their looks and what a visit
// to each one is worth. All names are invented for this game. The star sits at
// the centre of the map; every body circles it, so the map itself changes
// slowly as you fly.
import { range } from './random.js';

export const BODY_STATION = 'station';
export const BODY_PLANET = 'planet';
export const BODY_DERELICT = 'derelict';

/**
 * Build the bodies from the seeded random. Each body carries:
 * orbit (radius from the star), angle, angular speed, size, colours, a
 * surface feature list for the renderer, and the yield a docked visit pays.
 * `scanned` and `visited` start false; scanning reveals the yield, docking
 * collects it once.
 */
export function createBodies(random) {
  const star = { x: 1300, y: 900 };
  const defs = [
    {
      id: 'harborlight', kind: BODY_STATION, name: 'Harborlight Station', orbit: 190,
      angle: 0.6, speed: 0.020, size: 26, yieldMinerals: 0, yieldCredits: 0,
      blurb: 'Home port. Dock here to refuel and sell minerals.',
      colours: ['#c8d6e8', '#5f7ea6'], features: ['ring'],
    },
    {
      id: 'emberis', kind: BODY_PLANET, name: 'Emberis', orbit: 300,
      angle: 2.4, speed: 0.016, size: 30, yieldMinerals: 12, yieldCredits: 0,
      blurb: 'Lava world. Basalt rich in ferrite veins.',
      colours: ['#ff7a3c', '#7a1f0d'], features: ['lava', 'craters'],
    },
    {
      id: 'tidalia', kind: BODY_PLANET, name: 'Tidalia', orbit: 460,
      angle: 4.6, speed: 0.013, size: 36, yieldMinerals: 10, yieldCredits: 0,
      blurb: 'Ocean world. Tidal kelp holds rare isotopes.',
      colours: ['#3fa7ff', '#0b3d66'], features: ['waves', 'clouds'],
    },
    {
      id: 'verdant', kind: BODY_PLANET, name: 'Verdant', orbit: 600,
      angle: 1.2, speed: 0.011, size: 38, yieldMinerals: 14, yieldCredits: 0,
      blurb: 'Garden world. Seed vaults in the canopy.',
      colours: ['#58c96b', '#1d5c2e'], features: ['continents', 'clouds'],
    },
    {
      id: 'rustfall', kind: BODY_PLANET, name: 'Rustfall', orbit: 740,
      angle: 3.5, speed: 0.009, size: 34, yieldMinerals: 16, yieldCredits: 0,
      blurb: 'Desert world inside the belt. Old strip mines.',
      colours: ['#e0a458', '#8a4b1d'], features: ['dunes', 'craters'],
    },
    {
      id: 'meridian', kind: BODY_DERELICT, name: 'SS Meridian', orbit: 820,
      angle: 5.5, speed: 0.007, size: 22, yieldMinerals: 0, yieldCredits: 40,
      blurb: 'Derelict survey ship, adrift since the first crossing.',
      colours: ['#9aa7b8', '#3c4654'], features: ['hull'],
    },
    {
      id: 'glaciem', kind: BODY_PLANET, name: 'Glaciem', orbit: 960,
      angle: 0.2, speed: 0.006, size: 40, yieldMinerals: 18, yieldCredits: 0,
      blurb: 'Ice world. Brine lakes under the frost.',
      colours: ['#cfeaff', '#5b8fb8'], features: ['cracks', 'caps'],
    },
    {
      id: 'zephyros', kind: BODY_PLANET, name: 'Zephyros', orbit: 1120,
      angle: 2.9, speed: 0.004, size: 52, yieldMinerals: 8, yieldCredits: 0,
      blurb: 'Gas giant. Skim helium-3 from the cloud decks.',
      colours: ['#d9b380', '#7a5a34'], features: ['bands', 'storm'],
    },
  ];
  return defs.map((def) => {
    // Home port is known from the start; everything else is uncharted.
    const body = { ...def, scanned: def.kind === BODY_STATION, visited: false, scanProgress: 0, dockDwell: 0 };
    // Procedural surface marks, fixed per body by the seed.
    body.marks = [];
    const count = def.features.includes('bands') ? 7 : 5;
    for (let i = 0; i < count; i += 1) {
      body.marks.push({
        a: range(random, 0, Math.PI * 2),
        r: range(random, 0.15, 0.8),
        s: range(random, 0.08, 0.22),
      });
    }
    return body;
  });
}

/** Where a body is right now, on its orbit around the star. */
export function bodyPosition(body, time, star) {
  const angle = body.angle + body.speed * time;
  return {
    x: star.x + Math.cos(angle) * body.orbit,
    y: star.y + Math.sin(angle) * body.orbit,
  };
}

/** The bodies worth charting for the mission (station excluded). */
export function chartableBodies(bodies) {
  return bodies.filter((b) => b.kind !== BODY_STATION);
}
