// Plays a whole visit to Friendship Field as a child does: from Suki at the party to the field, until everybody is there; a run
// with all of them at his heels; the four calls, also in the middle of a run and at the edge of the sea; taps on friends; a nap;
// a picture of flowers from its first bud to the look from above, and a new one; away by the balloon and back by its ticket. In
// awkward moments the page is loaded again. It takes about twelve minutes.
//
//   node tools/play/play.js tools/play/scenarios/friendship-field.js 640 360 '?debug'
//   TOUCH=1            the buttons, the stick and the friends are pressed with a finger
//   PARTS=come,follow,calls,running,shore,tap,nap,picture,again,leave     (all by default; without `come` he is there at once)
//   RELOAD=heart,hug,line,looks      in the middle of which of these the page is loaded again (none by default)
//   QUALITY=low  SLOW=4  SPENT=1     as in rescue-all.js
//
// It ends with an error when somebody does not come, when somebody stands in Milo or he is held up, when a call is not answered,
// when a shape is outside the picture, when a hug takes them away from him, when the camera stays up or whips round, or when
// flowers are lost.
const ISLANDS = ['forest', 'snow', 'beach', 'meadow', 'valley', 'savanna', 'jungle', 'moon', 'reef', 'peaks', 'canyon', 'town', 'railway', 'harbour', 'garden', 'city', 'castle', 'funfair'];
/** Everybody of the airfield too, and Lola's lambs. */
const ALL = 218;
/** As fast as he runs, in metres a second (see src/game/config/player.ts). */
const RUNS = 6.4;

module.exports = async (page, h) => {
  const { W, until, cards } = require('../common')(page, h);
  const { press, listen, walk, arrives, saved, ticket, watch, report, before, oops, wrong, minutes } = require('../chapter')(page, h);
  const touch = process.env.TOUCH === '1';
  const parts = (process.env.PARTS || 'come,follow,calls,running,shore,tap,nap,picture,again,leave').split(',');
  const reloads = (process.env.RELOAD || '').split(',').filter(Boolean);
  const tag = `friendship-field-${page.viewportSize().width}`;
  const shot = (name) => h.shot(`${tag}-${name}`);
  // For fingers and for a slow processor. The keyboard needs none, so the visit can be played in a frame as well.
  const client = touch || process.env.SLOW ? await page.context().newCDPSession(page) : null;
  if (process.env.SLOW) await client.send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });

  const field = () => W(() => {
    const { game, runtime } = window.__WONDER__;
    const { chapter, celebrations, dialog } = game.getState();
    const it = chapter?.field;
    const { crowd, meadow } = runtime.field ?? {};
    return {
      stage: it?.stage ?? null, call: it?.call?.kind ?? null, shape: it?.call?.shape ?? null, waits: it?.waits?.call ?? null, near: it?.near ?? null, dozes: it?.dozes ?? null, painted: !!it?.painted, picture: it?.picture ?? null,
      here: crowd ? crowd.figures.filter((one) => one.here).length : 0, share: meadow ? +meadow.share.toFixed(4) : null, asleep: crowd ? crowd.figures.filter((one) => one.asleep > 0.5).length : 0,
      shot: runtime.shot !== null, cards: celebrations.length, talk: dialog !== null, time: runtime.time, x: runtime.player.x, z: runtime.player.z,
      said: document.querySelector('.field__said span')?.textContent ?? '', plate: document.querySelector('.field__name .gala__plate')?.textContent ?? '',
    };
  });
  /** Until so many seconds of play have gone by, however slowly the pictures come. */
  const plays = async (seconds) => { const { time } = await field(); return until((to) => window.__WONDER__.runtime.time >= to, time + seconds, 120000); };
  const is = (what, value, ms = 60000) => until(([name, wanted]) => { const it = window.__WONDER__.game.getState().chapter?.field; return it && (name === 'call' ? it.call?.kind ?? null : it[name]) === wanted; }, [what, value], ms);
  const everybody = (ms = 180000) => until((all) => { const crowd = window.__WONDER__.runtime.field?.crowd; return !!crowd && crowd.figures.filter((one) => one.here).length === all; }, ALL, ms);

  /** What the page keeps an eye on besides: how near somebody comes to Milo's middle, and how far off the others are. */
  const mind = () => W(() => {
    const { runtime } = window.__WONDER__;
    const seen = (window.__CROWD__ = { closest: 9, who: '', far: 0 });
    const look = () => {
      requestAnimationFrame(look);
      const crowd = runtime.field?.crowd;
      if (!crowd || runtime.shot) return;
      const { x, z } = runtime.view;
      for (const one of crowd.figures) {
        // The dragonflies fly over his head.
        if (!one.here || one.y > runtime.view.y + 1) continue;
        const off = Math.hypot(one.x - x, one.z - z);
        if (off < seen.closest) Object.assign(seen, { closest: off, who: one.who });
      }
      seen.far = Math.max(0, ...crowd.figures.filter((one) => one.here).map((one) => Math.hypot(one.x - x, one.z - z)));
    };
    requestAnimationFrame(look);
  });
  const near = async (what) => {
    const { closest, who, far, out } = await W(() => { const { x, z } = window.__WONDER__.runtime.view; const now = { ...window.__CROWD__, out: Math.hypot(x, z) }; Object.assign(window.__CROWD__, { closest: 9, who: '' }); return now; });
    h.log(`  ${what}: nobody came nearer to his middle than ${closest.toFixed(2)} m (${who}), and the last of them is ${far.toFixed(0)} m from him, ${out.toFixed(0)} m from the middle of the field`);
    if (closest < 0.45) oops(`${who} stood in Milo as he ${what}`);
  };

  /** Runs some way of the screen, with the stick or with keys: to the right for x, away from him who looks for y; nothing lets go. */
  let held = [];
  let tapped = false;
  const run = async (x = 0, y = 0) => {
    if (touch) {
      // Under a card there is no stick, and it has let go by itself.
      const box = (await page.locator('.stick').count()) ? await page.locator('.stick').first().boundingBox() : null;
      if (!box) return;
      const [cx, cy, r] = [box.x + box.width / 2, box.y + box.height / 2, box.width / 2];
      if (!x && !y) {
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        // After somebody else's tap the browser takes this finger for lifted already and tells nobody: a new one on the stick lets go of it.
        if (tapped) for (const [type, touchPoints] of [['touchStart', [{ x: cx, y: cy, id: 1 }]], ['touchEnd', []]]) await client.send('Input.dispatchTouchEvent', { type, touchPoints });
        tapped = false;
        return;
      }
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 1 }] });
      return client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx + x * r, y: cy - y * r, id: 1 }] });
    }
    const keys = [x > 0.3 && 'd', x < -0.3 && 'a', y > 0.3 && 'w', y < -0.3 && 's'].filter(Boolean);
    if (keys.length) keys.push('Shift');
    for (const key of held) if (!keys.includes(key)) await page.keyboard.up(key);
    for (const key of keys) if (!held.includes(key)) await page.keyboard.down(key);
    held = keys;
  };
  const CALLS = { hooray: ['1', /^Hooray/], line: ['2', /^Line/], shape: ['3', /^(Heart|Star|Smile|Dance)/], hug: ['4', /^Hug/] };
  const call = async (name) => { const [key, text] = CALLS[name]; return touch ? press('.field__call', { text }) : (await page.keyboard.press(key, { delay: 60 }), true); };

  /** The page is loaded again in the middle of something; and he goes back to the field by its ticket, where everything is as it was. */
  const again = async (what) => {
    // Once each: after it they begin with the heart again.
    if (!reloads.includes(what)) return;
    reloads.splice(reloads.indexOf(what), 1);
    const was = { ...(await saved()).field, share: (await field()).share };
    await run();
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.__WONDER__ && window.__WONDER__.game.getState().worldReady, null, { timeout: 120000 });
    h.log(`  in the middle of ${what} the page was loaded again; the title shows`, await W(() => window.__WONDER__.world.id));
    await h.wait(1500);
    await watch();
    await mind();
    await press('.menu__worlds');
    await h.wait(900);
    await ticket('Friendship Field');
    h.log('  in the field again:', await arrives('field'));
    const { share, picture } = await field();
    h.log(`  flowers: ${was.share} before, ${share} now; pictures: ${was.pictures} before, ${picture} now`);
    // What was sown in the last few seconds may be lost, but no more than that; and a picture that was finished is kept, and the next one begins with buds.
    const right = what === 'looks' ? was.pictures > 0 && picture === was.pictures && share < 0.05 : share >= was.share - 0.03 && picture >= was.pictures;
    if (!right) oops('it is not as it was after the page was loaded again', JSON.stringify({ ...was, open: was.open.length, share, picture }));
    if (!(await everybody())) oops('not everybody comes a second time');
    await plays(6);
    const { stage, call: goesOn, shot: up } = await field();
    if (stage !== 'together' || goesOn || up) oops('something goes on that was going on before the page was loaded again', JSON.stringify({ stage, goesOn, up }));
  };

  await W(([islands, quality]) => {
    const { progress, settings, game } = window.__WONDER__;
    settings.setState({ quality });
    progress.setState((s) => ({ progress: { ...s.progress, airfield: { ...s.progress.airfield, mission: 'complete', found: ['puff', 'gust', 'breeze', 'flit', 'drift'] }, chapter: { ...s.progress.chapter, home: islands, photo: true } } }));
  }, [ISLANDS, process.env.QUALITY || 'low']);
  await press('.menu__play');
  await h.wait(1500);
  await watch();
  await mind();

  if (parts.includes('come')) {
    await W(() => window.__WONDER__.game.getState().takeOff('party'));
    h.log('at the party:', await arrives('party'));
    const suki = await before('suki');
    h.log('to Suki:', await walk(suki.x, suki.z, 0.9, 60));
    await listen('suki');
  } else await W(() => window.__WONDER__.game.getState().takeOff('field'));
  h.log('in the field:', await arrives('field'), minutes());
  const landed = (await field()).time;
  if (parts.includes('come')) {
    await h.wait(600);
    await shot('empty');
    await until(() => window.__WONDER__.runtime.field.crowd.figures.filter((one) => one.here).length > 60, null, 60000);
    await shot('they-come');
  }
  if (!(await everybody())) oops('not everybody came:', (await field()).here);
  h.log(`everybody is there after ${((await field()).time - landed).toFixed(0)} seconds of play (${minutes()})`);
  await plays(6);
  await shot('together');
  await near('waited');
  await report('they come');

  if (parts.includes('follow')) {
    for (const [name, x, y] of [['away', 0, 1], ['to the right', 1, 0], ['right through them', 0, -1], ['back through them', 0, 1], ['round to the left', -0.7, -0.7]]) {
      const from = await field();
      await W(() => { const { runtime } = window.__WONDER__; window.__RAN__ = { far: 0, x: runtime.player.x, z: runtime.player.z, slow: 0 }; });
      await run(x, y);
      // Measured from picture to picture, for a run may be a bend.
      await W((runs) => {
        const { runtime } = window.__WONDER__;
        const ran = window.__RAN__;
        let last = runtime.time;
        const look = () => {
          if (window.__RAN__ !== ran) return;
          requestAnimationFrame(look);
          const dt = runtime.time - last;
          if (dt <= 0) return;
          const step = Math.hypot(runtime.player.x - ran.x, runtime.player.z - ran.z);
          Object.assign(ran, { far: ran.far + step, x: runtime.player.x, z: runtime.player.z });
          last = runtime.time;
          if (step / dt < 0.5 * runs) ran.slow += dt;
        };
        requestAnimationFrame(look);
      }, RUNS);
      await plays(4);
      await shot(`run-${name.replace(/ /g, '-')}`);
      // The card for having run with them all comes as he runs: he reads it, and runs on another way.
      if ((await field()).cards) { h.log(`  ${name}: a card comes up`); await cards(); continue; }
      const ran = await W(() => window.__RAN__);
      const spent = (await field()).time - from.time;
      h.log(`  ${name}: ${ran.far.toFixed(0)} m in ${spent.toFixed(1)} s, slower than half his pace for ${ran.slow.toFixed(1)} s`);
      if (ran.slow > 1) oops(`he was held up as he ran ${name}`);
      await near(`ran ${name}`);
    }
    await run();
    await plays(3);
    if (!(await saved()).field.followed) oops('nobody knows that everybody has followed him');
    await cards();
    await near('stopped');
    await report('they follow him');
  }

  if (parts.includes('calls')) {
    for (const name of ['hooray', 'line', 'shape', 'shape', 'shape', 'shape', 'hug']) {
      await cards();
      if (!(await call(name))) oops(`there is no button for ${name}`);
      // A cheer is over at once, and nothing that they are in the middle of.
      const heard = name === 'hooray' ? await until(() => { const { field: it } = window.__WONDER__.game.getState().chapter; return it.now - it.cheered < 2; }, null, 8000) : await is('call', name, 8000);
      if (!heard) { oops(`${name} is not answered`); continue; }
      const { shape, said } = await field();
      await plays(name === 'hooray' ? 0.8 : name === 'hug' ? 2 : 5);
      if (name === 'line') { await run(0.5, 0.8); await plays(7); }
      const now = await field();
      await shot(shape ?? name);
      h.log(`  ${shape ?? name}: “${said || now.said}”, seen from ${now.shot ? 'above' : 'behind him'}`);
      if (!said && !now.said) oops(`nothing is said of ${shape ?? name}`);
      if ((name === 'shape') !== now.shot) oops(`the camera is ${now.shot ? '' : 'not '}up for ${shape ?? name}`);
      await again(shape ?? name);
      if (name === 'line') { await run(); if ((await field()).call === 'line') await call('line'); }
      if (!(await is('call', null, 60000))) oops(`${shape ?? name} does not end`);
      await plays(1);
      if ((await field()).shot) oops(`the camera stays up after ${shape ?? name}`);
    }
    await report('the calls');
  }

  if (parts.includes('running')) {
    // They can only do it where he stands: they tell him so, and it begins as soon as he does.
    // From the middle, or he runs out into the sea, where he is held and so stands.
    await cards();
    await walk(8, 8, 3, 90);
    await plays(3);
    for (const [name, x] of [['shape', -0.7], ['hug', 0.7]]) {
      await cards();
      await run(x, 0.7);
      await plays(1.2);
      // With the other thumb, while the first one goes on holding the stick.
      const pressed = await call(name);
      tapped = true;
      await plays(1);
      const on = await field();
      h.log(`  ${name}, called for as he runs: “${on.said}”; it waits: ${on.waits}, it has begun: ${on.call}`);
      await shot(`running-${name}`);
      if (!pressed || on.waits !== name || on.call !== null) oops(`${name} does not wait for him to stand still`);
      await run();
      if (!(await is('call', name, 8000))) { oops(`${name} does not begin when he stands`); continue; }
      await plays(3);
      const { call: now, shape, said, shot: up } = await field();
      h.log(`    he stands, and three seconds later it goes on: ${shape ?? now} (“${said}”), seen from ${up ? 'above' : 'behind him'}`);
      if (now !== name) oops(`${name} is over at once`);
      await is('call', null, 60000);
      await plays(1);
    }
    await report('the calls on the run');
  }

  if (parts.includes('shore')) {
    /** How far they are from him: whoever is nearest, and in the middle; and how many of them, and whether he, are outside the picture. */
    const seen = () => W(() => {
      const { runtime, project } = window.__WONDER__;
      const { x, y, z } = runtime.view;
      const here = runtime.field.crowd.figures.filter((one) => one.here);
      const far = here.map((one) => Math.hypot(one.x - x, one.z - z)).sort((a, b) => a - b);
      const outside = (at) => { const { x: across, y: down } = project(at.x, at.y + 0.4, at.z); return across < 0 || across > innerWidth || down < 0 || down > innerHeight; };
      return { nearest: far[0], middle: far[Math.floor(far.length / 2)], outside: here.filter(outside).length, him: outside({ x, y, z }), out: Math.hypot(x, z) };
    });
    for (const [out, way] of [[80, 0.9], [90, 3.4]]) {
      await cards();
      h.log(`to the sea, ${out} m from the middle:`, await walk(out * Math.sin(way), out * Math.cos(way), 1, 90));
      await plays(8);
      await cards();
      const stands = await seen();
      await call('hug');
      if (!(await is('call', 'hug', 8000))) oops('nobody hugs him by the sea');
      await plays(3);
      const hugs = await seen();
      await shot(`shore-${out}-hug`);
      h.log(`  a hug ${hugs.out.toFixed(0)} m out: the nearest is ${stands.nearest.toFixed(1)} m from him and then ${hugs.nearest.toFixed(1)} m, half of them ${stands.middle.toFixed(1)} and then ${hugs.middle.toFixed(1)}`);
      if (hugs.nearest > stands.nearest + 0.2 || hugs.middle > stands.middle - 0.5) oops('a hug by the sea takes them away from him');
      await is('call', null, 60000);
      await cards();
      await call('shape');
      if (!(await is('call', 'shape', 8000))) oops('nobody makes a shape by the sea');
      await plays(7);
      const { shape } = await field();
      const made = await seen();
      await shot(`shore-${out}-shape`);
      h.log(`  the ${shape}: ${made.outside} of them are outside the picture, and he is ${made.him ? '' : 'not '}`);
      if (made.outside > 2 || made.him) oops(`the ${shape} is not in the picture`);
      await is('call', null, 60000);
      await plays(1);
    }
    await walk(8, 8, 3, 90);
    await plays(3);
    await report('by the sea');
  }

  if (parts.includes('tap')) {
    // Whoever is well in the picture and clear of the buttons, from all over it.
    let hits = 0;
    const tried = 12;
    for (let i = 0; i < tried; i++) {
      await cards();
      const one = await W((n) => {
        const { runtime, project } = window.__WONDER__;
        const seen = runtime.field.crowd.figures.filter(({ here }) => here).map((figure) => ({ who: figure.who, ...project(figure.x, figure.y + 0.45, figure.z) })).filter(({ x, y }) => x > 20 && x < innerWidth - 20 && y > 90 && y < innerHeight - 20 && document.elementFromPoint(x, y)?.tagName === 'CANVAS');
        return seen[Math.floor((n * 0.618034 % 1) * seen.length)] ?? null;
      }, i + 1);
      if (!one) { oops('nobody is in the picture'); break; }
      if (touch) await page.touchscreen.tap(one.x, one.y); else await page.mouse.click(one.x, one.y);
      await h.wait(350);
      const { near: who, plate } = await field();
      if (who === one.who) hits++;
      if (i % 4 === 0) { h.log(`  a tap on ${one.who}: ${who} (“${plate}”)`); await shot(`tap-${i}`); }
      if (!who) oops(`a tap on ${one.who} is not answered`);
      await plays(0.8);
    }
    h.log(`${hits} of ${tried} taps meant the one they were made for; the others somebody in front of them`);
    if (hits < tried / 2) oops('taps mean somebody else');
  }

  if (parts.includes('nap')) {
    await cards();
    // From the middle: the runs before may have ended out in the sea, where nobody asleep is in the picture.
    await walk(8, 8, 3, 90);
    const dozed = await until(() => window.__WONDER__.game.getState().chapter.field.dozes !== null, null, 180000);
    await plays(6);
    const { asleep, said } = await field();
    h.log(`they doze off: ${dozed}, ${asleep} of them are fast asleep (“${said}”)`);
    if (asleep < ALL / 2) oops('they do not doze off');
    // How many of a thing are in the picture. The lids were missing here once, though every test had seen them.
    const drawn = (name) => W((start) => window.__WONDER__.breakdown().filter((one) => one.name.startsWith(start)).reduce((sum, one) => sum + one.meshes, 0), name);
    const [lids, letters] = [await drawn('closed eyelids'), await drawn("the Z's")];
    h.log(`  ${lids} eyelids are down, and ${letters} Z's are in the air`);
    if (lids < 100) oops('they sleep with their eyes open');
    if (letters < 20) oops('nobody snores');
    await shot('nap');
    await run(0, 1);
    await plays(3);
    await run();
    await plays(2);
    const after = await field();
    h.log(`  he moves, and ${after.asleep} are still asleep`);
    if (after.asleep > 0 || after.dozes !== null) oops('somebody sleeps on');
    if ((await drawn('closed eyelids')) + (await drawn("the Z's")) > 0) oops('somebody runs with their eyes shut');
    await report('the nap');
  }

  if (parts.includes('picture')) {
    // He runs up and down the field to see all of it.
    const from = (await field()).time;
    const lanes = [-62, -48, -34, -20, 4, 20, 34, 48, 62].flatMap((x, i) => { const far = Math.sqrt(76 * 76 - x * x) - 8; return i % 2 ? [[x, far], [x, -far]] : [[x, -far], [x, far]]; });
    const began = (await field()).picture;
    let told = '';
    let next = 0;
    let shown = 0;
    // A few seconds at a time, or he would miss the moment when the camera goes up.
    for (const last = Date.now() + 900000; Date.now() < last && !(await field()).painted;) {
      await cards();
      if (await walk(...lanes[next % lanes.length], 4, 3)) next++;
      const { share, said, stage } = await field();
      if (said && said !== told) { told = said; h.log(`  “${said}”`); }
      if (share > shown + 0.08) { shown = share; h.log(`  ${Math.round(share * 100)} % of the flowers are open (${stage}, ${minutes()})`); }
    }
    h.log(`the picture is painted: ${(await field()).painted}, after ${((await field()).time - from).toFixed(0)} seconds of play`);
    if (!(await field()).painted) oops('the picture is never finished');
    h.log('  seen from above:', await is('stage', 'looks', 60000));
    await plays(1.5);
    await shot('picture');
    await again('looks');
    h.log('  and down again:', await is('stage', 'together', 60000));
    await plays(2);
    const { field: kept } = await saved();
    h.log('  kept:', JSON.stringify({ ...kept, open: `${kept.open.length} letters` }));
    if (kept.pictures <= began) oops('the picture is not counted');
    if ((await field()).shot) oops('the camera stays up after the picture');
    await cards();
    // Once more, by the little map or its key.
    if (touch) await press('.field__map'); else await page.keyboard.press('m', { delay: 60 });
    h.log('  from above once more:', await is('stage', 'looks', 30000));
    await is('stage', 'together', 60000);
    await report('the picture');
  }

  if (parts.includes('again')) {
    await cards();
    if (!(await field()).painted) { await W(() => window.__WONDER__.runtime.field.meadow.wave({ x: 0, z: 0 }, 200)); await is('stage', 'looks', 30000); await is('stage', 'together', 60000); await cards(); }
    const before = (await field()).share;
    if (touch) await press('.field__again'); else await page.keyboard.press('n', { delay: 60 });
    await plays(0.6);
    const now = await field();
    h.log(`a new picture: ${Math.round(before * 100)} % were in flower, now ${Math.round(now.share * 100)} % (“${now.said}”)`);
    if (now.share > 0.1 || now.painted) oops('there are no fresh buds');
    await plays(3);
    await shot('again');
  }

  if (parts.includes('leave')) {
    await cards();
    const { x, z, radius } = await W(() => ({ ...window.__WONDER__.place.balloon }));
    const at = await field();
    const way = Math.atan2(at.x - x, at.z - z);
    // Where pictures come slowly he stops a step before it or behind it, and takes that step as a child would.
    const beside = () => until(() => window.__WONDER__.game.getState().nearBalloon, null, 4000);
    let there = false;
    for (let i = 0; i < 4 && !there; i++) {
      await walk(x + Math.sin(way) * (radius - 0.6), z + Math.cos(way) * (radius - 0.6), i === 0 ? 0.6 : 0.35, 60);
      there = await beside();
    }
    const from = await field();
    h.log(`to the balloon: ${there}, ${Math.hypot(from.x - x, from.z - z).toFixed(2)} m from its middle`);
    if (!there) oops('the balloon does not notice him');
    await cards();
    await shot('balloon');
    await plays(6);
    const had = (await field()).share;
    if (touch) await press('.pad__talk'); else await page.keyboard.press('KeyE', { delay: 90 });
    await h.wait(900);
    await shot('card');
    // The first island, for this child has no stars that could open another.
    await ticket('Rainbow Forest');
    h.log('  in the forest:', await arrives('forest'), JSON.stringify({ ...(await saved()).field, open: `${(await saved()).field.open.length} letters` }));
    await h.wait(1500);
    if (touch) await press('[aria-label="Pause"]'); else await page.keyboard.press('Escape');
    await h.wait(700);
    await press('dialog[open] button', { text: 'Main menu' });
    await h.wait(1200);
    await press('.menu__worlds');
    await h.wait(900);
    await ticket('Friendship Field');
    h.log('  in the field again:', await arrives('field'));
    const { share } = await field();
    h.log(`  ${Math.round(had * 1000) / 10} % were in flower, and ${Math.round(share * 1000) / 10} % are`);
    if (Math.abs(share - had) > 0.002) oops('flowers were lost on the way');
    if (!(await everybody())) oops('not everybody comes a second time');
    await plays(3);
    await shot('back');
    await report('away and back');
  }
  h.log(wrong.length ? `${wrong.length} WRONG: ${wrong.join('; ')}` : `nothing wrong, ${minutes()}`);
  if (wrong.length) throw new Error('Friendship Field does not play as it should');
};
