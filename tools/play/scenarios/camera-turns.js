// How fast the picture turns as the camera goes from one kind of shot to another: out of the title, into a talk with a friend, into
// each friend's game and out of it again, and into the world's vehicle and out of it. More than half a turn a second is marked: it whips.
// A picture that is another one from one frame to the next, and rests before and after, is a cut. One place is known to be too
// quick: out of the Long Jump, in the canyon, the picture turns at 224 degrees a second for a moment.
//   WORLDS=airfield,castle GAMES=drawing,balancing (all six by default) SIDES=0,90,180,270 (where Milo stands round the friend, in degrees)
//   TURN=180 (the vehicle is climbed into with the camera turned so far round from behind it) NEXT=1 (each game's second round as well)
//   TRACE=1 (every frame round the quickest turn, wherever it whips)
//   CALM=1 (as someone sees it who asks for less motion: all of these must be cuts, and the picture must not slide after them either)
module.exports = async (page, h) => {
  const { W, until, cards, teleport } = require('../common')(page, h);
  const worlds = (process.env.WORLDS || 'airfield').split(',');
  const sides = (process.env.SIDES || '0,120,240').split(',').map(Number);
  const calm = Boolean(process.env.CALM);
  if (calm) await page.emulateMedia({ reducedMotion: 'reduce' });
  let whips = 0;
  let slides = 0;
  // Notes the camera in every frame, by the game's own clock, which stands still when the page does.
  await W(() => {
    const { runtime, game } = window.__WONDER__;
    window.__TURNS__ = [];
    const look = () => {
      requestAnimationFrame(look);
      const now = window.__WONDER__.camera();
      const seen = window.__TURNS__;
      if (!now || seen.at(-1)?.t === runtime.time) return;
      const { phase, dialog, activity, minigame, drive } = game.getState();
      const what = [phase, dialog && 'talk', activity && `${activity.id} ${activity.round} ${activity.status}`, minigame && 'mat', drive?.mode, runtime.shot && 'shot', document.querySelector('dialog[open]') && 'card'];
      seen.push({ t: runtime.time, ...now, what: what.filter(Boolean).join(', ') });
    };
    requestAnimationFrame(look);
  });
  const deg = (v) => Math.round((v * 180) / Math.PI);
  const during = async (name, act, ms) => {
    await W(() => { window.__TURNS__ = []; });
    await act();
    await h.wait(ms);
    const frames = await W(() => window.__TURNS__);
    // How fast the camera moves and turns from each frame to the next; a frame that took too long tells nothing of it.
    const steps = frames.slice(1).map((now, i) => {
      const last = frames[i];
      const dt = now.t - last.t;
      if (dt > 0.099) return { quick: 0, move: 0, dt: 0 };
      const yaw = Math.atan2(Math.sin(now.yaw - last.yaw), Math.cos(now.yaw - last.yaw));
      return { quick: Math.hypot(yaw, now.down - last.down) / dt, move: Math.hypot(now.x - last.x, now.y - last.y, now.z - last.z) / dt, dt };
    });
    // In one frame somewhere else, and at rest before and after that: a cut, which is no whipping round.
    const cut = ({ move }, i) => move > 60 && move > 8 * Math.max(steps[i - 1]?.move ?? 0, steps[i + 1]?.move ?? 0);
    const turns = steps.map((step, i) => (cut(step, i) ? 0 : step.quick));
    const most = Math.max(0, ...turns);
    const over = steps.reduce((sum, { dt }, i) => sum + (turns[i] > Math.PI ? dt : 0), 0);
    const cuts = steps.filter(cut).length;
    if (over > 0) whips++;
    // How far it goes without a cut, if nothing carries Milo along.
    const slid = calm && !frames.some(({ what }) => what.includes('driving')) ? steps.reduce((sum, step, i) => sum + (cut(step, i) ? 0 : step.move * step.dt), 0) : 0;
    if (slid > 3) slides++;
    h.log(name.padEnd(44), `${deg(most)} degrees a second at the most${over > 0 ? `, OVER 180 for ${over.toFixed(2)} s` : ''}, ${deg(Math.max(0, ...frames.map(({ down }) => down)))} down${cuts > 0 ? `, ${cuts} cut` : ''}${slid > 3 ? `, SLIDES ${slid.toFixed(1)} m` : ''}`);
    if ((over > 0 || slid > 3) && process.env.TRACE) {
      const fast = steps.map((step, i) => (cut(step, i) ? 0 : step.move));
      const quick = (over > 0 ? turns.indexOf(most) : fast.indexOf(Math.max(...fast))) + 1;
      for (const { t, x, y, z, yaw, down, what } of frames.slice(Math.max(0, quick - 4), quick + 5)) h.log(' '.repeat(6), t.toFixed(3), [x, y, z].map((v) => v.toFixed(1)).join(' '), 'yaw', deg(yaw), 'down', deg(down), what);
    }
  };
  /** After some games he is still at the wheel, or in the saddle: there he gets out before he walks on. */
  const getOut = async (world) => {
    if (await W(() => window.__WONDER__.game.getState().drive?.mode === 'driving')) await during(`${world}: out of the vehicle`, () => W(() => window.__WONDER__.game.getState().hopKart()), 2400);
  };
  for (const world of worlds) {
    await W((id) => window.__WONDER__.progress.getState().travel(id), world);
    await until((id) => window.__WONDER__.world.id === id && window.__WONDER__.game.getState().worldReady, world, 180000);
    if (await W(() => window.__WONDER__.game.getState().phase) === 'menu') {
      await h.wait(1500);
      await during(`${world}: out of the title`, () => page.locator('.menu__play').click({ force: true }), 2600);
    }
    await h.wait(1500);
    const friends = await W(() => window.__WONDER__.world.npcs.map(({ id, x, z }) => ({ id, x, z })));
    const only = process.env.GAMES?.split(',');
    const games = await W((names) => {
      const { world, games } = window.__WONDER__;
      return world.puzzles.filter((id) => !names || names.includes(id)).map((id) => ({ id, host: games[id].host }));
    }, only ?? null);
    for (const { id, host } of games) {
      const friend = friends.find((one) => one.id === host);
      for (const side of sides) {
        const way = (side * Math.PI) / 180;
        // Beside the friend, looking at them.
        await teleport(friend.x + Math.sin(way) * 1.9, friend.z + Math.cos(way) * 1.9, way + Math.PI);
        await h.wait(1500);
        const near = await until((who) => window.__WONDER__.game.getState().nearbyNpc === who, host, 2500);
        if (near) await during(`${world}: talk to ${host} from ${side}`, () => W(() => window.__WONDER__.game.getState().interact()), 1500);
        await during(`${world}: ${id} begins from ${side}`, () => W((game) => { const g = window.__WONDER__.game.getState(); if (g.dialog) window.__WONDER__.game.setState({ dialog: null }); g.startMinigame(game); }, id), 2600);
        if (side === sides[0] && process.env.NEXT) {
          await W(() => { const a = window.__WONDER__.game.getState().activity; if (a) window.__WONDER__.game.setState({ activity: { ...a, status: 'round-complete' } }); });
          await h.wait(400);
          await during(`${world}: ${id}, the next round`, () => W(() => window.__WONDER__.game.getState().nextActivity()), 2600);
        }
        await during(`${world}: ${id} is left`, () => W(() => { const g = window.__WONDER__.game.getState(); if (g.activity) g.leaveActivity(); else g.exitMinigame(); }), 2600);
        await cards();
        await getOut(world);
      }
    }
    // The vehicle, if there is one: climbed into with the camera turned round it.
    const kart = await W(() => { const k = window.__WONDER__.game.getState().drive?.kart; return k && { x: k.x, z: k.z, yaw: k.yaw }; });
    if (kart) {
      for (const turn of (process.env.TURN || '90,150,180').split(',').map(Number)) {
        const at = await W(() => { const k = window.__WONDER__.game.getState().drive.kart; return { x: k.x, z: k.z, yaw: k.yaw }; });
        await teleport(at.x + Math.cos(at.yaw) * 2.6, at.z - Math.sin(at.yaw) * 2.6, at.yaw);
        await h.wait(900);
        // As much as a finger drags the picture round: 0.006 radians for a point.
        await W((round) => { const { input, runtime } = window.__WONDER__; let more = round - runtime.camera.yaw; more = Math.atan2(Math.sin(more), Math.cos(more)); input.cameraDragX -= more / 0.006; }, at.yaw + (turn * Math.PI) / 180);
        await h.wait(1500);
        await during(`${world}: into the vehicle, ${turn} round`, () => W(() => window.__WONDER__.game.getState().hopKart()), 2400);
        await during(`${world}: out of it`, () => W(() => window.__WONDER__.game.getState().hopKart()), 2400);
      }
    }
  }
  h.log(whips === 0 ? 'the picture never whips round' : `the picture whips round ${whips} times`);
  if (calm) h.log(slides === 0 ? 'and it never slides' : `and it slides ${slides} times`);
  if (whips + slides > 0) throw new Error('the picture is not calm everywhere');
};
