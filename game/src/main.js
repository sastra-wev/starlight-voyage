// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between five screens: title, play, paused, mission lost and mission won.
//
// ?seed=N fixes the star system. ?shot=start|play|scan|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, stepWorld, EVENT_DOCKED, EVENT_HIT, EVENT_LOW_FUEL, EVENT_OVER, EVENT_SCAN_DONE, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { steerTo } from './ship.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createWorld(createRandom(seed));
state.navTarget = null;
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, state, seed);
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let scanPingAt = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    state.navTarget = null;
    // A fresh survey with a new system.
    const fresh = createWorld(createRandom(Math.floor(Math.random() * 4294967296)));
    for (const key of Object.keys(fresh)) state[key] = fresh[key];
    state.navTarget = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Survey started. Fly to a body and press E to scan.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    const score = state.data + state.minerals * 10 + state.credits;
    if (score > best) {
      best = score;
      saveBest(best);
    }
    if (won) audio.fanfare();
    announce(won ? `Survey complete. Score ${score}.` : `Mission lost. Score ${score}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click) return;
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    // The canvas fills the window, so the click is already in viewport
    // (CSS) pixels; the camera is computed in the same space.
    const px = click.x;
    const py = click.y;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const camX = Math.max(0, Math.min(2600 - w, state.ship.x - w / 2));
    const camY = Math.max(0, Math.min(1800 - h, state.ship.y - h / 2));
    state.navTarget = { x: camX + px, y: camY + py };
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title screen drifts the world gently behind the text.
      stepWorld(state, { turn: 0, thrust: false, brake: false, scan: false, dock: false, target: null, steerTo }, STEP);
      return;
    }
    const control = {
      turn: input.turn(),
      thrust: input.thrust(),
      brake: input.brake(),
      scan: input.scanHeld(),
      dock: false,
      target: state.navTarget,
      steerTo,
    };
    const actions = input.takeActions();
    // Dock is edge-triggered on F; the world also docks after a slow dwell.
    if (actions & 8) control.dock = true;
    const events = stepWorld(state, control, STEP);
    if (state.navTarget && Math.hypot(state.navTarget.x - state.ship.x, state.navTarget.y - state.ship.y) < 30) {
      state.navTarget = null;
    }
    audio.setThrust(control.thrust && state.fuel > 0 ? 1 : 0);
    if (state.scanTarget && state.time - scanPingAt > 0.4) {
      scanPingAt = state.time;
      audio.scanPing(state.scanTarget.scanProgress);
    }
    if (events & EVENT_SCAN_DONE) audio.discovery();
    if (events & EVENT_DOCKED) audio.dock();
    if (events & (EVENT_HIT | EVENT_LOW_FUEL)) audio.warn();
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClick();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starlight Voyage. Press Space or click to launch the survey.');
  // Debug handle for headless playtests (read-only state inspection).
  window.__starlight = { state, getScreen: () => screen };
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
