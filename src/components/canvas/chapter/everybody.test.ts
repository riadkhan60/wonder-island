/** Everybody of the last chapter as they are drawn: whole, standing on their feet, looking ahead, each in their own colours, and no bigger than the room the rules give them. */
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { EVERYBODY, EXTRAS, HOSTS, passenger, type Passenger } from "@/game/chapter/cast";
import { sizeOf } from "@/game/chapter/sizes";
import { bellyOf, bounds, corners, facesOf, openEyes, paintedIn, triangles } from "@/test/models";
import { finish } from "../lib/background";
import { FAR_DETAIL } from "../characters/farShapes";
import { MILO } from "../lib/palette";
import { simplifierReady } from "../lib/simplify";
import { hasRock } from "../upgrades/rugged";
import { DRAGONFLY, FLYERS } from "../worlds/garden/palette";
import { LIFTED, lookKey, lookOf, limbAt, shapeSteps, wholeOf, type Look, type Shapes } from "./everybody";
import { lidsOf } from "./lids";

const ALL: readonly Passenger[] = [...EVERYBODY, ...HOSTS, ...EXTRAS];
/** One of everybody who is drawn alike. */
const EACH = [...new Map(ALL.map((who) => [lookKey(who), who])).values()];
const looks = new Map<string, Look>();
const shapes = new Map<string, Shapes>();
beforeAll(async () => {
  expect(await simplifierReady()).toBe(true);
  for (const who of EACH) {
    const look = lookOf(who);
    looks.set(lookKey(who), look);
    shapes.set(lookKey(who), finish(shapeSteps(look, true)));
  }
}, 60_000);
/** The corners of a shape that are painted like an eye. */
const EYES = [MILO.eye, DRAGONFLY.eye, "#2b2430"];
const eyesIn = (shape: THREE.BufferGeometry) => paintedIn(shape, ...EYES);
const lookOfOne = (id: string) => looks.get(lookKey(passenger(id)))!;
const boxOf = (who: Passenger) => bounds(corners(wholeOf(looks.get(lookKey(who))!)));

describe("everybody as they are drawn in the last chapter", () => {
  it("has nobody made of rock: a grey coat is no stone, and is given no dents", () => {
    for (const [key, { body, limbs }] of looks) for (const shape of [body, ...limbs.map((limb) => limb.shape)]) expect(hasRock(shape), key).toBe(false);
  });

  it("is there, whole, on their own feet or in the air, looking ahead", () => {
    const faults: string[] = [];
    for (const who of EACH) {
      const box = boxOf(who);
      const flies = who.world === "garden" && who.kind === "guest";
      // A fish swims a hand's breadth over the ground.
      if (!flies && (box.min.y < -0.05 || box.min.y > 0.32)) faults.push(`${who.id} stands at ${box.min.y.toFixed(2)}`);
      // Their eyes are at their front.
      const eyes = eyesIn(wholeOf(looks.get(lookKey(who))!));
      const middle = (box.min.z + box.max.z) / 2;
      if (eyes.length === 0) faults.push(`${who.id} has no eyes`);
      else if (eyes.reduce((sum, p) => sum + p.z, 0) / eyes.length < middle) faults.push(`${who.id} looks back`);
    }
    expect(faults).toEqual([]);
  });

  it("takes up no more room than the rules give them, and is about as tall as they say", () => {
    const faults: string[] = [];
    for (const who of ALL) {
      const box = boxOf(who);
      const size = sizeOf(who);
      const is = { wide: Math.max(-box.min.x, box.max.x), long: Math.max(-box.min.z, box.max.z), tall: box.max.y - Math.min(0, box.min.y) };
      for (const way of ["wide", "long", "tall"] as const) {
        if (is[way] > size[way] + 0.06) faults.push(`${who.id} is ${is[way].toFixed(2)} ${way}, not ${size[way]}`);
      }
      // The rows are put in order by how tall everybody is, so nobody is said to be much taller than they are.
      if (is.tall < size.tall * 0.65) faults.push(`${who.id} is only ${is.tall.toFixed(2)} tall, not ${size.tall}`);
    }
    expect(faults).toEqual([]);
  });

  it("stands as high on their legs as the rules say, so that they lie on their belly and not in the ground", () => {
    const faults: string[] = [];
    for (const who of EACH) {
      const { legs, tall } = sizeOf(who);
      if (who.world === "garden" && who.kind === "guest") {
        // The dragonflies never lie down.
        expect(legs, who.id).toBe(0);
        continue;
      }
      // Whoever has next to no legs sinks into the grass a little all the same.
      const belly = Math.max(bellyOf(looks.get(lookKey(who))!.body), 0.15 * tall);
      if (legs > belly + 0.1 || legs < belly - 0.2) faults.push(`${who.id} has legs of ${belly.toFixed(2)}, not ${legs}`);
    }
    expect(faults).toEqual([]);
  });

  it("those who swim bob up and down, and whoever stands on their feet does not", () => {
    for (const id of ["shimmer", "glint"]) expect(lookOfOne(id).bob, id).toBeGreaterThan(0.05);
    const swimmers = ALL.filter((who) => who.kind === "friend" && who.world === "reef");
    expect(swimmers.filter((who) => looks.get(lookKey(who))!.bob > 0.03).length).toBeGreaterThanOrEqual(3);
    for (const id of ["olive", "gigi", "esme", "pip", "barley", "pony-domino"]) expect(lookOfOne(id).bob, id).toBe(0);
  });

  it("those who are alike are made once, and those who are not are told apart", () => {
    expect(lookKey(passenger("pip"))).toBe(lookKey(passenger("pop")));
    expect(lookKey(passenger("tansy"))).toBe(lookKey(passenger("teasel")));
    expect(lookKey(passenger("lamb-blue-1"))).toBe(lookKey(passenger("lamb-blue-3")));
    const apart = [["barley", "bramble"], ["skip", "pepper"], ["glint", "twizzle"], ["shimmer", "sunbeam"], ["pony-domino", "pony-esme"], ["lamb-blue-1", "lamb-yellow-1"], ["olive", "dottie"]];
    for (const [one, other] of apart) expect(lookKey(passenger(one)), one).not.toBe(lookKey(passenger(other)));
    // Nobody is drawn as somebody else because nobody knows them.
    expect(() => lookOf({ id: "nobody", name: "Nobody", world: "forest", kind: "guest" })).toThrow("nobody");
    // A hundred and five friends, nineteen kinds of little ones, and the guests.
    expect(EACH.length).toBeGreaterThan(140);
    expect(EACH.length).toBeLessThan(ALL.length - 60);
  });

  it("each of the dragonflies is in her own colour, from head to tail, and Shimmer is the biggest", () => {
    const mean = (id: string) => {
      const { body } = lookOfOne(id);
      const sum = new THREE.Color(0, 0, 0);
      const colors = body.attributes.color;
      for (let i = 0; i < colors.count; i++) sum.add(new THREE.Color(colors.getX(i), colors.getY(i), colors.getZ(i)));
      return sum.multiplyScalar(1 / colors.count);
    };
    const four = ["shimmer", "glint", "twizzle", "sunbeam"].map(mean);
    four.forEach((a, i) => four.slice(i + 1).forEach((b) => expect(Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b)).toBeGreaterThan(0.12)));
    // None of them is left white.
    for (const { r, g, b } of four) expect(Math.min(r, g, b)).toBeLessThan(0.45);
    expect(boxOf(passenger("shimmer")).max.x).toBeGreaterThan(boxOf(passenger("glint")).max.x * 1.1);
    for (const id of ["shimmer", "glint", "twizzle", "sunbeam"] as const) {
      const wings = lookOfOne(id).limbs.filter((limb) => limb.kind === "wing");
      expect(wings).toHaveLength(4);
      // And the spot near the tip of every wing.
      for (const { shape } of wings) expect(paintedIn(shape, FLYERS[id]).length, id).toBeGreaterThan(0);
    }
  });

  it("friends wave with both arms, one on each side, and neither is inside out", () => {
    const turn = new THREE.Matrix4();
    const faults: string[] = [];
    for (const who of EACH.filter((one) => one.kind === "friend")) {
      const { limbs, eyes } = looks.get(lookKey(who))!;
      if (!eyes) faults.push(`${who.id} cannot blink`);
      const arms = limbs.filter((limb) => limb.kind === "arm");
      if (arms.length !== 2 || arms[0].side === arms[1].side) faults.push(`${who.id} has ${arms.length} arms`);
      for (const arm of arms) {
        const reach = (lifted: number) => bounds(corners(arm.shape.clone().applyMatrix4(limbAt(arm, { lift: lifted, beat: 0 }, turn))));
        // Arms go up, at their own side all the way, not through the body.
        const up = reach(LIFTED).max.y - reach(0).max.y;
        if (up < 0.1) faults.push(`${who.id}'s arm (${arm.side}) comes up only ${up.toFixed(2)}`);
        for (const lifted of [0, 0.5, 1, 1.5, LIFTED]) if (arm.side * reach(lifted).getCenter(new THREE.Vector3()).x < Math.abs(arm.joint[0]) * 0.8) faults.push(`${who.id}'s arm (${arm.side}) goes inwards at ${lifted}`);
        // The way a face looks and the way it is lit agree.
        const faces = facesOf(arm.shape);
        const volume = faces.reduce((sum, { corners: [a, b, c] }) => sum + a.dot(b.clone().cross(c)) / 6, 0);
        if (volume <= 0) faults.push(`${who.id}'s arm (${arm.side}) is inside out`);
      }
    }
    expect(faults).toEqual([]);
  });

  it("a dragonfly's wings beat up and down together on both sides, and stay out at her sides", () => {
    const turn = new THREE.Matrix4();
    const { limbs } = lookOfOne("glint");
    const tip = (i: number, beat: number) => {
      const box = bounds(corners(limbs[i].shape.clone().applyMatrix4(limbAt(limbs[i], { lift: 0, beat }, turn))));
      return { y: (box.min.y + box.max.y) / 2, out: limbs[i].side * (limbs[i].side < 0 ? box.min.x : box.max.x) };
    };
    const at = [0, 0.06, 0.12, 0.18, 0.24];
    limbs.forEach((limb, i) => {
      const other = limbs.findIndex((one) => one.pair === limb.pair && one.side === -limb.side);
      for (const beat of at) {
        expect(tip(i, beat).y).toBeCloseTo(tip(other, beat).y, 4);
        expect(tip(i, beat).out).toBeGreaterThan(1.2);
      }
      const heights = at.map((beat) => tip(i, beat).y);
      expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.25);
    });
  });
});

describe("everybody's eyes", () => {
  /** Whose eyes are on either side of something long: from one side only the nearer of the two is seen. */
  const LONG = ["heron", "goose", "macaw", "stork", "rhino"];
  /** Whose eyes are of another colour. */
  const OTHERS = ["garden", "castle"];

  it("are wide open: no mask, brow or cheek hides more than a fifth of them from the front, and a quarter from the side", () => {
    const shut: string[] = [];
    const done = new Set<string>();
    for (const who of [...EVERYBODY, ...HOSTS]) {
      if (done.has(lookKey(who)) || (who.kind === "guest" && OTHERS.includes(who.world))) continue;
      done.add(lookKey(who));
      const [front, ...sides] = openEyes(wholeOf(lookOf(who)), [0, 0.7, -0.7]);
      if (!(front > 0.79)) shut.push(`${who.id} from the front: ${front.toFixed(2)}`);
      if (!LONG.includes(who.species ?? "")) sides.forEach((side) => side > (who.id === "pepper" ? 0.69 : 0.745) || shut.push(`${who.id} from the side: ${side.toFixed(2)}`));
    }
    expect(shut).toEqual([]);
  }, 60_000);
});

describe("their shapes for every distance", () => {
  it("get simpler the further off they are, eyes and arms with the rest", () => {
    const faults: string[] = [];
    const total = [0, 0, 0, 0];
    for (const who of ALL) {
      const made = shapes.get(lookKey(who))!;
      const counts = made.body.map((shape, level) => triangles(shape) + made.limbs.reduce((sum, limb) => sum + triangles(limb[Math.min(level, limb.length - 1)]), 0));
      if (made.body.length !== FAR_DETAIL.friend.length) faults.push(`${who.id} has ${made.body.length} shapes`);
      if (made.eyes) counts[0] += triangles(made.eyes);
      counts.slice(1).forEach((count, i) => count < counts[i] || faults.push(`${who.id}: ${counts.join(", ")}`));
      counts.forEach((count, level) => (total[level] += count));
    }
    expect(faults).toEqual([]);
    // All two hundred and eighteen in one picture: from as far as the photograph is taken, and from across the sea.
    expect(total[2], total.join(", ")).toBeLessThan(175_000);
    expect(total[3], total.join(", ")).toBeLessThan(110_000);
  });

  it("have their eyes in their faces from afar, where they do not blink by themselves", () => {
    for (const id of ["olive", "gigi", "esme", "suki"]) {
      const made = shapes.get(lookKey(passenger(id)))!;
      expect(eyesIn(made.body[0]), id).toEqual([]);
      expect(eyesIn(made.eyes!).length, id).toBeGreaterThan(0);
      const [, high] = made.look.eyes!.at;
      for (const shape of made.body.slice(1)) {
        expect(eyesIn(shape).length, id).toBeGreaterThan(0);
        for (const { y } of eyesIn(shape)) expect(Math.abs(y - high), id).toBeLessThan(0.35);
      }
    }
    // Whoever has no eyes of their own to blink with has them in every shape.
    for (const id of ["pip", "skip", "barley", "pony-domino"]) for (const shape of shapes.get(lookKey(passenger(id)))!.body) expect(eyesIn(shape).length, id).toBeGreaterThan(0);
  });

  it("are made in many short steps, and as they are where a browser cannot make them simpler", () => {
    const work = shapeSteps(lookOf(passenger("gigi")), true);
    let steps = 0;
    while (!work.next().done) steps++;
    expect(steps).toBeGreaterThanOrEqual(6);
    const plain = finish(shapeSteps(lookOf(passenger("gigi")), false));
    // What shuts their eyes is found once, with the shapes.
    expect(plain.lids).toEqual(lidsOf(lookOf(passenger("gigi"))));
    expect(plain.lids).not.toBeNull();
    expect(plain.body).toHaveLength(2);
    expect(triangles(plain.body[1])).toBe(triangles(plain.body[0]) + triangles(plain.eyes!));
    for (const limb of plain.limbs) expect(limb).toHaveLength(1);
  });
});
