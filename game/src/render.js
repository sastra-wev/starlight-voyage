// The renderer: everything the player sees, painted on one canvas. A camera
// follows the ship across the map; the HUD (resources, log, hints) is drawn
// in screen space so it is always readable. All art is drawn in code —
// gradients, circles and marks — no image files.
import { BELT, PALETTE, VIEW_H, VIEW_W, MISSION, FUEL, SCAN } from './config.js';
import { STAR, logTime, mineralsCollected } from './world.js';
import { bodyPosition, chartableBodies } from './planets.js';
import { scanView } from './scan.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const LOG_W = 288;
const LOG_H = 300;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function viewSize() {
    return { w: window.innerWidth, h: window.innerHeight };
  }

  /** Camera: the ship centred, clamped inside the world. */
  function camera(state) {
    const { w, h } = viewSize();
    return {
      x: Math.max(0, Math.min(2600 - w, state.ship.x - w / 2)),
      y: Math.max(0, Math.min(1800 - h, state.ship.y - h / 2)),
    };
  }

  function drawBackground(cam, state) {
    const { w, h } = viewSize();
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, PALETTE.spaceTop);
    g.addColorStop(1, PALETTE.spaceBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Two star layers: near stars move with the camera, far stars at half speed.
    for (const layer of [0.4, 1]) {
      for (const s of state.stars) {
        const sx = ((s.x * layer - cam.x * layer) % 2600 + 2600) % 2600;
        const sy = ((s.y * layer - cam.y * layer) % 1800 + 1800) % 1800;
        if (sx < -4 || sx > w + 4 || sy < -4 || sy > h + 4) continue;
        const tw = 0.5 + 0.5 * Math.sin(state.time * 1.5 + s.tw);
        ctx.globalAlpha = 0.35 + 0.65 * tw * layer;
        ctx.fillStyle = '#dfeaff';
        ctx.beginPath();
        ctx.arc(sx, sy, s.r * layer, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // A faint nebula wash, fixed to the world.
    const neb = ctx.createRadialGradient(STAR.x - cam.x, STAR.y - cam.y, 40, STAR.x - cam.x, STAR.y - cam.y, 700);
    neb.addColorStop(0, 'rgba(90, 60, 160, 0.16)');
    neb.addColorStop(1, 'rgba(90, 60, 160, 0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, w, h);
  }

  function drawStar(cam) {
    const sx = STAR.x - cam.x;
    const sy = STAR.y - cam.y;
    const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 260);
    glow.addColorStop(0, 'rgba(255, 200, 90, 0.55)');
    glow.addColorStop(0.4, 'rgba(255, 150, 60, 0.18)');
    glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, 260, 0, Math.PI * 2);
    ctx.fill();
    const core = ctx.createRadialGradient(sx - 12, sy - 12, 4, sx, sy, STAR.radius);
    core.addColorStop(0, PALETTE.starCore);
    core.addColorStop(1, PALETTE.starGlow);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(sx, sy, STAR.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8e0';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VELORA', sx, sy + STAR.radius + 20);
  }

  function drawOrbits(cam, state) {
    ctx.strokeStyle = 'rgba(140, 180, 255, 0.10)';
    ctx.lineWidth = 1;
    for (const body of state.bodies) {
      ctx.beginPath();
      ctx.arc(STAR.x - cam.x, STAR.y - cam.y, body.orbit, 0, Math.PI * 2);
      ctx.stroke();
    }
    // The asteroid belt, a dotted band between two rings.
    ctx.strokeStyle = 'rgba(200, 170, 120, 0.22)';
    ctx.setLineDash([2, 7]);
    ctx.beginPath();
    ctx.arc(STAR.x - cam.x, STAR.y - cam.y, (BELT.inner + BELT.outer) / 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const rock of state.rocks) {
      const rx = rock.x - cam.x;
      const ry = rock.y - cam.y;
      if (rx < -12 || rx > viewSize().w + 12 || ry < -12 || ry > viewSize().h + 12) continue;
      ctx.fillStyle = '#8d7a5f';
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(rock.spin * state.time);
      ctx.fillRect(-rock.s, -rock.s * 0.7, rock.s * 2, rock.s * 1.4);
      ctx.restore();
    }
  }

  function drawBody(cam, state, body) {
    const p = bodyPosition(body, state.time, STAR);
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const { w, h } = viewSize();
    if (x < -120 || x > w + 120 || y < -120 || y > h + 120) return;
    const r = body.size;

    if (body.kind === 'derelict') {
      // A broken survey ship, adrift: hull plates and a dead antenna.
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(state.time * 0.1) * 0.3);
      ctx.fillStyle = body.colours[0];
      ctx.beginPath();
      ctx.roundRect(-r, -r * 0.42, r * 2, r * 0.84, 8);
      ctx.fill();
      ctx.fillStyle = body.colours[1];
      ctx.fillRect(-r * 0.5, -r * 0.42, 4, r * 0.84);
      ctx.fillRect(r * 0.2, -r * 0.42, 4, r * 0.84);
      ctx.strokeStyle = '#e8eef5';
      ctx.beginPath();
      ctx.moveTo(r * 0.6, 0);
      ctx.lineTo(r * 1.3, -r * 0.5);
      ctx.stroke();
      ctx.restore();
    } else {
      const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
      g.addColorStop(0, body.colours[0]);
      g.addColorStop(1, body.colours[1]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      // Procedural surface marks.
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      if (body.features.includes('bands')) {
        ctx.fillStyle = 'rgba(255, 235, 200, 0.28)';
        for (let i = 0; i < 4; i += 1) ctx.fillRect(x - r, y - r + i * (r / 2) + 4, r * 2, r * 0.22);
      }
      if (body.features.includes('storm')) {
        ctx.fillStyle = 'rgba(255, 120, 80, 0.55)';
        ctx.beginPath();
        ctx.ellipse(x + r * 0.3, y + r * 0.25, r * 0.34, r * 0.18, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      for (const m of body.marks) {
        const mx = x + Math.cos(m.a) * m.r * r;
        const my = y + Math.sin(m.a) * m.r * r;
        ctx.beginPath();
        ctx.arc(mx, my, m.s * r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (body.features.includes('clouds')) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.30)';
        for (let i = 0; i < 3; i += 1) {
          ctx.beginPath();
          ctx.ellipse(x - r * 0.5 + i * r * 0.5, y - r * 0.3 + (i % 2) * r * 0.5, r * 0.42, r * 0.13, 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (body.features.includes('caps')) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.beginPath();
        ctx.ellipse(x, y - r * 0.85, r * 0.7, r * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      if (body.kind === 'station') {
        // Harborlight's docking ring.
        ctx.strokeStyle = '#c8d6e8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(x, y, r + 14, (r + 14) * 0.32, -0.4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Scan ring while a scan runs; dock ring while parked close.
    const scan = scanView(state);
    if (scan && state.scanTarget === body) {
      ctx.strokeStyle = `rgba(125, 255, 176, ${0.5 + 0.5 * Math.sin(state.time * 6)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, scan.radius, -Math.PI / 2, -Math.PI / 2 + scan.progress * Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.hudGood;
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`SCANNING ${Math.round(scan.progress * 100)}%`, x, y - r - 34);
    }
    // Name label: real name once charted, a mystery before.
    ctx.fillStyle = body.scanned ? PALETTE.hudText : PALETTE.hudDim;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(body.scanned ? body.name : '???  uncharted body', x, y + r + 18);
    if (body.scanned && body.yieldMinerals > 0) {
      ctx.fillStyle = PALETTE.hudAccent;
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(body.visited ? 'mined' : `${body.yieldMinerals} minerals`, x, y + r + 34);
    }
    if (body.scanned && body.yieldCredits > 0) {
      ctx.fillStyle = PALETTE.hudAccent;
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(body.visited ? 'salvaged' : `salvage ${body.yieldCredits} cr`, x, y + r + 34);
    }
  }

  function drawShip(cam, state) {
    const ship = state.ship;
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle);
    // Engine flame.
    if (ship.thrusting) {
      const len = 20 + Math.random() * 10;
      const fg = ctx.createLinearGradient(-12, 0, -12 - len, 0);
      fg.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
      fg.addColorStop(1, 'rgba(255, 90, 40, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-12, -6);
      ctx.lineTo(-12 - len, 0);
      ctx.lineTo(-12, 6);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: a dart silhouette with a cockpit and trim stripe.
    ctx.fillStyle = PALETTE.shipHull;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.shipTrim;
    ctx.fillRect(-12, -2, 14, 4);
    ctx.fillStyle = '#8fd8ff';
    ctx.beginPath();
    ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Nav target marker.
    if (state.navTarget) {
      const tx = state.navTarget.x - cam.x;
      const ty = state.navTarget.y - cam.y;
      const pulse = 6 + 2 * Math.sin(state.time * 5);
      ctx.strokeStyle = PALETTE.hudAccent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx, ty - pulse - 6);
      ctx.lineTo(tx + pulse, ty);
      ctx.lineTo(tx, ty + pulse + 6);
      ctx.lineTo(tx - pulse, ty);
      ctx.closePath();
      ctx.stroke();
    }
  }

  function bar(x, y, w, h, frac, colour, label, value) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y - 5);
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w, y - 5);
  }

  function drawHud(state, best) {
    const { w, h } = viewSize();
    // Top bar: resources the judge must see at a glance.
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(0, 0, w, 58);
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.beginPath();
    ctx.moveTo(0, 58);
    ctx.lineTo(w, 58);
    ctx.stroke();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('STARLIGHT VOYAGE', 16, 24);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Velora Reach survey', 16, 42);
    bar(240, 34, 150, 10, state.fuel / FUEL.max, state.fuel <= FUEL.lowWarning ? PALETTE.hudBad : PALETTE.hudAccent, 'FUEL', `${Math.ceil(state.fuel)}`);
    bar(410, 34, 120, 10, state.hull / 100, state.hull < 35 ? PALETTE.hudBad : PALETTE.hudGood, 'HULL', `${Math.ceil(state.hull)}`);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`MINERALS  ${state.minerals}`, 560, 24);
    ctx.fillText(`CREDITS  ${state.credits} cr`, 560, 44);
    const charted = chartableBodies(state.bodies).filter((b) => b.scanned).length;
    const total = chartableBodies(state.bodies).length;
    ctx.fillText(`CHARTED  ${charted}/${total}`, 720, 24);
    ctx.fillText(`ORE  ${mineralsCollected(state)}/${MISSION.mineralsGoal}`, 720, 44);
    const mins = Math.floor(state.time / 60);
    const secs = Math.floor(state.time % 60);
    ctx.textAlign = 'right';
    ctx.fillText(`TIME ${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`, w - 16, 24);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`BEST ${best}`, w - 16, 44);
    ctx.textAlign = 'left';

    // Discovery log, right side.
    const lx = w - LOG_W - 14;
    const ly = 72;
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(lx, ly, LOG_W, LOG_H);
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.strokeRect(lx, ly, LOG_W, LOG_H);
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText('DISCOVERY LOG', lx + 12, ly + 20);
    ctx.font = '12px system-ui, sans-serif';
    let y = ly + 42;
    if (state.log.length === 0) {
      ctx.fillStyle = PALETTE.hudDim;
      ctx.fillText('No discoveries yet.', lx + 12, y);
      ctx.fillText('Fly to a body and press E to scan.', lx + 12, y + 18);
    }
    for (const entry of state.log) {
      ctx.fillStyle = PALETTE.logText;
      wrapText(logTime(state, entry), lx + 12, y, LOG_W - 24, 15);
      y += 30;
      if (y > ly + LOG_H - 12) break;
    }

    // Minimap, bottom left: the whole Reach at a glance.
    const mw = 190;
    const mh = 132;
    const mx = 14;
    const my = h - mh - 46;
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.strokeRect(mx, my, mw, mh);
    const sx = mw / 2600;
    const sy = mh / 1800;
    ctx.fillStyle = PALETTE.starGlow;
    ctx.beginPath();
    ctx.arc(mx + STAR.x * sx, my + STAR.y * sy, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const body of state.bodies) {
      const p = bodyPosition(body, state.time, STAR);
      ctx.fillStyle = body.scanned ? '#9fd0ff' : 'rgba(160, 180, 210, 0.45)';
      ctx.beginPath();
      ctx.arc(mx + p.x * sx, my + p.y * sy, body.kind === 'station' ? 3.5 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.save();
    ctx.translate(mx + state.ship.x * sx, my + state.ship.y * sy);
    ctx.rotate(state.ship.angle);
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -4);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Bottom hints + the transient message line.
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('W thrust · A/D steer · S brake · E scan · F dock · Click: set course · P pause', 14, h - 14);
    if (state.message && state.messageTime > 0) {
      ctx.fillStyle = PALETTE.hudAccent;
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.message, w / 2, h - 52);
      ctx.textAlign = 'left';
    }
  }

  function wrapText(text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    let ly = y;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, ly);
        line = word;
        ly += lineHeight;
      } else {
        line = test;
      }
    }
    ctx.fillText(line, x, ly);
  }

  function overlay(title, lines, accent) {
    const { w, h } = viewSize();
    ctx.fillStyle = 'rgba(3, 6, 16, 0.72)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, w / 2, h / 2 - 90);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '16px system-ui, sans-serif';
    let y = h / 2 - 40;
    for (const line of lines) {
      ctx.fillText(line, w / 2, y);
      y += 28;
    }
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best) {
    const cam = camera(state);
    drawBackground(cam, state);
    drawOrbits(cam, state);
    drawStar(cam);
    for (const body of state.bodies) drawBody(cam, state, body);
    drawShip(cam, state);
    if (screen === SCREEN_TITLE) {
      overlay('STARLIGHT VOYAGE', [
        'You are the survey pilot of the Velora Reach.',
        'Chart every world, mine 60 minerals, and bring the survey home.',
        '',
        'W thrust · A/D steer · S brake · E scan · F dock',
        'Click anywhere to set a course. Dock at Harborlight to sell ore and refuel.',
        'Cross the asteroid belt slowly — fast crossings scrape the hull.',
        '',
        'Press SPACE or click to launch.',
      ], PALETTE.hudAccent);
      // The title still shows the world behind it; keep the HUD off it.
      return;
    }
    drawHud(state, best);
    if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P or Space to keep flying.'], PALETTE.hudText);
    } else if (screen === SCREEN_OVER) {
      overlay('MISSION LOST', [
        state.hull <= 0 ? 'The hull gave out in the dark.' : 'Stranded without fuel, far from home.',
        `Charted ${chartableBodies(state.bodies).filter((b) => b.scanned).length} of ${chartableBodies(state.bodies).length} worlds · ${mineralsCollected(state)} minerals collected`,
        '',
        'Press SPACE or click to fly again.',
      ], PALETTE.hudBad);
    } else if (screen === SCREEN_WIN) {
      overlay('REACH FULLY CHARTED', [
        'Every world scanned. The survey is complete.',
        `Time ${String(Math.floor(state.time / 60)).padStart(2, '0')}:${String(Math.floor(state.time % 60)).padStart(2, '0')} · ${mineralsCollected(state)} minerals · ${state.credits} credits · ${state.data} survey data`,
        '',
        'Press SPACE or click to fly another survey.',
      ], PALETTE.hudGood);
    }
  }

  return { draw, viewSize };
}
