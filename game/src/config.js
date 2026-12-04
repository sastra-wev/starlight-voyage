// Starlight Voyage: every tunable number in one place, so balance lives here and
// nowhere else. Units are world units (the map is WORLD_W by WORLD_H) and seconds.
export const WORLD_W = 2600;
export const WORLD_H = 1800;
export const STEP = 1 / 60;

// Canvas the game paints into (the page sizes it to the window; the world is
// drawn through a camera that follows the ship).
export const VIEW_W = 1280;
export const VIEW_H = 800;

// The ship.
export const SHIP = {
  radius: 14,
  thrust: 260,
  turnSpeed: 3.4,
  brake: 180,
  maxSpeed: 320,
  hull: 100,
};

// Fuel: thrust burns it, docking at Harborlight Station refills it for credits.
export const FUEL = {
  max: 100,
  burnPerSecond: 5.5,
  start: 100,
  refuelCreditsPerUnit: 0.25,
  lowWarning: 25,
};

// Scanning: hold near a body and press E (or click SCAN). A scan takes time;
// a finished scan reveals the body and logs the discovery.
export const SCAN = {
  range: 300,
  seconds: 1.6,
  dataPerFind: 10,
};

// Docking: drift slowly inside a body's dock ring to dock and work it.
export const DOCK = {
  range: 46,
  maxSpeed: 60,
  dwellSeconds: 0.8,
};

// The mission: chart every site in the Velora Reach and bring home minerals.
export const MISSION = {
  mineralsGoal: 60,
  startCredits: 25,
  mineralPrice: 3,
};

// The asteroid belt: crossing it fast hurts the hull.
export const BELT = {
  inner: 660,
  outer: 820,
  rockCount: 90,
  damagePerSecond: 14,
  safeSpeed: 90,
};

// Colours of the fiction: deep space, warm starlight, cool interface glass.
export const PALETTE = {
  spaceTop: '#050914',
  spaceBottom: '#0b1030',
  starCore: '#fff3c4',
  starGlow: '#ffb347',
  hudPanel: 'rgba(8, 16, 36, 0.78)',
  hudBorder: 'rgba(120, 180, 255, 0.35)',
  hudText: '#cfe6ff',
  hudDim: '#7fa3c8',
  hudAccent: '#ffd166',
  hudGood: '#7dffb0',
  hudBad: '#ff7d7d',
  logText: '#b8d4ef',
  shipHull: '#dfe9f5',
  shipTrim: '#ff9f43',
  flame: '#ffb347',
};

export const BEST_KEY = 'starlight-voyage-best';
