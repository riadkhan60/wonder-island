// Plays the same ten seconds twice, with the same keys at the same moments: once with the old look and once with the
// new one. How the game plays must not depend on how it is drawn, so everything it keeps while it runs has to come out
// the same to the last digit: where Milo is, how fast he goes, the camera, what he has found, every kart of a race.
//
//   PLAY=foot node tools/play/play.js tools/play/scenarios/same-play.js 320 180 '?debug'
//
//   PLAY    foot (Rainbow Forest), race (a kart in the Canyon Cup) or swim (Sparkle Reef); foot unless said
//           or game: any game of any island, as it stands for somebody who presses whatever there is to press
//   WORLD, GAME  for that: the island and its game by their ids, such as WORLD=city GAME=hovering
//   LEVEL   the quality of the picture: high unless said
//   A, B    the two looks as JSON of the graphics setting, instead of the old and the new one
//   URL_B   another copy of the game for the second of the two, to compare two builds
//   SHOTS   1: keeps a picture of each at the end, same-play-<play>-a.png and -b.png, and says how many dots differ
//   SECONDS how long the play is: 10 unless said
//   LOSE    1: in the middle of the second play the graphics are taken away from the page for a while and given back, as a
//           phone does while another app is in front. With the same look for both, play and picture must be the same after it
const path = require('path');
const fs = require('fs');
const steady = require('../steady');

const OLD = { newLook: false, off: [] };
const NEW = { newLook: true, off: [] };

/** For each play: its world, how it begins, and which keys are held for how many milliseconds, over and over. */
const PLAYS = {
  foot: {
    world: 'forest',
    keys: [[['ArrowUp'], 900], [['ArrowUp', 'ShiftLeft'], 1100], [['ArrowUp', 'ShiftLeft', 'Space'], 300], [['ArrowUp', 'ArrowLeft', 'ShiftLeft'], 700], [['ArrowUp', 'ShiftLeft'], 1300], [['ArrowRight', 'Space'], 300], [['ArrowRight'], 600], [[], 300]],
  },
  race: {
    world: 'canyon',
    begin: async (one) => {
      await one.W(() => window.__WONDER__.game.getState().startMinigame('laps'));
      for (let i = 0; i < 60 && !(await one.W(() => window.__WONDER__.game.getState().activity?.game?.state.phase === 'race')); i++) await one.go(480);
    },
    keys: [[['ArrowUp'], 2600], [['ArrowUp', 'ArrowLeft'], 400], [['ArrowUp'], 900], [['ArrowUp', 'ArrowRight'], 500], [['ArrowDown'], 500]],
  },
  swim: {
    world: 'reef',
    keys: [[['ArrowUp'], 900], [['ArrowUp', 'Space'], 1500], [['ArrowUp', 'ArrowRight'], 700], [['ArrowUp', 'ShiftLeft'], 1200], [[], 500]],
  },
  game: {
    world: process.env.WORLD,
    begin: async (one) => {
      const begun = await one.W((id) => { const { game, world } = window.__WONDER__; game.getState().startMinigame(id); const { minigame, activity } = game.getState(); return minigame || activity ? true : world.puzzles.join(', '); }, process.env.GAME);
      if (begun !== true) throw new Error(`${process.env.WORLD} has no game ${process.env.GAME}: ${begun}`);
      // Until the lights are green, where there are any, and the rule has been said.
      await one.go(5600);
    },
    keys: [[['ArrowUp'], 2200], [['ArrowUp', 'ArrowLeft'], 500], [['ArrowUp', 'Space'], 700], [['ArrowUp', 'ArrowRight'], 600], [['Space'], 300], [['ArrowRight'], 250], [['Enter'], 250], [['ArrowDown'], 500], [['ArrowLeft', 'KeyE'], 300]],
  },
};

/** Everything that is written down in such a text, by where it stands in it. */
const written = (text) => {
  const found = new Map();
  const into = (value, at) => {
    const names = value && typeof value === 'object' ? Object.keys(value) : [];
    if (names.length) for (const name of names) into(value[name], at ? `${at}.${name}` : name);
    else found.set(at, JSON.stringify(value));
  };
  into(JSON.parse(text), '');
  return found;
};

/**
 * In how many places what the first play kept is not what the second one did, and the first of them. A new look may note
 * down more about somebody whom the old one knows as well; that is no difference, and is told by its names.
 */
const compared = (a, b) => {
  const more = new Map();
  let [differ, first] = [0, null];
  const wrong = (i, at, x, y) => {
    differ++;
    first ??= `moment ${i}, ${at}: ${x} | ${y}`;
  };
  a.forEach((text, i) => {
    if (text === b[i]) return;
    const [x, y] = [written(text), written(b[i])];
    const within = (at) => at.slice(0, at.lastIndexOf('.'));
    const records = new Set([...x.keys()].map(within));
    for (const [at, value] of x) if (y.get(at) !== value) wrong(i, at, value, y.get(at));
    for (const [at, value] of y) {
      if (x.has(at)) continue;
      const name = at.slice(at.lastIndexOf('.') + 1);
      if (/^\d+$/.test(name) || !records.has(within(at))) wrong(i, at, undefined, value);
      else more.set(name, (more.get(name) ?? 0) + 1);
    }
  });
  return { differ, first, more };
};

module.exports = async (page, h) => {
  const name = process.env.PLAY || 'foot';
  const play = PLAYS[name];
  if (!play?.world) throw new Error(`PLAY is one of ${Object.keys(PLAYS).join(', ')}, and a game needs its WORLD and GAME`);
  const quality = process.env.LEVEL || 'high';
  const looks = [process.env.A ? JSON.parse(process.env.A) : OLD, process.env.B ? JSON.parse(process.env.B) : NEW];
  const url = page.url();
  const urls = [url, process.env.URL_B ? process.env.URL_B + new URL(url).search : url];
  await page.goto('about:blank');
  const run = async (side) => {
    const one = await steady(page, play.world, { quality, graphics: looks[side] }, urls[side]);
    await play.begin?.(one);
    const all = [await one.kept()];
    for (let left = 1000 * +(process.env.SECONDS || 10), i = 0; left > 0; i++) {
      const [keys, ms] = play.keys[i % play.keys.length];
      if (process.env.LOSE && side === 1 && i === 2) await one.W(() => { window.__graphics = document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); window.__graphics.loseContext(); });
      if (process.env.LOSE && side === 1 && i === 4 && !(await one.W(() => { const gone = document.querySelector('canvas').getContext('webgl2').isContextLost(); window.__graphics.restoreContext(); return gone; }))) throw new Error('the graphics were not gone');
      await one.keys(keys);
      await one.go(Math.min(ms, left));
      left -= ms;
      all.push(await one.kept());
    }
    const shot = path.join(__dirname, '..', 'shots', `same-play-${process.env.GAME && name === 'game' ? `${play.world}-${process.env.GAME}` : name}-${'ab'[side]}.png`);
    // The last frame is on the screen a moment after it was drawn.
    if (process.env.SHOTS) await one.page.waitForTimeout(150);
    // Without the buttons and signs over it: the browser moves those by its own clock, which nobody can stop.
    if (process.env.SHOTS) fs.writeFileSync(shot, await one.page.screenshot({ style: 'body * { visibility: hidden !important } canvas { visibility: visible !important }' }));
    const { wrong } = one;
    await one.close();
    return { all, wrong, shot };
  };
  const [a, b] = await Promise.all([run(0), run(1)]);
  const digits = (text) => text.match(/\d+/g)?.length ?? 0;
  const { differ, first, more } = compared(a.all, b.all);
  const last = JSON.parse(a.all[a.all.length - 1]).runtime;
  h.log(`${name === 'game' ? `${play.world} ${process.env.GAME}` : name}, ${quality}: ${a.all.length} moments, ${a.all.reduce((sum, text) => sum + digits(text), 0)} numbers; Milo walked ${last.player.distance.toFixed(2)} m, ends at ${[last.player.x, last.player.y, last.player.z].map((v) => v.toFixed(3)).join(', ')}`);
  h.log(first ? `DIFFERENT PLAY in ${differ} places, first: ${first}` : 'SAME PLAY: every number of it, to the last digit');
  if (more.size) h.log(`the second one notes down more: ${[...more].map(([what, times]) => `${what} (${times} times)`).join(', ')}`);
  for (const [side, { wrong }] of [a, b].entries()) if (wrong.length) h.log(`errors on the page, look ${'ab'[side]}: ${wrong.slice(0, 5).join(' / ')}`);
  if (process.env.SHOTS) {
    await page.goto(urls[0]);
    const dots = await page.evaluate(async ([p, q]) => {
      const pixels = async (base64) => {
        const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const pen = canvas.getContext('2d');
        pen.drawImage(bitmap, 0, 0);
        return pen.getImageData(0, 0, bitmap.width, bitmap.height).data;
      };
      const [m, n] = [await pixels(p), await pixels(q)];
      let differ = 0, most = 0;
      for (let i = 0; i < m.length; i += 4) {
        const by = Math.max(Math.abs(m[i] - n[i]), Math.abs(m[i + 1] - n[i + 1]), Math.abs(m[i + 2] - n[i + 2]));
        if (by) differ++;
        most = Math.max(most, by);
      }
      return { of: m.length / 4, differ, most };
    }, [a, b].map(({ shot }) => fs.readFileSync(shot).toString('base64')));
    h.log(`pictures: ${dots.differ} of ${dots.of} dots differ, by ${dots.most} of 255 at most`);
  }
  if (first) throw new Error('the play is not the same');
};
