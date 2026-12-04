// Starlight Survey — every tuning number, colour and place in one file.
// The screen shows a fixed 1280x720 view into a 2400x1600 sector; the renderer
// scales that view to the window, so no rule here depends on screen size.
// You fly the survey ship SS Wayfinder across the Kestrel Reach, scan all six
// sites, and bring the lumen crystals home before fuel or hull runs out.

export const VIEW = { width: 1280, height: 720 };
export const SECTOR = { width: 2400, height: 1600 };

export const STEP = 1 / 60;
export const SHIP_RADIUS = 14;
export const THRUST = 420;
export const TOP_SPEED = 280;
export const DRAG = 0.55;
export const BRAKE_FORCE = 3.2;
export const SCAN_REACH = 90;
export const SCAN_TIME = 4;
export const FUEL_BURN_THRUST = 1.7;
export const FUEL_BURN_IDLE = 0.12;
export const POD_FUEL = 30;
export const POD_CRYSTALS = 4;
export const ROCK_DAMAGE = 8;
export const HIT_PAUSE = 1.0;
export const DOCK_REACH = 70;
export const DOCK_FIX = 25;

export const START_FUEL = 100;
export const START_HULL = 100;
export const MAX_BONUS = 420;

/** The six sites worth reaching. `crystals` is what a finished survey is worth. */
export const SITES = [
  { id: 'verdania', name: 'Verdania', kind: 'garden', x: 420, y: 360, radius: 64, colour: '#5cb56d', glow: '#2e7d46', crystals: 48, note: 'A green garden world — rivers, forests, and breathable air.' },
  { id: 'cinder', name: 'Cinder', kind: 'volcanic', x: 2010, y: 400, radius: 58, colour: '#e8703a', glow: '#8a2f14', crystals: 52, note: 'A volcanic world, its lava flows glowing through the cracks.' },
  { id: 'frostbite', name: 'Frostbite', kind: 'ice', x: 1620, y: 1240, radius: 46, colour: '#a8d8ea', glow: '#4d7d99', crystals: 44, note: 'An ice moon with frozen seas — and something shining under the ice.' },
  { id: 'reef', name: 'Gilded Reef', kind: 'reef', x: 880, y: 1290, radius: 72, colour: '#f2c94c', glow: '#8a6d1f', crystals: 60, note: 'A gold-rich asteroid field, dense with drifting rock.' },
  { id: 'hollow', name: 'The Hollow', kind: 'ringed', x: 520, y: 1180, radius: 78, colour: '#c9a0e8', glow: '#6b4d99', crystals: 56, note: 'A ringed giant, its bands hiding old wreckage.' },
  { id: 'whisper', name: 'Whisper Nebula', kind: 'nebula', x: 2050, y: 1150, radius: 66, colour: '#e88ac0', glow: '#8a3d6b', crystals: 64, note: 'A pink nebula that hums on the long-range band. Nobody knows why.' },
];

export const ANCHORAGE = { name: 'Kestrel Anchorage', x: 1200, y: 780, radius: 46 };

export const FUEL_PODS = [
  { x: 760, y: 700 },
  { x: 1560, y: 620 },
  { x: 1080, y: 1120 },
  { x: 1980, y: 820 },
  { x: 640, y: 940 },
];

export const COLOURS = {
  space: '#04060e',
  hud: '#101623',
  hudLine: '#2c3850',
  panel: '#131a2b',
  panelLine: '#31405d',
  ink: '#eef1f5',
  dim: '#98a3b4',
  gold: '#f2c94c',
  cyan: '#6fd3e0',
  green: '#6fbf5a',
  red: '#e5534b',
  orange: '#e8703a',
  hull: '#e8ecf2',
  hullTrim: '#6fd3e0',
  logInk: '#c9d4e8',
  marker: '#f2c94c',
  scan: '#6fd3e0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best survey score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-survey.best';
