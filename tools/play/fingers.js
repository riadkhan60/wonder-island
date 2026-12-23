// Fingers held down on buttons of the screen, for a scenario that plays by touch (TOUCH=1).
//
//   const hold = await require('../fingers')(page, { go: '.pedal--go', left: '.steer--left' });
//   await hold(['go', 'left']);   // these and no others
//   await hold([]);               // all lifted
//
// Where a button is, is looked up the first time that a finger goes to it.
module.exports = async (page, buttons) => {
  const cdp = await page.context().newCDPSession(page);
  const spots = {};
  let down = [];
  return async (names) => {
    if (names.join() === down.join()) return;
    for (const name of names) if (!spots[name]) {
      const box = await page.locator(buttons[name]).boundingBox();
      spots[name] = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: Object.keys(buttons).indexOf(name) };
    }
    // Lifting one finger of two cannot be said in one message, so all are lifted and those still wanted put down again.
    if (down.some((name) => !names.includes(name))) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    if (names.length) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: names.map((name) => spots[name]) });
    down = names;
  };
};
