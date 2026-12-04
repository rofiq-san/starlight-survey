// Keyboard and pointer input. WASD / arrows thrust the ship, Space brakes, E scans
// the site in range (or docks at home base), and a click sets a nav course: click
// a site to fly to it and scan on arrival, click the base to fly home, click empty
// space for a nav beacon. The pause, sound and restart buttons in the HUD are
// clickable too. One-shot presses are queued as bit flags.

import { ANCHORAGE, SITES, VIEW } from './config.js';
import { isSilenced, setSilenced, sfx, wakeAudio } from './sound.js';
import { BUTTONS } from './render.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const CONFIRM_KEYS = new Set(['Space', 'Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const THRUST_DIRS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas, toField, sector) {
  let queued = 0;
  const held = new Set();

  function refreshThrust() {
    let tx = 0;
    let ty = 0;
    for (const code of held) {
      const dir = THRUST_DIRS[code];
      if (dir) {
        tx += dir[0];
        ty += dir[1];
      }
    }
    sector.input.tx = tx;
    sector.input.ty = ty;
  }

  /** The HUD button under a view point, or null. */
  function buttonAt(fx, fy) {
    return BUTTONS.find((b) => fx >= b.x && fx <= b.x + b.w && fy >= b.y && fy <= b.y + b.h) || null;
  }

  function clickAt(fx, fy) {
    const state = sector.state;
    wakeAudio();
    const button = buttonAt(fx, fy);
    if (button) {
      if (button.id === 'pause') queued |= ACTION_PAUSE;
      else if (button.id === 'sound') { setSilenced(!isSilenced()); sfx.click(); }
      else if (button.id === 'restart') queued |= ACTION_RESTART;
      return;
    }
    if (state.over || state.won) {
      queued |= ACTION_CONFIRM;
      return;
    }
    // View point -> sector point, then pick what was clicked.
    const wx = fx + sector.camera.x;
    const wy = fy + sector.camera.y;
    const site = SITES.find((s) => Math.hypot(s.x - wx, s.y - wy) < s.radius + 26);
    if (site) {
      state.course = { x: site.x, y: site.y, siteId: site.id, label: site.name };
      sector.log(`Course set for ${site.name}.`);
    } else if (Math.hypot(ANCHORAGE.x - wx, ANCHORAGE.y - wy) < ANCHORAGE.radius + 26) {
      state.course = { x: ANCHORAGE.x, y: ANCHORAGE.y, label: ANCHORAGE.name };
      sector.log(`Course set for ${ANCHORAGE.name} — dock with E to refuel.`);
    } else {
      state.course = { x: wx, y: wy, label: 'Nav beacon' };
    }
    sfx.click();
  }

  window.addEventListener('keydown', (event) => {
    wakeAudio();
    if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) queued |= ACTION_CONFIRM;
    } else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) queued |= ACTION_PAUSE;
    } else if (event.code === 'KeyR') {
      if (!event.repeat) queued |= ACTION_RESTART;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) { setSilenced(!isSilenced()); sfx.click(); }
    } else if (event.code === 'Space') {
      sector.input.brake = true;
    } else if (event.code === 'KeyE') {
      sector.input.scan = true;
      sector.input.dock = true;
    } else if (THRUST_DIRS[event.code]) {
      held.add(event.code);
      refreshThrust();
    } else {
      return;
    }
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') sector.input.brake = false;
    else if (event.code === 'KeyE') {
      sector.input.scan = false;
      sector.input.dock = false;
    } else if (THRUST_DIRS[event.code]) {
      held.delete(event.code);
      refreshThrust();
    }
  });

  // The browser can lose keyup while the tab is hidden: clear held keys on blur.
  window.addEventListener('blur', () => {
    held.clear();
    sector.input.tx = 0;
    sector.input.ty = 0;
    sector.input.brake = false;
    sector.input.scan = false;
    sector.input.dock = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const field = toField(event.clientX, event.clientY);
    clickAt(field.x, field.y);
  });

  return {
    takeActions() {
      const taken = queued;
      queued = 0;
      return taken;
    },
  };
}
