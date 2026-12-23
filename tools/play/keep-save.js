// Lets one scenario go on from where another left off, as a child does who comes back another day.
//
//   const keep = await require('../keep-save')(page);   // near the beginning, before anything is played
//   await keep();                                       // at the end
//
// With KEEP=<file>, what the game has saved on the device is taken from that file first, if it is there, and written
// back to it at the end. Without KEEP nothing happens.
const fs = require('fs');

module.exports = async (page) => {
  const file = process.env.KEEP;
  if (!file) return async () => {};
  if (fs.existsSync(file)) {
    const kept = JSON.parse(fs.readFileSync(file, 'utf8'));
    await page.evaluate((items) => { for (const [name, value] of Object.entries(items)) localStorage.setItem(name, value); }, kept);
    await page.reload();
    await page.waitForFunction(() => window.__WONDER__ && window.__WONDER__.game.getState().worldReady, null, { timeout: 120000 });
  }
  return async () => fs.writeFileSync(file, JSON.stringify(await page.evaluate(() => ({ ...localStorage }))));
};
