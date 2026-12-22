// What Whistle Junction costs to draw on the high graphics setting: from
// places all over it, in the cab all round the loop, and in each game.
//
//   node tools/play/play.js tools/play/scenarios/railway-cost.js 1280 720
module.exports = async (page, h) => {
  const { toWorld, start, teleport, W } = require('../common')(page, h);
  await toWorld('railway');
  await W(() => window.__WONDER__.settings.getState().setQuality?.('high') ?? window.__WONDER__.settings.setState({ quality: 'high' }));
  await h.wait(2500);
  h.log('quality', await W(() => window.__WONDER__.settings.getState().quality));
  let most = { calls: 0, triangles: 0 };
  const cost = async (name) => { const s = await W(() => window.__WONDER__.stats()); most = { calls: Math.max(most.calls, s.drawCalls), triangles: Math.max(most.triangles, s.triangles) }; h.log(name, s.drawCalls, s.triangles); };
  for (const [x, z] of [[-10, 42], [0, 54], [-45, 9], [52, -8], [0, -34], [-24, 56], [34, 27], [0, -60], [60, 40], [-60, 45]]) {
    for (let turn = 0; turn < 4; turn++) { await teleport(x, z, (turn * Math.PI) / 2); await h.wait(900); await cost(`from ${x},${z} facing ${turn}`); }
  }
  for (const id of ['steaming', 'coupling', 'stopping', 'shunting', 'chiming', 'routing']) {
    await start(id); await h.wait(2000); await cost(id);
    if (id === 'coupling') {
      await W(() => window.__WONDER__.game.setState((s) => ({ activity: { ...s.activity, game: { ...s.activity.game, state: { ...s.activity.game.state, round: 3, waiting: 43, aboard: 24, coaches: 6, trucks: 7 } } } })));
      await h.wait(1500); await cost('coupling, its fullest');
    }
    if (id === 'steaming') {
      await page.keyboard.down('ArrowUp');
      for (let i = 0; i < 14; i++) { await h.wait(3500); await cost(`racing ${i}`); }
      await page.keyboard.up('ArrowUp');
    }
    await W(() => window.__WONDER__.game.getState().leaveActivity()); await h.wait(900);
  }
  h.log('the most: calls', most.calls, 'triangles', most.triangles);
};
