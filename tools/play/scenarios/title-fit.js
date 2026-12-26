// The title screen for a child coming back, at hundreds of sizes of window: does the column of the game's name, the
// buttons and the chips stay on the screen, and clear of the corner buttons and the card of keys?
//
//   node tools/play/play.js tools/play/scenarios/title-fit.js 1280 720 '?debug'
//
//   WIDTHS=520:1440:24 HEIGHTS=497:760:8    from:to:step, or a list; SIZES=844x520,… names each size instead
//   ORIENT=landscape|portrait|any           only sizes lying down, or only sizes standing up
//   TEXT=natural|widest|both                the chips as the save gives them (every star of every world), or with the
//                                           level name that takes the most room, "20 / 20" and the full sticker book
//   FIRST=1                                 a first visit instead: no chips, and Play
//   WORLD=reef                              where Milo is
//   SHOTS=3                                 pictures of the first faults: tools/play/shots/title-<text>-<size>.png
//   ALL=1                                   a line for every size, not only for those with a fault
//
// Ends with an error if anything is cut off, overlaps or is too small to press.
const fs = require('fs');
const path = require('path');

// The names of all the levels, and how many stickers there are, as the game has them.
const listed = fs.readFileSync(path.join(__dirname, '../../../src/game/logic/progression.ts'), 'utf8');
const TITLES = [...listed.matchAll(/\{ level: \d+, title: "([^"]+)"/g)].map((found) => found[1]);
const STICKERS = [...listed.matchAll(/title: "/g)].length - TITLES.length;

module.exports = async (page, h) => {
  const { W } = require('../common')(page, h);
  const range = (spec) => {
    if (spec.includes(':')) { const [a, b, s] = spec.split(':').map(Number); const out = []; for (let v = a; v <= b + 1e-9; v += s) out.push(v); return out; }
    return spec.split(',').map(Number);
  };
  let sizes;
  if (process.env.SIZES) sizes = process.env.SIZES.split(',').map((s) => s.split('x').map(Number));
  else { sizes = []; for (const w of range(process.env.WIDTHS || '320:1600:80')) for (const hh of range(process.env.HEIGHTS || '320:900:58')) sizes.push([w, hh]); }
  const orient = process.env.ORIENT || 'any';
  sizes = sizes.filter(([w, hh]) => orient === 'any' || (orient === 'landscape' ? w > hh : w <= hh));
  const texts = (process.env.TEXT || 'both') === 'both' ? ['natural', 'widest'] : [process.env.TEXT];
  const worldId = process.env.WORLD || 'reef';
  let shotsLeft = +(process.env.SHOTS || 0);
  let faults = 0;
  const smallest = {};

  await W(() => window.__WONDER__.settings.getState().update({ quality: 'low', voice: false, musicOn: false, soundOn: false, openWorlds: false }));
  await W(() => window.__WONDER__.progress.getState().reset());
  await h.wait(800);
  // FIRST=1: a first visit, no chips and "Play".
  if (process.env.FIRST !== '1') await W((id) => {
    const w = window.__WONDER__;
    w.progress.getState().apply((p) => { const next = { ...p }; for (const world of w.worlds) next[world.id] = { ...p[world.id], stars: world.stars.map((s) => s.id) }; return next; });
    w.progress.getState().travel(id);
  }, worldId);
  await page.waitForFunction(() => { const g = window.__WONDER__.game.getState(); return g.flight === null && g.worldReady; }, null, { timeout: 120000 });
  await h.wait(2500);
  const texts0 = process.env.FIRST === '1' ? ['first'] : null;

  const natural = await W(() => [...document.querySelectorAll('.menu__summary .chip')].map((c) => c.textContent.trim()));
  h.log(`natural chips: ${JSON.stringify(natural)}`);

  // The chips' words, swapped in place. React leaves text nodes alone while their values do not change.
  const setWords = (which) => W(({ which, titles, stickers }) => {
    const chips = [...document.querySelectorAll('.menu__summary .chip')];
    if (chips.length === 0) return [];
    const textNodes = (el) => [...el.childNodes].filter((n) => n.nodeType === 3);
    if (!window.__chipWords) window.__chipWords = chips.map((c) => textNodes(c).map((n) => n.nodeValue));
    chips.forEach((c, i) => textNodes(c).forEach((n, j) => { n.nodeValue = window.__chipWords[i][j]; }));
    if (which !== 'widest') return chips.map((c) => c.textContent.trim());
    // The level name that makes the chip tallest (a name can wrap inside its chip), then widest,
    // measured in the chip's own font at this window size.
    const level = chips[1];
    const titleNode = textNodes(level).at(-1);
    let widest = titleNode.nodeValue, most = [-1, -1];
    for (const t of titles) {
      titleNode.nodeValue = t;
      const b = level.getBoundingClientRect();
      const ht = Math.round(b.height), wd = b.width;
      if (ht > most[0] || (ht === most[0] && wd > most[1])) { most = [ht, wd]; widest = t; }
    }
    titleNode.nodeValue = widest;
    const stars = textNodes(chips[0]);
    stars[0].nodeValue = '20'; stars.at(-1).nodeValue = '20';
    if (chips[2]) { const st = textNodes(chips[2]); st[0].nodeValue = String(stickers); st.at(-1).nodeValue = 'stickers'; }
    return chips.map((c) => c.textContent.trim());
  }, { which, titles: TITLES, stickers: STICKERS });

  const measure = () => W(() => {
    const vw = innerWidth, vh = innerHeight;
    const visible = (el) => el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
    const box = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
    const things = {};
    for (const [name, sel] of [['logo', '.logo'], ['ribbon', '.ribbon'], ['play', '.menu__play'], ['worlds', '.menu__worlds'], ['stories', '.menu__stories'], ['corner', '.menu__corner'], ['hints', '.menu__hints']]) {
      const el = document.querySelector(sel); if (visible(el)) things[name] = box(el);
    }
    document.querySelectorAll('.menu__summary .chip').forEach((el, i) => { if (visible(el)) things[`chip${i + 1}`] = box(el); });
    const column = Object.keys(things).filter((n) => n !== 'corner' && n !== 'hints');
    const chips = column.filter((n) => n.startsWith('chip'));
    const problems = [];
    for (const [name, b] of Object.entries(things)) {
      const out = Math.max(-b.l, -b.t, b.r - vw, b.b - vh);
      if (out > 0.5) problems.push(`${name} off the screen by ${Math.round(out)}`);
    }
    const gap = (a, b) => Math.max(b.l - a.r, a.l - b.r, b.t - a.b, a.t - b.b);
    let toHints = Infinity, toCorner = Infinity;
    for (const n of column) {
      if (things.hints) { const g = gap(things[n], things.hints); toHints = Math.min(toHints, g); if (g < 0) problems.push(`${n} under the keys`); }
      if (things.corner) { const g = gap(things[n], things.corner); toCorner = Math.min(toCorner, g); if (g < 0) problems.push(`${n} under the corner`); }
    }
    if (things.hints && things.corner && gap(things.hints, things.corner) < 0) problems.push('keys under the corner');
    for (let i = 0; i < column.length; i++) for (let j = i + 1; j < column.length; j++) if (gap(things[column[i]], things[column[j]]) < -1) problems.push(`${column[i]}+${column[j]}`);
    const bottom = Math.max(...column.map((n) => things[n].b));
    const top = Math.min(...column.map((n) => things[n].t));
    const rows = new Set(chips.map((n) => Math.round(things[n].t))).size;
    const playEl = document.querySelector('.menu__play');
    const play = [...playEl.childNodes].filter((n) => n.nodeType === 3 || (n.nodeType === 1 && !n.classList.contains('icon') && n.tagName !== 'svg' && getComputedStyle(n).display !== 'none')).map((n) => n.textContent.trim()).join(' ').trim();
    const grown = document.querySelector('.menu__grownups-label');
    const grownWords = grown ? (grown.getBoundingClientRect().width > 2 ? 'words' : 'picture') : 'words';
    // Buttons smaller than 44 px on a side.
    for (const el of document.querySelectorAll('.menu button')) { const b = el.getBoundingClientRect(); if (b.width > 0 && (b.width < 43.5 || b.height < 43.5)) problems.push(`small button ${Math.round(b.width)}x${Math.round(b.height)}`); }
    const logoEl = document.querySelector('.logo');
    const logoSize = logoEl ? Math.round(parseFloat(getComputedStyle(logoEl).fontSize)) : null;
    return { problems, below: Math.round(vh - bottom), above: Math.round(top), toHints: toHints === Infinity ? null : Math.round(toHints), toCorner: toCorner === Infinity ? null : Math.round(toCorner), chips: chips.length, rows, hints: !!things.hints, play, grownWords, logoSize };
  });

  for (const which of texts0 || texts) {
    let count = 0, flagged = 0;
    const least = { below: null, toHints: null, toCorner: null };
    const rowsSeen = {}, picked = {};
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await h.wait(+(process.env.SETTLE || 220));
      const words = await setWords(which);
      if (count === 0) h.log(`${which} chips: ${JSON.stringify(words)}`);
      if (which === 'widest' && words[1]) picked[words[1]] = (picked[words[1]] || 0) + 1;
      const m = await measure();
      count++;
      const key = `${m.chips} chips in ${m.rows} row${m.rows === 1 ? '' : 's'}`;
      rowsSeen[key] = (rowsSeen[key] || 0) + 1;
      const line = `${which} ${width}x${height}: ${m.problems.length ? 'PROBLEM ' + m.problems.join('; ') : 'ok'} | below ${m.below} above ${m.above} keys ${m.toHints} corner ${m.toCorner} | ${key} | logo ${m.logoSize} "${m.play}" grown-ups ${m.grownWords}`;
      smallest[which] = smallest[which] && smallest[which].v <= m.logoSize ? smallest[which] : { v: m.logoSize, at: `${width}x${height}` };
      if (m.problems.length) {
        flagged++;
        faults++;
        h.log(line);
        if (shotsLeft > 0) { shotsLeft--; await h.shot(`title-${which}-${width}x${height}`); }
      } else {
        if (process.env.ALL === '1') h.log(line);
        for (const k of ['below', 'toHints', 'toCorner']) {
          if (m[k] === null) continue;
          if (least[k] === null || m[k] < least[k].v) least[k] = { v: m[k], at: `${width}x${height}` };
        }
      }
    }
    h.log(`== ${which}: ${count} sizes, ${flagged} flagged; least room below ${JSON.stringify(least.below)}, to the keys ${JSON.stringify(least.toHints)}, to the corner ${JSON.stringify(least.toCorner)}; smallest logo ${JSON.stringify(smallest[which])}; ${JSON.stringify(rowsSeen)}${which === 'widest' ? `; level names used ${JSON.stringify(picked)}` : ''}`);
  }
  if (faults) throw new Error('the title screen does not fit everywhere');
};
