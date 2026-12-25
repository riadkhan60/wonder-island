// What a child does in the last chapter and in Friendship Field, for the plays of the whole of them: presses the buttons of the
// page, walks to somebody and listens, opens a ticket; and what the page itself keeps an eye on in every frame meanwhile.
//
//   const { press, listen, walk, arrives, saved, ticket, watch, report, oops, wrong, minutes } = require('../chapter')(page, h);
module.exports = (page, h) => {
  const { W, until } = require('./common')(page, h);
  const touch = process.env.TOUCH === '1';
  const begun = Date.now();
  const minutes = () => `${((Date.now() - begun) / 60000).toFixed(1)} min`;
  const wrong = [];
  const oops = (...words) => { wrong.push(words.join(' ')); h.log('  WRONG:', ...words); };

  /** Presses a button of the page as a child does: in its middle, where it is, once it is there and nothing lies over it. Some of them never quite stand still, and Playwright's own click waits for that. */
  const press = async (selector, { text, wait = 8000 } = {}) => {
    const button = (text ? page.locator(selector, { hasText: text }) : page.locator(selector)).first();
    for (const until = Date.now() + wait; Date.now() < until; await h.wait(120)) {
      const at = await button.evaluate((el) => {
        if (el.disabled) return null;
        el.scrollIntoView({ block: 'nearest' });
        const { left, top, width, height } = el.getBoundingClientRect();
        const [x, y] = [left + width / 2, top + height / 2];
        return width > 0 && el.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
      }, null, { timeout: 1000 }).catch(() => null);
      if (!at) continue;
      if (touch) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y);
      return true;
    }
    return false;
  };
  const act = async () => { if (touch) await press('.pad__talk', { wait: 4000 }); else await page.keyboard.press('KeyE', { delay: 90 }); await h.wait(500); };
  /** Listens to a friend to the end and says yes. */
  const listen = async (who) => {
    await until((id) => window.__WONDER__.game.getState().nearbyNpc === id, who, 6000);
    await act();
    const lines = [];
    for (let i = 0; i < 12; i++) {
      const line = await W(() => { const { dialog } = window.__WONDER__.game.getState(); return dialog && dialog.script.lines[dialog.index]; });
      if (!line) break;
      if (lines.at(-1) !== line) lines.push(line);
      await h.wait(700);
      await press('.bubble__next', { wait: 3000 });
      await h.wait(500);
    }
    h.log(`  ${who}: ${lines.join(' / ') || 'SAYS NOTHING'}`);
    return lines.length > 0;
  };
  const walk = (x, z, within = 0.8, timeout = 25) => W(([a, b, w, t]) => window.__WONDER__.walkTo(a, b, { within: w, timeout: t, run: true, hop: true }), [x, z, within, timeout]);
  const where = () => W(() => { const { chapter, phase, flight, worldReady } = window.__WONDER__.game.getState(); return { at: chapter ? chapter.stage : window.__WONDER__.world.id, phase, there: worldReady && flight === null }; });
  const arrives = (at, most = 90000) => until((to) => { const { chapter, flight, worldReady } = window.__WONDER__.game.getState(); return worldReady && flight === null && (chapter ? chapter.stage : window.__WONDER__.world.id) === to; }, at, most);
  const saved = () => W(() => window.__WONDER__.progress.getState().progress.chapter);
  /** From the balloon's card, wherever that is opened from, to another place. */
  const ticket = async (name) => {
    if (!(await press('.sheet--worlds .world__tile', { text: name }))) oops('no ticket to', name);
  };
  /** What the page itself keeps an eye on in every frame: what happens, how fast the picture turns, and how much is drawn. After the page has been loaded again it has to be told once more. */
  const watch = () => W((spent) => {
    const { runtime, events, game } = window.__WONDER__;
    const seen = (window.__SEEN__ = { events: [], quick: 0, over: 0, cuts: 0, calls: 0, triangles: 0, where: '', most: '', spent: [], counted: 0 });
    const place = ({ stage, sea, party, field }) => `${stage} ${sea ? `${sea.phase} ${sea.show?.kind ?? ''} ${sea.target}` : field ? `${field.stage} ${field.call?.shape ?? field.call?.kind ?? ''}` : party.stage}`;
    for (const kind of ['sea-event', 'party-event', 'field-event', 'chapter']) events.on(kind, (event) => seen.events.push({ ...event, kind, at: runtime.time }));
    let last = null;
    let before = 0;
    const look = () => {
      requestAnimationFrame(look);
      const now = window.__WONDER__.camera();
      if (!now || last?.t === runtime.time) return;
      const { chapter, flight, phase } = game.getState();
      const open = chapter && flight === null && phase === 'playing';
      if (open && last?.open && runtime.time - last.t < 0.099) {
        const dt = runtime.time - last.t;
        const yaw = Math.atan2(Math.sin(now.yaw - last.yaw), Math.cos(now.yaw - last.yaw));
        const quick = Math.hypot(yaw, now.down - last.down) / dt;
        const move = Math.hypot(now.x - last.x, now.y - last.y, now.z - last.z) / dt;
        // Somewhere else from one frame to the next is a cut, and no whipping round.
        if (move > 90 && move > 8 * before) seen.cuts++;
        else if (quick > seen.quick) { seen.quick = quick; seen.where = place(chapter); }
        if (move <= 90 && quick > Math.PI) seen.over += dt;
        before = move;
      }
      last = { ...now, t: runtime.time, open };
      if (!open) return;
      const { drawCalls, triangles } = window.__WONDER__.stats();
      seen.calls = Math.max(seen.calls, drawCalls);
      if (triangles <= seen.triangles) return;
      // Counted anew when there is a hundredth more than in the picture that was counted last, or a slow rise would go by unseen.
      if (spent && triangles > 1.01 * seen.counted) {
        seen.counted = triangles;
        seen.spent = window.__WONDER__.breakdown().filter(({ picture }) => picture > 0).sort((a, b) => b.picture - a.picture).slice(0, 14).map(({ name, picture }) => `${name || '?'} ${Math.round(picture)}`);
      }
      seen.triangles = triangles;
      seen.most = place(chapter);
    };
    requestAnimationFrame(look);
  }, process.env.SPENT === '1');
  /** What was seen since the last report. */
  const report = async (what) => {
    const { quick, over, cuts, calls, triangles, where: at, most, spent } = await W(() => {
      const seen = window.__SEEN__;
      const now = { ...seen, events: null };
      Object.assign(seen, { quick: 0, over: 0, cuts: 0, calls: 0, triangles: 0, where: '', most: '', spent: [], counted: 0 });
      return now;
    });
    h.log(`${what}: the picture turns at ${Math.round((quick * 180) / Math.PI)} degrees a second at the most (${at}), ${cuts} cuts, up to ${calls} draw calls and ${Math.round(triangles)} triangles (${most})`);
    if (spent.length) h.log(`  ${spent.join(', ')}`);
    if (over > 0) oops(`the picture whips round for ${over.toFixed(2)} s in ${at}`);
  };

  /** Two steps in front of somebody on the island, or at the party, where they look at him. */
  const before = (who) => W((id) => { const { x, z, yaw } = window.__WONDER__.place.npc(id); return { x: x + Math.sin(yaw) * 2, z: z + Math.cos(yaw) * 2 }; }, who);
  return { press, act, listen, walk, where, arrives, saved, ticket, watch, report, before, oops, wrong, minutes };
};
