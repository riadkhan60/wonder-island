// Pictures of the games on play mats, as each round begins, and where its pieces stand on the screen.
//
//   WORLDS=forest,snow ROUNDS=1,3 TAG=before TOUCH=1 node tools/play/play.js tools/play/scenarios/mats-look.js 390 664
//
// GAMES= plays only some; HELD=1 picks up the first piece; MISSES=2 puts it on a wrong place so many times. Each line
// also says what that picture costs to draw: ROUNDS=3 QUALITY=high at 1280 720 for the dearest of every game.
// Pictures: tools/play/shots/mat-<tag>-<game>-<round>-<width>.png
module.exports = async (page, h) => {
  const { W, until, toWorld } = require(process.env.COMMON || require('path').join(__dirname, '../common.js'))(page, h);
  const worlds = (process.env.WORLDS || 'forest').split(',');
  const rounds = (process.env.ROUNDS || '1,3').split(',').map(Number);
  const wanted = process.env.GAMES?.split(',');
  const { width } = page.viewportSize();
  const tag = process.env.TAG || 'now';
  await W((q) => window.__WONDER__.settings.getState().update({ quality: q, openWorlds: true }), process.env.QUALITY || 'medium');
  await toWorld(worlds[0]);
  if (process.env.VOICE !== '0') await require('../pretend-voice')(page);
  for (const world of worlds) {
    if ((await W(() => window.__WONDER__.world.id)) !== world) {
      await W((id) => window.__WONDER__.game.getState().takeOff(id), world);
      await until((id) => window.__WONDER__.world.id === id && window.__WONDER__.game.getState().flight === null && window.__WONDER__.game.getState().worldReady, world, 90000);
      await h.wait(500);
    }
    const ids = await W(() => { const w = window.__WONDER__; const hosts = new Set(w.world.npcs.filter((n) => n.stage).map((n) => n.id)); return Object.values(w.games).filter((g) => hosts.has(g.host)).map((g) => g.id); });
    for (const id of ids.filter((g) => !wanted || wanted.includes(g))) {
      for (const round of rounds) {
        await W(([g, w, n]) => {
          const { progress, game } = window.__WONDER__;
          progress.getState().apply((p) => ({ ...p, [w]: { ...p[w], puzzles: { ...p[w].puzzles, [g]: n } } }));
          game.getState().startMinigame(g);
        }, [id, world, round - 1]);
        await h.wait(2300);
        if (process.env.HELD || process.env.MISSES) {
          await W((misses) => {
            const { game } = window.__WONDER__;
            const { items, targets } = game.getState().minigame.sort.round;
            game.getState().selectItem(items[0].id);
            const wrong = targets.find((t) => t.kind !== items[0].kind);
            for (let i = 0; i < misses; i++) game.getState().placeItem(items[0].id, wrong.id);
          }, +(process.env.MISSES || 0));
          await h.wait(+(process.env.AFTER || 1200));
        }
        await h.shot(`mat-${tag}-${id}-${round}-${width}`);
        h.log(JSON.stringify(await W(() => {
          const w = window.__WONDER__; const m = w.game.getState().minigame; const { stageInsets } = w.runtime;
          const { drawCalls, triangles } = w.stats();
          return { id: m.id, round: m.round, items: m.sort.round.items.length, targets: m.sort.round.targets.length, drawCalls, triangles, top: +stageInsets.top.toFixed(4), bottom: +stageInsets.bottom.toFixed(4), said: document.querySelector('.cheer')?.textContent };
        })));
        await W(() => window.__WONDER__.game.getState().exitMinigame());
        await h.wait(200);
      }
    }
  }
};
