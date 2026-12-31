import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { CORAL_KINDS, CORAL_SIZE, getScenery, KELP_SIZE } from "@/game/world/reef/scenery";
import {
  buildCoral,
  buildJelly,
  buildKelp,
  buildPebble,
  buildRock,
  buildSeaGrass,
  buildShell,
  buildStarfish,
  SPONGE_TUBES,
} from "./models";
import { KELP, ROCK, SHELL } from "./palette";

/** How tall Milo stands, ears aside. */
const MILO = (PLAYER.radius + PLAYER.halfHeight) * 2;

const triangles = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

const sizeOf = (geometry: THREE.BufferGeometry) => bounds(geometry).getSize(new THREE.Vector3());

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

/** How many corners of a model take the instance's own colour, and how many move in the current. */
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

/** The corners that take the instance's own colour, or those that do not. */
function tintedCorners(geometry: THREE.BufferGeometry, tinted: boolean): THREE.Vector3[] {
  const traits = geometry.attributes.traits;
  return corners(geometry).filter((_, i) => traits.getX(i) > 0.5 === tinted);
}

/** Every corner with how far it sways. */
function swayOf(geometry: THREE.BufferGeometry): { at: THREE.Vector3; sway: number }[] {
  const traits = geometry.attributes.traits;
  return corners(geometry).map((at, i) => ({ at, sway: traits.getY(i) }));
}

/** The corners of a model painted in any of these colours. */
function paintedIn(geometry: THREE.BufferGeometry, ...hexes: string[]): THREE.Vector3[] {
  const wanted = hexes.map((hex) => new THREE.Color(hex));
  const colors = geometry.attributes.color;
  return corners(geometry).filter((_, i) =>
    wanted.some((colour) => Math.abs(colors.getX(i) - colour.r) < 0.004 && Math.abs(colors.getY(i) - colour.g) < 0.004 && Math.abs(colors.getZ(i) - colour.b) < 0.004),
  );
}

/** How bright each corner is painted, before any tint. */
function brightness(geometry: THREE.BufferGeometry): { at: THREE.Vector3; light: number }[] {
  const colors = geometry.attributes.color;
  return corners(geometry).map((at, i) => ({ at, light: (colors.getX(i) + colors.getY(i) + colors.getZ(i)) / 3 }));
}

/**
 * The faces of a model painted in any of these colours, added up as arrows:
 * each face counts by its area, pointing the way it faces. `area` is how much
 * face there is; `facing` is where the arrows end up when laid end to end,
 * which is nowhere for something drawn on both of its sides.
 */
function facesPaintedIn(geometry: THREE.BufferGeometry, ...hexes: string[]): { area: number; facing: THREE.Vector3 } {
  const wanted = hexes.map((hex) => new THREE.Color(hex));
  const colors = geometry.attributes.color;
  const positions = geometry.attributes.position;
  const is = (i: number) => wanted.some((colour) => Math.abs(colors.getX(i) - colour.r) < 0.004 && Math.abs(colors.getY(i) - colour.g) < 0.004 && Math.abs(colors.getZ(i) - colour.b) < 0.004);
  const corner = (i: number) => (geometry.index ? geometry.index.getX(i) : i);
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const facing = new THREE.Vector3();
  let area = 0;
  for (let i = 0; i + 2 < triangles(geometry) * 3; i += 3) {
    const [ia, ib, ic] = [corner(i), corner(i + 1), corner(i + 2)];
    if (!is(ia) || !is(ib) || !is(ic)) continue;
    a.fromBufferAttribute(positions, ia);
    b.fromBufferAttribute(positions, ib);
    c.fromBufferAttribute(positions, ic);
    const arrow = b.sub(a).cross(c.sub(a)).multiplyScalar(0.5);
    area += arrow.length();
    facing.add(arrow);
  }
  return { area, facing };
}

const middleOf = (points: readonly THREE.Vector3[]) => points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);

/** Sorts points into groups: two points belong together when a chain of points, each within `gap` of the next, joins them. */
function groups(points: readonly THREE.Vector3[], gap: number): THREE.Vector3[][] {
  const found: THREE.Vector3[][] = [];
  const left = [...points];
  while (left.length > 0) {
    const group = [left.pop()!];
    for (let i = 0; i < group.length; i++) {
      for (let j = left.length - 1; j >= 0; j--) {
        if (left[j].distanceTo(group[i]) < gap) group.push(...left.splice(j, 1));
      }
    }
    found.push(group);
  }
  return found;
}

/** Everything painted is ready for the materials: coloured, with traits and normals. */
function expectPainted(geometry: THREE.BufferGeometry, name: string) {
  expect(geometry.attributes.color, name).toBeDefined();
  expect(geometry.attributes.traits, name).toBeDefined();
  expect(geometry.attributes.normal, name).toBeDefined();
  expect(geometry.attributes.color.count, name).toBe(geometry.attributes.position.count);
}

describe("how much there is to draw on Sparkle Reef", () => {
  it("keeps what is scattered over the reef small: there are hundreds of these", () => {
    expect(triangles(buildCoral("branch"))).toBeLessThanOrEqual(260);
    expect(triangles(buildCoral("fan"))).toBeLessThanOrEqual(150);
    expect(triangles(buildCoral("tube"))).toBeLessThanOrEqual(240);
    expect(triangles(buildCoral("dome"))).toBeLessThanOrEqual(170);
    expect(triangles(buildKelp())).toBeLessThanOrEqual(130);
    expect(triangles(buildRock())).toBeLessThanOrEqual(80);
    expect(triangles(buildPebble())).toBeLessThanOrEqual(24);
    expect(triangles(buildShell())).toBeLessThanOrEqual(70);
    expect(triangles(buildStarfish())).toBeLessThanOrEqual(40);
    expect(triangles(buildSeaGrass())).toBeLessThanOrEqual(24);
    expect(triangles(buildJelly())).toBeLessThanOrEqual(170);
  });

  it("draws all of it in under 110,000 triangles, the little gardens round the corals with it: a phone has the fish and the ship to draw as well", () => {
    const scenery = getScenery();
    let total = 0;
    for (const coral of [...scenery.corals, ...scenery.sisters]) total += triangles(buildCoral(coral.kind));
    total += triangles(buildKelp()) * scenery.kelp.length;
    for (const rock of scenery.rocks) total += triangles(rock.solid ? buildRock() : buildPebble());
    for (const shell of scenery.shells) total += triangles(shell.kind === "shell" ? buildShell() : buildStarfish());
    total += triangles(buildSeaGrass()) * scenery.grass.length;
    total += triangles(buildJelly()) * scenery.jellies.length;
    expect(total).toBeLessThan(110_000);
  });

  it("paints every model, ready for the materials", () => {
    for (const kind of CORAL_KINDS) expectPainted(buildCoral(kind), kind);
    const models = {
      kelp: buildKelp(),
      rock: buildRock(),
      pebble: buildPebble(),
      shell: buildShell(),
      starfish: buildStarfish(),
      seaGrass: buildSeaGrass(),
      jelly: buildJelly(),
    };
    for (const [name, geometry] of Object.entries(models)) expectPainted(geometry, name);
  });

  it("keeps still what is stone or shell: only plants and jellyfish move in the current", () => {
    for (const kind of CORAL_KINDS) expect(traitsOf(buildCoral(kind)).swaying, kind).toBe(0);
    for (const geometry of [buildRock(), buildPebble(), buildShell(), buildStarfish()]) expect(traitsOf(geometry).swaying).toBe(0);
    for (const geometry of [buildKelp(), buildSeaGrass(), buildJelly()]) expect(traitsOf(geometry).swaying).toBeGreaterThan(0);
  });
});

describe.each(CORAL_KINDS.map((kind) => [kind] as const))("a %s coral", (kind) => {
  const coral = buildCoral(kind);
  const size = CORAL_SIZE[kind];

  it("stands as high as the reef's layout expects, with its foot in the sand", () => {
    const box = bounds(coral);
    expect(box.max.y).toBeLessThanOrEqual(size.height + 1e-6);
    expect(box.max.y).toBeGreaterThan(size.height * 0.88);
    expect(box.min.y).toBeLessThan(-0.15);
    expect(box.min.y).toBeGreaterThan(-0.6);
  });

  it("is as thick at the sand as what stops Milo there, and spreads no further than the layout allows", () => {
    const atTheSand = reach(coral, (p) => Math.abs(p.y) < 0.25);
    expect(atTheSand).toBeLessThanOrEqual(size.base + 0.1);
    expect(atTheSand).toBeGreaterThan(size.base * 0.6);
    expect(reach(coral)).toBeLessThanOrEqual(size.reach + 1e-6);
    expect(reach(coral)).toBeGreaterThan(size.reach * 0.8);
  });

  it("keeps to itself up to Milo's height: he walks round it, not through its arms", () => {
    // Corals are drawn up to 1.25 times this size; what stops Milo grows with them.
    expect(reach(coral, (p) => p.y < MILO)).toBeLessThanOrEqual(size.base + 0.3);
  });

  it("takes its own colour, on a foot of pale rock that does not", () => {
    const own = tintedCorners(coral, true);
    const foot = tintedCorners(coral, false);
    expect(own.length / (own.length + foot.length)).toBeGreaterThan(0.6);
    expect(foot.length).toBeGreaterThan(0);
    // The rock is what it grows from: all of it low down.
    expect(Math.max(...foot.map((p) => p.y))).toBeLessThan(0.35);
    for (const p of paintedIn(coral, ROCK.foot)) expect(p.y).toBeLessThan(0.35);
    expect(paintedIn(coral, ROCK.foot).length).toBe(foot.length);
  });

  it("is painted light and dark, so its shape shows whatever colour it wears", () => {
    const lights = brightness(coral)
      .filter((_, i) => coral.attributes.traits.getX(i) > 0.5)
      .map((each) => each.light);
    expect(Math.max(...lights)).toBeGreaterThan(0.9);
    expect(Math.min(...lights)).toBeLessThan(0.6);
    // Never so dark that the colour is lost.
    expect(Math.min(...lights)).toBeGreaterThan(0.12);
  });
});

describe("the four kinds of coral", () => {
  it("can be told apart at a glance by their outlines: tall and wide, tall and flat, a bunch of pipes, a low mound", () => {
    // The coral itself, over the foot of rock it grows from.
    const [branch, fan, tube, dome] = (["branch", "fan", "tube", "dome"] as const).map((kind) =>
      new THREE.Box3().setFromPoints(corners(buildCoral(kind)).filter((p) => p.y > 0.4)).getSize(new THREE.Vector3()),
    );
    const heights = (["branch", "fan", "tube", "dome"] as const).map((kind) => bounds(buildCoral(kind)).max.y);
    // The mound is much the lowest, and wider than it is high.
    for (const other of heights.slice(0, 3)) expect(heights[3]).toBeLessThan(other * 0.6);
    expect(sizeOf(buildCoral("dome")).x).toBeGreaterThan(heights[3] * 1.5);
    // The fan is the only flat one.
    expect(Math.min(fan.x, fan.z)).toBeLessThan(Math.max(fan.x, fan.z) * 0.2);
    for (const other of [branch, tube, dome]) expect(Math.min(other.x, other.z)).toBeGreaterThan(Math.max(other.x, other.z) * 0.6);
    // Branching coral spreads wider than the pipes stand.
    expect(Math.max(branch.x, branch.z)).toBeGreaterThan(Math.max(tube.x, tube.z) * 1.25);
  });

  it("gives branching coral many arms: its tips are spread wide, in at least five places", () => {
    const coral = buildCoral("branch");
    const tips = corners(coral).filter((p) => p.y > CORAL_SIZE.branch.height * 0.72);
    const arms = groups(tips, 0.22);
    expect(arms.length).toBeGreaterThanOrEqual(5);
    const spread = new THREE.Box3().setFromPoints(tips).getSize(new THREE.Vector3());
    expect(spread.x).toBeGreaterThan(1.2);
    expect(spread.z).toBeGreaterThan(1.2);
    // A crown, not a bunch of sticks pointing up: nearly all of what is up there stands well out from the trunk.
    expect(tips.filter((p) => out(p) > CORAL_SIZE.branch.reach * 0.5).length / tips.length).toBeGreaterThan(0.75);
    // The arms part low down: there is one trunk at the sand, and several arms by Milo's shoulder.
    expect(groups(corners(coral).filter((p) => p.y > 0.05 && p.y < 0.3), 0.3).length).toBe(1);
  });

  it("gives every arm of branching coral a pale tip", () => {
    const coral = buildCoral("branch");
    const lit = brightness(coral).filter((_, i) => coral.attributes.traits.getX(i) > 0.5);
    // Every arm forks lower down than this, so up here there are only the ends of arms.
    const tips = groups(corners(coral).filter((p) => p.y > CORAL_SIZE.branch.height * 0.72), 0.22);
    expect(tips.length).toBeGreaterThanOrEqual(5);
    for (const tip of tips) {
      const top = Math.max(...tip.map((p) => p.y));
      const atTheTop = lit.filter((each) => tip.includes(each.at) || tip.some((p) => p.distanceTo(each.at) < 1e-6)).filter((each) => each.at.y > top - 0.08);
      expect(Math.max(...atTheTop.map((each) => each.light))).toBeGreaterThan(0.9);
    }
    // Low on the trunk it is in its own shade.
    const low = lit.filter((each) => each.at.y > 0.3 && each.at.y < 0.7);
    expect(low.length).toBeGreaterThan(0);
    expect(Math.max(...low.map((each) => each.light))).toBeLessThan(0.8);
  });

  it("makes a sea fan flat and round like a plate standing on edge, opening out from a short stem", () => {
    const fan = buildCoral("fan");
    expect(sizeOf(fan).x).toBeGreaterThan(1.9);
    // The plate is no thicker than a finger.
    const thickness = corners(fan).filter((p) => p.y > 0.8).map((p) => Math.abs(p.z));
    expect(Math.max(...thickness)).toBeLessThan(0.06);
    // A stem below, no wider than a wrist...
    expect(reach(fan, (p) => p.y > 0.3 && p.y < 0.55)).toBeLessThan(0.2);
    // ...and the plate opens wider the higher it goes, up to above Milo's head.
    const width = (from: number, to: number) => Math.max(...corners(fan).filter((p) => p.y >= from && p.y < to).map((p) => Math.abs(p.x)));
    expect(width(0.9, 1.2)).toBeLessThan(width(1.2, 1.7));
    expect(width(1.2, 1.7)).toBeLessThanOrEqual(width(1.7, 2.3) + 1e-6);
    // Seen from in front its outline is round: as wide as it is high, give or take.
    const plate = corners(fan).filter((p) => p.y > 0.7);
    const plateSize = new THREE.Box3().setFromPoints(plate).getSize(new THREE.Vector3());
    expect(plateSize.x / plateSize.y).toBeGreaterThan(0.9);
    expect(plateSize.x / plateSize.y).toBeLessThan(1.5);
    // ...widest round its middle, not at the top or the bottom.
    expect(width(1.7, 2.2)).toBeGreaterThan(width(0.8, 1.7) + 0.08);
    expect(width(1.7, 2.2)).toBeGreaterThan(width(2.2, 2.7) + 0.08);
  });

  it("draws ribs on a sea fan, on both of its sides", () => {
    const fan = buildCoral("fan");
    const lit = brightness(fan).filter((each) => each.at.y > 0.8);
    const ribs = lit.filter((each) => each.light < 0.75);
    const web = lit.filter((each) => each.light > 0.9);
    expect(ribs.length).toBeGreaterThan(20);
    expect(web.length).toBeGreaterThan(20);
    // Ribs stand proud of the web, in front and behind.
    expect(Math.max(...ribs.map((each) => each.at.z))).toBeGreaterThan(Math.max(...web.map((each) => each.at.z)));
    expect(Math.min(...ribs.map((each) => each.at.z))).toBeLessThan(Math.min(...web.map((each) => each.at.z)));
    // They fan out from the stem: at least four reach the upper half in different places.
    expect(groups(ribs.map((each) => each.at).filter((p) => p.y > 1.9 && p.z > 0), 0.25).length).toBeGreaterThanOrEqual(4);
  });

  it("makes tube coral a bunch of open pipes, every one a different height", () => {
    const coral = buildCoral("tube");
    expect(SPONGE_TUBES.length).toBeGreaterThanOrEqual(4);
    const heights = SPONGE_TUBES.map((pipe) => pipe.height).sort((a, b) => a - b);
    for (let i = 1; i < heights.length; i++) expect(heights[i] - heights[i - 1]).toBeGreaterThan(0.15);
    expect(heights[heights.length - 1]).toBeGreaterThan(CORAL_SIZE.tube.height * 0.9);
    expect(heights[0]).toBeGreaterThan(0.6);
    const lit = brightness(coral);
    for (const pipe of SPONGE_TUBES) {
      const fromAxis = (p: THREE.Vector3) => Math.hypot(p.x - pipe.x, p.z - pipe.z);
      // Its rim is where the list says, as wide as it says...
      const rim = lit.filter((each) => Math.abs(each.at.y - pipe.height) < 0.04 && Math.abs(fromAxis(each.at) - pipe.radius) < 0.05);
      expect(rim.length, `rim of the pipe at ${pipe.x}, ${pipe.z}`).toBeGreaterThanOrEqual(5);
      // ...and it is hollow: inside the rim the coral goes down into the dark.
      const inside = lit.filter((each) => fromAxis(each.at) < pipe.radius * 0.8 && each.at.y < pipe.height - 0.2 && each.at.y > pipe.height - 0.6);
      expect(inside.length, `inside of the pipe at ${pipe.x}, ${pipe.z}`).toBeGreaterThanOrEqual(5);
      expect(Math.max(...inside.map((each) => each.light))).toBeLessThan(Math.min(...rim.map((each) => each.light)) - 0.3);
      // Nothing lies over its mouth, and its wall stands no higher than its rim.
      for (const each of lit) if (fromAxis(each.at) < pipe.radius + 0.005) expect(each.at.y, `over the pipe at ${pipe.x}, ${pipe.z}`).toBeLessThanOrEqual(pipe.height + 1e-6);
    }
  });

  it("keeps the pipes of tube coral apart at their mouths and together at the foot", () => {
    expect(SPONGE_TUBES.length).toBeGreaterThanOrEqual(4);
    for (const [i, pipe] of SPONGE_TUBES.entries()) {
      for (const other of SPONGE_TUBES.slice(i + 1)) {
        const between = Math.hypot(pipe.x - other.x, pipe.z - other.z);
        // Mouths never run into one another...
        expect(between).toBeGreaterThan((pipe.radius + other.radius) * 0.85);
      }
      // ...and no pipe stands off on its own: it touches a neighbour.
      const nearest = Math.min(...SPONGE_TUBES.filter((other) => other !== pipe).map((other) => Math.hypot(pipe.x - other.x, pipe.z - other.z) - pipe.radius - other.radius));
      expect(nearest).toBeLessThan(0.12);
      expect(Math.hypot(pipe.x, pipe.z) + pipe.radius).toBeLessThanOrEqual(CORAL_SIZE.tube.reach + 1e-6);
    }
  });

  it("makes dome coral a low round mound with a pattern of pale bumps", () => {
    const dome = buildCoral("dome");
    const lit = brightness(dome).filter((_, i) => dome.attributes.traits.getX(i) > 0.5);
    const bumps = groups(
      lit.filter((each) => each.light > 0.9).map((each) => each.at),
      0.16,
    );
    expect(bumps.length).toBeGreaterThanOrEqual(6);
    // The bumps are all over it, not in one patch.
    const middles = bumps.map((bump) => middleOf(bump));
    const spread = new THREE.Box3().setFromPoints(middles).getSize(new THREE.Vector3());
    expect(spread.x).toBeGreaterThan(0.9);
    expect(spread.z).toBeGreaterThan(0.9);
    // Its top is rounded: the highest point is near the middle, and the sides fall away.
    const top = corners(dome).reduce((a, b) => (a.y > b.y ? a : b));
    expect(out(top)).toBeLessThan(0.35);
    expect(reach(dome, (p) => p.y > CORAL_SIZE.dome.height * 0.75)).toBeLessThan(CORAL_SIZE.dome.base * 0.75);
    // The mound itself closes over the top, under the bumps: there is no hole to see into.
    const mound = lit.filter((each) => each.light < 0.85);
    expect(mound.some((each) => out(each.at) < 0.01 && each.at.y > CORAL_SIZE.dome.height * 0.85)).toBe(true);
  });
});

describe("a stalk of kelp", () => {
  const kelp = buildKelp();

  it("grows as tall as the layout expects, from a holdfast in the sand", () => {
    const box = bounds(kelp);
    expect(box.max.y).toBeLessThanOrEqual(KELP_SIZE.height + 1e-6);
    expect(box.max.y).toBeGreaterThan(KELP_SIZE.height * 0.92);
    expect(box.min.y).toBeLessThan(-0.2);
  });

  it("is thin at the sand, so Milo swims between the stalks, and its blades reach no further than the layout allows", () => {
    expect(reach(kelp, (p) => Math.abs(p.y) < 0.3)).toBeLessThanOrEqual(KELP_SIZE.base + 0.08);
    expect(reach(kelp, (p) => Math.abs(p.y) < 0.3)).toBeGreaterThan(KELP_SIZE.base * 0.4);
    expect(reach(kelp)).toBeLessThanOrEqual(KELP_SIZE.reach + 1e-6);
    expect(reach(kelp)).toBeGreaterThan(KELP_SIZE.reach * 0.75);
  });

  it("has blades all the way up and on every side: no bare pole", () => {
    const blades = paintedIn(kelp, KELP.blade, KELP.bladeLight);
    expect(blades.length).toBeGreaterThan(30);
    for (let quarter = 0; quarter < 4; quarter++) {
      const from = (KELP_SIZE.height * quarter) / 4;
      const here = blades.filter((p) => p.y >= from && p.y < from + KELP_SIZE.height / 4 && out(p) > KELP_SIZE.base * 2);
      expect(here.length, `quarter ${quarter + 1}`).toBeGreaterThanOrEqual(3);
    }
    const far = blades.filter((p) => out(p) > KELP_SIZE.reach * 0.5);
    for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      expect(far.some((p) => p.x * sx + p.z * sz > KELP_SIZE.reach * 0.35), `side ${sx}, ${sz}`).toBe(true);
    }
    // The blades are the lighter green; the stalk they grow from is darker.
    expect(paintedIn(kelp, KELP.stalk).length).toBeGreaterThan(8);
  });

  it("is leafy: laid flat, its blades would cover a quarter of the upright box the frond stands in", () => {
    const blades = facesPaintedIn(kelp, KELP.blade, KELP.bladeLight);
    // Every blade is drawn on both of its sides, so it is never seen through from behind...
    expect(blades.area).toBeGreaterThan(0);
    expect(blades.facing.length()).toBeLessThan(1e-4);
    // ...so half of what is drawn is one side of the leaves.
    expect(blades.area / 2).toBeGreaterThan(KELP_SIZE.height * KELP_SIZE.reach * 2 * 0.25);
  });

  it("sways in the current, more the higher up, and not at all where it holds on to the sand", () => {
    const all = swayOf(kelp);
    for (const each of all) if (each.at.y <= 0.05) expect(each.sway).toBe(0);
    const band = (from: number, to: number) => {
      const here = all.filter((each) => each.at.y >= from && each.at.y < to).map((each) => each.sway);
      return here.reduce((sum, sway) => sum + sway, 0) / here.length;
    };
    const bands = [band(0.2, 2), band(2, 4), band(4, 6), band(6, 8)];
    for (let i = 1; i < bands.length; i++) expect(bands[i]).toBeGreaterThan(bands[i - 1]);
    const most = Math.max(...all.map((each) => each.sway));
    // Enough to see from across the forest; never so much that a stalk swings a step out of its place.
    expect(most).toBeGreaterThan(0.25);
    expect(most).toBeLessThan(0.6);
    // The top of the stalk is what sways most.
    expect(all.filter((each) => each.sway > most - 1e-6).every((each) => each.at.y > KELP_SIZE.height * 0.9)).toBe(true);
  });

  it("keeps its own greens, whatever colour the instance carries", () => {
    expect(traitsOf(kelp).tinted).toBe(0);
  });
});

describe("a big rock on the reef", () => {
  const rock = buildRock();

  it("is a round lump one unit across each way, so the ball that stops Milo fits it", () => {
    const box = bounds(rock);
    expect(reach(rock)).toBeGreaterThan(0.9);
    expect(reach(rock)).toBeLessThan(1.2);
    expect(box.max.y).toBeGreaterThan(0.85);
    expect(box.max.y).toBeLessThan(1.15);
    expect(box.min.y).toBeLessThan(-0.5);
  });

  it("takes its own grey, under a dusting of sand that every rock shares", () => {
    const sand = tintedCorners(rock, false);
    const stone = tintedCorners(rock, true);
    expect(sand.length).toBeGreaterThan(0);
    expect(stone.length).toBeGreaterThan(sand.length);
    expect(paintedIn(rock, ROCK.sand).length).toBe(sand.length);
    // The sand lies on top.
    expect(Math.min(...sand.map((p) => p.y))).toBeGreaterThan(0.2);
    expect(middleOf(sand).y).toBeGreaterThan(0.5);
  });
});

describe("a pebble", () => {
  const pebble = buildPebble();

  it("is the same lump as a big rock, drawn with a quarter of the corners", () => {
    expect(reach(pebble)).toBeGreaterThan(0.8);
    expect(reach(pebble)).toBeLessThan(1.2);
    expect(bounds(pebble).max.y).toBeGreaterThan(0.75);
    expect(bounds(pebble).min.y).toBeLessThan(-0.5);
    expect(triangles(pebble)).toBeLessThan(triangles(buildRock()) / 2);
  });

  it("takes its own grey all over", () => {
    const { tinted, count } = traitsOf(pebble);
    expect(tinted).toBe(count);
  });
});

describe("a seashell on the sand", () => {
  const shell = buildShell();
  const all = corners(shell);

  it("is small enough to step over: no higher than Milo's ankle, even the biggest one", () => {
    const box = bounds(shell);
    // Shells are drawn up to 1.3 times this size.
    expect(box.max.y * 1.3).toBeLessThan(0.36);
    expect(box.max.y).toBeGreaterThan(0.12);
    const length = box.max.x - box.min.x;
    expect(length).toBeGreaterThan(0.3);
    expect(length).toBeLessThan(0.6);
  });

  it("lies in the sand, not on top of it", () => {
    expect(bounds(shell).min.y).toBeLessThan(-0.02);
    expect(bounds(shell).min.y).toBeGreaterThan(-0.12);
  });

  it("is a spiral cone: wide at its mouth, with a point at the other end", () => {
    const box = bounds(shell);
    const length = box.max.x - box.min.x;
    const thick = (from: number, to: number) => {
      const here = all.filter((p) => p.x >= box.min.x + length * from && p.x <= box.min.x + length * to);
      return Math.max(...here.map((p) => p.z)) - Math.min(...here.map((p) => p.z));
    };
    expect(thick(0.85, 1)).toBeLessThan(thick(0, 0.3) * 0.35);
    expect(thick(0.4, 0.75)).toBeLessThan(thick(0, 0.3));
  });

  it("winds: from mouth to point it steps in more than once, rather than narrowing evenly like a cone", () => {
    // Its middle line runs from the middle of its mouth to its point.
    const lip = tintedCorners(shell, false);
    const mouth = new THREE.Box3().setFromPoints(lip).getCenter(new THREE.Vector3());
    const point = all.reduce((a, b) => (a.x > b.x ? a : b));
    const line = point.clone().sub(mouth).normalize();
    const along = (p: THREE.Vector3) => p.clone().sub(mouth).dot(line);
    const fromLine = (p: THREE.Vector3) => p.clone().sub(mouth).addScaledVector(line, -along(p)).length();
    // The rings its outside is built from, in order, with how wide each is. (What is near its middle line is the inside of its mouth, and its point.)
    const rings: { along: number; radius: number }[] = [];
    for (const p of [...all].filter((each) => fromLine(each) > 0.03 || each === point).sort((a, b) => along(a) - along(b))) {
      const last = rings[rings.length - 1];
      if (last && along(p) - last.along < 0.012) last.radius = Math.max(last.radius, fromLine(p));
      else rings.push({ along: along(p), radius: fromLine(p) });
    }
    const slopes = rings.slice(1).map((ring, i) => (rings[i].radius - ring.radius) / (ring.along - rings[i].along));
    // Shoulders, where it steps in sharply, with whorls between them that hardly narrow at all.
    expect(slopes.filter((slope) => slope > 0.8).length).toBeGreaterThanOrEqual(2);
    expect(slopes.filter((slope) => slope >= 0 && slope < 0.25).length).toBeGreaterThanOrEqual(2);
    // And the shoulders are a deeper shade than the whorls, so the spiral shows from above. (The inside of its mouth is darker still, and is left out here.)
    const lit = brightness(shell).filter((_, i) => shell.attributes.traits.getX(i) > 0.5 && along(all[i]) > 0.1);
    expect(new Set(lit.map((each) => Math.round(each.light * 20))).size).toBeGreaterThanOrEqual(2);
    expect(Math.max(...lit.map((each) => each.light)) - Math.min(...lit.map((each) => each.light))).toBeGreaterThan(0.25);
  });

  it("is dark inside its mouth, so it looks hollow", () => {
    const lip = tintedCorners(shell, false);
    const mouth = new THREE.Box3().setFromPoints(lip).getCenter(new THREE.Vector3());
    const point = all.reduce((a, b) => (a.x > b.x ? a : b));
    const line = point.clone().sub(mouth).normalize();
    const along = (p: THREE.Vector3) => p.clone().sub(mouth).dot(line);
    const fromLine = (p: THREE.Vector3) => p.clone().sub(mouth).addScaledVector(line, -along(p)).length();
    // Looking into the mouth, along the middle line, there is only shadow.
    const inside = brightness(shell).filter((each) => along(each.at) < 0.1 && fromLine(each.at) < 0.05);
    expect(inside.length).toBeGreaterThan(0);
    expect(Math.max(...inside.map((each) => each.light))).toBeLessThan(0.2);
  });

  it("takes its own colour, with a pale lip round its mouth that does not", () => {
    const lip = tintedCorners(shell, false);
    const body = tintedCorners(shell, true);
    expect(body.length).toBeGreaterThan(lip.length);
    expect(lip.length).toBeGreaterThan(0);
    expect(paintedIn(shell, SHELL.lip).length).toBe(lip.length);
    // The lip is at the wide end.
    expect(Math.max(...lip.map((p) => p.x))).toBeLessThan(bounds(shell).min.x + (bounds(shell).max.x - bounds(shell).min.x) * 0.35);
  });
});

describe("a starfish on the sand", () => {
  const starfish = buildStarfish();
  const all = corners(starfish);

  it("has five arms, evenly round", () => {
    const tips = groups(all.filter((p) => out(p) > reach(starfish) * 0.8), 0.12);
    expect(tips.length).toBe(5);
    const bearings = tips.map((tip) => Math.atan2(middleOf(tip).z, middleOf(tip).x)).sort((a, b) => a - b);
    for (let i = 0; i < 5; i++) {
      const turn = (bearings[(i + 1) % 5] - bearings[i] + Math.PI * 2) % (Math.PI * 2);
      expect(turn).toBeCloseTo((Math.PI * 2) / 5, 1);
    }
    // Every arm is as long as the others, measured along its top.
    const armTops = groups(all.filter((p) => p.y > 0 && out(p) > 0.2), 0.12);
    expect(armTops.length).toBe(5);
    const lengths = armTops.map((arm) => Math.max(...arm.map(out)));
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThan(0.02);
    // Between two arms it is drawn in to less than half an arm's length.
    const waist = Math.min(...all.filter((p) => p.y > -0.01).map(out).filter((far) => far > 0.02));
    expect(waist).toBeLessThan(reach(starfish) * 0.5);
  });

  it("is a hand across, flat, and a little plump in the middle", () => {
    expect(reach(starfish)).toBeGreaterThan(0.25);
    expect(reach(starfish)).toBeLessThan(0.4);
    expect(bounds(starfish).max.y).toBeGreaterThan(0.04);
    expect(bounds(starfish).max.y).toBeLessThan(0.12);
    const top = all.reduce((a, b) => (a.y > b.y ? a : b));
    expect(out(top)).toBeLessThan(0.05);
  });

  it("lies in the sand, and takes its own colour all over", () => {
    expect(bounds(starfish).min.y).toBeLessThan(-0.01);
    const { tinted, count } = traitsOf(starfish);
    expect(tinted).toBe(count);
  });
});

describe("a tuft of sea grass", () => {
  const grass = buildSeaGrass();

  it("is no higher than Milo's knee, even the biggest tuft", () => {
    const box = bounds(grass);
    expect(box.max.y).toBeGreaterThan(0.25);
    // Tufts are drawn up to 1.3 times this size.
    expect(box.max.y * 1.3).toBeLessThan(0.52);
    expect(reach(grass)).toBeLessThan(0.3);
    expect(box.min.y).toBeLessThan(0);
  });

  it("is a handful of blades that lean apart", () => {
    const tips = groups(corners(grass).filter((p) => p.y > bounds(grass).max.y * 0.7), 0.06);
    expect(tips.length).toBeGreaterThanOrEqual(4);
    const spread = new THREE.Box3().setFromPoints(tips.map((tip) => middleOf(tip))).getSize(new THREE.Vector3());
    expect(Math.max(spread.x, spread.z)).toBeGreaterThan(0.2);
  });

  it("waves at its tips and holds still at its roots, in its own green", () => {
    const all = swayOf(grass);
    for (const each of all) if (each.at.y <= 0.01) expect(each.sway).toBe(0);
    const most = Math.max(...all.map((each) => each.sway));
    expect(most).toBeGreaterThan(0.03);
    expect(most).toBeLessThan(0.12);
    expect(traitsOf(grass).tinted).toBe(0);
  });
});

describe("a jellyfish", () => {
  const jelly = buildJelly();
  const all = corners(jelly);

  it("is a round bell with tentacles trailing under it", () => {
    const box = bounds(jelly);
    expect(box.max.y).toBeGreaterThan(0.4);
    expect(box.max.y).toBeLessThan(0.75);
    expect(box.min.y).toBeLessThan(-1);
    // The bell is the widest part, and round.
    const bell = all.filter((p) => p.y >= -0.02);
    const bellSize = new THREE.Box3().setFromPoints(bell).getSize(new THREE.Vector3());
    expect(bellSize.x).toBeGreaterThan(1);
    expect(bellSize.x / bellSize.z).toBeGreaterThan(0.9);
    expect(bellSize.x / bellSize.z).toBeLessThan(1.1);
    expect(reach(jelly, (p) => p.y < -0.3)).toBeLessThan(reach(jelly, (p) => p.y >= 0) * 0.8);
    // Round all the way round: its widest ring has corners in at least eight directions, all as far out as one another.
    const widest = reach(jelly, (p) => p.y >= -0.02);
    const ring = bell.filter((p) => out(p) > widest - 0.01);
    expect(new Set(ring.map((p) => Math.round(Math.atan2(p.z, p.x) * 20))).size).toBeGreaterThanOrEqual(8);
    // Several tentacles, apart from one another, seen from above.
    const hanging = all.filter((p) => p.y < -0.3).map((p) => new THREE.Vector3(p.x, 0, p.z));
    expect(groups(hanging, 0.2).length).toBeGreaterThanOrEqual(5);
  });

  it("fits the room the layout leaves round each one, even the biggest", () => {
    // Jellyfish are drawn up to 1.3 times this size, three steps apart, and no nearer than 2.6 to a star.
    for (const p of all) expect(p.length() * 1.3).toBeLessThan(2.05);
    expect(reach(jelly) * 1.3).toBeLessThan(1);
  });

  it("trails its tentacles in the current while its bell keeps its shape", () => {
    const moving = swayOf(jelly);
    for (const each of moving) if (each.at.y >= -0.02) expect(each.sway).toBe(0);
    const tipSway = Math.max(...moving.filter((each) => each.at.y < -1).map((each) => each.sway));
    const upperSway = Math.max(...moving.filter((each) => each.at.y > -0.5).map((each) => each.sway));
    expect(tipSway).toBeGreaterThan(0.08);
    expect(tipSway).toBeLessThan(0.3);
    expect(upperSway).toBeLessThan(tipSway * 0.5);
  });

  it("takes its own colour all over, paler at the tips of its tentacles and deeper under the rim of its bell", () => {
    const { tinted, count } = traitsOf(jelly);
    expect(tinted).toBe(count);
    const lit = brightness(jelly);
    const top = lit.filter((each) => each.at.y > 0.3).map((each) => each.light);
    const under = lit.filter((each) => each.at.y < 0.08 && each.at.y > -0.25 && out(each.at) < 0.35).map((each) => each.light);
    expect(Math.min(...top)).toBeGreaterThan(0.85);
    expect(under.length).toBeGreaterThan(0);
    expect(Math.max(...under)).toBeLessThan(0.75);
  });
});
