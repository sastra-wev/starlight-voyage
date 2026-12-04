// The world: one state object, advanced in fixed steps. It owns the ship,
// the bodies, the resources, the discovery log and the win/lose rules, and
// reports what happened each step as event bits the loop turns into sound
// and announcements.
import { BELT, DOCK, FUEL, MISSION, SCAN, SHIP, WORLD_W, WORLD_H } from './config.js';
import { createRandom, range } from './random.js';
import { createBodies, bodyPosition, chartableBodies } from './planets.js';
import { createShip, stepShip } from './ship.js';

export const EVENT_NONE = 0;
export const EVENT_SCAN_DONE = 1;
export const EVENT_DOCKED = 2;
export const EVENT_SOLD = 4;
export const EVENT_REFUEL = 8;
export const EVENT_HIT = 16;
export const EVENT_LOW_FUEL = 32;
export const EVENT_WIN = 64;
export const EVENT_OVER = 128;

/** The star everything orbits. */
export const STAR = { x: 1300, y: 900, radius: 64 };

/** A fresh world from a seed: starfield, belt rocks, bodies, ship, resources. */
export function createWorld(random) {
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({ x: range(random, 0, WORLD_W), y: range(random, 0, WORLD_H), r: range(random, 0.5, 1.8), tw: range(random, 0, Math.PI * 2) });
  }
  const rocks = [];
  for (let i = 0; i < BELT.rockCount; i += 1) {
    const a = range(random, 0, Math.PI * 2);
    const r = range(random, BELT.inner, BELT.outer);
    rocks.push({ x: STAR.x + Math.cos(a) * r, y: STAR.y + Math.sin(a) * r, s: range(random, 3, 9), spin: range(random, -0.6, 0.6) });
  }
  return {
    random,
    time: 0,
    stars,
    rocks,
    bodies: createBodies(random),
    ship: createShip(),
    fuel: FUEL.start,
    hull: SHIP.hull,
    minerals: 0,
    credits: MISSION.startCredits,
    data: 0,
    scannedCount: 0,
    soldTotal: 0,
    log: [],
    scanTarget: null,
    scanFlash: 0,
    dockFlash: 0,
    dockCooldown: 0,
    message: '',
    messageTime: 0,
    won: false,
    over: false,
    lowFuelWarned: false,
  };
}

/** Append a line to the discovery log (newest first, capped). */
export function addLog(state, text) {
  state.log.unshift({ time: state.time, text });
  if (state.log.length > 9) state.log.length = 9;
}

function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function logTime(state, entry) {
  return `${fmtTime(entry.time)}  ${entry.text}`;
}

/** The nearest body inside scan range of the ship, or null. */
export function nearestScannable(state) {
  const ship = state.ship;
  let best = null;
  let bestDist = SCAN.range;
  for (const body of state.bodies) {
    const p = bodyPosition(body, state.time, STAR);
    const d = Math.hypot(p.x - ship.x, p.y - ship.y) - body.size;
    if (d < bestDist) {
      bestDist = d;
      best = body;
    }
  }
  return best;
}

/** The nearest body inside dock range of a slow ship, or null. */
export function nearestDockable(state) {
  const ship = state.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > DOCK.maxSpeed) return null;
  for (const body of state.bodies) {
    const p = bodyPosition(body, state.time, STAR);
    const d = Math.hypot(p.x - ship.x, p.y - ship.y) - body.size;
    if (d < DOCK.range) return body;
  }
  return null;
}

function setMessage(state, text) {
  state.message = text;
  state.messageTime = 3;
}

function finishScan(state, body) {
  body.scanned = true;
  body.scanProgress = 0;
  state.data += SCAN.dataPerFind;
  state.scannedCount += 1;
  state.scanFlash = 1;
  addLog(state, `Scanned ${body.name} — ${body.blurb}`);
  setMessage(state, `${body.name} charted. ${body.yieldMinerals > 0 ? `${body.yieldMinerals} minerals here.` : body.yieldCredits > 0 ? `Salvage worth ${body.yieldCredits} credits.` : 'Home port.'}`);
  return EVENT_SCAN_DONE;
}

function dockAt(state, body) {
  body.dockDwell = 0;
  state.dockCooldown = 4;
  state.dockFlash = 1;
  let events = EVENT_DOCKED;
  if (body.kind === 'station') {
    // Sell the hold, then refuel with the proceeds.
    let sold = 0;
    if (state.minerals > 0) {
      sold = state.minerals * MISSION.mineralPrice;
      state.credits += sold;
      state.soldTotal += sold;
      state.minerals = 0;
      events |= EVENT_SOLD;
    }
    const missing = FUEL.max - state.fuel;
    const afford = Math.min(missing, Math.floor(state.credits / FUEL.refuelCreditsPerUnit));
    if (afford > 0) {
      const cost = Math.ceil(afford * FUEL.refuelCreditsPerUnit);
      state.credits -= cost;
      state.fuel += afford;
      events |= EVENT_REFUEL;
      addLog(state, `Docked Harborlight — sold ore for ${sold} cr, refuelled ${afford} fuel (${cost} cr)`);
    } else {
      addLog(state, `Docked Harborlight — sold ore for ${sold} cr`);
    }
    setMessage(state, sold > 0 ? `Sold ore for ${sold} credits.` : 'Docked at Harborlight Station.');
  } else if (!body.visited) {
    body.visited = true;
    if (body.yieldMinerals > 0) {
      state.minerals += body.yieldMinerals;
      addLog(state, `Mined ${body.name} — +${body.yieldMinerals} minerals`);
      setMessage(state, `Mined ${body.yieldMinerals} minerals on ${body.name}.`);
    } else if (body.yieldCredits > 0) {
      state.credits += body.yieldCredits;
      addLog(state, `Salvaged ${body.name} — +${body.yieldCredits} credits`);
      setMessage(state, `Salvaged ${body.yieldCredits} credits from ${body.name}.`);
    }
  } else {
    setMessage(state, `${body.name} already worked. Nothing left here.`);
  }
  return events;
}

/**
 * Advance the world one fixed step. `control` is {turn, thrust, brake, scan,
 * dock, target}: turn -1/0/1, thrust and brake booleans, scan/dock action
 * flags, target an optional {x, y} the ship steers toward on its own.
 * Returns event bits.
 */
export function stepWorld(state, control, dt) {
  if (state.won || state.over) {
    state.scanTarget = null;
    return EVENT_NONE;
  }
  state.time += dt;
  if (state.messageTime > 0) state.messageTime -= dt;
  if (state.dockCooldown > 0) state.dockCooldown -= dt;
  if (state.scanFlash > 0) state.scanFlash -= dt * 2;
  if (state.dockFlash > 0) state.dockFlash -= dt * 2;

  let events = EVENT_NONE;
  const ship = state.ship;

  // Steering: an explicit target (mouse click) steers the ship itself.
  let turn = control.turn;
  let thrust = control.thrust;
  let brake = control.brake;
  if (control.target) {
    const { steerTo } = control;
    const c = steerTo(ship, control.target.x, control.target.y);
    turn = c.turn;
    thrust = c.thrust;
    brake = c.brake;
  }
  stepShip(ship, { turn, thrust, brake }, dt);

  if (thrust) {
    state.fuel = Math.max(0, state.fuel - FUEL.burnPerSecond * dt);
    if (state.fuel <= 0) {
      // Out of fuel, far from home: a rescue tow costs 10 credits, or the
      // run ends stranded when the pilot cannot pay for one.
      const home = bodyPosition(state.bodies[0], state.time, STAR);
      if (Math.hypot(home.x - ship.x, home.y - ship.y) > 700) {
        if (state.credits >= 10) {
          state.credits -= 10;
          state.fuel = 25;
          ship.x = home.x + 80;
          ship.y = home.y;
          ship.vx = 0;
          ship.vy = 0;
          addLog(state, 'Rescue tow to Harborlight — 10 cr, fuel restored to 25.');
          setMessage(state, 'Towed home. 10 credits for the rescue.');
        } else {
          state.over = true;
          return EVENT_OVER;
        }
      }
    }
    if (state.fuel <= FUEL.lowWarning && !state.lowFuelWarned) {
      state.lowFuelWarned = true;
      addLog(state, 'Warning — fuel low. Return to Harborlight to refuel.');
      events |= EVENT_LOW_FUEL;
    }
    if (state.fuel > FUEL.lowWarning + 10) state.lowFuelWarned = false;
  }

  // Asteroid belt: fast crossings scrape the hull.
  const distStar = Math.hypot(ship.x - STAR.x, ship.y - STAR.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (distStar > BELT.inner && distStar < BELT.outer && speed > BELT.safeSpeed) {
    state.hull -= BELT.damagePerSecond * dt;
    events |= EVENT_HIT;
    if (state.hull <= 0) {
      state.hull = 0;
      state.over = true;
      return EVENT_OVER;
    }
  }

  // Scanning: hold E near a body to chart it.
  const scannable = nearestScannable(state);
  if (control.scan && scannable && !scannable.scanned) {
    state.scanTarget = scannable;
    scannable.scanProgress += dt / SCAN.seconds;
    if (scannable.scanProgress >= 1) events |= finishScan(state, scannable);
  } else {
    state.scanTarget = null;
    if (scannable && !scannable.scanned) scannable.scanProgress = Math.max(0, scannable.scanProgress - dt * 0.5);
  }

  // Docking: dwell slow inside a body's ring (F, or automatic when parked).
  const dockable = nearestDockable(state);
  if (dockable && state.dockCooldown <= 0) {
    dockable.dockDwell += dt;
    if (control.dock || dockable.dockDwell >= DOCK.dwellSeconds) {
      events |= dockAt(state, dockable);
    }
  } else {
    for (const body of state.bodies) body.dockDwell = 0;
  }

  // Mission complete: every site charted and the mineral goal met.
  const charted = chartableBodies(state.bodies).every((b) => b.scanned);
  if (charted && mineralsCollected(state) >= MISSION.mineralsGoal) {
    // Sold ore still counts toward the goal: it was collected.
    state.won = true;
    state.scanTarget = null;
    return events | EVENT_WIN;
  }
  return events;
}

/** Minerals ever collected (hold plus what was sold), for the goal check. */
export function mineralsCollected(state) {
  return state.minerals + Math.floor(state.soldTotal / MISSION.mineralPrice);
}

/** Reset the world to a fresh run with the same seed. */
export function resetWorld(state, seed) {
  const fresh = createWorld(createRandom(seed));
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
}
