import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  BUGGY,
  CHEESE_RADIUS,
  DISH,
  FLAG,
  GIANT_CRYSTALS,
  HOME,
  MOON_ROCKS,
  PICNIC,
  PICNIC_PLACES,
  POOL_STONES,
  SPOON,
  STANDING_STONES,
  TELESCOPE,
  TOWERS,
  TRAMPOLINES,
} from "@/game/world/moon/layout";
import { getScenery, SPIRE_SIZE, type SpireKind } from "@/game/world/moon/scenery";
import { GAME_MOON } from "../../lib/palette";
import {
  buildBuggy,
  buildCraterlet,
  buildDish,
  buildEarth,
  buildFlag,
  buildGiantCrystal,
  buildMoonRock,
  buildPicnic,
  buildPlanet,
  buildPoolStar,
  buildPoolStone,
  buildRock,
  buildRocketHome,
  buildSpire,
  buildSpoon,
  buildSprout,
  buildStandingStone,
  buildTelescope,
  buildTower,
  buildTrampoline,
  CHEESE_HEIGHT,
  FLAG_HEIGHT,
  ROCKET_HOME,
  starField,
} from "./models";
import {
  BUGGY as BUGGY_COLOURS,
  DISH as DISH_COLOURS,
  EARTH,
  FLAG as FLAG_COLOURS,
  NIGHT_STARS,
  PICNIC as PICNIC_COLOURS,
  PLANET,
  POOL_STAR,
  ROCKET,
  TELESCOPE as TELESCOPE_COLOURS,
  TOWER,
  TRAMPOLINE,
} from "./palette";

const triangles = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

/** Every corner of a model. */
function corners(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const positions = geometry.attributes.position;
  return Array.from({ length: positions.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(positions, i));
}

const out = (point: THREE.Vector3) => Math.hypot(point.x, point.z);

/** The furthest any corner, of those that pass `where`, is from the upright line through the middle. */
function reach(geometry: THREE.BufferGeometry, where: (point: THREE.Vector3) => boolean = () => true): number {
  let furthest = 0;
  for (const point of corners(geometry)) if (where(point)) furthest = Math.max(furthest, out(point));
  return furthest;
}

/** How many corners of a model take the instance's own colour, and how many move in a breeze. */
function traitsOf(geometry: THREE.BufferGeometry): { tinted: number; swaying: number; count: number } {
  const traits = geometry.attributes.traits;
  let tinted = 0;
  let swaying = 0;
  for (let i = 0; i < traits.count; i++) {
    if (traits.getX(i) > 0.5) tinted++;
    if (traits.getY(i) > 0) swaying++;
  }
  return { tinted, swaying, count: traits.count };
}

/** The corners of a model painted in any of these colours. */
function paintedIn(geometry: THREE.BufferGeometry, ...hexes: string[]): THREE.Vector3[] {
  const wanted = hexes.map((hex) => new THREE.Color(hex));
  const colors = geometry.attributes.color;
  return corners(geometry).filter((_, i) =>
    wanted.some((colour) => Math.abs(colors.getX(i) - colour.r) < 0.004 && Math.abs(colors.getY(i) - colour.g) < 0.004 && Math.abs(colors.getZ(i) - colour.b) < 0.004),
  );
}

/** The corners that take the instance's own colour, or those that do not. */
function tintedCorners(geometry: THREE.BufferGeometry, tinted: boolean): THREE.Vector3[] {
  const traits = geometry.attributes.traits;
  return corners(geometry).filter((_, i) => traits.getX(i) > 0.5 === tinted);
}

/**
 * The middle of every level edge of a model. Something round is drawn with
 * corners, and is thinnest half-way between two of them: here.
 */
function levelEdgeMiddles(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const points = corners(geometry);
  const index = geometry.index;
  const count = index ? index.count : points.length;
  const corner = (i: number) => points[index ? index.getX(i) : i];
  const middles: THREE.Vector3[] = [];
  for (let i = 0; i < count; i += 3) {
    for (const [a, b] of [
      [corner(i), corner(i + 1)],
      [corner(i + 1), corner(i + 2)],
      [corner(i + 2), corner(i)],
    ]) {
      if (Math.abs(a.y - b.y) < 1e-6 && a.distanceTo(b) > 1e-6) middles.push(a.clone().add(b).multiplyScalar(0.5));
    }
  }
  return middles;
}

const middleOf = (points: readonly THREE.Vector3[]) => points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);
const bearing = (point: THREE.Vector3) => Math.atan2(point.z, point.x);
const turnBetween = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Everything painted is ready for the materials: coloured, with traits and normals. */
function expectPainted(geometry: THREE.BufferGeometry, name: string) {
  expect(geometry.attributes.color, name).toBeDefined();
  expect(geometry.attributes.traits, name).toBeDefined();
  expect(geometry.attributes.normal, name).toBeDefined();
}

const KINDS: readonly SpireKind[] = ["rock", "crystal"];

describe("how much there is to draw on the Stardust Moon", () => {
  it("keeps what is scattered over the moon small: there are hundreds of these", () => {
    for (const kind of KINDS) expect(triangles(buildSpire(kind)), kind).toBeLessThanOrEqual(150);
    expect(triangles(buildRock())).toBeLessThanOrEqual(80);
    expect(triangles(buildCraterlet())).toBeLessThanOrEqual(100);
    expect(triangles(buildSprout())).toBeLessThanOrEqual(40);
    expect(triangles(buildPoolStar())).toBeLessThanOrEqual(30);
  });

  it("draws all of it in under 30,000 triangles: an open moon is light work for a phone", () => {
    const scenery = getScenery();
    const spire = { rock: triangles(buildSpire("rock")), crystal: triangles(buildSpire("crystal")) };
    let total = 0;
    for (const each of scenery.spires) total += spire[each.kind];
    total += triangles(buildRock()) * scenery.rocks.length;
    total += triangles(buildCraterlet()) * scenery.craterlets.length;
    total += triangles(buildSprout()) * scenery.sprouts.length;
    total += triangles(buildPoolStar()) * scenery.poolStars.length;
    expect(total).toBeLessThan(30_000);
  });

  it("keeps the things that stand in one place modest too", () => {
    for (const tower of TOWERS) expect(triangles(buildTower(tower)), tower[0].id).toBeLessThan(1400);
    for (const step of POOL_STONES) expect(triangles(buildPoolStone(step)), step.id).toBeLessThan(200);
    for (const spec of TRAMPOLINES) expect(triangles(buildTrampoline(spec)), spec.id).toBeLessThan(1000);
    expect(triangles(buildRocketHome())).toBeLessThan(2600);
    expect(triangles(buildPicnic())).toBeLessThan(900);
    expect(triangles(buildFlag())).toBeLessThan(300);
    expect(triangles(buildTelescope(TELESCOPE))).toBeLessThan(600);
    expect(triangles(buildBuggy())).toBeLessThan(1400);
    expect(triangles(buildDish())).toBeLessThan(900);
    expect(triangles(buildSpoon())).toBeLessThan(400);
    for (const spec of MOON_ROCKS) expect(triangles(buildMoonRock(spec)), spec.id).toBeLessThan(400);
    for (const spec of STANDING_STONES) expect(triangles(buildStandingStone(spec)), spec.id).toBeLessThan(160);
    for (const spec of GIANT_CRYSTALS) expect(triangles(buildGiantCrystal(spec)), spec.id).toBeLessThan(260);
    expect(triangles(buildEarth())).toBeLessThanOrEqual(1300);
    expect(triangles(buildPlanet())).toBeLessThanOrEqual(500);
  });

  it("paints every model, ready for the materials", () => {
    for (const kind of KINDS) expectPainted(buildSpire(kind), kind);
    const models = {
      rock: buildRock(),
      craterlet: buildCraterlet(),
      sprout: buildSprout(),
      poolStar: buildPoolStar(),
      tower: buildTower(TOWERS[0]),
      poolStone: buildPoolStone(POOL_STONES[0]),
      trampoline: buildTrampoline(TRAMPOLINES[0]),
      rocket: buildRocketHome(),
      picnic: buildPicnic(),
      flag: buildFlag(),
      telescope: buildTelescope(TELESCOPE),
      buggy: buildBuggy(),
      dish: buildDish(),
      spoon: buildSpoon(),
      moonRock: buildMoonRock(MOON_ROCKS[0]),
      standingStone: buildStandingStone(STANDING_STONES[0]),
      giantCrystal: buildGiantCrystal(GIANT_CRYSTALS[0]),
      earth: buildEarth(),
      planet: buildPlanet(),
    };
    for (const [name, geometry] of Object.entries(models)) expectPainted(geometry, name);
  });

  it("keeps everything still: there is no breeze on the moon", () => {
    for (const geometry of [buildSpire("rock"), buildSpire("crystal"), buildRock(), buildCraterlet(), buildSprout(), buildPoolStar(), buildFlag(), buildPicnic()]) {
      expect(traitsOf(geometry).swaying).toBe(0);
    }
  });
});

describe.each(KINDS.map((kind) => [kind] as const))("a %s spire", (kind) => {
  const spire = buildSpire(kind);
  const size = SPIRE_SIZE[kind];

  it("stands as high as the moon's layout expects, with its foot in the dust", () => {
    const box = bounds(spire);
    expect(box.max.y).toBeLessThanOrEqual(size.height + 1e-6);
    expect(box.max.y).toBeGreaterThan(size.height * 0.85);
    expect(box.min.y).toBeLessThan(-0.2);
  });

  it("is as thick at the ground as what stops Milo there, and leans no further than the layout allows", () => {
    expect(reach(spire, (p) => Math.abs(p.y) < 0.25)).toBeLessThanOrEqual(size.base + 0.1);
    expect(reach(spire, (p) => Math.abs(p.y) < 0.25)).toBeGreaterThan(size.base * 0.7);
    expect(reach(spire)).toBeLessThanOrEqual(size.reach + 1e-6);
    // It does lean, or spread: its top is not right over its foot.
    expect(reach(spire, (p) => p.y > size.height * 0.7)).toBeGreaterThan(size.base * 0.6);
  });

  it("takes its own colour: moon-grey for rock, a glow for crystals", () => {
    const { tinted, count } = traitsOf(spire);
    expect(tinted / count).toBeGreaterThan(0.6);
  });
});

describe("the two kinds of spire", () => {
  it("can be told apart at a glance: a rock spire is one tall finger, crystals are a cluster of points", () => {
    const rock = buildSpire("rock");
    const crystal = buildSpire("crystal");
    expect(bounds(rock).max.y).toBeGreaterThan(bounds(crystal).max.y + 0.5);
    // A cluster has several tips: corners near the top of the model in more than one place.
    const tips = (geometry: THREE.BufferGeometry, from: number) => corners(geometry).filter((p) => p.y > from);
    const crystalTops = tips(crystal, SPIRE_SIZE.crystal.height * 0.55);
    const spread = new THREE.Box3().setFromPoints(crystalTops).getSize(new THREE.Vector3());
    expect(Math.max(spread.x, spread.z)).toBeGreaterThan(0.6);
  });
});

describe("a moon rock that lies about", () => {
  const rock = buildRock();

  it("is a round lump one unit across each way, so the ball that stops Milo fits it", () => {
    const box = bounds(rock);
    expect(reach(rock)).toBeGreaterThan(0.9);
    expect(reach(rock)).toBeLessThan(1.2);
    expect(box.max.y).toBeGreaterThan(0.85);
    expect(box.max.y).toBeLessThan(1.15);
    expect(box.min.y).toBeLessThan(-0.5);
  });

  it("takes its own grey, under a dusting of pale dust that every rock shares", () => {
    const dust = tintedCorners(rock, false);
    const stone = tintedCorners(rock, true);
    expect(dust.length).toBeGreaterThan(0);
    expect(stone.length).toBeGreaterThan(dust.length);
    // The dust lies on top.
    expect(middleOf(dust).y).toBeGreaterThan(0.5);
    expect(Math.min(...dust.map((p) => p.y))).toBeGreaterThan(0.2);
  });
});

describe("a little crater pressed into the dust", () => {
  const craterlet = buildCraterlet();
  const all = corners(craterlet);

  it("has a flat floor inside, a hair above the dust and clearly darker than its rim", () => {
    const { position, color } = craterlet.attributes;
    const light = (i: number) => color.getX(i) + color.getY(i) + color.getZ(i);
    const floor: number[] = [];
    const rim: number[] = [];
    for (let i = 0; i < position.count; i++) {
      const far = Math.hypot(position.getX(i), position.getZ(i));
      if (far < 0.8) {
        floor.push(light(i));
        expect(position.getY(i)).toBeGreaterThan(0.015);
        expect(position.getY(i)).toBeLessThan(0.05);
      } else if (far < 1.1) rim.push(light(i));
    }
    expect(Math.min(...all.map(out))).toBeLessThan(0.01);
    expect(Math.max(...floor)).toBeLessThan(Math.min(...rim) * 0.6);
    expect(reach(craterlet)).toBeLessThan(1.6);
  });

  it("has its rim one unit from its middle, low enough to walk straight over", () => {
    const top = Math.max(...all.map((p) => p.y));
    expect(top).toBeGreaterThan(0.06);
    expect(top).toBeLessThan(0.18);
    for (const p of all.filter((each) => each.y > top - 0.005)) {
      expect(out(p)).toBeGreaterThan(0.88);
      expect(out(p)).toBeLessThan(1.12);
    }
  });

  it("goes down into the ground all round, so it never floats", () => {
    const edges = all.filter((p) => out(p) > 1.4);
    expect(edges.length).toBeGreaterThan(0);
    for (const p of edges) expect(p.y).toBeLessThan(-0.15);
    expect(traitsOf(craterlet).tinted).toBe(0);
  });
});

describe("a star sprout", () => {
  const sprout = buildSprout();

  it("is no higher than Milo's knee, even the biggest one", () => {
    const box = bounds(sprout);
    expect(box.max.y).toBeGreaterThan(0.2);
    // Sprouts are drawn up to 1.3 times this size.
    expect(box.max.y * 1.3).toBeLessThan(0.5);
    expect(reach(sprout)).toBeLessThan(0.3);
    expect(box.min.y).toBeLessThan(0);
  });

  it("holds up a little star that glows in the sprout's own colour, on a stem that does not", () => {
    const star = tintedCorners(sprout, true);
    const stem = tintedCorners(sprout, false);
    expect(star.length).toBeGreaterThan(0);
    expect(stem.length).toBeGreaterThan(0);
    expect(Math.min(...star.map((p) => p.y))).toBeGreaterThan(bounds(sprout).max.y * 0.45);
    expect(Math.min(...stem.map((p) => p.y))).toBeLessThan(0);
  });
});

describe("a little star floating on the Star Pool", () => {
  const star = buildPoolStar();

  it("lies flat on the water, about a hand across", () => {
    const box = bounds(star);
    expect(box.max.y - box.min.y).toBeLessThan(0.08);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.03);
    expect(reach(star)).toBeGreaterThan(0.3);
    expect(reach(star)).toBeLessThan(0.5);
  });

  it("has five points, a fifth of a turn apart", () => {
    const gold = paintedIn(star, POOL_STAR.star);
    const furthest = Math.max(...gold.map(out));
    const points = gold.filter((p) => out(p) > furthest - 0.01);
    const first = bearing(points[0]);
    for (let k = 0; k < 5; k++) {
      expect(points.some((p) => turnBetween(bearing(p), first + (k * Math.PI * 2) / 5) < 0.05), `point ${k + 1}`).toBe(true);
    }
  });
});

describe("the moon towers", () => {
  const named = TOWERS.map((tower) => [tower[0].id.replace(/-\d+$/, ""), tower] as const);

  it.each(named)("%s has a flat ledge on every tier, exactly as high as the step Milo lands on", (_, tower) => {
    const model = buildTower(tower);
    for (const [i, tier] of tower.entries()) {
      const inside = tower[i + 1]?.radius ?? 0;
      const ledge = corners(model)
        .filter((p) => Math.abs(p.y - tier.height) < 0.002)
        .map(out);
      expect(ledge.length, tier.id).toBeGreaterThan(0);
      // It reaches nearly as far out as what he stands on, never further, and in under the wall of the tier above.
      expect(Math.max(...ledge), tier.id).toBeGreaterThan(tier.radius - 0.12);
      expect(Math.max(...ledge), tier.id).toBeLessThanOrEqual(tier.radius + 0.001);
      expect(Math.min(...ledge), tier.id).toBeLessThanOrEqual(Math.max(0, inside - 0.05));
    }
    // Nothing stands higher than the top.
    expect(bounds(model).max.y).toBeLessThan(tower[tower.length - 1].height + 0.02);
  });

  it.each(named)("%s has its walls where Milo is stopped, all the way round: never far inside, never outside", (_, tower) => {
    const model = buildTower(tower);
    for (const [i, tier] of tower.entries()) {
      const below = i === 0 ? 0 : tower[i - 1].height;
      const inWall = (p: THREE.Vector3) => p.y > below + 0.05 && p.y < tier.height - 0.05;
      const wall = corners(model).filter(inWall).map(out);
      expect(wall.length, tier.id).toBeGreaterThan(0);
      expect(Math.min(...wall), tier.id).toBeGreaterThan(tier.radius - 0.12);
      expect(Math.max(...wall), tier.id).toBeLessThanOrEqual(tier.radius + 0.001);
      // Half-way between two corners is where a round wall drawn with flat sides is furthest in.
      const flats = levelEdgeMiddles(model).filter(inWall).map(out);
      expect(flats.length, tier.id).toBeGreaterThan(0);
      expect(Math.min(...flats), tier.id).toBeGreaterThan(tier.radius - 0.15);
    }
  });

  it.each(named)("%s has its foot deep in the dust, a little wider than the wall above", (_, tower) => {
    const model = buildTower(tower);
    const [base] = tower;
    expect(bounds(model).min.y).toBeLessThan(-0.4);
    const foot = reach(model, (p) => p.y < -0.3);
    expect(foot).toBeGreaterThan(base.radius);
    expect(foot).toBeLessThan(base.radius + 0.25);
  });

  it("have a golden ring painted on every ledge, to aim for", () => {
    for (const tower of TOWERS) {
      const gold = paintedIn(buildTower(tower), TOWER.ring);
      for (const p of gold) expect(tower.some((tier) => Math.abs(p.y - tier.height) < 0.002)).toBe(true);
      for (const [i, tier] of tower.entries()) {
        const inside = tower[i + 1]?.radius ?? 0;
        const ring = gold.filter((p) => Math.abs(p.y - tier.height) < 0.002).map(out);
        expect(ring.length, tier.id).toBeGreaterThan(0);
        // In the middle of the ledge, clear of the wall behind it and of the edge in front.
        expect(Math.min(...ring), tier.id).toBeGreaterThan(inside + 0.3);
        expect(Math.max(...ring), tier.id).toBeLessThan(tier.radius - 0.3);
      }
    }
  });

  it("are pale on top and banded down the sides, darkest at the foot", () => {
    for (const tower of TOWERS) {
      const model = buildTower(tower);
      const pale = paintedIn(model, TOWER.top);
      expect(pale.length).toBeGreaterThan(0);
      for (const p of pale) expect(tower.some((tier) => Math.abs(p.y - tier.height) < 0.002)).toBe(true);
      const dark = paintedIn(model, TOWER.rockDark);
      expect(dark.length).toBeGreaterThan(0);
      for (const p of dark) expect(p.y).toBeLessThan(tower[0].height / 2);
      expect(paintedIn(model, TOWER.rock).length).toBeGreaterThan(0);
      expect(paintedIn(model, TOWER.band).length).toBeGreaterThan(0);
    }
  });
});

describe("the stepping stones in the Star Pool", () => {
  it.each(POOL_STONES.map((step) => [step.id, step] as const))("%s has its top where Milo lands, and stands on the bed of the pool", (_, step) => {
    const stone = buildPoolStone(step);
    const box = bounds(stone);
    expect(box.max.y).toBeGreaterThan(step.height - 0.001);
    expect(box.max.y).toBeLessThan(step.height + 0.02);
    expect(reach(stone, (p) => p.y > step.height - 0.03)).toBeGreaterThan(step.radius * 0.8);
    expect(reach(stone)).toBeLessThanOrEqual(step.radius * 1.03);
    expect(box.min.y).toBeLessThan(-0.1);
  });
});

describe("the trampolines", () => {
  it.each(TRAMPOLINES.map((spec) => [spec.id, spec] as const))("%s has its springy sheet exactly where Milo bounces", (_, spec) => {
    const trampoline = buildTrampoline(spec);
    const sheet = paintedIn(trampoline, TRAMPOLINE.sheet, TRAMPOLINE.sheetShade);
    expect(sheet.length).toBeGreaterThan(0);
    for (const p of sheet) expect(Math.abs(p.y - spec.capHeight)).toBeLessThan(0.02);
    expect(Math.max(...sheet.map(out))).toBeGreaterThan(spec.capRadius * 0.7);
    // Nothing stands up above the sheet for him to trip on.
    expect(bounds(trampoline).max.y).toBeLessThan(spec.capHeight + 0.06);
  });

  it.each(TRAMPOLINES.map((spec) => [spec.id, spec] as const))("%s has a round frame as wide as the springy top, on legs that reach the ground", (_, spec) => {
    const trampoline = buildTrampoline(spec);
    const frame = paintedIn(trampoline, TRAMPOLINE.frame, TRAMPOLINE.frameShade);
    expect(frame.length).toBeGreaterThan(0);
    expect(Math.max(...frame.map(out))).toBeGreaterThan(spec.capRadius * 0.95);
    expect(reach(trampoline)).toBeLessThan(spec.capRadius * 1.2);
    const box = bounds(trampoline);
    expect(box.min.y).toBeLessThanOrEqual(0);
    expect(box.min.y).toBeGreaterThan(-0.6);
  });

  it("have a pale star in the middle of the sheet, lying on it", () => {
    for (const spec of TRAMPOLINES) {
      const star = paintedIn(buildTrampoline(spec), TRAMPOLINE.star);
      expect(star.length, spec.id).toBeGreaterThan(0);
      for (const p of star) {
        expect(out(p)).toBeLessThan(spec.capRadius * 0.6);
        expect(p.y).toBeGreaterThanOrEqual(spec.capHeight);
        expect(p.y).toBeLessThan(spec.capHeight + 0.03);
      }
    }
  });
});

describe("Milo's rocket", () => {
  const rocket = buildRocketHome();
  const box = bounds(rocket);

  it("fits its place, stands on the ground and is as tall as a house", () => {
    expect(reach(rocket)).toBeLessThanOrEqual(HOME.radius);
    expect(box.min.y).toBeLessThan(0.02);
    expect(box.min.y).toBeGreaterThan(-0.5);
    expect(box.max.y).toBeGreaterThan(5.5);
    expect(box.max.y).toBeLessThan(8);
    expect(Math.abs(box.max.y - ROCKET_HOME.height)).toBeLessThan(0.05);
  });

  it("has its door at the front, low enough for a bunny, and a red nose on top", () => {
    const door = paintedIn(rocket, ROCKET.door, ROCKET.doorDark);
    expect(door.length).toBeGreaterThan(0);
    const middle = middleOf(door);
    expect(Math.abs(middle.x)).toBeLessThan(0.1);
    expect(middle.z).toBeGreaterThan(ROCKET_HOME.radius * 0.8);
    expect(Math.min(...door.map((p) => p.y))).toBeLessThan(1.2);
    expect(Math.max(...door.map((p) => p.y))).toBeGreaterThan(1.8);
    const nose = paintedIn(rocket, ROCKET.nose, ROCKET.noseShade);
    expect(nose.length).toBeGreaterThan(0);
    expect(Math.min(...nose.map((p) => p.y))).toBeGreaterThan(box.max.y * 0.55);
    // The white body is below the nose.
    const body = paintedIn(rocket, ROCKET.body, ROCKET.bodyShade);
    expect(Math.max(...body.map((p) => p.y))).toBeLessThanOrEqual(Math.min(...nose.map((p) => p.y)) + 0.05);
  });

  it("stands on three fins, a third of a turn apart, with the door between two of them", () => {
    const fins = paintedIn(rocket, ROCKET.fin, ROCKET.finShade).filter((p) => out(p) > ROCKET_HOME.radius + 0.2);
    expect(fins.length).toBeGreaterThan(0);
    const first = bearing(fins[0]);
    const groups = [0, 1, 2].map((k) => fins.filter((p) => turnBetween(bearing(p), first + (k * Math.PI * 2) / 3) < 0.3));
    for (const group of groups) expect(group.length).toBeGreaterThan(0);
    expect(groups[0].length + groups[1].length + groups[2].length).toBe(fins.length);
    // The door looks out to +z, which is a quarter turn round from +x.
    for (const group of groups) expect(turnBetween(bearing(middleOf(group)), Math.PI / 2)).toBeGreaterThan(0.85);
    // Their feet are on the ground.
    for (const group of groups) expect(Math.min(...group.map((p) => p.y))).toBeLessThan(0.05);
  });

  it("has a round window on either side", () => {
    const glass = paintedIn(rocket, ROCKET.window, ROCKET.windowShine);
    expect(glass.some((p) => p.x > ROCKET_HOME.radius * 0.6)).toBe(true);
    expect(glass.some((p) => p.x < -ROCKET_HOME.radius * 0.6)).toBe(true);
    for (const p of glass) expect(p.y).toBeGreaterThan(1.6);
  });

  it("stops Milo where its body is, and at each fin, never in thin air", () => {
    // The body is as wide as what stops him, over most of its height, and never wider.
    const hull = paintedIn(rocket, ROCKET.body, ROCKET.bodyShade, ROCKET.band);
    for (const y of [1, 2, 3]) {
      const here = Math.max(...hull.filter((p) => Math.abs(p.y - y) < 0.5).map(out));
      expect(here, `at ${y}`).toBeGreaterThan(ROCKET_HOME.radius * 0.8);
    }
    expect(Math.max(...hull.map(out))).toBeLessThanOrEqual(ROCKET_HOME.radius + 0.02);
    expect(ROCKET_HOME.radius).toBeLessThan(HOME.radius - 0.6);
    expect(ROCKET_HOME.fins).toHaveLength(3);
    const fins = paintedIn(rocket, ROCKET.fin, ROCKET.finShade);
    for (const fin of ROCKET_HOME.fins) {
      const mine = fins.filter((p) => turnBetween(bearing(p), fin.angle) < 0.3);
      expect(mine.length).toBeGreaterThan(0);
      // The box lies inside the fin: no further out, no higher.
      expect(fin.to).toBeLessThanOrEqual(Math.max(...mine.map(out)) + 1e-6);
      expect(fin.from).toBeGreaterThanOrEqual(ROCKET_HOME.radius - 0.3);
      expect(fin.top).toBeLessThanOrEqual(Math.max(...mine.filter((p) => out(p) > fin.from).map((p) => p.y)) + 1e-6);
      expect(fin.halfThickness).toBeLessThan(0.3);
    }
  });

  it("has a ramp up to its door, inside its own patch of ground", () => {
    const ramp = paintedIn(rocket, ROCKET.ramp, ROCKET.rampDark);
    expect(ramp.length).toBeGreaterThan(0);
    expect(Math.max(...ramp.map((p) => p.z))).toBeLessThanOrEqual(HOME.radius);
    expect(Math.min(...ramp.map((p) => p.y))).toBeLessThan(0.05);
    expect(ROCKET_HOME.ramp.to).toBeLessThanOrEqual(HOME.radius);
    expect(ROCKET_HOME.ramp.from).toBeGreaterThanOrEqual(ROCKET_HOME.radius - 0.2);
    expect(ROCKET_HOME.ramp.top).toBeLessThanOrEqual(Math.max(...ramp.map((p) => p.y)) + 1e-6);
  });
});

describe("Mimi's picnic", () => {
  const picnic = buildPicnic();

  it("is a checked blanket lying flat on the dust, as wide as its place", () => {
    const cloth = paintedIn(picnic, PICNIC_COLOURS.cloth, PICNIC_COLOURS.check, PICNIC_COLOURS.edge);
    expect(paintedIn(picnic, PICNIC_COLOURS.cloth).length).toBeGreaterThan(0);
    expect(paintedIn(picnic, PICNIC_COLOURS.check).length).toBeGreaterThan(0);
    for (const p of cloth) {
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(0.08);
    }
    expect(Math.max(...cloth.map(out))).toBeGreaterThan(PICNIC.radius * 0.85);
    expect(reach(picnic)).toBeLessThanOrEqual(PICNIC.radius + 1e-6);
  });

  it("has a big round cheese in the middle, as wide as what stops Milo there", () => {
    const cheese = paintedIn(picnic, PICNIC_COLOURS.cheese, PICNIC_COLOURS.cheeseRind);
    expect(cheese.length).toBeGreaterThan(0);
    const main = cheese.filter((p) => out(p) <= CHEESE_RADIUS + 0.02);
    expect(Math.max(...main.map(out))).toBeGreaterThan(CHEESE_RADIUS * 0.9);
    expect(Math.max(...main.map((p) => p.y))).toBeCloseTo(CHEESE_HEIGHT, 2);
    expect(CHEESE_HEIGHT).toBeGreaterThan(0.35);
    expect(CHEESE_HEIGHT).toBeLessThan(0.75);
  });

  it("leaves a clear place on the blanket for each of the five little mice", () => {
    const all = corners(picnic);
    for (const place of PICNIC_PLACES) {
      const dx = place.x - PICNIC.x;
      const dz = place.z - PICNIC.z;
      const inTheWay = all.filter((p) => Math.hypot(p.x - dx, p.z - dz) < 0.45 && p.y > 0.1);
      expect(inTheWay).toEqual([]);
    }
  });
});

describe("the flag on Flag Hill", () => {
  const flag = buildFlag();

  it("is tall enough to see from far away, on a thin pole that stands in the middle", () => {
    expect(bounds(flag).max.y).toBeGreaterThan(4);
    expect(Math.abs(bounds(flag).max.y - FLAG_HEIGHT)).toBeLessThan(0.05);
    const pole = paintedIn(flag, FLAG_COLOURS.pole, FLAG_COLOURS.poleLight).filter((p) => p.y > 0.5 && p.y < 2.5);
    expect(pole.length).toBeGreaterThan(0);
    for (const p of pole) expect(out(p)).toBeLessThan(0.12);
    // What stands on the ground stays inside its patch.
    expect(reach(flag, (p) => p.y < 1)).toBeLessThanOrEqual(FLAG.radius + 1e-6);
  });

  it("flies its cloth high over Milo's head, out to one side, held up by a rod along its top", () => {
    const cloth = paintedIn(flag, FLAG_COLOURS.cloth, FLAG_COLOURS.clothShade);
    expect(cloth.length).toBeGreaterThan(0);
    const box = new THREE.Box3().setFromPoints(cloth);
    expect(box.min.y).toBeGreaterThan(2.6);
    expect(box.max.x - box.min.x).toBeGreaterThan(1.1);
    expect(box.min.x).toBeGreaterThan(-0.05);
    // The rod runs along the top of the cloth, as far out as the cloth goes.
    const rod = paintedIn(flag, FLAG_COLOURS.pole, FLAG_COLOURS.poleLight).filter((p) => p.x > 0.3);
    expect(rod.length).toBeGreaterThan(0);
    expect(Math.max(...rod.map((p) => p.x))).toBeGreaterThan(box.max.x - 0.1);
    expect(Math.min(...rod.map((p) => p.y))).toBeGreaterThan(box.max.y - 0.12);
  });

  it("wears the same colours as the flags on Cosmo's cards", () => {
    expect(FLAG_COLOURS.cloth).toBe(GAME_MOON.arrows.flag);
    expect(FLAG_COLOURS.pole).toBe(GAME_MOON.arrows.pole);
  });
});

describe("Luna's telescope", () => {
  const telescope = buildTelescope(TELESCOPE);

  it("points up at the sky: its far end is as high as its place says, with the glass in it", () => {
    const box = bounds(telescope);
    expect(Math.abs(box.max.y - TELESCOPE.height)).toBeLessThan(0.12);
    const lens = paintedIn(telescope, TELESCOPE_COLOURS.lens);
    expect(lens.length).toBeGreaterThan(0);
    expect(middleOf(lens).y).toBeGreaterThan(TELESCOPE.height * 0.8);
    // The tube slopes: its glass end is well to one side of its middle.
    expect(out(middleOf(lens))).toBeGreaterThan(0.3);
  });

  it("stands on three legs inside its patch of ground", () => {
    const feet = corners(telescope).filter((p) => p.y < 0.15);
    expect(feet.length).toBeGreaterThan(0);
    expect(Math.max(...feet.map(out))).toBeLessThanOrEqual(TELESCOPE.radius + 1e-6);
    expect(Math.max(...feet.map(out))).toBeGreaterThan(TELESCOPE.radius * 0.6);
    expect(bounds(telescope).min.y).toBeLessThan(0.02);
  });
});

describe("the moon buggy", () => {
  const buggy = buildBuggy();

  it("fits its place and stands on four round wheels", () => {
    expect(reach(buggy)).toBeLessThanOrEqual(BUGGY.radius + 1e-6);
    expect(reach(buggy)).toBeGreaterThan(BUGGY.radius * 0.7);
    const wheels = paintedIn(buggy, BUGGY_COLOURS.wheel);
    expect(wheels.length).toBeGreaterThan(0);
    expect(Math.min(...wheels.map((p) => p.y))).toBeLessThan(0.03);
    expect(Math.min(...wheels.map((p) => p.y))).toBeGreaterThan(-0.1);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      expect(wheels.some((p) => Math.sign(p.x) === sx && Math.sign(p.z) === sz), `wheel ${sx},${sz}`).toBe(true);
    }
  });

  it("has a glass dome on top and a lamp at the front, and is lower than Milo's rocket door", () => {
    const dome = paintedIn(buggy, BUGGY_COLOURS.dome, BUGGY_COLOURS.domeShine);
    const body = paintedIn(buggy, BUGGY_COLOURS.body, BUGGY_COLOURS.bodyShade);
    expect(dome.length).toBeGreaterThan(0);
    expect(Math.max(...dome.map((p) => p.y))).toBeGreaterThan(Math.max(...body.map((p) => p.y)));
    const lamp = paintedIn(buggy, BUGGY_COLOURS.lamp);
    expect(lamp.length).toBeGreaterThan(0);
    // It drives towards +x.
    expect(middleOf(lamp).x).toBeGreaterThan(Math.max(...body.map((p) => p.x)) - 0.25);
    expect(Math.max(...body.map((p) => p.y))).toBeLessThan(1.5);
  });

  it("is the buggy on Cosmo's cards: the same red, the same dark wheels, the same blue dome and yellow lamp", () => {
    expect(BUGGY_COLOURS.body).toBe(GAME_MOON.arrows.buggy);
    expect(BUGGY_COLOURS.wheel).toBe(GAME_MOON.arrows.wheel);
    expect(BUGGY_COLOURS.dome).toBe(GAME_MOON.arrows.dome);
    expect(BUGGY_COLOURS.lamp).toBe(GAME_MOON.arrows.lamp);
  });
});

describe("the dish and the spoon", () => {
  const dish = buildDish();
  const spoon = buildSpoon();

  it("stand a dish on its patch of ground, its bowl tipped up to listen to the stars", () => {
    expect(reach(dish)).toBeLessThanOrEqual(DISH.radius + 1e-6);
    const box = bounds(dish);
    expect(box.max.y).toBeGreaterThan(2);
    expect(box.max.y).toBeLessThan(3.8);
    expect(box.min.y).toBeLessThan(0.02);
    // The inside of the bowl looks up, and to one side.
    dish.computeVertexNormals();
    const inside = new THREE.Color(DISH_COLOURS.bowlInside);
    const colors = dish.attributes.color;
    const normals = dish.attributes.normal;
    const facing = new THREE.Vector3();
    let found = 0;
    for (let i = 0; i < colors.count; i++) {
      if (Math.abs(colors.getX(i) - inside.r) + Math.abs(colors.getY(i) - inside.g) + Math.abs(colors.getZ(i) - inside.b) > 0.01) continue;
      facing.add(new THREE.Vector3().fromBufferAttribute(normals, i));
      found++;
    }
    expect(found).toBeGreaterThan(0);
    facing.divideScalar(found);
    expect(facing.y).toBeGreaterThan(0.3);
    expect(Math.hypot(facing.x, facing.z)).toBeGreaterThan(0.15);
  });

  it("stand a spoon in the dust beside it, as tall as a rocket, its bowl at the top", () => {
    const box = bounds(spoon);
    expect(box.max.y).toBeGreaterThan(ROCKET_HOME.height * 0.6);
    expect(box.max.y).toBeLessThan(ROCKET_HOME.height);
    expect(box.min.y).toBeLessThan(-0.2);
    expect(reach(spoon)).toBeLessThanOrEqual(SPOON.radius + 1e-6);
    // The bowl is much wider than the handle.
    const width = (from: number, to: number) => {
      const part = corners(spoon).filter((p) => p.y > box.max.y * from && p.y < box.max.y * to);
      expect(part.length, `between ${from} and ${to} of the way up`).toBeGreaterThan(0);
      const size = new THREE.Box3().setFromPoints(part).getSize(new THREE.Vector3());
      return Math.max(size.x, size.z);
    };
    expect(width(0.75, 1)).toBeGreaterThan(width(0.2, 0.55) * 2.5);
  });
});

describe("the big moon rocks", () => {
  it.each(MOON_ROCKS.map((spec) => [spec.id, spec] as const))("%s is as wide and as high as the ball that stops Milo there", (_, spec) => {
    const rock = buildMoonRock(spec);
    const box = bounds(rock);
    expect(Math.abs(box.max.y - spec.height)).toBeLessThan(spec.height * 0.1);
    expect(reach(rock)).toBeLessThan(spec.radius * 1.08);
    expect(reach(rock)).toBeGreaterThan(spec.radius * 0.85);
    expect(box.min.y).toBeLessThan(-0.05);
  });

  it.each(MOON_ROCKS.map((spec) => [spec.id, spec] as const))("%s is a boulder with flat sides cut into it, not a ball", (_, spec) => {
    const rock = buildMoonRock(spec);
    const box = bounds(rock);
    const middle = (box.max.y + box.min.y) / 2;
    const waist = corners(rock)
      .filter((p) => Math.abs(p.y - middle) < (box.max.y - box.min.y) * 0.1)
      .map((p) => Math.hypot(p.x, p.z));
    expect(waist.length).toBeGreaterThan(8);
    // Round its middle, some of it is cut well back.
    expect(Math.min(...waist) / Math.max(...waist)).toBeLessThan(0.82);
  });

  it("are each a different shape", () => {
    const shapes = MOON_ROCKS.map((spec) =>
      corners(buildMoonRock(spec))
        .map((p) => `${(p.x / spec.radius).toFixed(2)},${(p.y / spec.height).toFixed(2)},${(p.z / spec.radius).toFixed(2)}`)
        .join(";"),
    );
    expect(new Set(shapes).size).toBe(MOON_ROCKS.length);
  });
});

describe("the standing stones", () => {
  it.each(STANDING_STONES.map((spec) => [spec.id, spec] as const))("%s is a tall slab, as high as its place says, with its foot in the dust", (_, spec) => {
    const stone = buildStandingStone(spec);
    const box = bounds(stone);
    expect(Math.abs(box.max.y - spec.height)).toBeLessThan(0.05);
    expect(reach(stone)).toBeLessThanOrEqual(spec.radius + 0.02);
    expect(box.min.y).toBeLessThan(-0.3);
    // Wider than it is thick: a slab, not a post.
    const size = box.getSize(new THREE.Vector3());
    expect(Math.max(size.x, size.z)).toBeGreaterThan(Math.min(size.x, size.z) * 1.4);
  });

  it("are no two quite alike", () => {
    const shapes = STANDING_STONES.map((spec) =>
      corners(buildStandingStone(spec))
        .map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`)
        .join(";"),
    );
    expect(new Set(shapes).size).toBe(STANDING_STONES.length);
  });
});

describe("the giant crystals", () => {
  it.each(GIANT_CRYSTALS.map((spec) => [spec.id, spec] as const))("%s is as tall as its place says, comes to a point, and stays inside its patch", (_, spec) => {
    const crystal = buildGiantCrystal(spec);
    const box = bounds(crystal);
    expect(Math.abs(box.max.y - spec.height)).toBeLessThan(0.05);
    expect(reach(crystal)).toBeLessThanOrEqual(spec.radius + 0.02);
    expect(reach(crystal, (p) => p.y > spec.height * 0.94)).toBeLessThan(spec.radius * 0.5);
    expect(box.min.y).toBeLessThan(-0.2);
  });

  it("each glow in a colour of their own", () => {
    const colours = GIANT_CRYSTALS.map((spec) => {
      const colors = buildGiantCrystal(spec).attributes.color;
      const sum = new THREE.Color(0, 0, 0);
      for (let i = 0; i < colors.count; i++) sum.add(new THREE.Color(colors.getX(i), colors.getY(i), colors.getZ(i)));
      const hsl = { h: 0, s: 0, l: 0 };
      sum.multiplyScalar(1 / colors.count).getHSL(hsl);
      return Math.round(hsl.h * 20);
    });
    expect(new Set(colours).size).toBe(GIANT_CRYSTALS.length);
  });
});

describe("the Earth and the little ringed planet in the sky", () => {
  const earth = buildEarth();

  it("make the Earth a round ball of blue sea, green land, white ice and white cloud", () => {
    for (const p of corners(earth)) expect(Math.abs(p.length() - 1)).toBeLessThan(0.03);
    const count = earth.attributes.position.count;
    const sea = paintedIn(earth, EARTH.sea, EARTH.seaDeep).length;
    const land = paintedIn(earth, EARTH.land, EARTH.landDry).length;
    const ice = paintedIn(earth, EARTH.ice);
    const cloud = paintedIn(earth, EARTH.cloud).length;
    expect(sea / count).toBeGreaterThan(0.4);
    expect(land / count).toBeGreaterThan(0.12);
    expect(cloud / count).toBeGreaterThan(0.03);
    expect(ice.length).toBeGreaterThan(0);
    // The ice is at the top and the bottom.
    for (const p of ice) expect(Math.abs(p.y)).toBeGreaterThan(0.75);
  });

  it("give the little planet a ball, and a flat ring round it that stands clear of the ball", () => {
    const planet = buildPlanet();
    const ball = paintedIn(planet, PLANET.body, PLANET.band);
    const ring = paintedIn(planet, PLANET.ring);
    expect(ball.length).toBeGreaterThan(0);
    expect(ring.length).toBeGreaterThan(0);
    for (const p of ball) expect(p.length()).toBeLessThan(1.03);
    expect(Math.min(...ring.map((p) => p.length()))).toBeGreaterThan(1.15);
    expect(Math.max(...ring.map((p) => p.length()))).toBeLessThan(2.3);
    for (const p of ring) expect(Math.abs(p.y)).toBeLessThan(0.02);
  });
});

describe("the stars of the night sky", () => {
  const field = starField(600, 7);
  const directions = Array.from({ length: field.count }, (_, i) => new THREE.Vector3(field.positions[i * 3], field.positions[i * 3 + 1], field.positions[i * 3 + 2]));

  it("are as many as asked for, each a direction in the sky above the horizon", () => {
    expect(field.count).toBe(600);
    expect(field.positions).toHaveLength(1800);
    expect(field.colors).toHaveLength(1800);
    expect(field.sizes).toHaveLength(600);
    expect(field.phases).toHaveLength(600);
    for (const d of directions) {
      expect(Math.abs(d.length() - 1)).toBeLessThan(1e-4);
      expect(d.y).toBeGreaterThan(0.015);
    }
  });

  it("are nearly all low in the sky, which is all the camera ever sees of it, and all the way round", () => {
    const low = directions.filter((d) => d.y < 0.35).length;
    expect(low / field.count).toBeGreaterThan(0.78);
    expect(low / field.count).toBeLessThan(0.92);
    // Spread evenly from the edge of the sky upward, not bunched at one height.
    const lowest = directions.filter((d) => d.y < 0.13).length;
    expect(lowest / low).toBeGreaterThan(0.22);
    expect(lowest / low).toBeLessThan(0.45);
    for (let k = 0; k < 12; k++) {
      const from = (k / 12) * Math.PI * 2 - Math.PI;
      const here = directions.filter((d) => d.y < 0.35 && bearing(d) >= from && bearing(d) < from + Math.PI / 6);
      expect(here.length, `sector ${k + 1}`).toBeGreaterThan(8);
    }
    // Some are overhead too.
    expect(directions.some((d) => d.y > 0.8)).toBe(true);
  });

  it("come in a few sizes, most of them small, in the colours of the night's stars", () => {
    const sizes = Array.from(field.sizes);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(4.5);
    expect(sizes.filter((size) => size < 2.4).length / sizes.length).toBeGreaterThan(0.6);
    expect(sizes.filter((size) => size > 3).length).toBeGreaterThan(5);
    const allowed = NIGHT_STARS.map((hex) => new THREE.Color(hex));
    for (let i = 0; i < field.count; i++) {
      const c = new THREE.Color(field.colors[i * 3], field.colors[i * 3 + 1], field.colors[i * 3 + 2]);
      expect(allowed.some((each) => Math.abs(each.r - c.r) + Math.abs(each.g - c.g) + Math.abs(each.b - c.b) < 0.01)).toBe(true);
    }
  });

  it("are the same every time for the same seed, and twinkle out of step with each other", () => {
    const again = starField(600, 7);
    expect(Array.from(again.positions)).toEqual(Array.from(field.positions));
    const other = starField(600, 8);
    expect(Array.from(other.positions)).not.toEqual(Array.from(field.positions));
    expect(new Set(Array.from(field.phases).map((phase) => phase.toFixed(2))).size).toBeGreaterThan(100);
  });
});
