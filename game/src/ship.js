// The ship: one rigid body with thrust, turning and braking, plus the
// steering helpers the autopilot (and the player, through the same numbers)
// uses to fly a course. No magic: thrust only pushes forward, so a route is
// a real decision about speed, angle and fuel.
import { SHIP, WORLD_W, WORLD_H } from './config.js';

/** The ship's starting state, parked beside Harborlight Station. */
export function createShip() {
  return {
    x: 1300 + 190 + 60,
    y: 900,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    docked: null,
  };
}

/** Angle difference wrapped to [-PI, PI]. */
export function angleDiff(target, current) {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Steer toward a point: turn at full rate toward it, thrust only while the
 * nose is roughly on course, brake when close and fast. Returns the control
 * triple {turn, thrust, brake} the world step consumes.
 */
export function steerTo(ship, tx, ty) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  const want = Math.atan2(dy, dx);
  const diff = angleDiff(want, ship.angle);
  const turn = Math.abs(diff) < 0.08 ? 0 : diff > 0 ? 1 : -1;
  const aligned = Math.abs(diff) < 0.5;
  // Brake when the stopping distance is about the distance left.
  const stopping = (speed * speed) / (2 * SHIP.brake);
  const brake = dist < stopping + 30 && speed > 40;
  const thrust = aligned && !brake && dist > 24;
  return { turn, thrust, brake };
}

/** Advance the ship one fixed step from a control triple. */
export function stepShip(ship, control, dt) {
  ship.thrusting = false;
  if (control.turn !== 0) ship.angle += control.turn * SHIP.turnSpeed * dt;
  if (control.thrust) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    ship.thrusting = true;
  }
  if (control.brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 0) {
      const drop = Math.min(speed, SHIP.brake * dt);
      ship.vx -= (ship.vx / speed) * drop;
      ship.vy -= (ship.vy / speed) * drop;
    }
  }
  // A whisper of drag keeps drift from running away forever.
  ship.vx *= 1 - 0.02 * dt;
  ship.vy *= 1 - 0.02 * dt;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(20, Math.min(WORLD_W - 20, ship.x));
  ship.y = Math.max(20, Math.min(WORLD_H - 20, ship.y));
}
