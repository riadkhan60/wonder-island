// Between Whistle Junction's games: hops in the engine, drives it about, sets
// the points and hops out, polishes a bell, and looks at the sticker book, the
// travel ticket and the menu.
module.exports = async (page, h) => {
  const { toWorld, W, teleport, tap } = require('../common')(page, h);
  const touch = process.env.TOUCH === '1';
  await toWorld('railway');
  const use = async () => { if (touch) await page.locator('.pad__talk, .kart-pad__action').first().tap({ force: true }); else await tap('KeyE'); };
  const look = () => W(() => { const g = window.__WONDER__.game.getState(); const p = window.__WONDER__.runtime.player; return { drive: g.drive && { mode: g.drive.mode, x: +g.drive.kart.x.toFixed(1), z: +g.drive.kart.z.toFixed(1), speed: +g.drive.kart.speed.toFixed(1) }, job: g.nearbyJob, npc: g.nearbyNpc, x: +p.position?.x.toFixed(1), z: +p.position?.z.toFixed(1) }; });
  const home = await W(() => { const d = window.__WONDER__.game.getState().drive; const e = d?.kart; return e && { x: e.x, z: e.z, yaw: e.yaw}; });
  h.log('engine home', JSON.stringify(home));
  if (home) {
    await teleport(home.x + 2.4 * Math.cos(home.yaw), home.z - 2.4 * Math.sin(home.yaw)); await h.wait(1500);
    h.log(JSON.stringify(await look())); await h.shot('rd-beside');
    await use(); await h.wait(2000); await h.shot('rd-in'); h.log(JSON.stringify(await look()));
    const cdp = await page.context().newCDPSession(page);
    const go = async (down) => {
      if (!touch) return down ? page.keyboard.down('ArrowUp') : page.keyboard.up('ArrowUp');
      const box = await page.locator('.pedal--go').boundingBox();
      return cdp.send('Input.dispatchTouchEvent', { type: down ? 'touchStart' : 'touchEnd', touchPoints: down ? [{ x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 }] : [] });
    };
    await go(true); await h.wait(7000); await h.shot('rd-going'); h.log(JSON.stringify(await look()));
    await go(false);
    await use(); await h.wait(6000); await h.shot('rd-out'); h.log(JSON.stringify(await look()));
  }
  const bell = await W(() => { const s = window.__WONDER__.worlds.find((one) => one.id === 'railway').job.spots[1]; return { x: s.x, z: s.z }; });
  await teleport(bell.x + 1.6, bell.z + 1.2, -2); await h.wait(1500); await h.shot('rd-bell');
  await use(); await h.wait(1500); await h.shot('rd-polished'); h.log(JSON.stringify(await look()));
  const panel = (name) => W((p) => window.__WONDER__.game.getState().openPanel(p), name);
  await panel('goals'); await h.wait(1500); await h.shot('rd-book');
  await W(() => { const b = document.querySelector('.sheet__body, dialog[open] [class*=scroll], dialog[open]'); b?.scrollTo(0, 99999); }); await h.wait(500); await h.shot('rd-book2');
  await W(() => window.__WONDER__.game.getState().closePanel());
  await panel('worlds'); await h.wait(1500);
  await W(() => document.querySelector('dialog[open] [data-world="railway"], dialog[open] [class*=ticket]:last-child')?.scrollIntoView({ block: 'center' })); await h.wait(600); await h.shot('rd-ticket');
  await W(() => window.__WONDER__.game.getState().closePanel()); await h.wait(700);
  await W(() => window.__WONDER__.game.getState().pause?.()); await h.wait(900); await h.shot('rd-pause');
};
