// Everything the player sees: the sector, the ship, the six sites, the HUD with
// fuel/hull/crystals/score/time, the site checklist, the discovery log, the
// minimap, and the title / paused / win / game-over screens. The view is a
// fixed 1280x720 window into the sector, scaled to the canvas with letterbox.

import {
  ANCHORAGE, COLOURS, FONT, SCAN_REACH, SECTOR, SHIP_RADIUS, SITES, VIEW,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

/** HUD buttons: [x, y, w, h, id] in view coordinates. input.js reads these. */
export const BUTTONS = [
  { id: 'pause', x: VIEW.width - 172, y: 10, w: 48, h: 28 },
  { id: 'sound', x: VIEW.width - 116, y: 10, w: 48, h: 28 },
  { id: 'restart', x: VIEW.width - 60, y: 10, w: 48, h: 28 },
];

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

function fmtClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function panel(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = COLOURS.ink;
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
  ctx.textAlign = 'left';
}

/** One site, painted by kind so each reads as a place of its own. */
function drawSite(ctx, site, time, showLabels) {
  const { x, y, radius: r } = site;
  const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 1.9);
  glow.addColorStop(0, site.glow + '55');
  glow.addColorStop(1, site.glow + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.9, 0, Math.PI * 2);
  ctx.fill();

  if (site.kind === 'nebula') {
    const cloud = ctx.createRadialGradient(x, y, 4, x, y, r * 1.5);
    cloud.addColorStop(0, 'rgba(232,138,192,0.85)');
    cloud.addColorStop(0.55, 'rgba(180,80,140,0.45)');
    cloud.addColorStop(1, 'rgba(120,40,90,0)');
    ctx.fillStyle = cloud;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd7ef';
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + time * 0.05;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.4, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (site.kind === 'reef') {
    ctx.fillStyle = '#8a6d1f';
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2 + 0.35;
      const rr = r * (0.35 + (i % 3) * 0.22);
      ctx.save();
      ctx.translate(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      ctx.rotate(a * 2);
      ctx.beginPath();
      ctx.moveTo(-11, -7);
      ctx.lineTo(9, -10);
      ctx.lineTo(13, 5);
      ctx.lineTo(-6, 11);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? '#c9a13a' : '#a8852c';
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#f2c94c';
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = site.colour;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (site.kind === 'garden') {
      ctx.fillStyle = '#2f7d46';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.3, y - r * 0.2, r * 0.42, r * 0.26, 0.5, 0, Math.PI * 2);
      ctx.ellipse(x + r * 0.35, y + r * 0.3, r * 0.3, r * 0.2, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.1, y - r * 0.55, r * 0.5, r * 0.14, 0.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (site.kind === 'volcanic') {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.6, y - r * 0.1);
      ctx.lineTo(x - r * 0.1, y + r * 0.25);
      ctx.lineTo(x + r * 0.3, y - r * 0.2);
      ctx.moveTo(x + r * 0.1, y + r * 0.5);
      ctx.lineTo(x + r * 0.55, y + r * 0.15);
      ctx.stroke();
      ctx.fillStyle = '#5e1f0e';
      ctx.beginPath();
      ctx.arc(x + r * 0.3, y - r * 0.45, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (site.kind === 'ice') {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.7, y + r * 0.2);
      ctx.lineTo(x - r * 0.1, y - r * 0.3);
      ctx.lineTo(x + r * 0.5, y + r * 0.1);
      ctx.moveTo(x - r * 0.2, y + r * 0.6);
      ctx.lineTo(x + r * 0.4, y + r * 0.45);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.25, y - r * 0.5, r * 0.4, r * 0.16, -0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (site.kind === 'ringed') {
      ctx.strokeStyle = '#e8d5f7';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.45, r * 0.42, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#b48fd6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.65, r * 0.52, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Name tag under the site, and a surveyed seal over it. The title screen
  // hides the tags: its own text sits in the middle of the sector.
  if (!showLabels) return;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = site.surveyed ? COLOURS.green : COLOURS.ink;
  ctx.fillText(site.surveyed ? `✓ ${site.name}` : site.name, x, y + r + 10);
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = COLOURS.dim;
  ctx.fillText(site.surveyed ? 'surveyed' : `${site.crystals}◆`, x, y + r + 27);
  ctx.textAlign = 'left';
  if (site.surveyed) {
    ctx.strokeStyle = COLOURS.green;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r + 7, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawAnchorage(ctx, time, showLabels) {
  const { x, y, radius: r } = ANCHORAGE;
  const glow = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 2.1);
  glow.addColorStop(0, 'rgba(111,211,224,0.30)');
  glow.addColorStop(1, 'rgba(111,211,224,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8fa3c0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#5c6b85';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + time * 0.08;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45);
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.fillStyle = '#c9d4e8';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLOURS.cyan;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  if (!showLabels) return;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLOURS.ink;
  ctx.fillText(ANCHORAGE.name, x, y + r + 10);
  ctx.textAlign = 'left';
}

function drawCraft(ctx, craft, time) {
  ctx.save();
  ctx.translate(craft.x, craft.y);
  ctx.rotate(craft.angle);
  if (craft.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 5;
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(-12, -3.5);
    ctx.lineTo(-12 - flick * 0.55, 0);
    ctx.lineTo(-12, 3.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = COLOURS.hull;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLOURS.hullTrim;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-4, -5);
  ctx.lineTo(-4, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1b2436';
  ctx.beginPath();
  ctx.arc(4, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMinimap(ctx, sector, state) {
  const mw = 240;
  const mh = 160;
  const x0 = VIEW.width - mw - 12;
  const y0 = VIEW.height - mh - 12;
  const sx = mw / SECTOR.width;
  const sy = mh / SECTOR.height;
  ctx.fillStyle = '#101623';
  panel(ctx, x0, y0, mw, mh, 6);
  ctx.fill();
  ctx.strokeStyle = COLOURS.hudLine;
  ctx.lineWidth = 1;
  ctx.stroke();
  for (const site of state.sites) {
    ctx.fillStyle = site.surveyed ? COLOURS.green : site.colour;
    ctx.beginPath();
    ctx.arc(x0 + site.x * sx, y0 + site.y * sy, site.surveyed ? 3 : 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = COLOURS.cyan;
  ctx.fillRect(x0 + ANCHORAGE.x * sx - 3, y0 + ANCHORAGE.y * sy - 3, 6, 6);
  for (const pod of state.pods) {
    if (pod.taken) continue;
    ctx.fillStyle = COLOURS.gold;
    ctx.fillRect(x0 + pod.x * sx - 2, y0 + pod.y * sy - 2, 4, 4);
  }
  const cam = sector.camera;
  ctx.strokeStyle = 'rgba(238,241,245,0.5)';
  ctx.strokeRect(x0 + cam.x * sx, y0 + cam.y * sy, VIEW.width * sx, VIEW.height * sy);
  const cx = x0 + state.craft.x * sx;
  const cy = y0 + state.craft.y * sy;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx + 6, cy);
  ctx.lineTo(cx - 5, cy - 4);
  ctx.lineTo(cx - 5, cy + 4);
  ctx.closePath();
  ctx.fill();
  ctx.font = `bold 10px ${FONT}`;
  ctx.fillStyle = COLOURS.dim;
  ctx.fillText('SECTOR MAP', x0 + 8, y0 + 13);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const w = canvas.clientWidth || VIEW.width;
    const h = canvas.clientHeight || VIEW.height;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    scale = Math.min(w / VIEW.width, h / VIEW.height);
    offsetX = (w - VIEW.width * scale) / 2;
    offsetY = (h - VIEW.height * scale) / 2;
  }

  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }

  function drawHud(state, screen, best) {
    ctx.fillStyle = COLOURS.hud;
    ctx.fillRect(0, 0, VIEW.width, 48);
    ctx.fillStyle = COLOURS.hudLine;
    ctx.fillRect(0, 48, VIEW.width, 1);
    ctx.fillStyle = COLOURS.ink;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText('SS WAYFINDER', 14, 25);
    bar(ctx, 168, 15, 150, 18, state.fuel / 100, state.fuel <= 20 ? COLOURS.red : COLOURS.orange, 'FUEL', `${Math.ceil(state.fuel)}`);
    bar(ctx, 332, 15, 150, 18, state.hull / 100, state.hull <= 30 ? COLOURS.red : COLOURS.green, 'HULL', `${Math.ceil(state.hull)}`);
    ctx.fillStyle = COLOURS.gold;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(`◆ ${state.crystals}`, 500, 25);
    ctx.fillStyle = COLOURS.ink;
    ctx.fillText(`SCORE ${state.score}`, 600, 25);
    ctx.fillText(`TIME ${fmtClock(state.time)}`, 740, 25);
    ctx.fillStyle = COLOURS.ink;
    ctx.fillText(`SITES ${state.sites.filter((s) => s.surveyed).length}/6`, 850, 25);
    for (const button of BUTTONS) {
      ctx.fillStyle = COLOURS.panel;
      panel(ctx, button.x, button.y, button.w, button.h, 5);
      ctx.fill();
      ctx.strokeStyle = COLOURS.panelLine;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = COLOURS.ink;
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      const label = button.id === 'pause' ? (screen === SCREEN_PAUSED ? '▶' : 'II') : button.id === 'sound' ? '♪' : '↻';
      ctx.fillText(label, button.x + button.w / 2, button.y + button.h / 2 + 0.5);
      ctx.textAlign = 'left';
    }
    if (best > 0 && screen === SCREEN_TITLE) {
      ctx.fillStyle = COLOURS.dim;
      ctx.font = `13px ${FONT}`;
      ctx.fillText(`BEST ${best}`, 960, 25);
    }
  }

  function drawChecklist(state) {
    const x = 12;
    const y = 60;
    const w = 216;
    const h = 34 + state.sites.length * 24;
    ctx.fillStyle = COLOURS.panel;
    panel(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = COLOURS.hudLine;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = COLOURS.ink;
    ctx.font = `bold 12px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText('SURVEY SITES', x + 12, y + 17);
    state.sites.forEach((site, i) => {
      const rowY = y + 34 + i * 24 + 9;
      ctx.fillStyle = site.colour;
      ctx.beginPath();
      ctx.arc(x + 18, rowY, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = site.surveyed ? COLOURS.green : COLOURS.ink;
      ctx.font = `12px ${FONT}`;
      ctx.fillText(site.name, x + 30, rowY);
      ctx.fillStyle = site.surveyed ? COLOURS.green : COLOURS.dim;
      ctx.textAlign = 'right';
      ctx.fillText(site.surveyed ? '✓ done' : `${site.crystals}◆`, x + w - 12, rowY);
      ctx.textAlign = 'left';
    });
  }

  function drawLog(state) {
    const entries = state.log.slice(-5);
    const x = 12;
    const w = 540;
    const rowH = 19;
    const h = 30 + entries.length * rowH;
    const y = VIEW.height - h - 12;
    ctx.fillStyle = COLOURS.panel;
    panel(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = COLOURS.hudLine;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = COLOURS.ink;
    ctx.font = `bold 12px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText('DISCOVERY LOG', x + 12, y + 15);
    ctx.font = `12px ${FONT}`;
    entries.forEach((entry, i) => {
      ctx.fillStyle = COLOURS.dim;
      ctx.fillText(entry.t, x + 12, y + 30 + i * rowH + 9);
      ctx.fillStyle = COLOURS.logInk;
      ctx.fillText(entry.text, x + 56, y + 30 + i * rowH + 9);
    });
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(4,6,14,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = `bold 58px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(title, VIEW.width / 2, 168);
    ctx.fillStyle = COLOURS.ink;
    ctx.font = `16px ${FONT}`;
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW.width / 2, 232 + i * 26);
    });
    ctx.textAlign = 'left';
  }

  function draw(sector, state, screen, best) {
    resize();
    const time = state ? state.time : 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLOURS.space;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);

    if (!state) return;

    // Camera follows the ship, clamped to the sector.
    const cam = sector.camera;
    cam.x = clamp(state.craft.x - VIEW.width / 2, 0, SECTOR.width - VIEW.width);
    cam.y = clamp(state.craft.y - VIEW.height / 2, 0, SECTOR.height - VIEW.height);

    // Deep space.
    const space = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    space.addColorStop(0, '#070b1a');
    space.addColorStop(1, '#04060e');
    ctx.fillStyle = space;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    for (const cloud of sector.clouds) {
      const g = ctx.createRadialGradient(cloud.x, cloud.y, 10, cloud.x, cloud.y, cloud.r);
      g.addColorStop(0, cloud.colour + '44');
      g.addColorStop(1, cloud.colour + '00');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cloud.x, cloud.y, cloud.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const star of sector.stars) {
      const twinkle = 0.45 + 0.4 * Math.sin(time * 1.5 + star.phase);
      ctx.globalAlpha = star.layer === 2 ? twinkle : 0.55 + star.layer * 0.18;
      ctx.fillStyle = star.layer === 0 ? '#c9d4e8' : '#ffffff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(111,211,224,0.16)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, SECTOR.width, SECTOR.height);

    for (const site of state.sites) drawSite(ctx, site, time, screen !== SCREEN_TITLE);
    drawAnchorage(ctx, time, screen !== SCREEN_TITLE);
    for (const pod of state.pods) {
      if (pod.taken) continue;
      const pulse = 1 + Math.sin(time * 3 + pod.x) * 0.12;
      ctx.save();
      ctx.translate(pod.x, pod.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = COLOURS.gold;
      ctx.fillRect(-7 * pulse, -7 * pulse, 14 * pulse, 14 * pulse);
      ctx.strokeStyle = '#7a5f14';
      ctx.lineWidth = 2;
      ctx.strokeRect(-7 * pulse, -7 * pulse, 14 * pulse, 14 * pulse);
      ctx.restore();
      ctx.fillStyle = COLOURS.dim;
      ctx.font = `11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('+30 fuel', pod.x, pod.y + 22);
      ctx.textAlign = 'left';
    }
    for (const rock of sector.rocks) {
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(rock.rot);
      ctx.fillStyle = '#5d6675';
      ctx.beginPath();
      rock.points.forEach((p, i) => {
        const a = (i / rock.points.length) * Math.PI * 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rock.r * p, Math.sin(a) * rock.r * p);
        else ctx.lineTo(Math.cos(a) * rock.r * p, Math.sin(a) * rock.r * p);
      });
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#39404d';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Plotted course: dashed line and marker.
    if (state.course) {
      ctx.strokeStyle = COLOURS.marker;
      ctx.setLineDash([8, 7]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(state.craft.x, state.craft.y);
      ctx.lineTo(state.course.x, state.course.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.save();
      ctx.translate(state.course.x, state.course.y);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = COLOURS.marker;
      ctx.lineWidth = 2;
      ctx.strokeRect(-8, -8, 16, 16);
      ctx.restore();
      // The label hides while a scan is running: the SCANNING text sits in
      // the same place once the ship reaches the site.
      if (!state.scanning) {
        ctx.font = `bold 12px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = COLOURS.marker;
        ctx.fillText(state.course.label || 'Nav beacon', state.course.x, state.course.y - 20);
        ctx.textAlign = 'left';
      }
    }

    // Scan ring: dashed reach circle and progress arc around the ship.
    const inReach = sector.nearestSite();
    if (inReach && !inReach.surveyed && (state.scanning || state.course?.siteId === inReach.id)) {
      ctx.strokeStyle = COLOURS.scan;
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(inReach.x, inReach.y, inReach.radius + SCAN_REACH, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawCraft(ctx, state.craft, time);
    if (state.scanning) {
      const pct = Math.round(state.scanning.progress * 100);
      ctx.strokeStyle = COLOURS.scan;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(state.craft.x, state.craft.y, SHIP_RADIUS + 14, -Math.PI / 2, -Math.PI / 2 + state.scanning.progress * Math.PI * 2);
      ctx.stroke();
      ctx.font = `bold 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = COLOURS.scan;
      ctx.fillText(`SCANNING ${pct}% — hold E`, state.craft.x, state.craft.y - SHIP_RADIUS - 26);
      ctx.textAlign = 'left';
    } else if (inReach && !inReach.surveyed) {
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = COLOURS.scan;
      ctx.fillText(`Hold E to scan ${inReach.name}`, state.craft.x, state.craft.y - SHIP_RADIUS - 24);
      ctx.textAlign = 'left';
    }
    ctx.restore();

    drawHud(state, screen, best);
    if (screen === SCREEN_PLAY || screen === SCREEN_WIN || screen === SCREEN_OVER || screen === SCREEN_PAUSED) {
      drawChecklist(state);
      drawLog(state);
    }
    if (screen === SCREEN_PLAY || screen === SCREEN_WIN || screen === SCREEN_OVER) {
      drawMinimap(ctx, sector, state);
    }
    if (state.fuel <= 20 && state.fuel > 0 && screen === SCREEN_PLAY) {
      ctx.fillStyle = COLOURS.red;
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('⚠ LOW FUEL — dock at Kestrel Anchorage or grab a pod', VIEW.width / 2, 72);
      ctx.textAlign = 'left';
    }

    if (screen === SCREEN_TITLE) {
      overlay('STARLIGHT SURVEY', [
        'Pilot the survey ship SS Wayfinder across the Kestrel Reach.',
        'Scan all six sites and bring the lumen crystals home.',
        'WASD / arrows fly · Space brakes · E scans and docks · click a site to fly there',
        '',
        'CLICK OR PRESS SPACE TO LAUNCH',
      ], COLOURS.cyan);
      if (best > 0) {
        ctx.textAlign = 'center';
        ctx.fillStyle = COLOURS.gold;
        ctx.font = `bold 16px ${FONT}`;
        ctx.fillText(`BEST SCORE ${best}`, VIEW.width / 2, 500);
        ctx.textAlign = 'left';
      }
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P or click II to keep flying.'], COLOURS.ink);
    } else if (screen === SCREEN_WIN) {
      overlay('MISSION COMPLETE', [
        `All six sites surveyed — ${state.crystals} lumen crystals secured.`,
        `Time bonus +${state.timeBonus} · hull ${Math.ceil(state.hull)} · fuel ${Math.ceil(state.fuel)}`,
        `FINAL SCORE ${state.score}   ·   BEST ${Math.max(best, state.score)}`,
        '',
        'Press R or Space to fly again',
      ], COLOURS.gold);
    } else if (screen === SCREEN_OVER) {
      overlay('MISSION FAILED', [
        state.overReason,
        `FINAL SCORE ${state.score}   ·   BEST ${Math.max(best, state.score)}`,
        '',
        'Press R or Space to try again',
      ], COLOURS.red);
    }
  }

  return { draw, toField };
}
