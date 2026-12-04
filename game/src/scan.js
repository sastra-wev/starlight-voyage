// Scanning: what the scan beam shows while it runs, and the discovery text a
// finished scan leaves behind. The rules (range, time, yield) live in the
// world; this file is only the scan's presentation and its words.
import { SCAN } from './config.js';
import { STAR } from './world.js';
import { bodyPosition } from './planets.js';

/** Where the scan ring is drawn: the target body and its progress 0..1. */
export function scanView(state) {
  if (!state.scanTarget) return null;
  const body = state.scanTarget;
  const p = bodyPosition(body, state.time, STAR);
  return { x: p.x, y: p.y, radius: body.size + 26, progress: body.scanProgress };
}

/** One-line summary of a body for the log and the HUD readout. */
export function describeBody(body) {
  if (!body.scanned) return `${body.name} — uncharted`;
  if (body.yieldMinerals > 0) return `${body.name} — ${body.yieldMinerals} minerals`;
  if (body.yieldCredits > 0) return `${body.name} — salvage ${body.yieldCredits} cr`;
  return `${body.name} — home port`;
}

/** How far the ship is from a body, in whole units, for the HUD readout. */
export function distanceTo(state, body) {
  const p = bodyPosition(body, state.time, STAR);
  return Math.round(Math.hypot(p.x - state.ship.x, p.y - state.ship.y));
}

/** True while the ship is close enough to start a scan of `body`. */
export function inScanRange(state, body) {
  return distanceTo(state, body) - body.size < SCAN.range;
}
