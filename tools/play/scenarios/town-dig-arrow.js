// Digger Dig's help arrow, in the running game: the way is lit by two presses of Scoop that can do nothing, and
// the arrow on Digby's card must then be turned to where the lit place lies as the camera sees it: the sand pile
// with the bucket empty, the truck with it full, whichever way the digger faces. The arrow is turned in the
// page frame by frame (WayArrow in ActivityOverlay.tsx), which no unit test can run, so this is its check.
// One line for each case, "ok" or "WRONG", and a count at the end; the run ends with an error if any went wrong.
//
//   node tools/play/play.js tools/play/scenarios/town-dig-arrow.js 960 540
//   TAG is the suffix of the two pictures' names (town-dig-arrow-<what>-<TAG>).
module.exports = async (page, h) => {
  const { W, toWorld, start, state, tap } = require('../common')(page, h);
  const tag = process.env.TAG || 'a';
  // Where the quarry's sand pile and truck stand (QUARRY in src/game/world/town/sites.ts).
  const PILE = { x: -42, z: -7 }, TRUCK = { x: -29, z: 2 };
  await W(() => window.__WONDER__.settings.getState().update({ quality: 'low', voice: false, musicOn: false, soundOn: false }));
  await toWorld('town');
  await start('digging');
  await h.wait(3500);
  const arrow = () => W(() => !!document.querySelector('.task__way'));
  const said = () => W(() => { const span = document.querySelector('.said span'); return span ? span.textContent : null; });
  let wrong = 0;
  const check = (what, ok) => { if (!ok) wrong += 1; h.log(`${ok ? 'ok   ' : 'WRONG'} ${what}`); };
  check(`no arrow before any help is needed`, !(await arrow()));
  await tap('Space'); await h.wait(700);
  check(`one press out in the open: Digby says where to go ("${await said()}"), and there is no arrow yet`, !(await arrow()) && !(await state('digging')).lit);
  await tap('Space'); await h.wait(900);
  check(`two presses: the way is lit, the arrow is on the card, and Digby names it ("${await said()}")`, (await arrow()) && (await state('digging')).lit && /arrow/.test((await said()) || ''));
  // The arrow's turn on the page against the turn from the camera's heading to the straight way to the place.
  const measure = () => W(({ PILE, TRUCK }) => {
    const w = window.__WONDER__;
    const s = w.game.getState().activity.game.state;
    const shot = w.runtime.shot;
    const badge = document.querySelector('.task__way');
    const wrap = (r) => Math.atan2(Math.sin(r), Math.cos(r));
    const place = s.bucket === 'full' ? TRUCK : PILE;
    const straight = Math.atan2(place.x - s.kart.x, place.z - s.kart.z);
    const heading = shot ? Math.atan2(shot.lookX - shot.x, shot.lookZ - shot.z) : null;
    const turn = badge ? parseFloat(badge.style.getPropertyValue('--turn')) : null;
    const want = heading === null ? null : wrap(heading - straight);
    return { turn, want, off: turn === null || want === null || Number.isNaN(turn) ? null : Math.abs(wrap(turn - want)) };
  }, { PILE, TRUCK });
  const pose = (bucket, yaw) => W(({ bucket, yaw }) => {
    const w = window.__WONDER__;
    const a = w.game.getState().activity;
    const s = a.game.state;
    w.game.setState({ activity: { ...a, game: { ...a.game, state: { ...s, bucket, lit: true, kart: { ...s.kart, x: -35, z: -2, yaw, speed: 0 } } } } });
  }, { bucket, yaw });
  for (const bucket of ['empty', 'full']) {
    for (const [name, yaw] of [['north', Math.PI], ['east', Math.PI / 2], ['south', 0], ['west', -Math.PI / 2]]) {
      await pose(bucket, yaw);
      await h.wait(2600);
      const m = await measure();
      check(`bucket ${bucket}, digger facing ${name}: the arrow is turned ${m.turn === null || Number.isNaN(m.turn) ? 'not at all' : m.turn.toFixed(2) + ' rad'}, and the ${bucket === 'full' ? 'truck' : 'sand pile'} lies ${m.want === null ? '?' : m.want.toFixed(2)} rad round`, m.off !== null && m.off < 0.12);
      if (name === 'east') await h.shot(`town-dig-arrow-${bucket}-${tag}`);
    }
  }
  h.log(wrong ? `=== ${wrong} WRONG` : '=== every check ok');
  // A fault ends the run with an error, so a script that calls this can tell by how it ended.
  if (wrong) throw new Error(`${wrong} of the arrow's checks went wrong`);
};
