// Plays one game on its mat as a child might, with a finger (or, with KEYS=1, with the keyboard alone), and tells what was said and when.
//
//   WORLD=forest GAME=colors ROUND=1 TOUCH=1 node tools/play/play.js tools/play/scenarios/mats-play.js 390 664
//
// It waits until the quiet help comes, touches a place with nothing in hand, the empty mat and the plate, misses three
// times and then puts every piece in its place. VOICE=0 plays without a voice. Pictures: tools/play/shots/play-<tag>-<step>-<width>.png
module.exports = async (page, h) => {
  const { W, until, toWorld } = require(process.env.COMMON || require('path').join(__dirname, '../common.js'))(page, h);
  const { width } = page.viewportSize();
  const [world, id, round, tag] = [process.env.WORLD || 'forest', process.env.GAME || 'colors', +(process.env.ROUND || 1), process.env.TAG || 'now'];
  const shot = (step) => h.shot(`play-${tag}-${id}-${step}-${width}`);
  await W((q) => window.__WONDER__.settings.getState().update({ quality: q, openWorlds: true }), process.env.QUALITY || 'medium');
  await toWorld(world);
  const voice = process.env.VOICE === '0' ? null : await require('../pretend-voice')(page);
  await W(([g, w, n]) => {
    const { progress, game, events, runtime } = window.__WONDER__;
    window.__said = [];
    events.on('minigame-again', ({ asked }) => window.__said.push([+runtime.time.toFixed(1), asked ? '(asked)' : '(again)']));
    events.on('celebration', ({ title }) => window.__said.push([+runtime.time.toFixed(1), `(card: ${title})`]));
    progress.getState().apply((p) => ({ ...p, [w]: { ...p[w], puzzles: { ...p[w].puzzles, [g]: n } } }));
    game.getState().startMinigame(g);
  }, [id, world, round - 1]);
  await h.wait(2500);
  /** Where the pieces and places are on the screen. */
  const spots = () => W(() => {
    const w = window.__WONDER__;
    const m = w.game.getState().minigame;
    const host = w.world.npcs.find((n) => n.id === w.games[m.id].host);
    const { items, targets } = m.sort.round;
    const layout = w.layoutStage(targets.length, items.length, innerWidth / innerHeight, w.stageShape(m.id));
    const at = (p, y) => w.project(host.stage.x + p.x, (host.stage.y ?? host.y) + y, host.stage.z + p.z);
    return {
      status: m.status, selected: m.selected, party: m.party, chosen: m.chosen, hint: m.hint, words: document.querySelector('.cheer')?.textContent,
      items: items.map((it, i) => ({ id: it.id, kind: it.kind, placed: it.id in m.sort.placed, ...at(layout.items[i], 0.4) })),
      targets: targets.map((t, i) => ({ id: t.id, kind: t.kind, ...at(layout.targets[i], 0.3) })),
      empty: at({ x: 0, z: layout.items[0].z + 1.15 }, 0.06),
    };
  });
  const press = async (p) => { await page.mouse.move(p.x, p.y); await page.mouse.down(); await h.wait(60); await page.mouse.up(); };
  const drag = async (a, b) => {
    await page.mouse.move(a.x, a.y); await page.mouse.down();
    for (let i = 1; i <= 8; i++) { await page.mouse.move(a.x + ((b.x - a.x) * i) / 8, a.y + ((b.y - a.y) * i) / 8); await h.wait(25); }
    await page.mouse.up();
  };
  const tell = async (what) => { const s = await spots(); h.log(what, JSON.stringify({ status: s.status, selected: s.selected, chosen: s.chosen, hint: s.hint, party: s.party, words: s.words })); return s; };
  await shot('start');
  if (process.env.KEYS) {
    for (let tries = 0; tries < 60; tries++) {
      const s = await spots();
      if (s.status !== 'playing') break;
      const held = s.items.find((i) => i.id === s.selected);
      const right = held && s.targets.find((t) => t.kind === held.kind);
      const go = held ? s.chosen === right.id : s.chosen !== null;
      await page.keyboard.press(go ? 'Space' : 'ArrowRight');
      await h.wait(350);
      if (tries === 1 || tries === 2) await shot(`keys${tries}`);
    }
    await tell('keys done');
    await h.wait(3500);
    await shot('keys-end');
    h.log('Milo stands at', JSON.stringify(await W(() => { const { x, z } = window.__WONDER__.runtime.player; return { x, z }; })));
  } else {
    let s = await spots();
    if (!process.env.QUICK) {
      await until(() => window.__said.some(([, t]) => t === '(again)'), null, 60000);
      await h.wait(180); await shot('again');
      await until(() => window.__WONDER__.game.getState().minigame.hint !== null, null, 60000);
      await h.wait(900); await shot('help');
      await tell('help by itself');
    }
    await press(s.targets[0]); await h.wait(420); await shot('place'); await tell('place touched');
    await h.wait(700); await press(s.empty); await h.wait(150); await tell('mat touched');
    await page.click('.plate'); await h.wait(200); await tell('plate pressed');
    const item = s.items[0];
    const wrong = s.targets.find((t) => t.kind !== item.kind);
    for (let i = 0; i < 3; i++) { await drag(i ? s.items[0] : item, wrong); await h.wait(1300); await tell(`miss ${i + 1}`); await shot(`miss${i + 1}`); }
    for (let i = 0; i < s.items.length; i++) {
      const now = s.items[i];
      const right = s.targets.find((t) => t.kind === now.kind);
      // Let go a little beside it, as small hands do.
      await drag(now, { x: right.x + (i % 2 ? 14 : -14), y: right.y + 8 });
      await h.wait(i === s.items.length - 1 ? 750 : 900);
    }
    s = await tell('all in place'); await shot('party');
    await h.wait(500); await shot('party2');
    await h.wait(5000); await tell('after'); await shot('end');
  }
  h.log('told', JSON.stringify(await W(() => window.__said)));
  if (voice) for (const { text, from, to, cut } of await voice.said()) h.log(`${from.toFixed(1)} to ${to === null ? '...' : to.toFixed(1)}${cut ? ' (cut short)' : ''}: ${text}`);
};
