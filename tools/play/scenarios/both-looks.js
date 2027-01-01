// The same places with the old look and with the new one, at the very same moment: the game is played twice, each time
// with the same presses, the same dice and a clock that ticks evenly (see ../steady.js), so that nothing but the look
// differs between two pictures.
//
//   WORLDS=forest,harbour node tools/play/play.js tools/play/scenarios/both-looks.js 1280 720 '?debug'
//   AT='forest 0,20,3.1 / harbour 4,-30,0 / canyon 0,30,0 0,12,44,0,3,20' ONLY=softShadows,instancing LEVEL=medium node ...
//
//   WORLDS  where Milo lands on each of these islands
//   AT      or places of your own, with " / " between them: island x,z,yaw, and after that, if the camera is not to
//           stand behind Milo as it always does, where it is and what it looks at: x,y,z,lookX,lookY,lookZ
//   ONLY    these upgrades are switched on for the new look, and no others; all ten unless said
//   LEVEL   the quality of the picture: high unless said
//   WALK    how many milliseconds Milo walks straight on before the picture
//   GAME    a game that is started first, by its id, and WAIT how many milliseconds later the picture is taken
//   HIDE    1: leaves out everything but the island itself
//   SIDES   old or new: only one of the two looks
//   TAG     goes into the names of the pictures: shots/look-<n>-<island><tag>-old.png and -new.png
//
// Says for each place how many things and triangles are drawn with each look.
const path = require('path');
const fs = require('fs');
const steady = require('../steady');
const UPGRADES = ['displacement', 'scannedTextures', 'alphaFoliage', 'instancing', 'softShadows', 'subsurface', 'planarReflection', 'animatedNormals', 'volumetricFog', 'emissiveBloom'];

/** Holds the camera in one place. Where things are driven, sailed or flown, the island takes it back in every frame: what it says of it is not heard meanwhile. */
const hold = ([x, y, z, lookX, lookY, lookZ]) => { const shot = { x, y, z, lookX, lookY, lookZ }; Object.defineProperty(window.__WONDER__.runtime, 'shot', { configurable: true, enumerable: true, get: () => shot, set: () => {} }); };
const letGo = () => { Object.defineProperty(window.__WONDER__.runtime, 'shot', { configurable: true, enumerable: true, writable: true, value: null }); };

module.exports = async (page, h) => {
  const url = page.url();
  const only = process.env.ONLY ? process.env.ONLY.split(',') : UPGRADES;
  for (const name of only) if (!UPGRADES.includes(name)) throw new Error(`there is no upgrade called ${name}: ${UPGRADES.join(', ')}`);
  const looks = { old: { newLook: false, off: [] }, new: { newLook: true, off: UPGRADES.filter((name) => !only.includes(name)) } };
  const quality = process.env.LEVEL || 'high';
  const places = process.env.AT ? process.env.AT.split('/').map((text) => { const [world, at, shot] = text.trim().split(/\s+/); return { world, at: at && at.split(',').map(Number), shot: shot && shot.split(',').map(Number) }; }) : (process.env.WORLDS || 'forest').split(',').map((world) => ({ world }));
  await page.goto('about:blank');
  // The way there is played in a small window, which is many times quicker; the picture itself is as large as was asked for.
  const large = page.viewportSize();
  const small = { width: Math.round(large.width / 4), height: Math.round(large.height / 4) };
  await page.setViewportSize(small);
  const shots = path.join(__dirname, '..', 'shots');
  const name = (n, side) => path.join(shots, `look-${n + 1}-${places[n].world}${process.env.TAG || ''}-${side}.png`);
  const costs = places.map(() => ({}));
  // Plays through all the places of one island that follow each other, in one of the two looks.
  const visit = async (side, from, to) => {
    const one = await steady(page, places[from].world, { quality, graphics: looks[side] }, url);
    if (process.env.HIDE) await one.page.addStyleTag({ content: 'body * { visibility: hidden !important } canvas { visibility: visible !important }' });
    if (process.env.GAME) {
      await one.W((id) => window.__WONDER__.game.getState().startMinigame(id), process.env.GAME);
      await one.go(+(process.env.WAIT || 3000));
    }
    for (let n = from; n < to; n++) {
      const { at, shot } = places[n];
      if (at) await one.W(([x, z, yaw]) => window.__WONDER__.teleport({ x, z, yaw: yaw || 0 }), at);
      if (shot) await one.W(hold, shot);
      await one.go(1200);
      if (process.env.WALK) { await one.keys(['ArrowUp']); await one.go(+process.env.WALK); await one.keys([]); await one.go(320); }
      await one.page.setViewportSize(large);
      await one.go(96);
      fs.writeFileSync(name(n, side), await one.page.screenshot({ animations: 'disabled' }));
      costs[n][side] = await one.W(() => { const { drawCalls, triangles } = window.__WONDER__.stats(); return { drawCalls, triangles }; });
      if (shot) await one.W(letGo);
      if (n + 1 < to) await one.page.setViewportSize(small);
    }
    if (one.wrong.length) { h.log(`errors on the page, ${side} look:`, one.wrong.slice(0, 5).join(' / ').slice(0, 1500)); process.exitCode = 1; }
    await one.close();
  };
  for (let from = 0, to; from < places.length; from = to) {
    for (to = from + 1; to < places.length && places[to].world === places[from].world; to++);
    for (const side of process.env.SIDES ? process.env.SIDES.split(',') : ['old', 'new']) await visit(side, from, to);
    for (let n = from; n < to; n++) {
      const { old: a, new: b } = costs[n];
      const says = ({ drawCalls, triangles }) => `${drawCalls} calls, ${triangles} triangles${drawCalls > 150 || triangles > 400000 ? ' (TOO MUCH)' : ''}`;
      h.log(`${n + 1} ${places[n].world} ${quality}: ${a ? `${says(a)} before; ` : ''}${b ? `${says(b)} now` : ''}`);
    }
  }
};
