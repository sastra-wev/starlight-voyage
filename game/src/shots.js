// The screenshot scenes behind ?shot=start|play|scan|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by an autopilot that flies to the nearest uncharted body, scans it, docks
// to work it, and refuels at Harborlight when fuel runs low — so every frame
// is what a short game really looks like, and the same seed always gives the
// same frame.
import { STEP, DOCK } from './config.js';
import { STAR, nearestScannable, nearestDockable, stepWorld, resetWorld } from './world.js';
import { bodyPosition, chartableBodies } from './planets.js';
import { steerTo } from './ship.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 18;
const SCAN_SECONDS = 40;
const END_LIMIT_SECONDS = 900;

/** The pilot's target: the nearest uncharted body, else the richest unmined one, else home. */
function pickTarget(state) {
  const ship = state.ship;
  const uncharted = chartableBodies(state.bodies).filter((b) => !b.scanned);
  let pool = uncharted.length > 0 ? uncharted : state.bodies.filter((b) => !b.visited && b.yieldMinerals > 0);
  if (pool.length === 0) pool = [state.bodies[0]];
  let best = pool[0];
  let bestDist = Infinity;
  for (const body of pool) {
    const p = bodyPosition(body, state.time, STAR);
    const d = Math.hypot(p.x - ship.x, p.y - ship.y);
    if (d < bestDist) {
      bestDist = d;
      best = body;
    }
  }
  return best;
}

/** One autopilot decision per step: fly, scan, dock, or go home for fuel. */
function autopilot(state) {
  const ship = state.ship;
  const control = { turn: 0, thrust: false, brake: false, scan: false, dock: false, target: null, steerTo };
  if (state.fuel < 30) {
    // Low fuel: head home, dock, refuel.
    const home = state.bodies[0];
    const p = bodyPosition(home, state.time, STAR);
    const d = Math.hypot(p.x - ship.x, p.y - ship.y) - home.size;
    if (d < DOCK.range + 10) {
      control.dock = true;
      return control;
    }
    control.target = { x: p.x, y: p.y };
    return control;
  }
  const dockable = nearestDockable(state);
  if (dockable && !dockable.visited) {
    control.dock = true;
    return control;
  }
  const scannable = nearestScannable(state);
  if (scannable && !scannable.scanned) {
    control.scan = true;
    // Hold station while the beam works: brake to a stop near the body.
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 30) control.brake = true;
    return control;
  }
  const target = pickTarget(state);
  const p = bodyPosition(target, state.time, STAR);
  control.target = { x: p.x, y: p.y };
  return control;
}

/**
 * Set `state` to the named scene (start, play, scan or end) and return the
 * screen to draw over it and the best score to show. The world is reset
 * first from `seed`, so scenes are repeatable.
 */
export function stageShot(name, state, seed) {
  resetWorld(state, seed);
  if (name !== 'play' && name !== 'scan' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      stepWorld(state, { turn: 0, thrust: false, brake: false, scan: false, dock: false, target: null, steerTo }, STEP);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'scan') {
    // Fly to the nearest rich world and stop mid-scan, beam visible.
    for (let i = 0; i < SCAN_SECONDS / STEP; i += 1) {
      stepWorld(state, autopilot(state), STEP);
      if (state.scanTarget && state.scanTarget.scanProgress > 0.45) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    stepWorld(state, autopilot(state), STEP);
    if (state.won || state.over) break;
  }
  if (state.won) return { screen: SCREEN_WIN, best: 0 };
  if (state.over) return { screen: SCREEN_OVER, best: 0 };
  return { screen: SCREEN_PLAY, best: 0 };
}
