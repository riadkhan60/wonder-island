// How well what matters can be seen with each look: Milo and his friends, stars, gems and signs. The same moment is
// drawn with one of these kinds and without it. Where the two pictures differ, there it is, and by how much they differ
// says how clearly it stands out from what is behind it. What the old look shows of it is compared with what the new
// look shows in the very same dots: grass that grows over a star or haze in front of a friend makes the number smaller.
//
//   WORLDS=forest,garden node tools/play/play.js tools/play/scenarios/look-seen.js 640 360 '?debug'
//
//   WORLDS  these islands; all of them unless said          LEVEL   the quality of the picture: high unless said
//   PLACES  how many places on each: from five metres away, a star and a friend in turn; six unless said
//   ONLY    these upgrades are switched on for the new look, and no others   SHOTS=1  keeps the pictures: shots/seen-...
//   LEAST   ends with an error if a kind stands out less than so much of what it did: 0.9 unless said
const fs = require('fs');
const path = require('path');
const steady = require('../steady');
const UPGRADES = ['displacement', 'scannedTextures', 'alphaFoliage', 'instancing', 'softShadows', 'subsurface', 'planarReflection', 'animatedNormals', 'volumetricFog', 'emissiveBloom'];
/** By the names of what they are painted with. */
const KINDS = { everybody: ['solid', 'coats'], stars: ['star', 'star-light', 'halo'], gems: ['gem', 'gem-halo'], signs: ['sign'] };

module.exports = async (page, h) => {
  const url = page.url();
  const { W } = require('../common')(page, h);
  const only = process.env.ONLY ? process.env.ONLY.split(',') : UPGRADES;
  const looks = { old: { newLook: false, off: [] }, new: { newLook: true, off: UPGRADES.filter((name) => !only.includes(name)) } };
  const quality = process.env.LEVEL || 'high';
  const least = +(process.env.LEAST || 0.9);
  const worlds = process.env.WORLDS ? process.env.WORLDS.split(',') : await W(() => window.__WONDER__.worlds.map((world) => world.id));
  const canvas = { style: 'body * { visibility: hidden !important } canvas { visibility: visible !important }' };

  /** Where Milo stands: five metres from a star, then from a friend, on ground he can stand on, and never behind a wall. */
  const choose = (one) => one.W((many) => {
    const { world } = window.__WONDER__;
    const spots = [];
    const from = (to, away) => {
      let best = null;
      for (let k = 0; k < 16; k++) {
        const angle = (k * Math.PI) / 8;
        const x = to.x + away * Math.sin(angle), z = to.z + away * Math.cos(angle);
        if (world.groundHeight(x, z) < world.config.seaLevel + 0.3 || world.propHeight(x, z) > -100) continue;
        // The way between has to be free, and as level as can be.
        let steep = Math.abs(world.groundHeight(x, z) - to.y);
        for (let t = 0.1; t < 0.9; t += 0.1) steep += Math.max(0, world.supportHeight(x + (to.x - x) * t, z + (to.z - z) * t) - Math.max(to.y, world.groundHeight(x, z)));
        if (!best || steep < best.steep) best = { x, z, yaw: Math.atan2(to.x - x, to.z - z), steep };
      }
      if (best && best.steep < 2.5) spots.push(best);
    };
    const { stars, npcs } = world;
    for (let i = 0; i < many * 3 && spots.length < many; i++) {
      const list = i % 2 ? npcs : stars;
      const n = Math.floor(i / 2);
      if (n < list.length) from(list[(n * 7) % list.length], 5);
    }
    return spots;
  }, +(process.env.PLACES || 6));

  /** All the pictures of one island in one of the two looks: for each place as it is, without each kind, and as it is again. */
  const visit = async (side, world) => {
    const one = await steady(page, world, { quality, graphics: looks[side] }, url);
    const places = await choose(one);
    const taken = [];
    for (const at of places) {
      await one.W((to) => window.__WONDER__.teleport(to), at);
      await one.go(1500);
      const shot = async () => (await one.page.screenshot(canvas)).toString('base64');
      const all = await shot();
      const without = {};
      for (const [kind, names] of Object.entries(KINDS)) {
        await one.W((names) => {
          window.__left = [];
          for (const scene of window.__scenes) scene.traverse((object) => {
            const material = Array.isArray(object.material) ? object.material[0] : object.material;
            if (!object.isMesh || !names.includes(material?.name)) return;
            window.__left.push([object, object.layers.mask]);
            object.layers.disableAll();
          });
        }, names);
        await one.go(16);
        without[kind] = await shot();
        await one.W(() => { for (const [object, mask] of window.__left) object.layers.mask = mask; });
      }
      await one.go(16);
      taken.push({ all, without, again: await shot() });
    }
    if (one.wrong.length) { h.log(`errors on the page, ${side} look:`, one.wrong.slice(0, 3).join(' / ').slice(0, 900)); process.exitCode = 1; }
    await one.close();
    return { places, taken };
  };

  const weak = [];
  for (const world of worlds) {
    const [a, b] = await Promise.all([visit('old', world), visit('new', world)]);
    for (const [n, at] of a.places.entries()) {
      if (process.env.SHOTS) for (const [side, { taken }] of [['old', a], ['new', b]]) {
        for (const [what, picture] of [['', taken[n].all], ...Object.entries(taken[n].without).map(([kind, picture]) => [`-without-${kind}`, picture])]) fs.writeFileSync(path.join(__dirname, '..', 'shots', `seen-${world}-${n + 1}-${side}${what}.png`), Buffer.from(picture, 'base64'));
      }
      const seen = await W(async ([old, now, kinds]) => {
        const pixels = async (base64) => {
          const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
          const pen = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
          pen.drawImage(bitmap, 0, 0);
          return pen.getImageData(0, 0, bitmap.width, bitmap.height).data;
        };
        // Colours as the eye tells them apart (CIE L*a*b*).
        const lab = (d, i) => {
          const [r, g, b] = [d[i], d[i + 1], d[i + 2]].map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
          const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
          const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
          return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
        };
        const apart = (p, q, i) => (p[i] === q[i] && p[i + 1] === q[i + 1] && p[i + 2] === q[i + 2] ? 0 : Math.hypot(...lab(p, i).map((v, k) => v - lab(q, i)[k])));
        const [was, wasAgain, is, isAgain] = [await pixels(old.all), await pixels(old.again), await pixels(now.all), await pixels(now.again)];
        const out = {};
        for (const kind of kinds) {
          const [wasNot, isNot] = [await pixels(old.without[kind]), await pixels(now.without[kind])];
          let dots = 0, before = 0, after = 0;
          for (let i = 0; i < was.length; i += 4) {
            const by = apart(was, wasNot, i);
            // What moves by itself in that fiftieth of a second does not count.
            if (by < 8 || by < 3 * apart(was, wasAgain, i)) continue;
            dots++;
            before += by;
            const moved = apart(is, isAgain, i);
            const here = apart(is, isNot, i);
            after += here < 2 * moved ? 0 : here;
          }
          out[kind] = { dots, before: before / dots, after: after / dots };
        }
        return out;
      }, [a.taken[n], b.taken[n], Object.keys(KINDS)]);
      // A thing of less than thirty dots is too far away to say anything about.
      const says = Object.entries(seen).filter(([, { dots }]) => dots >= 30).map(([kind, { dots, before, after }]) => {
        const share = after / before;
        if (share < least) weak.push(`${world} ${n + 1} ${kind} ${share.toFixed(2)}`);
        return `${kind} ${dots} dots, ${before.toFixed(1)} → ${after.toFixed(1)} (${share.toFixed(2)})`;
      });
      h.log(`${world} ${n + 1} at ${at.x.toFixed(1)},${at.z.toFixed(1)},${at.yaw.toFixed(2)}: ${says.join('; ')}`);
    }
  }
  h.log(weak.length ? `STANDS OUT LESS: ${weak.join(', ')}` : 'everything stands out as well as before');
  if (weak.length) throw new Error(`${weak.length} things are harder to see`);
};
