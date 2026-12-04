// The sector itself: the ship, the six sites, fuel, hull, crystals, the discovery
// log and the win/lose rules. Pure numbers — no drawing, no DOM — so the same
// sector drives the live game and the deterministic screenshot scenes.

import {
  ANCHORAGE, BRAKE_FORCE, DOCK_FIX, DOCK_REACH, DRAG, FUEL_BURN_IDLE,
  FUEL_BURN_THRUST, FUEL_PODS, HIT_PAUSE, MAX_BONUS, POD_CRYSTALS, POD_FUEL,
  ROCK_DAMAGE, SCAN_REACH, SCAN_TIME, SECTOR, SHIP_RADIUS, SITES, START_FUEL,
  START_HULL, STEP, THRUST, TOP_SPEED,
} from './config.js';
import { sfx } from './sound.js';

export const EVENT_OVER = 1;
export const EVENT_WIN = 2;

const ROCK_COUNT = 16;

function stamp(seconds) {
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Build a sector from a seeded random stream. Decoration is fixed per seed so a
 * screenshot seed always paints the same sky. */
export function createSector(random) {
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [150, 90, 45][layer];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: random() * SECTOR.width,
        y: random() * SECTOR.height,
        r: 0.6 + random() * (layer + 1) * 0.55,
        layer,
        phase: random() * Math.PI * 2,
      });
    }
  }
  const clouds = [];
  const cloudColours = ['#3a2a6b', '#1f4d5e', '#5e2a4d', '#274a2a'];
  for (let i = 0; i < 7; i += 1) {
    clouds.push({
      x: 200 + random() * (SECTOR.width - 400),
      y: 200 + random() * (SECTOR.height - 400),
      r: 180 + random() * 220,
      colour: cloudColours[i % cloudColours.length],
    });
  }
  const rocks = [];
  for (let i = 0; i < ROCK_COUNT; i += 1) {
    const heading = random() * Math.PI * 2;
    const speed = 6 + random() * 14;
    const points = [];
    const n = 7 + Math.floor(random() * 3);
    for (let v = 0; v < n; v += 1) points.push(0.7 + random() * 0.5);
    rocks.push({
      x: 150 + random() * (SECTOR.width - 300),
      y: 150 + random() * (SECTOR.height - 300),
      vx: Math.cos(heading) * speed,
      vy: Math.sin(heading) * speed,
      r: 14 + random() * 18,
      rot: random() * Math.PI * 2,
      spin: (random() - 0.5) * 0.6,
      points,
    });
  }

  const sector = {
    random,
    stars,
    clouds,
    rocks,
    state: null,
    input: { tx: 0, ty: 0, brake: false, scan: false, dock: false },
    camera: { x: 0, y: 0 },
  };

  sector.reset = function reset() {
    sector.state = {
      time: 0,
      score: 0,
      crystals: 0,
      fuel: START_FUEL,
      hull: START_HULL,
      launched: false,
      craft: { x: ANCHORAGE.x, y: ANCHORAGE.y + 130, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
      course: null,
      scanning: null,
      sites: SITES.map((site) => ({ ...site, surveyed: false, progress: 0 })),
      pods: FUEL_PODS.map((pod) => ({ ...pod, taken: false })),
      log: [],
      paused: false,
      over: false,
      won: false,
      overReason: '',
      hitPause: 0,
      dockPause: 0,
      fuelWarned: false,
      tickSound: 0,
      timeBonus: 0,
    };
    sector.log('Launched from Kestrel Anchorage. Survey all six sites.');
    sector.log('WASD / arrows to fly — click a site to set a course, hold E to scan.');
  };

  sector.log = function log(text) {
    const state = sector.state;
    state.log.push({ t: stamp(state.time), text });
    if (state.log.length > 40) state.log.shift();
  };

  /** The nearest unsurveyed site whose edge is within scan reach, or null. */
  sector.nearestSite = function nearestSite() {
    const state = sector.state;
    let best = null;
    let bestGap = Infinity;
    for (const site of state.sites) {
      if (site.surveyed) continue;
      const gap = dist(site.x, site.y, state.craft.x, state.craft.y) - site.radius;
      if (gap < SCAN_REACH && gap < bestGap) {
        best = site;
        bestGap = gap;
      }
    }
    return best;
  };

  sector.surveyedTotal = function surveyedTotal() {
    return sector.state.sites.filter((site) => site.surveyed).length;
  };

  function completeSurvey(site) {
    const state = sector.state;
    site.surveyed = true;
    site.progress = 1;
    state.crystals += site.crystals;
    state.score += 100 + site.crystals;
    state.scanning = null;
    sector.log(`Surveyed ${site.name} — ${site.crystals} lumen crystals secured. ${site.note}`);
    sfx.scanDone();
    if (state.course && state.course.siteId === site.id) state.course = null;
    if (sector.surveyedTotal() === SITES.length) {
      state.won = true;
      state.timeBonus = Math.max(0, MAX_BONUS - Math.floor(state.time));
      state.score += state.timeBonus;
      sector.log(`All six sites surveyed. Mission complete — time bonus +${state.timeBonus}.`);
      sfx.win();
      return EVENT_WIN;
    }
    return 0;
  }

  /** Drift the rocks and clouds without touching the ship: the title screen's
   * living backdrop. Fuel never drains here. */
  sector.tickAmbient = function tickAmbient(dt) {
    for (const rock of sector.rocks) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.spin * dt;
      if (rock.x < 0) { rock.x = 0; rock.vx = Math.abs(rock.vx); }
      if (rock.x > SECTOR.width) { rock.x = SECTOR.width; rock.vx = -Math.abs(rock.vx); }
      if (rock.y < 0) { rock.y = 0; rock.vy = Math.abs(rock.vy); }
      if (rock.y > SECTOR.height) { rock.y = SECTOR.height; rock.vy = -Math.abs(rock.vy); }
    }
  };

  /** One fixed step of the live game. Returns EVENT_OVER / EVENT_WIN, or 0. */
  sector.tick = function tick(dt) {
    const state = sector.state;
    if (!state || state.paused || state.over || state.won || !state.launched) return 0;
    let events = 0;
    state.time += dt;
    state.hitPause = Math.max(0, state.hitPause - dt);
    state.dockPause = Math.max(0, state.dockPause - dt);
    const input = sector.input;
    const craft = state.craft;

    // --- thrust: manual keys, or the autopilot flying the plotted course ---
    let ax = 0;
    let ay = 0;
    let thrusting = false;
    let braking = false;
    if (input.tx !== 0 || input.ty !== 0) {
      const len = Math.hypot(input.tx, input.ty);
      ax = (input.tx / len) * THRUST;
      ay = (input.ty / len) * THRUST;
      thrusting = true;
      state.course = null;
    } else if (state.course) {
      const dx = state.course.x - craft.x;
      const dy = state.course.y - craft.y;
      const gap = Math.hypot(dx, dy);
      if (gap > 70) {
        // Ease off as the target nears, and brake when closing too fast, so the
        // ship arrives instead of overshooting it.
        const closing = (craft.vx * dx + craft.vy * dy) / gap;
        const wanted = 40 + gap * 0.5;
        if (gap < 300 && closing > wanted) {
          braking = true;
        } else {
          const power = gap < 240 ? 0.85 * (gap / 240) : 0.85;
          ax = (dx / gap) * THRUST * power;
          ay = (dy / gap) * THRUST * power;
          thrusting = true;
        }
      } else if (!state.course.arrived) {
        // First arrival: log it once. A site target stays plotted so the
        // autopilot keeps the ship in scan range and the scan runs itself;
        // completeSurvey clears the course when the site is done. A beacon
        // is done the moment the ship gets there.
        state.course.arrived = true;
        if (state.course.siteId) {
          const site = state.sites.find((s) => s.id === state.course.siteId);
          if (site) sector.log(`Arrived at ${site.name} — scanning. Hold E to scan faster.`);
        } else {
          sector.log('Arrived at nav beacon.');
          state.course = null;
        }
      }
      // Arrived at a site: hold still (drag bleeds the speed off) while the
      // scan runs; if the ship drifts back out, the autopilot re-engages.
    }
    if (thrusting) {
      craft.vx += ax * dt;
      craft.vy += ay * dt;
      craft.angle = Math.atan2(ay, ax);
      state.fuel = Math.max(0, state.fuel - FUEL_BURN_THRUST * dt);
    } else {
      state.fuel = Math.max(0, state.fuel - FUEL_BURN_IDLE * dt);
    }
    if (input.brake || braking) {
      craft.vx *= Math.max(0, 1 - BRAKE_FORCE * dt);
      craft.vy *= Math.max(0, 1 - BRAKE_FORCE * dt);
    }
    // Gentle drag keeps the ship controllable without killing the glide.
    craft.vx *= Math.max(0, 1 - DRAG * dt);
    craft.vy *= Math.max(0, 1 - DRAG * dt);
    const speed = Math.hypot(craft.vx, craft.vy);
    if (speed > TOP_SPEED) {
      craft.vx = (craft.vx / speed) * TOP_SPEED;
      craft.vy = (craft.vy / speed) * TOP_SPEED;
    }
    craft.x += craft.vx * dt;
    craft.y += craft.vy * dt;
    if (craft.x < SHIP_RADIUS) { craft.x = SHIP_RADIUS; craft.vx = Math.abs(craft.vx) * 0.4; }
    if (craft.x > SECTOR.width - SHIP_RADIUS) { craft.x = SECTOR.width - SHIP_RADIUS; craft.vx = -Math.abs(craft.vx) * 0.4; }
    if (craft.y < SHIP_RADIUS) { craft.y = SHIP_RADIUS; craft.vy = Math.abs(craft.vy) * 0.4; }
    if (craft.y > SECTOR.height - SHIP_RADIUS) { craft.y = SECTOR.height - SHIP_RADIUS; craft.vy = -Math.abs(craft.vy) * 0.4; }
    craft.thrusting = thrusting;
    if (speed > 12 && !thrusting) craft.angle = Math.atan2(craft.vy, craft.vx);

    // --- fuel ---
    if (!state.fuelWarned && state.fuel <= 20 && state.fuel > 0) {
      state.fuelWarned = true;
      sector.log('Warning: fuel low. Dock at Kestrel Anchorage or find a fuel pod.');
      sfx.warn();
    }
    if (state.fuel <= 0) {
      state.over = true;
      state.overReason = 'Out of fuel — the Wayfinder drifts dark between the stars.';
      sector.log(state.overReason);
      sfx.lose();
      return EVENT_OVER;
    }

    // --- scanning ---
    const inReach = sector.nearestSite();
    const autoScan = state.course && state.course.siteId && inReach && inReach.id === state.course.siteId;
    if ((input.scan || autoScan) && inReach) {
      if (!state.scanning || state.scanning.siteId !== inReach.id) {
        state.scanning = { siteId: inReach.id, progress: inReach.progress };
      }
      inReach.progress = Math.min(1, inReach.progress + dt / SCAN_TIME);
      state.scanning.progress = inReach.progress;
      state.tickSound += dt;
      if (state.tickSound > 0.5) {
        state.tickSound = 0;
        sfx.scanTick();
      }
      if (inReach.progress >= 1) events |= completeSurvey(inReach);
    } else {
      state.scanning = null;
      if (inReach && inReach.progress > 0) inReach.progress = Math.max(0, inReach.progress - dt * 0.25);
    }

    // --- fuel pods ---
    for (const pod of state.pods) {
      if (pod.taken) continue;
      if (dist(pod.x, pod.y, craft.x, craft.y) < 42) {
        pod.taken = true;
        state.fuel = Math.min(100, state.fuel + POD_FUEL);
        state.crystals += POD_CRYSTALS;
        state.score += 10;
        state.fuelWarned = false;
        sector.log(`Fuel pod collected — +${POD_FUEL} fuel, +${POD_CRYSTALS} crystals.`);
        sfx.pickup();
      }
    }

    // --- asteroids drift and hurt ---
    for (const rock of sector.rocks) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.spin * dt;
      if (rock.x < 0) { rock.x = 0; rock.vx = Math.abs(rock.vx); }
      if (rock.x > SECTOR.width) { rock.x = SECTOR.width; rock.vx = -Math.abs(rock.vx); }
      if (rock.y < 0) { rock.y = 0; rock.vy = Math.abs(rock.vy); }
      if (rock.y > SECTOR.height) { rock.y = SECTOR.height; rock.vy = -Math.abs(rock.vy); }
      const gap = dist(rock.x, rock.y, craft.x, craft.y);
      if (gap < rock.r + SHIP_RADIUS && state.hitPause <= 0) {
        state.hull = Math.max(0, state.hull - ROCK_DAMAGE);
        state.hitPause = HIT_PAUSE;
        const shove = Math.atan2(craft.y - rock.y, craft.x - rock.x);
        craft.vx += Math.cos(shove) * 160;
        craft.vy += Math.sin(shove) * 160;
        sector.log(`Hull hit — asteroid strike, −${ROCK_DAMAGE} hull.`);
        sfx.hit();
        if (state.hull <= 0) {
          state.over = true;
          state.overReason = 'Hull breached — the Wayfinder is lost to the Reach.';
          sector.log(state.overReason);
          sfx.lose();
          return EVENT_OVER;
        }
      }
    }

    // --- docking at home base: refuel and patch the hull ---
    const baseGap = dist(ANCHORAGE.x, ANCHORAGE.y, craft.x, craft.y);
    if (baseGap < ANCHORAGE.radius + DOCK_REACH && input.dock && state.dockPause <= 0) {
      const fuelBefore = state.fuel;
      const hullBefore = state.hull;
      state.fuel = 100;
      state.hull = Math.min(100, state.hull + DOCK_FIX);
      state.fuelWarned = false;
      state.dockPause = 2;
      if (fuelBefore < 99 || hullBefore < 100) {
        sector.log(`Docked at ${ANCHORAGE.name} — fuel full, hull patched +${Math.round(state.hull - hullBefore)}.`);
        sfx.dock();
      }
    }
    return events;
  };

  // --- scripted states for the screenshot scenes: real sectors, stepped forward ---
  sector.stageScene = function stageScene(name) {
    sector.reset();
    const state = sector.state;
    state.launched = true;
    if (name === 'play') {
      const verdania = state.sites[0];
      const hollow = state.sites[4];
      verdania.surveyed = true;
      verdania.progress = 1;
      hollow.surveyed = true;
      hollow.progress = 1;
      state.crystals = verdania.crystals + hollow.crystals + 8;
      state.score = 2 * 100 + verdania.crystals + hollow.crystals + 20;
      state.fuel = 72;
      state.hull = 88;
      state.craft.x = 980;
      state.craft.y = 560;
      state.craft.vx = 120;
      state.craft.vy = -40;
      state.craft.angle = Math.atan2(-40, 120);
      state.course = { x: SITES[1].x, y: SITES[1].y, siteId: 'cinder', label: 'Cinder' };
      state.pods[0].taken = true;
      sector.log('Surveyed Verdania — 48 lumen crystals secured. A green garden world — rivers, forests, and breathable air.');
      sector.log('Surveyed The Hollow — 56 lumen crystals secured. A ringed giant, its bands hiding old wreckage.');
      sector.log('Fuel pod collected — +30 fuel, +4 crystals.');
      sector.log('Course set for Cinder. Hold E in range to scan.');
    } else if (name === 'survey') {
      const verdania = state.sites[0];
      const hollow = state.sites[4];
      verdania.surveyed = true;
      verdania.progress = 1;
      hollow.surveyed = true;
      hollow.progress = 1;
      const cinder = state.sites[1];
      cinder.progress = 0.62;
      state.crystals = verdania.crystals + hollow.crystals + 8;
      state.score = 2 * 100 + verdania.crystals + hollow.crystals + 20;
      state.fuel = 64;
      state.hull = 88;
      state.craft.x = cinder.x - cinder.radius - 60;
      state.craft.y = cinder.y + 40;
      state.craft.vx = 0;
      state.craft.vy = 0;
      state.craft.angle = 0;
      state.scanning = { siteId: 'cinder', progress: 0.62 };
      sector.log('Surveyed Verdania — 48 lumen crystals secured. A green garden world — rivers, forests, and breathable air.');
      sector.log('Surveyed The Hollow — 56 lumen crystals secured. A ringed giant, its bands hiding old wreckage.');
      sector.log('Scanning Cinder — 62%… hold steady, pilot.');
    } else if (name === 'end') {
      for (const site of state.sites) {
        site.surveyed = true;
        site.progress = 1;
      }
      state.crystals = SITES.reduce((sum, site) => sum + site.crystals, 0) + 20;
      state.timeBonus = 420;
      state.score = 6 * 100 + state.crystals + 50 + state.timeBonus;
      for (const pod of state.pods) pod.taken = true;
      state.fuel = 41;
      state.hull = 76;
      state.craft.x = 1900;
      state.craft.y = 1010;
      state.craft.vx = 0;
      state.craft.vy = 0;
      state.craft.angle = -Math.PI / 4;
      state.won = true;
      sector.log('Surveyed Verdania — 48 lumen crystals secured. A green garden world — rivers, forests, and breathable air.');
      sector.log('Surveyed Cinder — 52 lumen crystals secured. A volcanic world, its lava flows glowing through the cracks.');
      sector.log('Surveyed Frostbite — 44 lumen crystals secured. An ice moon with frozen seas — and something shining under the ice.');
      sector.log('Surveyed Gilded Reef — 60 lumen crystals secured. A gold-rich asteroid field, dense with drifting rock.');
      sector.log('Surveyed The Hollow — 56 lumen crystals secured. A ringed giant, its bands hiding old wreckage.');
      sector.log('Surveyed Whisper Nebula — 64 lumen crystals secured. A pink nebula that hums on the long-range band. Nobody knows why.');
      sector.log('All six sites surveyed. Mission complete — time bonus +420.');
    }
  };

  sector.reset();
  return sector;
}

/** Run the sector forward for `seconds` of game time at 1x speed. */
export function advance(sector, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) sector.tick(STEP);
}
