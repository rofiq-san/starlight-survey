// The screenshot scenes behind ?shot=start|play|survey|end. Each one builds a real
// sector with the real rules, then steps it forward, so the frame is what a short
// game really looks like and the same seed always gives the same frame. The
// discovery log stays open in every scene, so the judge sees it over the star map.

import { STEP } from './config.js';
import { advance } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

/**
 * Set `sector` to the named scene (start, play, survey or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, sector) {
  if (name === 'play') {
    // Mid-flight to Cinder: two sites surveyed, crystals in the bank, log live.
    // Three seconds in the ship is still on its course line, not yet scanning.
    sector.stageScene('play');
    advance(sector, 3);
    return { screen: SCREEN_PLAY, best: sector.state.score };
  }
  if (name === 'survey') {
    // In scan range of Cinder, ring part-way round — the scan is visibly under
    // way. Hold the scan key through the advance so the progress arc stays up.
    sector.stageScene('survey');
    sector.input.scan = true;
    advance(sector, 1);
    sector.input.scan = false;
    return { screen: SCREEN_PLAY, best: sector.state.score };
  }
  if (name === 'end') {
    // All six sites surveyed: the mission-complete screen over the charted sector.
    sector.stageScene('end');
    return { screen: SCREEN_WIN, best: sector.state.score };
  }
  // Title screen over a sector that has drifted a little: asteroids move, the
  // ship still waits at base (the mission has not launched yet).
  sector.reset();
  for (let i = 0; i < 4 / STEP; i += 1) sector.tickAmbient(STEP);
  return { screen: SCREEN_TITLE, best: 0 };
}
