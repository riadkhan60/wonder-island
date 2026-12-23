// Milo takes the two rides of Lantern Fair, the helter-skelter and the carousel, and visits Vera's batlings on their rail.
//
//   node tools/play/play.js tools/play/scenarios/funfair-rides.js 1280 720
//   DO=helter,carousel,rail    only some of it
//   EARLY=1                    gets off each ride half way, instead of riding to its end
//   TOUCH=1                    by the buttons on the screen, with a finger
//
// Pictures: tools/play/shots/ride-<which>-<moment>-<width>.png
module.exports = async (page, h) => {
  const { toWorld, teleport, tap, until, W } = require('../common')(page, h);
  const wide = page.viewportSize().width;
  const what = (process.env.DO || 'helter,carousel,rail').split(',');
  const touch = process.env.TOUCH === '1';
  const now = () => W(() => {
    const { runtime, game } = window.__WONDER__;
    const { player: p, carry, shot } = runtime;
    const f = (v) => +v.toFixed(2);
    const { fairRide: ride, nearFairRide: near } = game.getState();
    return { near, on: ride && ride.id, after: ride ? f(runtime.time - ride.since) : null, at: [f(p.x), f(p.y), f(p.z)], pose: carry && carry.pose, grounded: p.grounded, shot: !!shot };
  });
  /** Turns the camera to look a way. It goes back to where a player last turned it, so it is turned as a drag would. */
  const turnTo = (yaw) => W((to) => {
    const { runtime, input } = window.__WONDER__;
    input.cameraDragX = -Math.atan2(Math.sin(to - runtime.camera.yaw), Math.cos(to - runtime.camera.yaw)) / 0.006;
    runtime.camera.yaw = to;
  }, yaw);
  /** Presses the button that is there for a ride, by key or by finger. */
  const press = async () => {
    if (!touch) return tap('e', 120);
    const button = page.locator('.hop-off, .pad__talk, .kart-pad__action, .talk-prompt').last();
    if (await button.count()) await button.tap({ force: true });
    else h.log('!! no button to touch');
  };
  /** Waits until the ride has gone on for so long. */
  const after = (seconds) => until((s) => { const { game, runtime } = window.__WONDER__; const ride = game.getState().fairRide; return !ride || runtime.time - ride.since >= s; }, seconds, 90000);
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'high');
  await toWorld('funfair');
  const ride = async (name, x, z, yaw, moments, half) => {
    await teleport(x, z, yaw);
    await h.wait(1200);
    h.log(name, 'before:', JSON.stringify(await now()));
    await h.shot(`ride-${name}-before-${wide}`);
    await press();
    for (const moment of moments) {
      if (process.env.EARLY === '1' && moment > half) break;
      await after(moment);
      await h.shot(`ride-${name}-${String(moment).replace('.', '_')}-${wide}`);
      h.log(' ', JSON.stringify(await now()));
    }
    if (process.env.EARLY === '1') {
      await press();
      await h.wait(500);
      h.log('hopped off:', JSON.stringify(await now()));
    } else {
      h.log('over by itself:', await until(() => window.__WONDER__.game.getState().fairRide === null, null, 120000), JSON.stringify(await now()));
    }
    await h.wait(700);
    await h.shot(`ride-${name}-after-${wide}`);
    await h.wait(2500);
    h.log('a little later:', JSON.stringify(await now()));
    await h.shot(`ride-${name}-later-${wide}`);
    // He is free: he can walk away.
    await h.hold('s', 700);
    h.log('and away:', JSON.stringify(await now()));
  };
  if (what.includes('helter')) await ride('helter', -32.6, -33.6, -1.55, [0.9, 2.35, 4.6, 7.4, 8.3, 10, 12.4, 15, 17.2, 19.7], 12);
  if (what.includes('carousel')) await ride('carousel', -23.2, 12.6, -1.1, [0.4, 1.2, 5, 10, 16, 22], 10);
  if (what.includes('rail')) {
    // All five are home: the end of the rescue, told to the store as if Milo had brought them.
    await teleport(26, -24, 2.9);
    await turnTo(2.9);
    await W(() => {
      const { progress, world } = window.__WONDER__;
      const state = progress.getState();
      const found = world.mission.littleOnes.map((one) => one.id);
      progress.setState({ progress: { ...state.progress, funfair: { ...state.progress.funfair, found, mission: 'complete' } } });
    });
    for (const [name, wait] of [['up', 1500], ['hanging', 3500]]) {
      await h.wait(wait);
      await h.shot(`ride-rail-${name}-${wide}`);
    }
    await teleport(28, -29.6, Math.PI);
    await turnTo(Math.PI);
    await h.wait(1800);
    await h.shot(`ride-rail-near-${wide}`);
  }
};
