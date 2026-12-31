import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import type { LittleKind, Species } from "@/game/world/types";
import { ALL_WORLDS } from "@/game/world/worlds";
import { corners, facesOf, type Face } from "@/test/models";
import { mirrored, topAt, type Vec3 } from "../lib/geometry";
import { FRIENDS, MILO } from "../lib/palette";
import { simplified, simplifierReady, welded } from "../lib/simplify";
import { buildNest } from "../worlds/peaks/models";
import { buildDriver, KART_HANDS, KART_SEAT } from "../worlds/canyon/karts";
import { buildAnimal } from "../worlds/airfield/hedges";
import { GROUND as CANYON_GROUND } from "../worlds/canyon/palette";
import { HEDGE } from "../worlds/airfield/palette";
import { FAR_DETAIL } from "./farShapes";
import { getFriendModel, getLittleOneGeometry, inOnePiece, restingArm } from "./friendParts";

/** Every kind of friend, and every kind of little one, that lives in some world. */
const SPECIES: Species[] = [...new Set(ALL_WORLDS.flatMap((world) => world.npcs.map((npc) => npc.species)))];
const LITTLE_KINDS: LittleKind[] = [...new Set(ALL_WORLDS.map((world) => world.mission.kind))];

const triangles = (geometry: THREE.BufferGeometry) =>
  (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

/** The corners of a model that were painted in one colour. */
function painted(geometry: THREE.BufferGeometry, color: string): THREE.Vector3[] {
  const wanted = new THREE.Color(color);
  const colors = geometry.attributes.color;
  const positions = geometry.attributes.position;
  const found: THREE.Vector3[] = [];
  for (let i = 0; i < colors.count; i++) {
    if (
      Math.abs(colors.getX(i) - wanted.r) < 1e-4 &&
      Math.abs(colors.getY(i) - wanted.g) < 1e-4 &&
      Math.abs(colors.getZ(i) - wanted.b) < 1e-4
    ) {
      found.push(new THREE.Vector3().fromBufferAttribute(positions, i));
    }
  }
  return found;
}

const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const raycaster = new THREE.Raycaster();

/** What someone standing in front of the model sees first, looking straight at the point (x, y). */
function seenFromTheFront(geometry: THREE.BufferGeometry, x: number, y: number): { z: number; color: THREE.Color } | null {
  const mesh = new THREE.Mesh(geometry, material);
  raycaster.set(new THREE.Vector3(x, y, 10), new THREE.Vector3(0, 0, -1));
  const hit = raycaster.intersectObject(mesh)[0];
  if (!hit || !hit.face) return null;
  return { z: hit.point.z, color: new THREE.Color().fromBufferAttribute(geometry.attributes.color, hit.face.a) };
}

/** What someone standing to the right of the model sees first, looking straight at the point (z, y). */
function seenFromTheRight(geometry: THREE.BufferGeometry, z: number, y: number): { x: number; color: THREE.Color } | null {
  const mesh = new THREE.Mesh(geometry, material);
  raycaster.set(new THREE.Vector3(10, y, z), new THREE.Vector3(-1, 0, 0));
  const hit = raycaster.intersectObject(mesh)[0];
  if (!hit || !hit.face) return null;
  return { x: hit.point.x, color: new THREE.Color().fromBufferAttribute(geometry.attributes.color, hit.face.a) };
}

function sameColor(color: THREE.Color, wanted: string): boolean {
  const other = new THREE.Color(wanted);
  return Math.abs(color.r - other.r) < 1e-4 && Math.abs(color.g - other.g) < 1e-4 && Math.abs(color.b - other.b) < 1e-4;
}

/** The middle of the left and of the right eye, and how far forward each one reaches. */
function eyeSpots(eyes: THREE.BufferGeometry): { x: number; front: number }[] {
  const dark = painted(eyes, MILO.eye);
  return [-1, 1].map((side) => {
    const own = dark.filter((corner) => corner.x * side > 0);
    const xs = own.map((corner) => corner.x);
    return { x: (Math.min(...xs) + Math.max(...xs)) / 2, front: Math.max(...own.map((corner) => corner.z)) };
  });
}

describe("the animal friends", () => {
  it("has a model for every friend of every world", () => {
    expect(SPECIES.length).toBeGreaterThanOrEqual(12);
    for (const species of SPECIES) expect(() => getFriendModel(species), species).not.toThrow();
  });

  it.each(SPECIES)("stands the %s on the ground, and says how tall it is", (species) => {
    const model = getFriendModel(species);
    const box = bounds(model.body);
    expect(box.min.y).toBeGreaterThan(-0.03);
    expect(box.min.y).toBeLessThan(0.05);
    // The sign over a friend's head floats just above this height.
    expect(Math.abs(box.max.y - model.height)).toBeLessThan(0.1);
  });

  it.each(SPECIES)("keeps both eyes of the %s on one line, so they can blink shut", (species) => {
    const box = bounds(getFriendModel(species).eyes);
    expect(Math.abs(box.min.y + box.max.y)).toBeLessThan(0.02);
    expect(Math.abs(box.min.x + box.max.x)).toBeLessThan(0.06);
  });

  it.each(SPECIES)("shows the eyes of the %s on its face: not sunk into it, and not floating in front of it", (species) => {
    const model = getFriendModel(species);
    const [eyeX, eyeY, eyeZ] = model.rig.eyes;
    for (const eye of eyeSpots(model.eyes)) {
      const skin = seenFromTheFront(model.body, eyeX + eye.x, eyeY);
      expect(skin, "there is a face behind the eye").not.toBeNull();
      const proud = eyeZ + eye.front - skin!.z;
      expect(proud).toBeGreaterThan(0.004);
      expect(proud).toBeLessThan(0.09);
    }
  });

  it.each(SPECIES)("hangs the arms of the %s from its shoulders, one the mirror image of the other", (species) => {
    const model = getFriendModel(species);
    const arm = bounds(model.arm);
    expect(arm.max.y).toBeLessThan(0.1);
    expect(arm.min.y).toBeLessThan(-0.2);
    const { armLeft, armRight } = model.rig;
    expect(armLeft[0]).toBeLessThan(0);
    expect(armLeft[0]).toBeCloseTo(-armRight[0], 9);
    expect(armLeft[1]).toBeCloseTo(armRight[1], 9);
    expect(armLeft[2]).toBeCloseTo(armRight[2], 9);
    // A shoulder is on the body, not beside it.
    const body = bounds(model.body);
    expect(armRight[0]).toBeLessThan(body.max.x + 0.1);
    expect(armRight[1]).toBeLessThan(model.height);
  });

  it.each(SPECIES)("gives the %s room on the ground for its feet", (species) => {
    const model = getFriendModel(species);
    expect(model.radius).toBeGreaterThanOrEqual(0.5);
    expect(model.radius).toBeLessThanOrEqual(0.9);
    const positions = model.body.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      if (positions.getY(i) > 0.15) continue;
      expect(Math.hypot(positions.getX(i), positions.getZ(i))).toBeLessThan(model.radius + 0.3);
    }
  });

  it.each(SPECIES)("draws the %s in under 4,800 triangles", (species) => {
    const model = getFriendModel(species);
    const total = triangles(model.body) + triangles(model.eyes) + triangles(model.arm) * 2 + (model.base ? triangles(model.base) : 0);
    expect(total).toBeLessThan(4800);
  });

  it.each(SPECIES)("puts the %s together in one piece, with both eyes in the face and both arms at rest", (species) => {
    const model = getFriendModel(species);
    const piece = inOnePiece(model);
    expect(triangles(piece)).toBe(triangles(model.body) + triangles(model.eyes) + triangles(model.arm) * 2);
    // Each eye looks out of the face where it does on the friend themselves.
    const [eyeX, eyeY] = model.rig.eyes;
    for (const eye of eyeSpots(model.eyes)) {
      const seen = seenFromTheFront(piece, eyeX + eye.x, eyeY)!;
      expect(sameColor(seen.color, MILO.eye) || sameColor(seen.color, "#ffffff")).toBe(true);
    }
    // Each arm hangs from its own shoulder, turned out as it is at rest: the right one is the left's mirror image.
    const left = bounds(restingArm(model, -1)).clone();
    const right = bounds(restingArm(model, 1)).clone();
    expect(left.min.x).toBeCloseTo(-right.max.x, 6);
    expect(left.min.y).toBeCloseTo(right.min.y, 6);
    expect(left.max.z).toBeCloseTo(right.max.z, 6);
    // Turned out from the body, not into it.
    const across = (arm: THREE.BufferGeometry) => corners(arm).reduce((sum, p) => sum + p.x, 0);
    expect(across(restingArm(model, 1))).toBeGreaterThan(across(mirrored(model.arm)));
    const all = bounds(piece);
    expect(all.max.x).toBeGreaterThanOrEqual(model.rig.armRight[0] + right.max.x - 1e-6);
    expect(all.min.x).toBeLessThanOrEqual(model.rig.armLeft[0] + left.min.x + 1e-6);
    // The friend's own model is left as it was.
    expect(bounds(model.eyes).max.y).toBeLessThan(0.5);
  });

  it("gives Hattie the hedgehog prickles all over her back, and none in her face", () => {
    const hattie = getFriendModel("hedgehog");
    const tips = painted(hattie.body, FRIENDS.hedgehog.spikeTip);
    expect(tips.length).toBeGreaterThan(40);
    const back = tips.filter((tip) => tip.z < 0);
    expect(back.length).toBeGreaterThan(tips.length * 0.6);
    // Looking her in the eye, or at her nose, there is face and no prickle.
    const prickle = new THREE.Color(FRIENDS.hedgehog.spikeTip);
    const base = new THREE.Color(FRIENDS.hedgehog.spike);
    const [eyeX, eyeY] = hattie.rig.eyes;
    for (const eye of eyeSpots(hattie.eyes)) {
      for (const [dx, dy] of [
        [0, 0],
        [0, 0.12],
        [0, -0.12],
        [0.1 * Math.sign(eye.x), 0],
      ]) {
        const seen = seenFromTheFront(hattie.body, eyeX + eye.x + dx, eyeY + dy)!;
        expect(seen.color.equals(prickle) || seen.color.equals(base), `at ${dx}, ${dy}`).toBe(false);
      }
    }
  });

  it("curls Sadie the squirrel's bushy tail up where it shows from the front", () => {
    const sadie = getFriendModel("squirrel");
    const tip = painted(sadie.body, FRIENDS.squirrel.tailTip);
    expect(tip.length).toBeGreaterThan(20);
    // Beside her head or above it: over her eye line, and out to one side.
    const high = tip.filter((corner) => corner.y > sadie.rig.eyes[1]);
    expect(high.length).toBeGreaterThan(tip.length * 0.5);
    expect(Math.max(...tip.map((corner) => Math.abs(corner.x)))).toBeGreaterThan(sadie.rig.armRight[0] + 0.2);
  });

  it("gives Rosie the raccoon a mask round each eye and rings round her tail", () => {
    const rosie = getFriendModel("raccoon");
    const mask = new THREE.Color(FRIENDS.raccoon.mask);
    const [eyeX, eyeY] = rosie.rig.eyes;
    for (const eye of eyeSpots(rosie.eyes)) {
      const seen = seenFromTheFront(rosie.body, eyeX + eye.x, eyeY)!;
      expect(seen.color.r).toBeCloseTo(mask.r, 4);
      expect(seen.color.g).toBeCloseTo(mask.g, 4);
      expect(seen.color.b).toBeCloseTo(mask.b, 4);
    }
    // Below the mask, beside her nose, her face is light again.
    for (const side of [-1, 1]) {
      const muzzle = seenFromTheFront(rosie.body, eyeX + side * 0.12, eyeY - 0.2)!;
      expect(muzzle.color.g).toBeGreaterThan(mask.g * 2);
    }
    // Dark rings and light ones take turns along the tail, which sticks out behind her and to one side.
    const rings = painted(rosie.body, FRIENDS.raccoon.ring).filter((corner) => corner.z < -0.2);
    const between = painted(rosie.body, FRIENDS.raccoon.tailLight).filter((corner) => corner.z < -0.2);
    expect(rings.length).toBeGreaterThan(100);
    expect(between.length).toBeGreaterThan(100);
    const heights = (corners: THREE.Vector3[]) => corners.map((corner) => corner.y);
    expect(Math.max(...heights(rings))).toBeGreaterThan(Math.min(...heights(between)));
    expect(Math.max(...heights(between))).toBeGreaterThan(Math.min(...heights(rings)));
  });
});

/** What is seen first from a place, looking along `way`: where it is and what colour it has. */
function firstSeen(geometry: THREE.BufferGeometry, from: Vec3, way: Vec3): { p: THREE.Vector3; color: THREE.Color } | null {
  raycaster.set(new THREE.Vector3(...from), new THREE.Vector3(...way).normalize());
  const hit = raycaster.intersectObject(new THREE.Mesh(geometry, material))[0];
  return hit?.face ? { p: hit.point, color: new THREE.Color().fromBufferAttribute(geometry.attributes.color, hit.face.a) } : null;
}

/** From the left (-1) or from the right (1), looking straight at the point (z, y). */
const fromTheSide = (geometry: THREE.BufferGeometry, side: number, z: number, y: number) => firstSeen(geometry, [side * 10, y, z], [-side, 0, 0]);

/** The numbers from one to another in even steps, both ends among them. */
const between = (from: number, to: number, steps: number) => Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps);

/** Every friend of Sunny Savanna, Jungle Falls and Stardust Moon with a pale tummy in front, and between which heights its edges are in view and run steeply. */
const TUMMIES: [species: Species, color: string, from: number, to: number][] = [
  ["hippo", FRIENDS.hippo.belly, 0.64, 1.04],
  ["meerkat", FRIENDS.meerkat.cream, 0.54, 0.92],
  ["chameleon", FRIENDS.chameleon.belly, 0.44, 0.98],
  ["frog", FRIENDS.frog.belly, 0.36, 0.66],
  ["sloth", FRIENDS.sloth.belly, 0.4, 0.92],
  ["mouse", FRIENDS.mouse.belly, 0.24, 0.66],
  ["cat", FRIENDS.cat.belly, 0.32, 0.8],
  ["dog", FRIENDS.dog.belly, 0.32, 0.76],
];

describe("the pale tummies", () => {
  it.each(TUMMIES)("gives the %s one with an even edge all the way down, not a torn one", (species, color, from, to) => {
    const { body } = getFriendModel(species);
    /** How far out the pale fur goes at a height, to the left (-1) or to the right (1). */
    const edge = (side: number, y: number) => {
      const pale = (x: number) => sameColor(seenFromTheFront(body, side * x, y)!.color, color);
      expect(pale(0), `pale in the middle at ${y.toFixed(2)}`).toBe(true);
      let [inside, outside] = [0, 0.01];
      while (pale(outside)) [inside, outside] = [outside, outside + 0.01];
      for (let i = 0; i < 8; i++) {
        const half = (inside + outside) / 2;
        if (pale(half)) inside = half;
        else outside = half;
      }
      return inside;
    };
    for (const side of [-1, 1]) {
      const edges = between(from, to, Math.round((to - from) / 0.02)).map((y) => edge(side, y));
      // Where a piece is bitten out of it or a tooth stands out, the edge is far from the middle of its neighbours.
      const uneven = edges.slice(1, -1).map((own, i) => Math.abs((edges[i] + edges[i + 2]) / 2 - own));
      expect(Math.max(...uneven)).toBeLessThan(0.006);
    }
  });
});

describe("what is painted on an animal, from further off, where they are drawn with fewer corners", () => {
  beforeAll(async () => {
    expect(await simplifierReady()).toBe(true);
  });

  it.each<[species: Species, what: string, color: string]>([
    ["elephant", "pink ears", FRIENDS.elephant.earInside],
    ["hippo", "pale tummy", FRIENDS.hippo.belly],
    ["meerkat", "pale tummy", FRIENDS.meerkat.cream],
    ["chameleon", "pale tummy", FRIENDS.chameleon.belly],
    ["frog", "pale tummy", FRIENDS.frog.belly],
    ["sloth", "pale tummy", FRIENDS.sloth.belly],
    ["mouse", "pale tummy", FRIENDS.mouse.belly],
    ["mouse", "pink ears", FRIENDS.mouse.earInside],
    ["cat", "pale tummy", FRIENDS.cat.belly],
    ["dog", "pale tummy", FRIENDS.dog.belly],
    ["dog", "brown patch", FRIENDS.dog.patch],
    ["cow", "dark patches", FRIENDS.cow.patch],
  ])("keeps the %s's %s whole: the coat does not come up through it in flecks", (species, _what, color) => {
    const { body } = getFriendModel(species);
    const far = simplified(welded(body, ["position", "normal", "color"]), FAR_DETAIL.friend[1]);
    const shows = (model: THREE.BufferGeometry, p: THREE.Vector3, looks: THREE.Vector3) => {
      const from = p.clone().addScaledVector(looks, 0.3);
      const seen = firstSeen(model, [from.x, from.y, from.z], [-looks.x, -looks.y, -looks.z]);
      return seen !== null && sameColor(seen.color, color);
    };
    let [inside, flecks] = [0, 0];
    for (const { middle, looks } of facesOf(body).filter((face) => face.is(color))) {
      // Its edge may move a little, but not what has its own colour all round it.
      const across = new THREE.Vector3(looks.z, 0, -looks.x).setLength(0.03);
      const along = new THREE.Vector3().crossVectors(looks, across);
      if (![across, along].every((step) => [-1, 1].every((way) => shows(body, middle.clone().addScaledVector(step, way), looks)))) continue;
      inside++;
      if (!shows(far, middle, looks)) flecks++;
    }
    expect(inside).toBeGreaterThan(30);
    expect(flecks / inside).toBeLessThan(0.01);
  });
});

describe("the tummies, faces and tails of the friends of the first islands and of Dino Valley", () => {
  type Seen = THREE.Color | null;
  type Look = (x: number, y: number) => Seen;
  /** The colour somebody straight in front of a model sees at (x, y); or somebody at its right side, for whom -z is on the right. */
  const lookAt = (geometry: THREE.BufferGeometry, from: "front" | "right" = "front"): Look => {
    const turned = from === "front" ? geometry : geometry.clone().rotateY(-Math.PI / 2);
    return (x, y) => seenFromTheFront(turned, x, y)?.color ?? null;
  };
  const oneOf = (colors: readonly string[]) => (seen: Seen) => seen !== null && colors.some((each) => sameColor(seen, each));
  /** How much of a colour is seen in a window of the picture, in square metres. */
  const areaOf = (look: Look, color: string, [left, right]: number[], [low, high]: number[], step = 0.01): number => {
    let area = 0;
    for (let x = left; x < right; x += step) for (let y = low; y < high; y += step) if (oneOf([color])(look(x, y))) area += step * step;
    return area;
  };

  interface PaintedPart {
    /** What belongs to it: its own colour, and those of what is painted on it. */
    mine: (seen: Seen) => boolean;
    /** What hangs over its edge, such as the end of a scarf: there, its edge is not felt for. */
    over?: (seen: Seen) => boolean;
    /** A place inside it, and the directions its edge is felt for from there, in degrees. */
    at: [number, number];
    sweep?: [number, number];
  }
  /** How deep the edge of a painted part dips in from the line round it, in metres. An oval has no bays; torn paper has one beside each of its teeth. */
  function deepestBay(look: Look, { mine, over = () => false, at: [x, y], sweep: [from, to] = [0, 354] }: PaintedPart): number {
    const edge: THREE.Vector2[] = [];
    for (let turn = from; turn <= to; turn += 6) {
      const angle = THREE.MathUtils.degToRad(turn);
      const place = (reach: number) => new THREE.Vector2(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
      const seen = (reach: number) => look(place(reach).x, place(reach).y);
      let inside = 0;
      while (mine(seen(inside + 0.02))) inside += 0.02;
      let outside = inside + 0.02;
      for (let i = 0; i < 6; i++) {
        const half = (inside + outside) / 2;
        if (mine(seen(half))) inside = half;
        else outside = half;
      }
      if (!over(seen(outside + 0.002))) edge.push(place(inside));
    }
    expect(edge.length, "most of its edge is in view").toBeGreaterThan((to - from) / 12);
    // The line round it, anticlockwise: along its foot, and back along its top.
    const left = (a: THREE.Vector2, b: THREE.Vector2, p: THREE.Vector2) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    const along = (row: THREE.Vector2[]) => {
      const line: THREE.Vector2[] = [];
      for (const p of row) {
        while (line.length > 1 && left(line.at(-2)!, line.at(-1)!, p) <= 0) line.pop();
        line.push(p);
      }
      return line.slice(0, -1);
    };
    const across = [...edge].sort((a, b) => a.x - b.x || a.y - b.y);
    const line = [...along(across), ...along([...across].reverse())];
    const depth = (p: THREE.Vector2) => Math.min(...line.map((a, i) => left(a, line[(i + 1) % line.length], p) / a.distanceTo(line[(i + 1) % line.length])));
    return Math.max(...edge.map(depth));
  }
  /** Torn edges had bays of six millimetres and more. */
  const EVEN = 0.004;

  const bodyOf = (who: Species | LittleKind) => (LITTLE_KINDS.some((kind) => kind === who) ? getLittleOneGeometry(who as LittleKind) : getFriendModel(who as Species).body);

  it.each<[string, Species | LittleKind, string, Omit<PaintedPart, "mine" | "over"> & { over?: string[]; on?: string[]; from?: "front" | "right" }]>([
    ["Finn's tummy", "fox", FRIENDS.fox.cream, { at: [0.04, 0.55], over: [FRIENDS.fox.scarfDark] }],
    ["Wally's tummy", "walrus", FRIENDS.walrus.muzzle, { at: [0, 0.64] }],
    ["Coral's tummy", "crab", FRIENDS.crab.belly, { at: [0, 0.33], on: [MILO.eye, FRIENDS.crab.cheek] }],
    ["Mango's tummy", "monkey", FRIENDS.monkey.cream, { at: [0, 0.54], over: [FRIENDS.monkey.leiPink, FRIENDS.monkey.leiYellow] }],
    ["Sadie's tummy", "squirrel", FRIENDS.squirrel.cream, { at: [0, 0.52] }],
    ["Rosie's tummy", "raccoon", FRIENDS.raccoon.light, { at: [0, 0.5], over: [FRIENDS.raccoon.scarf] }],
    ["Tessa's tummy, from her side", "triceratops", FRIENDS.triceratops.belly, { at: [-0.05, 0.36], sweep: [-90, 60], from: "right" }],
    ["Stella's tummy, from her side", "stegosaurus", FRIENDS.stegosaurus.belly, { at: [-0.05, 0.4], sweep: [0, 180], from: "right" }],
    ["Rory's tummy", "trex", FRIENDS.trex.belly, { at: [0, 0.88], over: [FRIENDS.trex.scarf] }],
    ["Benny's tummy, from his side", "brontosaurus", FRIENDS.brontosaurus.belly, { at: [0, 0.46], sweep: [0, 180], from: "right" }],
    ["a penguin chick's tummy", "chick", FRIENDS.chick.face, { at: [0, 0.2] }],
    ["a penguin chick's face, under its cap", "chick", FRIENDS.chick.face, { at: [0, 0.53], sweep: [0, 180], on: [MILO.eye, "#ffffff"] }],
    ["the middle of a baby triceratops's frill", "trike", FRIENDS.trike.frill, { at: [0, 0.52], sweep: [0, 180] }],
  ])("ends %s in an even line, not a torn one", (_, who, color, { over = [], on = [], from, ...part }) => {
    const look = lookAt(bodyOf(who), from);
    expect(deepestBay(look, { ...part, mine: oneOf([color, ...on]), over: oneOf(over) })).toBeLessThan(EVEN);
  });

  it("ends Annie the ankylosaurus's armour in an even line round her sides", () => {
    // Her armour goes from dark to light, so it is known by being more green than red. Little spikes stand along its edge.
    const look = lookAt(getFriendModel("ankylosaurus").body, "right");
    const mine = (seen: Seen) => seen !== null && seen.g > seen.r;
    expect(deepestBay(look, { mine, over: oneOf([FRIENDS.ankylosaurus.horn]), at: [0.24, 1], sweep: [196, 344] })).toBeLessThan(EVEN);
  });

  it("grows Benny the brontosaurus's long neck out of his body in an even line", () => {
    const { body } = getFriendModel("brontosaurus");
    // The two meet in a crease: the deepest place on the way from his chest up to his neck.
    const crease: number[] = [];
    for (let x = -0.24; x <= 0.241; x += 0.03) {
      let deepest = { y: 0, z: Infinity };
      for (let y = 0.9; y < 1.3; y += 0.002) {
        const { z } = seenFromTheFront(body, x, y)!;
        if (z < deepest.z) deepest = { y, z };
      }
      crease.push(deepest.y);
    }
    for (let i = 1; i < crease.length - 1; i++) expect(Math.abs(crease[i] - (crease[i - 1] + crease[i + 1]) / 2), `at ${i} of ${crease.length}`).toBeLessThan(0.005);
  });

  it("lets Coral the crab smile: her smile is seen from end to end, over her pale tummy", () => {
    const { body } = getFriendModel("crab");
    const look = lookAt(body);
    const smile = bounds(new THREE.BufferGeometry().setFromPoints(painted(body, MILO.eye))).clone();
    expect(smile.max.x - smile.min.x).toBeGreaterThan(0.2);
    for (const share of [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95]) {
      const x = THREE.MathUtils.lerp(smile.min.x, smile.max.x, share);
      let seen = false;
      for (let y = smile.min.y; y <= smile.max.y; y += 0.004) seen ||= oneOf([MILO.eye])(look(x, y));
      expect(seen, `${share} of the way along it`).toBe(true);
    }
    expect(oneOf([FRIENDS.crab.belly])(look(0, smile.min.y - 0.06))).toBe(true);
  });

  it.each<[string, Species, string]>([
    ["Sadie the squirrel", "squirrel", FRIENDS.squirrel.cheek],
    ["Rosie the raccoon", "raccoon", FRIENDS.raccoon.cheek],
  ])("gives %s two rosy cheeks that are seen on her cheek fur", (_, who, cheek) => {
    const { body, rig } = getFriendModel(who);
    const look = lookAt(body);
    const heights = [rig.eyes[1] - 0.35, rig.eyes[1] - 0.05];
    for (const side of [[-0.5, -0.15], [0.15, 0.5]]) expect(areaOf(look, cheek, side, heights)).toBeGreaterThan(0.004);
  });

  it("lays the band of Wally the walrus's hat round its crown, on top of the brim", () => {
    const look = lookAt(getFriendModel("walrus").body);
    const { hat, hatBand } = FRIENDS.walrus;
    for (const x of [-0.25, 0, 0.25]) {
      // What is seen of the hat from its top down, and how much of each: the brim is some centimetres thick from in front.
      const down: { color: string; high: number }[] = [];
      for (let y = 2.2; y > 1.75; y -= 0.002) {
        const color = [hat, hatBand].find((each) => oneOf([each])(look(x, y)));
        if (!color) continue;
        if (color === down.at(-1)?.color) down.at(-1)!.high += 0.002;
        else down.push({ color, high: 0.002 });
      }
      expect(down.filter(({ high }) => high > 0.015).map(({ color }) => color), `at ${x}`).toEqual([hat, hatBand, hat]);
    }
  });

  it("grows Tilly the turtle's little tail out of her shell", () => {
    const { body } = getFriendModel("turtle");
    const tail = painted(body, FRIENDS.turtle.skin).filter((corner) => corner.z < -0.3);
    const tip = tail.reduce((far, p) => (p.z < far.z ? p : far));
    const round = tail.filter((corner) => corner.distanceTo(tip) > 0.15);
    const foot = round.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(round.length);
    // On along the tail from its tip, and a little further: no daylight between it and the shell.
    for (let share = 0.1; share < 1.5; share += 0.05) {
      const place = new THREE.Vector3().lerpVectors(tip, foot, share);
      expect(seenFromTheRight(body, place.z, place.y), `${share.toFixed(2)} of the way along it`).not.toBeNull();
    }
  });

  it("grows the four little spikes on the end of Stella the stegosaurus's tail out of it, points outwards", () => {
    const { body } = getFriendModel("stegosaurus");
    const mesh = new THREE.Mesh(body, material);
    const through = (from: THREE.Vector3, way: THREE.Vector3) => {
      raycaster.set(from, way);
      return raycaster.intersectObject(mesh);
    };
    const all = painted(body, FRIENDS.stegosaurus.spike);
    const each = all.length / 4;
    for (let i = 0; i < 4; i++) {
      const spike = all.slice(i * each, (i + 1) * each);
      const middle = spike.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(each);
      const tip = spike.reduce((far, p) => (p.distanceTo(middle) > far.distanceTo(middle) ? p : far));
      const round = spike.filter((p) => p.distanceTo(tip) > 0.15);
      const foot = round.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(round.length);
      const out = new THREE.Vector3().subVectors(tip, foot).normalize();
      const beyond = through(tip.clone().addScaledVector(out, 0.001), out);
      expect(beyond.length % 2 === 0 && (beyond[0]?.distance ?? 1) > 0.05, `the point of spike ${i + 1} is free`).toBe(true);
      // Backwards from the middle of its foot there is one skin to go out through: that of the tail it stands in.
      const back = out.clone().negate().add(new THREE.Vector3(0.013, 0.007, 0.011)).normalize();
      expect(through(foot.addScaledVector(out, -0.002), back).length % 2, `behind the foot of spike ${i + 1}`).toBe(1);
    }
  });

  /** Where the shapes of a model are open: at the edges that only one triangle has, by the shape they belong to. A smile is let off: it is a line, and one looks at it from in front. */
  function openEdges(geometry: THREE.BufferGeometry): { shape: number; place: THREE.Vector3 }[] {
    const { corners: names, shapeOf } = shapesOf(geometry);
    const { position, color } = geometry.attributes;
    const edges = new Map<string, { corner: number; triangles: number }>();
    for (let i = 0; i < names.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const [a, b] = [names[i + k], names[i + ((k + 1) % 3)]];
        const edge = [a, b].sort((m, n) => m - n).join(" to ");
        if (a !== b) edges.set(edge, { corner: a, triangles: (edges.get(edge)?.triangles ?? 0) + 1 });
      }
    }
    const isSmile = (corner: number) => [MILO.eye, FRIENDS.monkey.nose].some((dark) => sameColor(new THREE.Color().fromBufferAttribute(color, corner), dark));
    const open = [...edges.values()].filter(({ triangles, corner }) => triangles === 1 && !isSmile(corner));
    return open.map(({ corner }) => ({ shape: shapeOf(corner), place: new THREE.Vector3().fromBufferAttribute(position, corner) }));
  }
  /** The corners of a model's triangles, where those in one place and of one colour are one corner; and which shape a corner belongs to: those that hang together are one. */
  function shapesOf(geometry: THREE.BufferGeometry): { corners: number[]; shapeOf: (corner: number) => number } {
    const { position, color } = geometry.attributes;
    const { index } = geometry;
    const first = new Map<string, number>();
    const own = Array.from({ length: position.count }, (_, i) => {
      const name = [position.getX(i), position.getY(i), position.getZ(i), color.getX(i), color.getY(i), color.getZ(i)].map((v) => Math.round(v * 1e4)).join();
      if (!first.has(name)) first.set(name, i);
      return first.get(name)!;
    });
    const triangleCorners = Array.from({ length: (index ?? position).count }, (_, i) => own[index ? index.getX(i) : i]);
    const next = own.map((_, i) => i);
    const shapeOf = (corner: number): number => {
      let at = corner;
      while (next[at] !== at) at = next[at] = next[next[at]];
      return at;
    };
    for (let i = 0; i < triangleCorners.length; i += 3) for (const k of [1, 2]) next[shapeOf(triangleCorners[i])] = shapeOf(triangleCorners[i + k]);
    return { corners: triangleCorners, shapeOf };
  }
  /** How far a place on one shape of a model is from the nearest of its other shapes. */
  function gapAt(geometry: THREE.BufferGeometry, { shape, place }: { shape: number; place: THREE.Vector3 }): number {
    const { corners: names, shapeOf } = shapesOf(geometry);
    const triangle = new THREE.Triangle();
    const near = new THREE.Vector3();
    let least = Infinity;
    for (let i = 0; i < names.length; i += 3) {
      if (shapeOf(names[i]) === shape) continue;
      triangle.setFromAttributeAndIndices(geometry.attributes.position, names[i], names[i + 1], names[i + 2]);
      least = Math.min(least, triangle.closestPointToPoint(place, near).distanceTo(place));
    }
    return least;
  }
  /** How many closed shapes of a model a place is inside of: from in there, a shape is seen all round; from outside, as much of its inside as of its outside. */
  function insideOf(geometry: THREE.BufferGeometry, place: THREE.Vector3): number {
    const { position } = geometry.attributes;
    const { index } = geometry;
    const [a, b, c, across] = Array.from({ length: 4 }, () => new THREE.Vector3());
    let seen = 0;
    for (let i = 0; i < (index ?? position).count; i += 3) {
      [a, b, c].forEach((corner, k) => corner.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).sub(place));
      const [la, lb, lc] = [a.length(), b.length(), c.length()];
      seen += 2 * Math.atan2(a.dot(across.crossVectors(b, c)), la * lb * lc + a.dot(b) * lc + b.dot(c) * la + c.dot(a) * lb);
    }
    return seen / (4 * Math.PI);
  }

  it.each<[string, Species | LittleKind]>([
    ["Finn the fox", "fox"],
    ["Wally the walrus", "walrus"],
    ["Tilly the turtle", "turtle"],
    ["Coral the crab", "crab"],
    ["Mango the monkey", "monkey"],
    ["Hattie the hedgehog", "hedgehog"],
    ["Sadie the squirrel", "squirrel"],
    ["Rosie the raccoon", "raccoon"],
    ["Tessa the triceratops", "triceratops"],
    ["Stella the stegosaurus", "stegosaurus"],
    ["Rory the tyrannosaurus", "trex"],
    ["Benny the brontosaurus", "brontosaurus"],
    ["Annie the ankylosaurus", "ankylosaurus"],
    ["a duckling", "duckling"],
    ["a penguin chick", "chick"],
    ["a baby turtle", "hatchling"],
    ["a hoglet", "hoglet"],
    ["a baby triceratops", "trike"],
  ])("lets nobody look into %s, or under the edge of a patch", (_, who) => {
    const body = bodyOf(who);
    const bare = openEdges(body).filter(({ place }) => insideOf(body, place) < 0.6);
    // A cheek, or the corner of a prickle, may end just over the skin: it is too small and too near for anybody to look in under it.
    for (const shape of new Set(bare.map((edge) => edge.shape))) {
      const own = bare.filter((edge) => edge.shape === shape);
      const size = new THREE.Box3().setFromPoints(own.map(({ place }) => place)).getSize(new THREE.Vector3());
      const where = own[0].place.toArray().map((v) => v.toFixed(2)).join(", ");
      expect(Math.max(size.x, size.y, size.z), `how wide the open edge at ${where} is`).toBeLessThan(0.17);
      expect(Math.max(...own.map((edge) => gapAt(body, edge))), `how far the open edge at ${where} is from the body`).toBeLessThan(0.02);
    }
  });

  it("gives Mango the monkey a curly tail with a round end that is closed", () => {
    const { body } = getFriendModel("monkey");
    const isTail = (place: THREE.Vector3) => place.y < 1 && place.x > 0.1 && place.z < -0.1;
    expect(painted(body, FRIENDS.monkey.fur).filter(isTail).length).toBeGreaterThan(50);
    expect(openEdges(body).filter(({ place }) => isTail(place))).toEqual([]);
  });

  it.each<[string, Species, string]>([
    ["Finn the fox", "fox", FRIENDS.fox.paw],
    ["Mango the monkey", "monkey", FRIENDS.monkey.cream],
    ["Sadie the squirrel", "squirrel", FRIENDS.squirrel.paw],
    ["Rosie the raccoon", "raccoon", FRIENDS.raccoon.paw],
  ])("closes the hands of %s round the wrists in an even line", (_, who, hand) => {
    const { arm } = getFriendModel(who);
    const look = lookAt(arm);
    const line: number[] = [];
    for (let x = -0.06; x <= 0.06; x += 0.01) {
      let y = -0.25;
      while (!oneOf([hand])(look(x, y))) y -= 0.001;
      line.push(y);
    }
    for (let i = 1; i < line.length - 1; i++) expect(Math.abs(line[i] - (line[i - 1] + line[i + 1]) / 2), `at ${i} of ${line.length}`).toBeLessThan(0.002);
  });
});

describe("the friends of Sunny Savanna", () => {
  it("sits Ellie's sun hat on her head clear of her ears, so that neither comes up through its brim", () => {
    const { body } = getFriendModel("elephant");
    const c = FRIENDS.elephant;
    const straw = [...painted(body, c.hat), ...painted(body, c.hatShade)];
    const box = new THREE.Box3().setFromPoints(straw);
    const middle = box.getCenter(new THREE.Vector3());
    const reach = (box.max.x - box.min.x) / 2;
    expect(reach).toBeGreaterThan(0.38);
    for (const share of [0.8, 0.88, 0.95]) {
      for (const turn of between(0, Math.PI * 2, 48)) {
        const [x, z] = [middle.x + Math.cos(turn) * reach * share, middle.z + Math.sin(turn) * reach * share];
        // Looking down on the brim there is straw everywhere: nothing comes up through it.
        const seen = firstSeen(body, [x, 10, z], [0, -1, 0])!;
        expect(sameColor(seen.color, c.hat), `from above at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(true);
      }
    }
  });

  it("shows Gigi's pale tummy under her, from either side and all the way between her legs", () => {
    const gigi = inOnePiece(getFriendModel("giraffe"));
    const c = FRIENDS.giraffe;
    for (const side of [-1, 1]) {
      for (const z of between(-0.34, 0.1, 8)) {
        expect(sameColor(fromTheSide(gigi, side, z, 1.27)!.color, c.muzzle), `side ${side}, at ${z.toFixed(2)}`).toBe(true);
        // Higher up she is yellow, with her patches.
        expect(sameColor(fromTheSide(gigi, side, z, 1.6)!.color, c.muzzle), `side ${side}, higher up at ${z.toFixed(2)}`).toBe(false);
      }
    }
  });

  /** Faces of one colour, sorted into the pieces they make: those that share a corner belong together. */
  const piecesOf = (faces: readonly Face[]): Face[][] => {
    const named = (corner: THREE.Vector3) => corner.toArray().map((value) => value.toFixed(4)).join();
    let pieces: { own: Set<string>; faces: Face[] }[] = [];
    for (const face of faces) {
      const own = face.corners.map(named);
      const joined = pieces.filter((piece) => own.some((corner) => piece.own.has(corner)));
      pieces = pieces.filter((piece) => !joined.includes(piece));
      pieces.push({ own: new Set([...own, ...joined.flatMap((piece) => [...piece.own])]), faces: [face, ...joined.flatMap((piece) => piece.faces)] });
    }
    return pieces.map((piece) => piece.faces);
  };
  const middleOf = (faces: readonly Face[]) => new THREE.Box3().setFromPoints(faces.flatMap((face) => [...face.corners])).getCenter(new THREE.Vector3());

  it("leaves some of Gigi's yellow coat between any two of the patches on her back and sides", () => {
    const patches = piecesOf(facesOf(getFriendModel("giraffe").body).filter((face) => face.is(FRIENDS.giraffe.patch)))
      .map((faces) => ({ middle: middleOf(faces), edges: faces.flatMap(({ corners: three }) => three.flatMap((corner, i) => between(0, 1, 6).map((share) => corner.clone().lerp(three[(i + 1) % 3], share)))) }))
      // Those on her neck lie further forward or higher.
      .filter(({ middle }) => middle.y < 2.05 && middle.z < 0.22);
    expect(patches).toHaveLength(16);
    patches.forEach((one, i) => {
      for (const other of patches.slice(i + 1).filter(({ middle }) => middle.distanceTo(one.middle) < 0.35)) {
        const apart = Math.min(...one.edges.map((a) => Math.min(...other.edges.map((b) => a.distanceTo(b)))));
        expect(apart, `at ${one.middle.toArray().map((value) => value.toFixed(2)).join(", ")}`).toBeGreaterThan(0.012);
      }
    });
  });

  it("raises Gigi's patches far enough for the hedge that has her shape: no pale leaf comes up through a dark one", () => {
    const hedge = buildAnimal("giraffe");
    const nearer = (color: THREE.Color, one: string, other: string) => {
      const far = (hex: string) => new THREE.Vector3(...new THREE.Color(hex).toArray()).normalize().distanceTo(new THREE.Vector3(...color.toArray()).normalize());
      return far(one) < far(other);
    };
    const dark = piecesOf(facesOf(hedge).filter((face) => nearer(face.colour, HEDGE.deep, HEDGE.young) && nearer(face.colour, HEDGE.deep, HEDGE.white)));
    const trunk = dark.map((faces) => ({ faces, middle: middleOf(faces) })).filter(({ middle }) => middle.y > 1.5 && middle.y < 2.25 && middle.z < 0.1);
    expect(trunk.length).toBeGreaterThan(13);
    for (const { faces, middle } of trunk) {
      const out = middle.clone().sub(new THREE.Vector3(0, 1.68, -0.1)).normalize();
      const rim = faces.flatMap((face) => [...face.corners]);
      for (const at of [middle, ...rim.map((corner) => middle.clone().lerp(corner, 0.4))]) {
        const seen = firstSeen(hedge, at.clone().addScaledVector(out, 0.5).toArray(), out.clone().negate().toArray())!;
        expect(nearer(seen.color, HEDGE.deep, HEDGE.young), `at ${at.toArray().map((value) => value.toFixed(2)).join(", ")}`).toBe(true);
      }
    }
  });

  it("stands Mika's legs on her long feet, with no gap in between", () => {
    const { body } = getFriendModel("meerkat");
    for (const side of [-1, 1]) {
      for (const z of [0.04, 0.08, 0.12]) {
        for (const y of between(0.04, 0.4, 36)) {
          const seen = fromTheSide(body, side, z, y);
          // Looking through a gap, one would see her other leg or nothing at all.
          expect(seen !== null && seen.p.x * side > 0, `side ${side}, at ${z}, ${y.toFixed(2)}`).toBe(true);
        }
      }
    }
  });

  it("hangs Ellie the elephant's trunk down in front of her face, and spreads her big ears wide", () => {
    const ellie = getFriendModel("elephant");
    const [, eyeY, eyeZ] = ellie.rig.eyes;
    const eyeFront = eyeZ + Math.max(...eyeSpots(ellie.eyes).map((eye) => eye.front));
    // Looking at her from the front, below and between her eyes, the trunk is what you see.
    for (const drop of [0.2, 0.45, 0.7]) {
      const seen = seenFromTheFront(ellie.body, 0, eyeY - drop);
      expect(seen, `${drop} below her eyes`).not.toBeNull();
      expect(seen!.z, `${drop} below her eyes`).toBeGreaterThan(eyeFront + 0.03);
    }
    // The pink inside of each ear faces forward, well out beyond her head on both sides.
    const ears = painted(ellie.body, FRIENDS.elephant.earInside);
    const left = ears.filter((corner) => corner.x < 0);
    const right = ears.filter((corner) => corner.x > 0);
    expect(left.length).toBeGreaterThan(20);
    expect(right.length).toBe(left.length);
    expect(Math.max(...right.map((corner) => corner.x))).toBeGreaterThan(0.8);
    expect(Math.min(...left.map((corner) => corner.x))).toBeLessThan(-0.8);
  });

  it("holds Gigi the giraffe's head high up on a long neck, with patches on her neck and back", () => {
    const gigi = getFriendModel("giraffe");
    const shoulder = gigi.rig.armRight[1];
    const eyeY = gigi.rig.eyes[1];
    expect(gigi.height).toBeGreaterThan(3.2);
    expect(eyeY).toBeGreaterThan(shoulder + 1.4);
    const patches = painted(gigi.body, FRIENDS.giraffe.patch);
    const onNeck = patches.filter((corner) => corner.y > shoulder + 0.6 && corner.y < eyeY - 0.25);
    const onBack = patches.filter((corner) => corner.y < shoulder + 0.4);
    expect(onNeck.length).toBeGreaterThan(40);
    expect(onBack.length).toBeGreaterThan(80);
    // On both sides of her.
    expect(onBack.filter((corner) => corner.x < -0.2).length).toBeGreaterThan(20);
    expect(onBack.filter((corner) => corner.x > 0.2).length).toBeGreaterThan(20);
  });

  it("gives Hugo the hippo a wide muzzle, and a striped swim ring all the way round his tummy", () => {
    const hugo = getFriendModel("hippo");
    const c = FRIENDS.hippo;
    const muzzle = painted(hugo.body, c.muzzle).map((corner) => corner.x);
    const eyes = eyeSpots(hugo.eyes);
    const eyesApart = eyes[1].x - eyes[0].x;
    expect(Math.max(...muzzle) - Math.min(...muzzle)).toBeGreaterThan(eyesApart * 2.2);
    for (const color of [c.ring, c.ringLight]) {
      const ring = painted(hugo.body, color);
      expect(ring.length, color).toBeGreaterThan(50);
      expect(ring.some((corner) => corner.z > 0.5)).toBe(true);
      expect(ring.some((corner) => corner.z < -0.5)).toBe(true);
      expect(ring.some((corner) => corner.x > 0.5)).toBe(true);
      expect(ring.some((corner) => corner.x < -0.5)).toBe(true);
    }
  });

  it("gives Zara the zebra dark stripes and light ones by turns along her side", () => {
    const zara = getFriendModel("zebra");
    const [shoulderX, shoulderY, shoulderZ] = zara.rig.armRight;
    // Walk along her right side, just above her shoulder, from near her tail to the shoulder.
    const dark: boolean[] = [];
    for (let z = shoulderZ - 0.95; z <= shoulderZ - 0.05; z += 0.02) {
      const seen = seenFromTheRight(zara.body, z, shoulderY + 0.15);
      expect(seen, `at ${z.toFixed(2)}`).not.toBeNull();
      expect(seen!.x).toBeGreaterThan(shoulderX);
      dark.push(sameColor(seen!.color, FRIENDS.zebra.stripe));
    }
    const turns = dark.filter((each, i) => i > 0 && each !== dark[i - 1]).length;
    expect(turns).toBeGreaterThanOrEqual(6);
    // Her legs are striped too.
    const arm = painted(zara.arm, FRIENDS.zebra.stripe);
    expect(arm.length).toBeGreaterThan(30);
  });

  it("rings the eyes of Mika the meerkat with dark patches, and gives her tail a dark tip on the ground", () => {
    const mika = getFriendModel("meerkat");
    const c = FRIENDS.meerkat;
    const [eyeX, eyeY] = mika.rig.eyes;
    for (const eye of eyeSpots(mika.eyes)) {
      // Just beside each eye, the patch shows round it.
      const beside = seenFromTheFront(mika.body, eyeX + eye.x * 1.55, eyeY)!;
      expect(sameColor(beside.color, c.mask)).toBe(true);
      // Lower down, beside her snout, her face is light again.
      const cheek = seenFromTheFront(mika.body, eyeX + eye.x, eyeY - 0.17)!;
      expect(sameColor(cheek.color, c.mask)).toBe(false);
    }
    const tip = painted(mika.body, c.tailTip);
    expect(tip.length).toBeGreaterThan(10);
    for (const corner of tip) {
      expect(corner.z).toBeLessThan(-0.4);
      expect(corner.y).toBeLessThan(0.3);
    }
  });
});

describe("the friends of Jungle Falls", () => {
  it("shows Lulu the capybara's pale tummy from the front and from either side, all the way between her legs", () => {
    const lulu = inOnePiece(getFriendModel("capybara"));
    const c = FRIENDS.capybara;
    for (const x of [-0.12, 0, 0.12]) {
      for (const y of [0.36, 0.44, 0.52]) expect(sameColor(seenFromTheFront(lulu, x, y)!.color, c.belly), `from the front at ${x}, ${y}`).toBe(true);
    }
    for (const side of [-1, 1]) {
      for (const z of between(-0.44, 0.04, 8)) {
        expect(sameColor(fromTheSide(lulu, side, z, 0.38)!.color, c.belly), `side ${side}, at ${z.toFixed(2)}`).toBe(true);
        // Higher up she is caramel.
        expect(sameColor(fromTheSide(lulu, side, z, 0.62)!.color, c.belly), `side ${side}, higher up at ${z.toFixed(2)}`).toBe(false);
      }
    }
  });

  it("puts two yellow spots on each of Cleo the chameleon's sides, where her arms do not hide them", () => {
    const cleo = inOnePiece(getFriendModel("chameleon"));
    const shoulderY = getFriendModel("chameleon").rig.armRight[1];
    for (const side of [-1, 1]) {
      const yellow = between(-0.34, 0.3, 32).flatMap((z) => between(0.4, shoulderY + 0.14, 36).filter((y) => {
        const seen = fromTheSide(cleo, side, z, y);
        return seen !== null && sameColor(seen.color, FRIENDS.chameleon.spot);
      }));
      expect(yellow.filter((y) => y < shoulderY - 0.08).length, `the lower one, side ${side}`).toBeGreaterThan(8);
      expect(yellow.filter((y) => y > shoulderY - 0.08).length, `the upper one, side ${side}`).toBeGreaterThan(8);
    }
  });

  it("joins Toby the toucan's short legs to his body, and draws a whole blue ring round each of his eyes", () => {
    const toby = getFriendModel("toucan");
    const c = FRIENDS.toucan;
    const feet = painted(toby.body, c.feet).filter((corner) => corner.x > 0).map((corner) => corner.x);
    const legX = (Math.min(...feet) + Math.max(...feet)) / 2;
    for (const side of [-1, 1]) {
      for (const y of between(0.05, 0.4, 70)) {
        const seen = seenFromTheFront(toby.body, side * legX, y);
        // Through a gap one would see his tail, or nothing at all.
        expect(seen !== null && seen.z > 0, `side ${side}, at ${y.toFixed(3)}`).toBe(true);
      }
    }
    const [eyeX, eyeY] = toby.rig.eyes;
    for (const eye of eyeSpots(toby.eyes)) {
      const round = between(0, Math.PI * 2, 24).slice(1);
      const blue = round.filter((turn) => sameColor(seenFromTheFront(toby.body, eyeX + eye.x + Math.cos(turn) * 0.068, eyeY + Math.sin(turn) * 0.076)!.color, c.eyeRing));
      expect(blue).toHaveLength(round.length);
    }
  });

  it("leaves Fern the frog a chin under her wide smile, and lays the smile on her face", () => {
    const { body } = getFriendModel("frog");
    const c = FRIENDS.frog;
    const nostrils = Math.min(...between(1, 1.14, 28).filter((y) => sameColor(seenFromTheFront(body, 0.06, y)!.color, c.nostril)));
    const smile = painted(body, c.mouth).filter((corner) => corner.y < nostrils - 0.02);
    const low = Math.min(...smile.map((corner) => corner.y));
    expect(Math.max(...smile.map((corner) => corner.x))).toBeGreaterThan(0.22);
    const chin = seenFromTheFront(body, 0, low - 0.02)!;
    expect(sameColor(chin.color, c.belly)).toBe(false);
    expect(sameColor(chin.color, c.mouth)).toBe(false);
    // Nothing of it stands out in front of her face like a stick: without it, her skin is right behind every bit of it.
    const face = body.toNonIndexed();
    const kept: number[] = [];
    for (let i = 0; i < face.attributes.position.count; i += 3) {
      if (!sameColor(new THREE.Color().fromBufferAttribute(face.attributes.color, i), c.mouth)) kept.push(i, i + 1, i + 2);
    }
    face.setIndex(kept);
    for (const corner of smile) expect(corner.z - seenFromTheFront(face, corner.x, corner.y)!.z).toBeLessThan(0.045);
  });
});

describe("the friends of Stardust Moon", () => {
  /** How many corners of a colour lie on each side of the model. */
  const sides = (corners: THREE.Vector3[]) => ({
    left: corners.filter((corner) => corner.x < 0).length,
    right: corners.filter((corner) => corner.x > 0).length,
  });

  it("gives Mimi the mouse two big round ears, pink inside, and a long tail that shows from the front", () => {
    const mimi = getFriendModel("mouse");
    const c = FRIENDS.mouse;
    const [eyeX, eyeY] = mimi.rig.eyes;
    const pink = painted(mimi.body, c.earInside);
    const { left, right } = sides(pink);
    expect(right).toBeGreaterThan(20);
    expect(left).toBe(right);
    // Above her eyes, and wide: each ear reaches well out beyond her cheeks.
    for (const corner of pink) expect(corner.y).toBeGreaterThan(eyeY);
    const reach = Math.max(...pink.map((corner) => corner.x));
    expect(reach).toBeGreaterThan(0.5);
    // Looking at her from the front, the pink is what shows in the middle of each ear.
    const ys = pink.map((corner) => corner.y);
    const earY = (Math.min(...ys) + Math.max(...ys)) / 2;
    const xs = pink.filter((corner) => corner.x > 0).map((corner) => corner.x);
    const earX = (Math.min(...xs) + Math.max(...xs)) / 2;
    for (const side of [-1, 1]) {
      const seen = seenFromTheFront(mimi.body, eyeX + side * earX, earY);
      expect(seen, "there is an ear there").not.toBeNull();
      expect(sameColor(seen!.color, c.earInside)).toBe(true);
    }
    // Her tail curls out to one side, further than her arm hangs.
    const tail = painted(mimi.body, c.tail);
    expect(tail.length).toBeGreaterThan(30);
    expect(Math.max(...tail.map((corner) => Math.abs(corner.x)))).toBeGreaterThan(mimi.rig.armRight[0] + 0.2);
  });

  it("gives Luna the cat two pointed ears, a crescent moon on her forehead and a pale tip to her tail", () => {
    const luna = getFriendModel("cat");
    const c = FRIENDS.cat;
    const [eyeX, eyeY] = luna.rig.eyes;
    // The highest points of her are the tips of her ears, one on each side of her head.
    const top = bounds(luna.body).max.y;
    const positions = luna.body.attributes.position;
    const tips: THREE.Vector3[] = [];
    for (let i = 0; i < positions.count; i++) {
      if (positions.getY(i) > top - 0.06) tips.push(new THREE.Vector3().fromBufferAttribute(positions, i));
    }
    for (const tip of tips) expect(Math.abs(tip.x)).toBeGreaterThan(0.12);
    expect(sides(tips).left).toBeGreaterThan(0);
    expect(sides(tips).right).toBeGreaterThan(0);
    // The moon mark is above and between her eyes, and it is what shows there from the front.
    const mark = painted(luna.body, c.moon);
    expect(mark.length).toBeGreaterThan(10);
    for (const corner of mark) {
      expect(corner.y).toBeGreaterThan(eyeY + 0.05);
      expect(Math.abs(corner.x)).toBeLessThan(0.16);
    }
    // Seen from the front it is a crescent: part of the square round it is moon, and part of it is not.
    const ys = mark.map((corner) => corner.y);
    const xs = mark.map((corner) => corner.x);
    let moon = 0;
    let fur = 0;
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 5; j++) {
        const x = Math.min(...xs) + ((Math.max(...xs) - Math.min(...xs)) * (i + 0.5)) / 5;
        const y = Math.min(...ys) + ((Math.max(...ys) - Math.min(...ys)) * (j + 0.5)) / 5;
        if (sameColor(seenFromTheFront(luna.body, eyeX + x, y)!.color, c.moon)) moon++;
        else fur++;
      }
    }
    expect(moon).toBeGreaterThanOrEqual(5);
    expect(fur).toBeGreaterThanOrEqual(5);
    // Her tail curls up beside her, and ends in a pale tip.
    const tip = painted(luna.body, c.tailTip);
    expect(tip.length).toBeGreaterThan(10);
    expect(Math.max(...tip.map((corner) => Math.abs(corner.x)))).toBeGreaterThan(luna.rig.armRight[0] + 0.15);
  });

  it("hangs Cosmo the dog's floppy ears down beside his face, and puts a patch round one eye only", () => {
    const cosmo = getFriendModel("dog");
    const c = FRIENDS.dog;
    const [eyeX, eyeY] = cosmo.rig.eyes;
    const ears = painted(cosmo.body, c.ear);
    const { left, right } = sides(ears);
    expect(right).toBeGreaterThan(30);
    expect(left).toBe(right);
    // They hang: more of each ear is below his eyes than above them, and they end well below.
    expect(ears.filter((corner) => corner.y < eyeY).length).toBeGreaterThan(ears.length * 0.55);
    expect(Math.min(...ears.map((corner) => corner.y))).toBeLessThan(eyeY - 0.3);
    // Just outside one eye the patch shows; outside the other, his light fur does.
    const patched = eyeSpots(cosmo.eyes).map((eye) => sameColor(seenFromTheFront(cosmo.body, eyeX + eye.x * 1.45, eyeY)!.color, c.patch));
    expect(patched.filter(Boolean)).toHaveLength(1);
  });

  it("gives Nova the cow dark patches on a white coat, two little horns, a wide pink muzzle and a bell", () => {
    const nova = getFriendModel("cow");
    const c = FRIENDS.cow;
    const [, eyeY] = nova.rig.eyes;
    const patches = painted(nova.body, c.patch);
    expect(patches.length).toBeGreaterThan(60);
    // On her body and on her head, and on both sides of her.
    expect(patches.some((corner) => corner.y < nova.rig.armRight[1])).toBe(true);
    expect(patches.some((corner) => corner.y > eyeY)).toBe(true);
    expect(sides(patches).left).toBeGreaterThan(15);
    expect(sides(patches).right).toBeGreaterThan(15);
    const horns = painted(nova.body, c.horn);
    expect(sides(horns).right).toBeGreaterThan(5);
    expect(sides(horns).left).toBe(sides(horns).right);
    for (const corner of horns) expect(corner.y).toBeGreaterThan(eyeY + 0.15);
    const muzzle = painted(nova.body, c.muzzle).map((corner) => corner.x);
    const eyes = eyeSpots(nova.eyes);
    expect(Math.max(...muzzle) - Math.min(...muzzle)).toBeGreaterThan((eyes[1].x - eyes[0].x) * 1.2);
    // The bell hangs under her chin, in front of her chest.
    const bell = painted(nova.body, c.bell);
    expect(bell.length).toBeGreaterThan(10);
    for (const corner of bell) {
      expect(corner.y).toBeLessThan(eyeY - 0.3);
      expect(corner.z).toBeGreaterThan(0.2);
    }
  });

  it("wraps Dusty the sheep in wool all the way round, with his bare face looking out of it", () => {
    const dusty = getFriendModel("sheep");
    const c = FRIENDS.sheep;
    const [eyeX, eyeY] = dusty.rig.eyes;
    const wool = [...painted(dusty.body, c.wool), ...painted(dusty.body, c.woolShade)];
    expect(wool.length).toBeGreaterThan(300);
    const onBody = wool.filter((corner) => corner.y < dusty.rig.armRight[1] + 0.1);
    expect(onBody.some((corner) => corner.z > 0.3)).toBe(true);
    expect(onBody.some((corner) => corner.z < -0.3)).toBe(true);
    expect(onBody.some((corner) => corner.x > 0.3)).toBe(true);
    expect(onBody.some((corner) => corner.x < -0.3)).toBe(true);
    // A woolly mop on top of his head, too.
    expect(wool.some((corner) => corner.y > eyeY + 0.25)).toBe(true);
    // Behind each eye, and between them, is his face and not his wool.
    const spots = eyeSpots(dusty.eyes);
    for (const x of [spots[0].x, 0, spots[1].x]) {
      const seen = seenFromTheFront(dusty.body, eyeX + x, eyeY)!;
      expect(sameColor(seen.color, c.face), `at ${x.toFixed(2)}`).toBe(true);
    }
  });

  it("sets Luna's ears into her head without a corner of them standing out at the side", () => {
    const { body } = getFriendModel("cat");
    const tip = Math.max(...corners(body).map((corner) => corner.y));
    for (const side of [-1, 1]) {
      // From the widest part of her head up to the tip of an ear, her outline never goes out again.
      let last = Infinity;
      for (const y of between(1.32, tip - 0.02, 100)) {
        const out = between(0.6, 0.2, 200).find((x) => seenFromTheFront(body, side * x, y) !== null)!;
        expect(out, `side ${side}, at ${y.toFixed(2)}`).toBeLessThan(last + 0.004);
        last = Math.min(last, out);
      }
    }
  });

  it("shows both of Cosmo's eyes whole, the one on his brown patch as well as the other", () => {
    const dog = getFriendModel("dog");
    const cosmo = inOnePiece(dog);
    const [eyeX, eyeY] = dog.rig.eyes;
    /** How much of an eye is seen from the front, dark and shine together. */
    const seen = eyeSpots(dog.eyes).map((eye) => {
      const spots = between(-0.07, 0.07, 24).flatMap((dx) => between(-0.08, 0.08, 24).map((dy) => seenFromTheFront(cosmo, eyeX + eye.x + dx, eyeY + dy)!.color));
      return spots.filter((color) => sameColor(color, MILO.eye) || sameColor(color, "#ffffff")).length;
    });
    expect(Math.min(...seen) / Math.max(...seen)).toBeGreaterThan(0.93);
  });

  it("ties Dusty's red bow in front of his wool, with both of its loops whole", () => {
    const { body } = getFriendModel("sheep");
    const c = FRIENDS.sheep;
    const tie = [...painted(body, c.tie), ...painted(body, c.tieKnot)];
    const box = new THREE.Box3().setFromPoints(tie);
    const [across, y] = [box.max.x, (box.min.y + box.max.y) / 2];
    expect(across).toBeGreaterThan(0.15);
    for (const x of between(-across + 0.015, across - 0.015, 24)) {
      const seen = seenFromTheFront(body, x, y + Math.abs(x) * 0.1)!;
      expect(sameColor(seen.color, c.tie) || sameColor(seen.color, c.tieKnot), `at ${x.toFixed(2)}`).toBe(true);
    }
  });
});

describe("the friends of Sparkle Reef", () => {
  /** How many corners of a colour lie on each side of the model. */
  const sides = (corners: THREE.Vector3[]) => ({
    left: corners.filter((corner) => corner.x < 0).length,
    right: corners.filter((corner) => corner.x > 0).length,
  });
  /** How far forward the front of a friend's eyes is. */
  const eyeFront = (species: Species) => {
    const model = getFriendModel(species);
    return model.rig.eyes[2] + Math.max(...eyeSpots(model.eyes).map((eye) => eye.front));
  };
  const FLOATERS: Species[] = ["seahorse", "otter", "dolphin", "pufferfish"];

  it("floats the seahorse, the otter, the dolphin and the pufferfish a little above the sand, bobbing, with nothing under them", () => {
    for (const species of FLOATERS) {
      const model = getFriendModel(species);
      expect(model.base, species).toBeNull();
      // High enough to see water under them, low enough to stand face to face with Milo.
      expect(model.lift, species).toBeGreaterThanOrEqual(0.2);
      expect(model.lift, species).toBeLessThanOrEqual(0.6);
      expect(model.hover ?? 0, species).toBeGreaterThan(0.02);
      expect(model.hover ?? 0, species).toBeLessThan(model.lift);
    }
  });

  it("leaves every other friend standing still on the ground, or on its perch", () => {
    for (const species of SPECIES.filter((each) => !FLOATERS.includes(each))) {
      const model = getFriendModel(species);
      expect(model.hover ?? 0, species).toBe(0);
      // Skye stands in the nest the mountain draws for her: see the friends of Breezy Peaks.
      if (model.base === null && species !== "eagle") expect(model.lift, species).toBe(0);
    }
  });

  it("curls Simon the seahorse's tail forward under him, and gives him a long snout, a crest and a fin on his back", () => {
    const simon = getFriendModel("seahorse");
    const c = FRIENDS.seahorse;
    const eyeY = simon.rig.eyes[1];
    // His snout reaches out well in front of his eyes, in the middle of his face.
    const snout = painted(simon.body, c.snout);
    expect(snout.length).toBeGreaterThan(20);
    expect(Math.max(...snout.map((corner) => corner.z))).toBeGreaterThan(eyeFront("seahorse") + 0.2);
    for (const corner of snout) {
      expect(Math.abs(corner.x)).toBeLessThan(0.14);
      expect(corner.y).toBeLessThan(eyeY + 0.06);
    }
    // A crest stands on top of his head.
    const crest = painted(simon.body, c.crest);
    expect(crest.length).toBeGreaterThan(10);
    expect(Math.max(...crest.map((corner) => corner.y))).toBeGreaterThan(eyeY + 0.3);
    // The little fin on his back.
    const fin = painted(simon.body, c.fin);
    expect(fin.length).toBeGreaterThan(8);
    for (const corner of fin) expect(corner.z).toBeLessThan(-0.15);
    // His tail is the lowest part of him, and it curls forward and up again, straight under him.
    const tail = painted(simon.body, c.tail);
    expect(tail.length).toBeGreaterThan(40);
    expect(Math.min(...tail.map((corner) => corner.y))).toBeLessThan(0.05);
    expect(Math.max(...tail.map((corner) => corner.z))).toBeGreaterThan(0.2);
    for (const corner of tail) expect(Math.abs(corner.x)).toBeLessThan(0.16);
    expect(tail.some((corner) => corner.z > 0.1 && corner.y > 0.25)).toBe(true);
  });

  it("puts a striped swim ring round Otis the otter's middle, and gives him a pale face, round ears and a thick tail", () => {
    const otis = getFriendModel("otter");
    const c = FRIENDS.otter;
    const [eyeX, eyeY] = otis.rig.eyes;
    const plain = painted(otis.body, c.ring);
    const stripes = painted(otis.body, c.ringStripe);
    expect(plain.length).toBeGreaterThan(40);
    expect(stripes.length).toBeGreaterThan(40);
    // The ring goes all the way round him, wider than he is, below his shoulders.
    const ring = [...plain, ...stripes];
    for (const corner of ring) {
      expect(corner.y).toBeLessThan(otis.rig.armRight[1]);
      expect(corner.y).toBeGreaterThan(0.15);
    }
    expect(ring.some((corner) => corner.x > 0.42)).toBe(true);
    expect(ring.some((corner) => corner.x < -0.42)).toBe(true);
    expect(ring.some((corner) => corner.z > 0.42)).toBe(true);
    expect(ring.some((corner) => corner.z < -0.42)).toBe(true);
    // The stripes take turns with the plain parts: both show from the front and from behind.
    expect(stripes.some((corner) => corner.z > 0.3)).toBe(true);
    expect(stripes.some((corner) => corner.z < -0.3)).toBe(true);
    // Between and below his eyes, his face is pale.
    const muzzle = seenFromTheFront(otis.body, eyeX, eyeY - 0.06)!;
    expect(sameColor(muzzle.color, c.face) || sameColor(muzzle.color, c.nose)).toBe(true);
    // Two small round ears, high on his head.
    const ears = painted(otis.body, c.ear);
    expect(sides(ears).right).toBeGreaterThan(5);
    expect(sides(ears).left).toBe(sides(ears).right);
    for (const corner of ears) expect(corner.y).toBeGreaterThan(eyeY + 0.1);
    // His pale tummy shows above the ring, and comes out under it again.
    for (const y of [0.85, 0.7, 0.32, 0.29]) expect(sameColor(seenFromTheFront(otis.body, 0, y)!.color, c.belly), `at ${y}`).toBe(true);
    // His tail is thick, and trails behind him below the ring.
    const tail = painted(otis.body, c.tail);
    expect(tail.length).toBeGreaterThan(30);
    expect(Math.min(...tail.map((corner) => corner.z))).toBeLessThan(-0.5);
  });

  it("spreads six of Opal the octopus's arms over the sand all round her, and leaves two to wave with", () => {
    const opal = getFriendModel("octopus");
    const positions = opal.body.attributes.position;
    // Where her arms reach furthest over the sand, and in which direction each one points.
    const angles: number[] = [];
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const z = positions.getZ(i);
      if (positions.getY(i) < 0.3 && Math.hypot(x, z) > 0.72) angles.push(Math.atan2(x, z));
    }
    angles.sort((a, b) => a - b);
    expect(angles.length).toBeGreaterThan(30);
    // Six arms: six bunches of directions with a clear gap between each and the next, all the way round.
    let bunches = 0;
    for (let i = 0; i < angles.length; i++) {
      const next = i + 1 < angles.length ? angles[i + 1] : angles[0] + Math.PI * 2;
      if (next - angles[i] > 0.3) bunches++;
    }
    expect(bunches).toBe(6);
    // As many on her left as on her right.
    expect(angles.filter((angle) => angle < 0).length).toBe(angles.filter((angle) => angle > 0).length);
    // The other two hang from her shoulders, long enough to wave.
    expect(bounds(opal.arm).min.y).toBeLessThan(-0.4);
  });

  it("gives Opal a tall round head, pale suckers under the curled tips of her arms and a starfish clip", () => {
    const opal = getFriendModel("octopus");
    const c = FRIENDS.octopus;
    const eyeY = opal.rig.eyes[1];
    // Her eyes are low on a big head: there is a lot of head above them.
    expect(opal.height - eyeY).toBeGreaterThan(0.45);
    expect(opal.lift).toBe(0);
    const suckers = [...painted(opal.body, c.sucker), ...painted(opal.arm, c.sucker)];
    expect(suckers.length).toBeGreaterThan(30);
    expect(sides(painted(opal.body, c.sucker)).left).toBe(sides(painted(opal.body, c.sucker)).right);
    // The clip sits on one side of her head, above her eyes.
    const clip = painted(opal.body, c.clip);
    expect(clip.length).toBeGreaterThan(10);
    for (const corner of clip) {
      expect(corner.y).toBeGreaterThan(eyeY + 0.15);
      expect(corner.x).toBeGreaterThan(0.05);
    }
  });

  it("gives Della the dolphin a beak, a fin on her back, tail flukes under her and a whistle round her neck", () => {
    const della = getFriendModel("dolphin");
    const c = FRIENDS.dolphin;
    const [eyeX, eyeY] = della.rig.eyes;
    // Her beak sticks out in front, below her eyes.
    const beak = seenFromTheFront(della.body, eyeX, eyeY - 0.16)!;
    expect(beak.z).toBeGreaterThan(eyeFront("dolphin") + 0.2);
    // Her belly is pale, all the way down her front.
    for (const y of [0.45, 0.6, 0.75]) {
      const seen = seenFromTheFront(della.body, 0, y)!;
      expect(sameColor(seen.color, c.belly), `at ${y}`).toBe(true);
    }
    // The fin on her back, half way up.
    const fin = painted(della.body, c.fin);
    expect(fin.length).toBeGreaterThan(8);
    expect(Math.min(...fin.map((corner) => corner.z))).toBeLessThan(-0.45);
    for (const corner of fin) {
      expect(corner.y).toBeGreaterThan(0.35);
      expect(corner.y).toBeLessThan(eyeY);
    }
    // Two flukes at the end of her tail, one to each side, the lowest part of her.
    const flukes = painted(della.body, c.fluke);
    expect(sides(flukes).right).toBeGreaterThan(10);
    expect(sides(flukes).left).toBe(sides(flukes).right);
    expect(Math.max(...flukes.map((corner) => Math.abs(corner.x)))).toBeGreaterThan(0.3);
    for (const corner of flukes) expect(corner.y).toBeLessThan(0.3);
    // The whistle hangs on her chest.
    const whistle = painted(della.body, c.whistle);
    expect(whistle.length).toBeGreaterThan(10);
    for (const corner of whistle) {
      expect(corner.y).toBeLessThan(eyeY - 0.25);
      expect(corner.z).toBeGreaterThan(0.2);
    }
  });

  it("makes Polly the pufferfish as round as a ball, with soft little spikes all round her, and none in her face", () => {
    const polly = getFriendModel("pufferfish");
    const c = FRIENDS.pufferfish;
    const [eyeX, eyeY] = polly.rig.eyes;
    const box = bounds(polly.body);
    // About as wide as she is tall.
    expect(Math.abs(box.max.x - box.min.x - (box.max.y - box.min.y))).toBeLessThan(0.25);
    const spikes = painted(polly.body, c.spike);
    expect(spikes.length).toBeGreaterThan(60);
    expect(spikes.some((corner) => corner.y > eyeY + 0.2)).toBe(true);
    expect(spikes.some((corner) => corner.y < 0.25)).toBe(true);
    expect(spikes.some((corner) => corner.x > 0.4)).toBe(true);
    expect(spikes.some((corner) => corner.x < -0.4)).toBe(true);
    expect(spikes.some((corner) => corner.z < -0.4)).toBe(true);
    expect(sides(spikes).left).toBe(sides(spikes).right);
    // Looking her in the eye, between her eyes or at her mouth, there is face and no spike.
    const spots = eyeSpots(polly.eyes);
    for (const [x, y] of [
      [spots[0].x, eyeY],
      [spots[1].x, eyeY],
      [0, eyeY],
      [0, eyeY - 0.14],
      [0, eyeY - 0.26],
      [spots[0].x, eyeY - 0.14],
      [spots[1].x, eyeY - 0.14],
    ]) {
      const seen = seenFromTheFront(polly.body, eyeX + x, y)!;
      expect(sameColor(seen.color, c.spike), `at ${x.toFixed(2)}, ${y.toFixed(2)}`).toBe(false);
    }
    // A tail fin behind her.
    const fins = painted(polly.body, c.fin);
    expect(Math.min(...fins.map((corner) => corner.z))).toBeLessThan(box.min.z + 0.12);
    expect(fins.filter((corner) => corner.z < -0.45).length).toBeGreaterThan(8);
  });

  it("gives the friends of the reef colours that show in blue water: none of them is blue or green all over", () => {
    // Della is a blue dolphin, so it is her pale belly and her red ribbon that pick her out.
    const warm = (hex: string) => {
      const color = new THREE.Color(hex);
      return color.r > color.b;
    };
    expect(warm(FRIENDS.seahorse.body)).toBe(true);
    expect(warm(FRIENDS.otter.fur)).toBe(true);
    expect(warm(FRIENDS.octopus.skin)).toBe(true);
    expect(warm(FRIENDS.pufferfish.body)).toBe(true);
    expect(warm(FRIENDS.dolphin.ribbon)).toBe(true);
    expect(warm(FRIENDS.seafoal.body)).toBe(true);
  });
});

describe("the friends of Breezy Peaks", () => {
  /** How many corners of a colour lie on each side of the model. */
  const sides = (corners: THREE.Vector3[]) => ({
    left: corners.filter((corner) => corner.x < 0).length,
    right: corners.filter((corner) => corner.x > 0).length,
  });
  /** Every corner of a model lower than `y`. */
  const cornersBelow = (geometry: THREE.BufferGeometry, y: number) => {
    const positions = geometry.attributes.position;
    const found: THREE.Vector3[] = [];
    for (let i = 0; i < positions.count; i++) if (positions.getY(i) < y) found.push(new THREE.Vector3().fromBufferAttribute(positions, i));
    return found;
  };
  /** Light enough to be white fur or feathers, whatever shading is painted on it. */
  const whitish = (color: THREE.Color) => Math.min(color.r, color.g, color.b) > 0.82;
  /** The colours seen one after another, walking along the right side of a model at one height. */
  const alongRightSide = (geometry: THREE.BufferGeometry, from: number, to: number, y: number) => {
    const seen: THREE.Color[] = [];
    for (let z = from; z <= to; z += 0.02) {
      const hit = seenFromTheRight(geometry, z, y);
      if (hit) seen.push(hit.color);
    }
    return seen;
  };

  it("gives Ruby the red panda white brows over her eyes, a white muzzle, and dark arms and feet", () => {
    const ruby = getFriendModel("redpanda");
    const c = FRIENDS.redpanda;
    const [eyeX, eyeY] = ruby.rig.eyes;
    const spots = eyeSpots(ruby.eyes);
    // A white brow over each eye, and her red fur between them.
    for (const eye of spots) {
      const brow = seenFromTheFront(ruby.body, eyeX + eye.x, eyeY + 0.11);
      expect(brow, "there is a brow there").not.toBeNull();
      expect(sameColor(brow!.color, c.face)).toBe(true);
    }
    expect(sameColor(seenFromTheFront(ruby.body, eyeX, eyeY + 0.11)!.color, c.face)).toBe(false);
    // Under her eyes, beside her nose, her white muzzle.
    for (const eye of spots) {
      const muzzle = seenFromTheFront(ruby.body, eyeX + eye.x * 0.6, eyeY - 0.17)!;
      expect(sameColor(muzzle.color, c.face)).toBe(true);
    }
    // Out on her white cheeks there is pink blush, a round spot and not only a sliver of it.
    for (const side of [-1, 1]) {
      let [wide, high] = [0, 0];
      for (let i = 0; i < 40; i++) {
        if (sameColor(seenFromTheFront(ruby.body, eyeX + side * (0.22 + i * 0.005), eyeY - 0.18)!.color, c.cheek)) wide++;
        if (sameColor(seenFromTheFront(ruby.body, eyeX + side * 0.33, eyeY - 0.28 + i * 0.005)!.color, c.cheek)) high++;
      }
      expect(wide, `blush across the cheek on the side of ${side}`).toBeGreaterThan(12);
      expect(high, `blush up the cheek on the side of ${side}`).toBeGreaterThan(8);
    }
    // Dark feet: everything of her that touches the ground is dark brown, on both sides of her.
    const ground = cornersBelow(ruby.body, 0.05);
    const feet = painted(ruby.body, c.leg).filter((corner) => corner.y < 0.05);
    expect(sides(feet).left).toBeGreaterThan(10);
    expect(sides(feet).right).toBe(sides(feet).left);
    expect(feet.length).toBe(ground.length);
    // Her arms are dark right down to the paw.
    const dark = painted(ruby.arm, c.leg);
    expect(dark.length).toBeGreaterThan(30);
    expect(Math.min(...dark.map((corner) => corner.y))).toBeLessThan(bounds(ruby.arm).min.y + 0.01);
    // A green kerchief round her neck, knotted at the front.
    const kerchief = painted(ruby.body, c.kerchief);
    const shoulderY = ruby.rig.armRight[1];
    for (const corner of kerchief) {
      expect(corner.y).toBeGreaterThan(shoulderY - 0.35);
      expect(corner.y).toBeLessThan(eyeY - 0.15);
    }
    expect(kerchief.some((corner) => corner.z < -0.15)).toBe(true);
    const knot = painted(ruby.body, c.kerchiefDark);
    expect(knot.length).toBeGreaterThan(5);
    for (const corner of knot) expect(corner.z).toBeGreaterThan(0.25);
  });

  it("curls Ruby's big tail up beside her, with pale rings round it that show from the side", () => {
    const ruby = getFriendModel("redpanda");
    const c = FRIENDS.redpanda;
    const rings = painted(ruby.body, c.tailRing);
    expect(rings.length).toBeGreaterThan(60);
    // Out beyond her arm, where it shows from the front.
    expect(Math.max(...rings.map((corner) => Math.abs(corner.x)))).toBeGreaterThan(ruby.rig.armRight[0] + 0.2);
    // From her right side, walking up the tail, pale rings and red fur take turns.
    const depth = rings.reduce((sum, corner) => sum + corner.z, 0) / rings.length;
    const low = Math.min(...rings.map((corner) => corner.y));
    const high = Math.max(...rings.map((corner) => corner.y));
    const seen: boolean[] = [];
    for (let y = low; y <= high; y += 0.02) {
      const hit = seenFromTheRight(ruby.body, depth, y);
      if (hit) seen.push(sameColor(hit.color, c.tailRing));
    }
    const bands = seen.filter((ring, i) => ring && (i === 0 || !seen[i - 1])).length;
    expect(bands).toBeGreaterThanOrEqual(3);
  });

  it("covers Yuki the snow leopard in dark spots: on her body, front and back, on her head, her arms and her long tail", () => {
    const yuki = getFriendModel("snowleopard");
    const c = FRIENDS.snowleopard;
    const [, eyeY] = yuki.rig.eyes;
    const [shoulderX, shoulderY] = yuki.rig.armRight;
    const spots = painted(yuki.body, c.spot);
    const onBody = spots.filter((corner) => corner.y < shoulderY && Math.abs(corner.x) < shoulderX + 0.05);
    expect(sides(onBody).left).toBeGreaterThan(20);
    expect(sides(onBody).right).toBeGreaterThan(20);
    expect(onBody.some((corner) => corner.z > 0.25)).toBe(true);
    expect(onBody.some((corner) => corner.z < -0.25)).toBe(true);
    expect(spots.filter((corner) => corner.y > eyeY + 0.05).length).toBeGreaterThan(10);
    expect(painted(yuki.arm, c.spot).length).toBeGreaterThan(5);
    // Her tail curls up beside her, out beyond her arm, spotted all the way.
    expect(spots.filter((corner) => Math.abs(corner.x) > shoulderX + 0.2).length).toBeGreaterThan(20);
  });

  it("gives Yuki a pale tummy, one clean patch down her front, with fur at her sides", () => {
    const yuki = getFriendModel("snowleopard");
    const c = FRIENDS.snowleopard;
    // Seen from the front, the middle of her tummy is pale all over: not pale in one place and furry in the next.
    const tummy: [number, number][] = [
      [-0.14, 0.3],
      [-0.14, 0.45],
      [-0.14, 0.6],
      [0, 0.3],
      [0, 0.45],
      [0, 0.6],
      [0.07, 0.3],
      [0.07, 0.45],
      [0.14, 0.3],
      [0.14, 0.45],
    ];
    for (const [x, y] of tummy) {
      const hit = seenFromTheFront(yuki.body, x, y);
      expect(hit !== null && sameColor(hit.color, c.belly), `pale at (${x}, ${y})`).toBe(true);
    }
    // Round at her sides, she is furry again.
    for (const side of [-1, 1]) {
      const hit = seenFromTheFront(yuki.body, side * 0.37, 0.5)!;
      expect(sameColor(hit.color, c.belly)).toBe(false);
    }
  });

  it("pushes Yuki's yellow goggles up on her forehead, with a strap round her head, and wraps a blue scarf round her neck", () => {
    const yuki = getFriendModel("snowleopard");
    const c = FRIENDS.snowleopard;
    const [eyeX, eyeY] = yuki.rig.eyes;
    const shoulderY = yuki.rig.armRight[1];
    const goggles = painted(yuki.body, c.goggles);
    expect(sides(goggles).right).toBeGreaterThan(20);
    expect(sides(goggles).left).toBe(sides(goggles).right);
    for (const corner of goggles) expect(corner.y).toBeGreaterThan(eyeY + 0.08);
    // Looking at her, a lens is what shows over each eye.
    const lensY = goggles.reduce((sum, corner) => sum + corner.y, 0) / goggles.length;
    for (const eye of eyeSpots(yuki.eyes)) {
      const lens = seenFromTheFront(yuki.body, eyeX + eye.x, lensY)!;
      expect(sameColor(lens.color, c.goggles)).toBe(true);
    }
    // The strap goes all the way round the back of her head, and lies close to it: from the side it is no brim of a hat.
    const strap = painted(yuki.body, c.strap);
    raycaster.set(new THREE.Vector3(0, strap.reduce((sum, corner) => sum + corner.y, 0) / strap.length, -10), new THREE.Vector3(0, 0, 1));
    const behind = raycaster.intersectObject(new THREE.Mesh(yuki.body, material)).map((hit) => ({ z: hit.point.z, color: new THREE.Color().fromBufferAttribute(yuki.body.attributes.color, hit.face!.a) }));
    expect(sameColor(behind[0].color, c.strap)).toBe(true);
    expect(behind.find((hit) => !sameColor(hit.color, c.strap))!.z - behind[0].z).toBeLessThan(0.045);
    expect(strap.length).toBeGreaterThan(30);
    const lensFront = Math.max(...goggles.map((corner) => corner.z));
    expect(Math.min(...strap.map((corner) => corner.z))).toBeLessThan(lensFront - 0.6);
    // The scarf wraps round her neck, under her chin, and one end hangs down her front.
    const scarf = [...painted(yuki.body, c.scarf), ...painted(yuki.body, c.scarfDark)];
    for (const corner of scarf) expect(corner.y).toBeLessThan(eyeY - 0.15);
    const neck = scarf.filter((corner) => corner.y > shoulderY - 0.05);
    expect(neck.some((corner) => corner.z > 0.25)).toBe(true);
    expect(neck.some((corner) => corner.z < -0.2)).toBe(true);
    expect(sides(neck).left).toBeGreaterThan(20);
    expect(sides(neck).right).toBeGreaterThan(20);
    const end = scarf.filter((corner) => corner.y < shoulderY - 0.25);
    expect(end.length).toBeGreaterThan(10);
    for (const corner of end) expect(corner.z).toBeGreaterThan(0.2);
  });

  it("gives Skye the eagle a white head on a brown body, and a yellow beak that hooks down at the tip", () => {
    const skye = getFriendModel("eagle");
    const c = FRIENDS.eagle;
    const [eyeX, eyeY, eyeZ] = skye.rig.eyes;
    const shoulderY = skye.rig.armRight[1];
    const spots = eyeSpots(skye.eyes);
    // White feathers over her eyes; brown feathers on her chest, under her head.
    for (const eye of spots) {
      const brow = seenFromTheFront(skye.body, eyeX + eye.x, eyeY + 0.1);
      expect(brow, "there is a head there").not.toBeNull();
      expect(whitish(brow!.color)).toBe(true);
    }
    for (const x of [-0.15, 0.15]) {
      const chest = seenFromTheFront(skye.body, eyeX + x, shoulderY - 0.3);
      expect(chest, "there is a chest there").not.toBeNull();
      expect(chest!.color.g, `at ${x}`).toBeLessThan(0.5);
    }
    // The beak sticks out in front of her face, and its tip hooks down below the rest of it. (Her feet are yellow too.)
    const beak = painted(skye.body, c.beak).filter((corner) => corner.y > shoulderY);
    const tip = painted(skye.body, c.beakTip);
    expect(beak.length).toBeGreaterThan(20);
    expect(tip.length).toBeGreaterThan(10);
    const eyeFront = eyeZ + Math.max(...spots.map((eye) => eye.front));
    expect(Math.max(...[...beak, ...tip].map((corner) => corner.z))).toBeGreaterThan(eyeFront + 0.12);
    expect(Math.min(...tip.map((corner) => corner.y))).toBeLessThan(Math.min(...beak.map((corner) => corner.y)));
    for (const corner of [...beak, ...tip]) expect(corner.y).toBeLessThan(eyeY);
  });

  it("stands Skye on the soft floor of her nest, which the mountain draws under her", () => {
    const skye = getFriendModel("eagle");
    expect(skye.base).toBeNull();
    const nest = buildNest();
    // Set down where she stands, the soles of her feet rest on the floor of the nest: not sunk into it, and not floating over it.
    const soles = painted(skye.body, FRIENDS.eagle.feet).filter((corner) => corner.y < 0.02);
    expect(soles.length).toBeGreaterThan(10);
    for (const sole of soles) {
      const floor = topAt(nest, sole.x, sole.z);
      expect(floor, "there is nest under her foot").not.toBeNull();
      expect(Math.abs(skye.lift + sole.y - floor!)).toBeLessThan(0.03);
    }
  });

  it("gives Skye long wings with dark feather tips, and white tail feathers fanned out low behind her", () => {
    const skye = getFriendModel("eagle");
    const c = FRIENDS.eagle;
    const shoulderY = skye.rig.armRight[1];
    const wing = bounds(skye.arm);
    expect(wing.min.y).toBeLessThan(-0.7);
    const tips = painted(skye.arm, c.wingTip);
    expect(tips.length).toBeGreaterThan(20);
    for (const corner of tips) expect(corner.y).toBeLessThan(wing.min.y * 0.4);
    expect(painted(skye.arm, c.wing).length).toBeGreaterThan(tips.length);
    const tail = painted(skye.body, c.tail).filter((corner) => corner.z < -0.3 && corner.y < shoulderY - 0.3);
    expect(tail.length).toBeGreaterThan(20);
    const xs = tail.map((corner) => corner.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.3);
  });

  it("gives Gus the goat big ridged horns that sweep back over his head and curl down, and a beard under his chin", () => {
    const gus = getFriendModel("goat");
    const c = FRIENDS.goat;
    const [, eyeY, eyeZ] = gus.rig.eyes;
    const horns = [...painted(gus.body, c.horn), ...painted(gus.body, c.hornDark)];
    expect(sides(horns).right).toBeGreaterThan(40);
    expect(sides(horns).left).toBe(sides(horns).right);
    for (const corner of horns) expect(corner.y).toBeGreaterThan(eyeY);
    const top = Math.max(...horns.map((corner) => corner.y));
    expect(top).toBeGreaterThan(eyeY + 0.3);
    // Back over his head: they reach far behind his eyes, and their ends curl down again.
    const eyeFront = eyeZ + Math.max(...eyeSpots(gus.eyes).map((eye) => eye.front));
    const end = horns.reduce((last, corner) => (corner.z < last.z ? corner : last));
    expect(end.z).toBeLessThan(eyeFront - 0.6);
    expect(end.y).toBeLessThan(top - 0.12);
    // Dark ridges ring each horn all the way along it: every third of it, from its root to its end, is ridged.
    const dark = painted(gus.body, c.hornDark);
    for (const side of [-1, 1]) {
      const horn = horns.filter((corner) => corner.x * side > 0).sort((a, b) => b.z - a.z);
      for (let third = 0; third < 3; third++) {
        const piece = horn.slice(Math.floor((horn.length * third) / 3), Math.floor((horn.length * (third + 1)) / 3));
        const ridged = piece.filter((corner) => dark.some((each) => each.equals(corner))).length;
        expect(ridged, `ridges on third ${third + 1}`).toBeGreaterThan(5);
        expect(piece.length - ridged, `plain horn on third ${third + 1}`).toBeGreaterThan(5);
      }
    }
    // The beard hangs below his eyes, in front of his chest.
    const beard = painted(gus.body, c.beard);
    expect(beard.length).toBeGreaterThan(20);
    expect(Math.min(...beard.map((corner) => corner.y))).toBeLessThan(eyeY - 0.35);
    for (const corner of beard) expect(corner.z).toBeGreaterThan(gus.rig.armRight[2]);
  });

  it("slings a red climbing rope over Gus's shoulder and across his chest, and stands him on dark hooves", () => {
    const gus = getFriendModel("goat");
    const c = FRIENDS.goat;
    const rope = [...painted(gus.body, c.rope), ...painted(gus.body, c.ropeDark)];
    expect(rope.length).toBeGreaterThan(150);
    expect(rope.some((corner) => corner.x > 0.3)).toBe(true);
    expect(rope.some((corner) => corner.x < -0.3)).toBe(true);
    expect(rope.some((corner) => corner.z > gus.rig.armRight[2] + 0.15)).toBe(true);
    // The coil hangs along his side, front and back, and not in the air beside him: looking at him from the front, no daylight shows between them.
    const coil = rope.filter((corner) => corner.x > 0.2 && corner.y < 0.95);
    for (const z of [0.02, 0.2]) {
      const near = Math.min(...coil.filter((corner) => Math.abs(corner.z - z) < 0.06).map((corner) => corner.x));
      raycaster.set(new THREE.Vector3(0.05, 0.9, z), new THREE.Vector3(1, 0, 0));
      const side = raycaster.intersectObject(new THREE.Mesh(gus.body, material))[0].point.x;
      expect(near - side, `at ${z}`).toBeLessThan(0.015);
    }
    const hooves = painted(gus.body, c.hoof);
    expect(sides(hooves).right).toBeGreaterThan(10);
    expect(sides(hooves).left).toBe(sides(hooves).right);
    for (const corner of hooves) expect(corner.y).toBeLessThan(0.2);
    expect(painted(gus.arm, c.hoof).length).toBeGreaterThan(10);
  });

  it("holds Lola the llama's head high up on a long woolly neck, with two tall ears", () => {
    const lola = getFriendModel("llama");
    const c = FRIENDS.llama;
    const shoulder = lola.rig.armRight[1];
    const [, eyeY] = lola.rig.eyes;
    expect(lola.height).toBeGreaterThan(2.3);
    expect(eyeY).toBeGreaterThan(shoulder + 0.9);
    const ears = painted(lola.body, c.earInside);
    expect(sides(ears).right).toBeGreaterThan(10);
    expect(sides(ears).left).toBe(sides(ears).right);
    for (const corner of ears) expect(corner.y).toBeGreaterThan(eyeY + 0.12);
    expect(Math.max(...ears.map((corner) => corner.y))).toBeGreaterThan(eyeY + 0.35);
  });

  it("lays a pink blanket over Lola's back, with stripes across it and tassels hanging from its edge", () => {
    const lola = getFriendModel("llama");
    const c = FRIENDS.llama;
    const blanket = painted(lola.body, c.blanket);
    expect(sides(blanket).left).toBeGreaterThan(30);
    expect(sides(blanket).right).toBeGreaterThan(30);
    // Walking along her right side, a little above the blanket's hem: pink and the two stripes take turns.
    const hem = Math.min(...blanket.map((corner) => corner.y));
    const zs = blanket.map((corner) => corner.z);
    const seen = alongRightSide(lola.body, Math.min(...zs), Math.max(...zs), hem + 0.1);
    const kinds = seen.map((color) =>
      sameColor(color, c.blanket) ? "pink" : sameColor(color, c.blanketStripe) ? "yellow" : sameColor(color, c.blanketStripeTwo) ? "teal" : "other",
    );
    expect(kinds.filter((kind) => kind === "other").length).toBeLessThan(kinds.length * 0.1);
    expect(kinds).toContain("yellow");
    expect(kinds).toContain("teal");
    expect(kinds.filter((kind, i) => i > 0 && kind !== kinds[i - 1]).length).toBeGreaterThanOrEqual(4);
    // Tassels hang down from the hem on both sides.
    const tassels = painted(lola.body, c.tassel);
    expect(sides(tassels).right).toBeGreaterThan(10);
    expect(sides(tassels).left).toBe(sides(tassels).right);
    for (const corner of tassels) expect(corner.y).toBeLessThan(hem + 0.05);
    expect(Math.min(...tassels.map((corner) => corner.y))).toBeLessThan(hem - 0.08);
  });
});

describe("the friends of Turbo Canyon", () => {
  /** How many corners of a colour lie on each side of the model. */
  const sides = (corners: THREE.Vector3[]) => ({
    left: corners.filter((corner) => corner.x < 0).length,
    right: corners.filter((corner) => corner.x > 0).length,
  });
  /** Every corner of a model lower than `y`. */
  const cornersBelowOf = (geometry: THREE.BufferGeometry, y: number) => {
    const positions = geometry.attributes.position;
    const found: THREE.Vector3[] = [];
    for (let i = 0; i < positions.count; i++) if (positions.getY(i) < y) found.push(new THREE.Vector3().fromBufferAttribute(positions, i));
    return found;
  };
  /** The middle of some corners. */
  const middleOf = (corners: THREE.Vector3[]) => corners.reduce((sum, corner) => sum.add(corner), new THREE.Vector3()).divideScalar(corners.length);
  /** How many times the colour seen changes from one of two colours to the other, walking along some points (anything else seen is skipped). */
  const turns = (seen: (THREE.Color | null)[], one: string, other: string) => {
    const kinds = seen.flatMap((color) => (color && sameColor(color, one) ? ["one"] : color && sameColor(color, other) ? ["other"] : []));
    return kinds.filter((kind, i) => i > 0 && kind !== kinds[i - 1]).length;
  };
  /** A friend as the game stands it: the body, and both arms hanging from the shoulders at rest. */
  const standing = (model: ReturnType<typeof getFriendModel>) => {
    const parts = [new THREE.Mesh(model.body, material)];
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(model.arm, material);
      arm.position.fromArray(side < 0 ? model.rig.armLeft : model.rig.armRight);
      arm.rotation.z = side * model.armRest;
      arm.scale.x = -side;
      arm.updateMatrixWorld(true);
      parts.push(arm);
    }
    return parts;
  };
  /** What someone standing in front of some parts sees first, looking straight at the point (x, y). */
  const seenAmong = (parts: THREE.Mesh[], x: number, y: number) => {
    raycaster.set(new THREE.Vector3(x, y, 10), new THREE.Vector3(0, 0, -1));
    const hit = raycaster.intersectObjects(parts, false)[0];
    if (!hit || !hit.face) return null;
    const geometry = (hit.object as THREE.Mesh).geometry;
    return { z: hit.point.z, color: new THREE.Color().fromBufferAttribute(geometry.attributes.color, hit.face.a) };
  };
  /** Each ear's pink inside has the ear itself round it: just above the top of the pink, it is the ear's own colour that shows. */
  const rimmed = (geometry: THREE.BufferGeometry, pink: string, ear: string) => {
    for (const side of [-1, 1]) {
      const own = painted(geometry, pink).filter((corner) => corner.x * side > 0);
      const top = Math.max(...own.map((corner) => corner.y));
      const seen = seenFromTheFront(geometry, middleOf(own).x, top + 0.012);
      expect(seen, `there is an ear above the pink, side ${side}`).not.toBeNull();
      expect(sameColor(seen!.color, ear), `the ear rims the pink, side ${side}`).toBe(true);
    }
  };
  /** How wide a model looks from the front at the height y. */
  const widthAt = (geometry: THREE.BufferGeometry, y: number) => {
    let width = 0;
    for (const side of [-1, 1]) for (let x = 0.005; seenFromTheFront(geometry, side * x, y); x += 0.005) width += 0.005;
    return width;
  };

  it("gives Juno the fennec fox great big ears, pink inside, standing up far taller than the rest of her head", () => {
    const juno = getFriendModel("fennec");
    const c = FRIENDS.fennec;
    const [, eyeY] = juno.rig.eyes;
    const pink = painted(juno.body, c.earInside);
    expect(sides(pink).right).toBeGreaterThan(10);
    expect(sides(pink).left).toBe(sides(pink).right);
    for (const corner of pink) expect(corner.y).toBeGreaterThan(eyeY + 0.12);
    // The pink reaches well over half a metre above her eyes, and each ear is wider than her eye is from the middle of her face.
    expect(Math.max(...pink.map((corner) => corner.y))).toBeGreaterThan(eyeY + 0.6);
    for (const side of [-1, 1]) {
      const own = pink.filter((corner) => corner.x * side > 0);
      const xs = own.map((corner) => corner.x);
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(Math.abs(juno.rig.armRight[0]) * 0.4);
      // Looking at her, the pink inside of each ear is what shows: the ears face forward.
      const inside = middleOf(own);
      const seen = seenFromTheFront(juno.body, inside.x, inside.y);
      expect(seen, "there is an ear there").not.toBeNull();
      expect(sameColor(seen!.color, c.earInside)).toBe(true);
    }
  });

  it("gives Juno a pale face and chest, and a little dark nose at the end of a pointed muzzle", () => {
    const juno = getFriendModel("fennec");
    const c = FRIENDS.fennec;
    const [eyeX, eyeY, eyeZ] = juno.rig.eyes;
    const eyeFront = eyeZ + Math.max(...eyeSpots(juno.eyes).map((eye) => eye.front));
    const nose = painted(juno.body, c.nose);
    expect(nose.length).toBeGreaterThan(10);
    const tip = middleOf(nose);
    expect(Math.abs(tip.x)).toBeLessThan(0.01);
    expect(tip.y).toBeLessThan(eyeY - 0.05);
    expect(Math.max(...nose.map((corner) => corner.z))).toBeGreaterThan(eyeFront + 0.08);
    // Beside her nose and under her eyes, a pale muzzle; between her arms, a pale chest.
    for (const side of [-1, 1]) {
      const muzzle = seenFromTheFront(juno.body, eyeX + side * 0.09, eyeY - 0.17);
      expect(muzzle, "there is a muzzle there").not.toBeNull();
      expect(sameColor(muzzle!.color, c.face)).toBe(true);
    }
    const chest = seenFromTheFront(juno.body, 0, juno.rig.armRight[1] - 0.3);
    expect(chest, "there is a chest there").not.toBeNull();
    expect(sameColor(chest!.color, c.face)).toBe(true);
    // Round at her sides, sandy fur.
    const flank = seenFromTheFront(juno.body, juno.rig.armRight[0] - 0.02, juno.rig.armRight[1] - 0.45);
    expect(flank, "there is a side there").not.toBeNull();
    expect(sameColor(flank!.color, c.face)).toBe(false);
  });

  it("curls Juno's bushy tail out beside her, with a dark tip that shows from the front", () => {
    const juno = getFriendModel("fennec");
    const c = FRIENDS.fennec;
    const tip = painted(juno.body, c.tailTip);
    expect(tip.length).toBeGreaterThan(20);
    expect(Math.max(...tip.map((corner) => Math.abs(corner.x)))).toBeGreaterThan(juno.rig.armRight[0] + 0.2);
    const middle = middleOf(tip);
    const seen = seenFromTheFront(juno.body, middle.x, middle.y);
    expect(seen, "the tip shows").not.toBeNull();
    expect(sameColor(seen!.color, c.tailTip)).toBe(true);
    // The rest of the tail is sandy, and reaches back behind her.
    const tail = painted(juno.body, c.tail);
    expect(tail.length).toBeGreaterThan(40);
    expect(Math.min(...tail.map((corner) => corner.z))).toBeLessThan(-0.3);
  });

  it("ties a kerchief round Juno's neck, chequered dark and white by turns like the flag at the finish", () => {
    const juno = getFriendModel("fennec");
    const c = FRIENDS.fennec;
    const [, eyeY] = juno.rig.eyes;
    const shoulderY = juno.rig.armRight[1];
    const kerchief = [...painted(juno.body, c.check), ...painted(juno.body, c.checkLight)];
    expect(painted(juno.body, c.check).length).toBeGreaterThan(30);
    expect(painted(juno.body, c.checkLight).length).toBeGreaterThan(30);
    for (const corner of kerchief) {
      expect(corner.y).toBeLessThan(eyeY - 0.15);
      expect(corner.y).toBeGreaterThan(shoulderY - 0.5);
    }
    // It goes all the way round the back of her neck.
    expect(kerchief.some((corner) => corner.z < -0.15)).toBe(true);
    // At the front it hangs down in a point, in squares: dark and white take turns walking down the middle of it, and across it.
    const front = kerchief.filter((corner) => corner.z > 0.2);
    const top = Math.max(...front.map((corner) => corner.y));
    const bottom = Math.min(...front.map((corner) => corner.y));
    expect(top - bottom).toBeGreaterThan(0.18);
    const down: (THREE.Color | null)[] = [];
    for (let y = top; y >= bottom; y -= 0.01) down.push(seenFromTheFront(juno.body, 0.001, y)?.color ?? null);
    expect(turns(down, c.check, c.checkLight)).toBeGreaterThanOrEqual(2);
    const across: (THREE.Color | null)[] = [];
    const row = bottom + (top - bottom) * 0.6;
    for (let x = -0.2; x <= 0.2; x += 0.005) across.push(seenFromTheFront(juno.body, x, row)?.color ?? null);
    expect(turns(across, c.check, c.checkLight)).toBeGreaterThanOrEqual(3);
  });

  it("covers Zola the cheetah in round dark spots: on her body, front and back, on her head, her arms and her tail", () => {
    const zola = getFriendModel("cheetah");
    const c = FRIENDS.cheetah;
    const [, eyeY] = zola.rig.eyes;
    const [shoulderX, shoulderY] = zola.rig.armRight;
    const spots = painted(zola.body, c.spot);
    const onBody = spots.filter((corner) => corner.y < shoulderY && Math.abs(corner.x) < shoulderX + 0.05);
    expect(sides(onBody).left).toBeGreaterThan(30);
    expect(sides(onBody).right).toBeGreaterThan(30);
    expect(onBody.some((corner) => corner.z > 0.2)).toBe(true);
    expect(onBody.some((corner) => corner.z < -0.25)).toBe(true);
    expect(spots.filter((corner) => corner.y > eyeY + 0.05).length).toBeGreaterThan(10);
    expect(painted(zola.arm, c.spot).length).toBeGreaterThan(5);
    expect(spots.filter((corner) => corner.x > shoulderX + 0.2).length).toBeGreaterThan(10);
    // Her tummy is pale, and spotless down the middle.
    for (const y of [0.35, 0.5, 0.65]) {
      const tummy = seenFromTheFront(zola.body, 0, y);
      expect(tummy, `there is a tummy at ${y}`).not.toBeNull();
      expect(sameColor(tummy!.color, c.belly), `pale at ${y}`).toBe(true);
    }
  });

  it("draws a dark tear line down from the inside corner of each of Zola's eyes, past her nose to her mouth", () => {
    const zola = getFriendModel("cheetah");
    const c = FRIENDS.cheetah;
    const [eyeX, eyeY] = zola.rig.eyes;
    const tears = painted(zola.body, c.tear);
    for (const side of [-1, 1]) {
      const own = tears.filter((corner) => corner.x * side > 0);
      expect(own.length).toBeGreaterThan(20);
      // It starts beside the eye, on the side nearer her nose, and runs down well below it.
      const eye = eyeSpots(zola.eyes).find((spot) => spot.x * side > 0)!;
      expect(Math.max(...own.map((corner) => corner.y))).toBeGreaterThan(eyeY - 0.1);
      expect(Math.min(...own.map((corner) => corner.y))).toBeLessThan(eyeY - 0.18);
      for (const corner of own) expect(Math.abs(corner.x)).toBeLessThan(Math.abs(eyeX + eye.x) + 0.02);
      // It lies on her face where it can be seen.
      const middle = middleOf(own);
      const seen = seenFromTheFront(zola.body, middle.x, middle.y);
      expect(seen, "the tear line shows").not.toBeNull();
      expect(sameColor(seen!.color, c.tear)).toBe(true);
    }
  });

  it("ties a red sweatband round Zola's head above her eyes, and red bands round her wrists", () => {
    const zola = getFriendModel("cheetah");
    const c = FRIENDS.cheetah;
    const [, eyeY] = zola.rig.eyes;
    const band = painted(zola.body, c.band);
    expect(band.length).toBeGreaterThan(40);
    for (const corner of band) expect(corner.y).toBeGreaterThan(eyeY + 0.08);
    expect(band.some((corner) => corner.z < -0.2)).toBe(true);
    const bandY = middleOf(band).y;
    const seen = seenFromTheFront(zola.body, 0, bandY);
    expect(seen, "the band shows on her forehead").not.toBeNull();
    expect(sameColor(seen!.color, c.band)).toBe(true);
    const wrist = painted(zola.arm, c.band);
    expect(wrist.length).toBeGreaterThan(10);
    for (const corner of wrist) expect(corner.y).toBeLessThan(bounds(zola.arm).min.y + 0.3);
  });

  it("raises Zola's long tail up beside her: golden and spotted, then dark rings round its end, and a white tip", () => {
    const zola = getFriendModel("cheetah");
    const c = FRIENDS.cheetah;
    const rings = painted(zola.body, c.ring);
    expect(rings.length).toBeGreaterThan(30);
    expect(Math.min(...rings.map((corner) => corner.x))).toBeGreaterThan(zola.rig.armRight[0] + 0.1);
    const tip = painted(zola.body, c.tailTip);
    expect(tip.length).toBeGreaterThan(10);
    // From her right, walking up the end of the tail: dark rings and golden fur by turns, and white at the very top.
    // (Only what is seen out beside her counts: above the tail, the walk reaches her head.)
    const depth = middleOf(rings).z;
    const low = Math.min(...rings.map((corner) => corner.y)) - 0.05;
    const high = Math.max(...tip.map((corner) => corner.y)) + 0.05;
    const seen: (THREE.Color | null)[] = [];
    for (let y = low; y <= high; y += 0.01) {
      const hit = seenFromTheRight(zola.body, depth, y);
      seen.push(hit && hit.x > zola.rig.armRight[0] + 0.1 ? hit.color : null);
    }
    const bands = seen.filter((color, i) => color && sameColor(color, c.ring) && !(i > 0 && seen[i - 1] && sameColor(seen[i - 1]!, c.ring))).length;
    expect(bands).toBeGreaterThanOrEqual(2);
    const last = seen.filter((color) => color !== null).at(-1)!;
    expect(sameColor(last, c.tailTip)).toBe(true);
  });

  it("stands Ozzie the ostrich tall on long bare legs, with his round feathered body high above the ground", () => {
    const ozzie = getFriendModel("ostrich");
    const c = FRIENDS.ostrich;
    expect(ozzie.height).toBeGreaterThan(2.3);
    const feathers = painted(ozzie.body, c.feathers);
    expect(feathers.length).toBeGreaterThan(100);
    expect(Math.min(...feathers.map((corner) => corner.y))).toBeGreaterThan(0.8);
    // Bare pink legs all the way from his feathers down to his shoes, on both sides.
    const legs = painted(ozzie.body, c.leg);
    expect(sides(legs).right).toBeGreaterThan(20);
    expect(sides(legs).left).toBe(sides(legs).right);
    expect(Math.min(...legs.map((corner) => corner.y))).toBeLessThan(0.2);
    expect(Math.max(...legs.map((corner) => corner.y))).toBeGreaterThan(0.9);
  });

  it("holds Ozzie's head up high on a long bare neck, with a broad flat beak", () => {
    const ozzie = getFriendModel("ostrich");
    const c = FRIENDS.ostrich;
    const [eyeX, eyeY, eyeZ] = ozzie.rig.eyes;
    expect(eyeY).toBeGreaterThan(ozzie.rig.armRight[1] + 0.6);
    const neck = painted(ozzie.body, c.skin).filter((corner) => corner.y > ozzie.rig.armRight[1] && corner.y < eyeY - 0.25);
    expect(neck.length).toBeGreaterThan(40);
    const eyeFront = eyeZ + Math.max(...eyeSpots(ozzie.eyes).map((eye) => eye.front));
    const beak = seenFromTheFront(ozzie.body, eyeX, eyeY - 0.12);
    expect(beak, "there is a beak there").not.toBeNull();
    expect(sameColor(beak!.color, c.beak)).toBe(true);
    expect(beak!.z).toBeGreaterThan(eyeFront + 0.06);
    const bill = painted(ozzie.body, c.beak);
    const xs = bill.map((corner) => corner.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.14);
  });

  it("gives Ozzie a big round head, no narrower than Lola the llama's, so his face shows from far away", () => {
    const ozzie = getFriendModel("ostrich");
    const lola = getFriendModel("llama");
    expect(widthAt(ozzie.body, ozzie.rig.eyes[1])).toBeGreaterThanOrEqual(widthAt(lola.body, lola.rig.eyes[1]));
  });

  it("puts Ozzie in running shoes: blue, with white soles under them and yellow laces on top", () => {
    const ozzie = getFriendModel("ostrich");
    const c = FRIENDS.ostrich;
    const shoes = painted(ozzie.body, c.shoe);
    expect(sides(shoes).right).toBeGreaterThan(20);
    expect(sides(shoes).left).toBe(sides(shoes).right);
    for (const corner of shoes) expect(corner.y).toBeLessThan(0.25);
    // Everything of him that touches the ground is sole.
    const soles = painted(ozzie.body, c.sole);
    const ground = cornersBelowOf(ozzie.body, 0.02);
    expect(ground.length).toBeGreaterThan(10);
    for (const corner of ground) expect(soles.some((sole) => sole.equals(corner))).toBe(true);
    const laces = painted(ozzie.body, c.lace);
    expect(sides(laces).right).toBeGreaterThan(5);
    expect(sides(laces).left).toBe(sides(laces).right);
    for (const corner of laces) expect(corner.y).toBeGreaterThan(Math.max(...soles.map((sole) => sole.y)));
  });

  it("gives Ozzie white plumes at the ends of his dark wings, and a white tail of plumes behind him", () => {
    const ozzie = getFriendModel("ostrich");
    const c = FRIENDS.ostrich;
    const wing = bounds(ozzie.arm);
    const tips = painted(ozzie.arm, c.plume);
    expect(tips.length).toBeGreaterThan(20);
    for (const corner of tips) expect(corner.y).toBeLessThan(wing.min.y + 0.25);
    expect(painted(ozzie.arm, c.feathers).length).toBeGreaterThan(tips.length);
    const tail = painted(ozzie.body, c.plume).filter((corner) => corner.z < -0.45);
    expect(tail.length).toBeGreaterThan(30);
  });

  it("stands Roxy the kangaroo on two long feet and her thick tail, which rests on the ground behind her", () => {
    const roxy = getFriendModel("kangaroo");
    const c = FRIENDS.kangaroo;
    const feet = painted(roxy.body, c.foot);
    expect(sides(feet).right).toBeGreaterThan(20);
    expect(sides(feet).left).toBe(sides(feet).right);
    for (const side of [-1, 1]) {
      const zs = feet.filter((corner) => corner.x * side > 0).map((corner) => corner.z);
      expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(0.5);
    }
    const tail = painted(roxy.body, c.tail);
    expect(tail.length).toBeGreaterThan(40);
    expect(Math.min(...tail.map((corner) => corner.y))).toBeLessThan(0.04);
    expect(Math.min(...tail.map((corner) => corner.z))).toBeLessThan(-0.75);
    for (const corner of tail) expect(Math.abs(corner.x)).toBeLessThan(0.2);
  });

  it("gives Roxy a pouch on her tummy, with a rim along its top", () => {
    const roxy = getFriendModel("kangaroo");
    const c = FRIENDS.kangaroo;
    const pouch = painted(roxy.body, c.pouch);
    expect(pouch.length).toBeGreaterThan(30);
    const middle = middleOf(pouch);
    expect(middle.y).toBeLessThan(roxy.rig.armRight[1] - 0.2);
    const seen = seenFromTheFront(roxy.body, 0, middle.y);
    expect(seen, "the pouch shows").not.toBeNull();
    expect(sameColor(seen!.color, c.pouch)).toBe(true);
    const rim = painted(roxy.body, c.pouchRim);
    expect(rim.length).toBeGreaterThan(20);
    expect(Math.min(...rim.map((corner) => corner.y))).toBeGreaterThan(middle.y);
    for (const corner of rim) expect(corner.z).toBeGreaterThan(0.2);
  });

  it("puts a green sun visor on Roxy's head, its peak out over her eyes, with her tall ears standing up above it", () => {
    const roxy = getFriendModel("kangaroo");
    const c = FRIENDS.kangaroo;
    const [, eyeY, eyeZ] = roxy.rig.eyes;
    const visor = [...painted(roxy.body, c.visor), ...painted(roxy.body, c.visorDark)];
    expect(visor.length).toBeGreaterThan(40);
    for (const corner of visor) expect(corner.y).toBeGreaterThan(eyeY + 0.05);
    const eyeFront = eyeZ + Math.max(...eyeSpots(roxy.eyes).map((eye) => eye.front));
    expect(Math.max(...visor.map((corner) => corner.z))).toBeGreaterThan(eyeFront + 0.08);
    expect(visor.some((corner) => corner.z < -0.1)).toBe(true);
    const ears = painted(roxy.body, c.earInside);
    expect(sides(ears).right).toBeGreaterThan(5);
    expect(sides(ears).left).toBe(sides(ears).right);
    expect(Math.max(...ears.map((corner) => corner.y))).toBeGreaterThan(Math.max(...visor.map((corner) => corner.y)) + 0.15);
    rimmed(roxy.body, c.earInside, c.shade);
  });

  it("gives Humphrey the camel two humps on his back, one behind the other", () => {
    const humphrey = getFriendModel("camel");
    // Walking along the top of his back from his tail to his neck: up over a hump, down, and up over another.
    const zs: number[] = [];
    for (let z = -0.8; z <= 0.3; z += 0.02) zs.push(z);
    const heights = zs.map((z) => topAt(humphrey.body, 0, z) ?? 0);
    const highest = heights.indexOf(Math.max(...heights));
    const away = heights.map((h, i) => (Math.abs(zs[i] - zs[highest]) > 0.3 ? h : -Infinity));
    const other = away.indexOf(Math.max(...away));
    const dip = Math.min(...heights.slice(Math.min(highest, other), Math.max(highest, other) + 1));
    expect(heights[highest]).toBeGreaterThan(dip + 0.12);
    expect(heights[other]).toBeGreaterThan(dip + 0.12);
  });

  it("puts a blue postman's cap on Humphrey's head, with a peak out over his eyes and a yellow badge on its front", () => {
    const humphrey = getFriendModel("camel");
    const c = FRIENDS.camel;
    const [, eyeY, eyeZ] = humphrey.rig.eyes;
    const cap = [...painted(humphrey.body, c.cap), ...painted(humphrey.body, c.capBand)];
    expect(cap.length).toBeGreaterThan(40);
    for (const corner of cap) expect(corner.y).toBeGreaterThan(eyeY + 0.05);
    const eyeFront = eyeZ + Math.max(...eyeSpots(humphrey.eyes).map((eye) => eye.front));
    expect(Math.max(...cap.map((corner) => corner.z))).toBeGreaterThan(eyeFront + 0.05);
    const badge = painted(humphrey.body, c.badge);
    expect(badge.length).toBeGreaterThan(5);
    const middle = middleOf(badge);
    const seen = seenFromTheFront(humphrey.body, middle.x, middle.y);
    expect(seen, "the badge shows").not.toBeNull();
    expect(sameColor(seen!.color, c.badge)).toBe(true);
  });

  it("hangs a red mailbag at Humphrey's side, its strap over his back, with letters peeping out of the top", () => {
    const humphrey = getFriendModel("camel");
    const c = FRIENDS.camel;
    const bag = painted(humphrey.body, c.bag);
    expect(bag.length).toBeGreaterThan(30);
    for (const corner of bag) expect(corner.x).toBeGreaterThan(0.3);
    const strap = painted(humphrey.body, c.strap);
    expect(strap.some((corner) => corner.x > 0.3)).toBe(true);
    expect(strap.some((corner) => corner.x < -0.3)).toBe(true);
    // Over his back, between his humps.
    const over = strap.filter((corner) => Math.abs(corner.x) < 0.1);
    expect(over.length).toBeGreaterThan(5);
    for (const corner of over) expect(corner.y).toBeGreaterThan(Math.max(...bag.map((each) => each.y)));
    const letters = painted(humphrey.body, c.letter);
    expect(letters.length).toBeGreaterThan(10);
    expect(Math.max(...letters.map((corner) => corner.y))).toBeGreaterThan(Math.max(...bag.map((corner) => corner.y)) + 0.04);
  });

  it("stands Daisy the donkey's long ears up through her straw hat, and gives her a pale muzzle", () => {
    const daisy = getFriendModel("donkey");
    const c = FRIENDS.donkey;
    const [eyeX, eyeY, eyeZ] = daisy.rig.eyes;
    const hat = painted(daisy.body, c.hat);
    const ears = painted(daisy.body, c.earInside);
    expect(sides(ears).right).toBeGreaterThan(10);
    expect(sides(ears).left).toBe(sides(ears).right);
    expect(Math.max(...ears.map((corner) => corner.y))).toBeGreaterThan(Math.max(...hat.map((corner) => corner.y)) + 0.1);
    // Looking at her, the pink inside of each ear is what shows: her ears face forward.
    for (const side of [-1, 1]) {
      const inside = middleOf(ears.filter((corner) => corner.x * side > 0));
      const seen = seenFromTheFront(daisy.body, inside.x, inside.y);
      expect(seen, "there is an ear there").not.toBeNull();
      expect(sameColor(seen!.color, c.earInside)).toBe(true);
    }
    const eyeFront = eyeZ + Math.max(...eyeSpots(daisy.eyes).map((eye) => eye.front));
    const muzzle = seenFromTheFront(daisy.body, eyeX, eyeY - 0.2);
    expect(muzzle, "there is a muzzle there").not.toBeNull();
    expect(sameColor(muzzle!.color, c.muzzle)).toBe(true);
    expect(muzzle!.z).toBeGreaterThan(eyeFront + 0.08);
  });

  it("puts a wide straw sun hat on Daisy's head, with a pink ribbon round it and a daisy on its side", () => {
    const daisy = getFriendModel("donkey");
    const c = FRIENDS.donkey;
    const [, eyeY] = daisy.rig.eyes;
    const hat = painted(daisy.body, c.hat);
    expect(hat.length).toBeGreaterThan(40);
    for (const corner of hat) expect(corner.y).toBeGreaterThan(eyeY + 0.05);
    const xs = hat.map((corner) => corner.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.6);
    const ribbon = painted(daisy.body, c.ribbon);
    expect(ribbon.length).toBeGreaterThan(20);
    for (const corner of ribbon) {
      expect(corner.y).toBeGreaterThan(Math.min(...hat.map((each) => each.y)));
      expect(corner.y).toBeLessThan(Math.max(...hat.map((each) => each.y)));
    }
    // The daisy: white petals round a yellow middle, on one side of the hat.
    const petals = painted(daisy.body, c.petal);
    const heart = painted(daisy.body, c.heart);
    expect(petals.length).toBeGreaterThan(20);
    expect(heart.length).toBeGreaterThan(5);
    for (const corner of [...petals, ...heart]) expect(corner.x).toBeGreaterThan(0.1);
    const middle = middleOf(heart);
    expect(middleOf(petals).distanceTo(middle)).toBeLessThan(0.03);
  });

  it("runs a dark mane up the back of Daisy's neck to a tuft between her ears, and gives her a tail with a dark tuft", () => {
    const daisy = getFriendModel("donkey");
    const c = FRIENDS.donkey;
    const [, eyeY] = daisy.rig.eyes;
    const mane = painted(daisy.body, c.mane).filter((corner) => corner.z > -0.5);
    expect(mane.length).toBeGreaterThan(40);
    for (const corner of mane) expect(Math.abs(corner.x)).toBeLessThan(0.12);
    expect(Math.max(...mane.map((corner) => corner.y))).toBeGreaterThan(eyeY);
    expect(Math.min(...mane.map((corner) => corner.y))).toBeLessThan(eyeY - 0.35);
    const tuft = painted(daisy.body, c.mane).filter((corner) => corner.z < -0.6);
    expect(tuft.length).toBeGreaterThan(10);
  });

  it("covers Arlo the armadillo's back in a shell of bands, light and dark by turns from his shoulders down to his tail", () => {
    const arlo = getFriendModel("armadillo");
    const c = FRIENDS.armadillo;
    const shell = [...painted(arlo.body, c.shell), ...painted(arlo.body, c.shellBand)];
    expect(shell.length).toBeGreaterThan(100);
    const back = Math.min(...shell.map((corner) => corner.z));
    expect(back).toBeLessThan(-0.35);
    // Seen from his right side, a little in from the back of him, the bands take turns all the way down.
    const seen: (THREE.Color | null)[] = [];
    for (let y = 0.25; y <= arlo.rig.armRight[1]; y += 0.01) seen.push(seenFromTheRight(arlo.body, back * 0.6, y)?.color ?? null);
    expect(turns(seen, c.shell, c.shellBand)).toBeGreaterThanOrEqual(5);
  });

  it("wraps Arlo's shell round his sides, so that from the front it frames his bare tummy, even with his arms hanging down", () => {
    const arlo = getFriendModel("armadillo");
    const c = FRIENDS.armadillo;
    const shelled = (color: THREE.Color) => sameColor(color, c.shell) || sameColor(color, c.shellBand);
    const parts = standing(arlo);
    for (const y of [0.4, 0.55, 0.7]) {
      for (const x of [-0.1, 0, 0.1]) {
        const seen = seenAmong(parts, x, y);
        expect(seen, `there is a tummy at ${x}, ${y}`).not.toBeNull();
        expect(shelled(seen!.color), `bare tummy at ${x}, ${y}`).toBe(false);
      }
      for (const side of [-1, 1]) {
        let shown = 0;
        for (let x = 0; x < 0.8; x += 0.005) {
          const seen = seenAmong(parts, side * x, y);
          if (seen && shelled(seen.color)) shown += 0.005;
        }
        expect(shown, `shell seen at side ${side}, ${y}`).toBeGreaterThan(0.08);
      }
    }
  });

  it("puts a banded shield of shell on Arlo's forehead, above his eyes, where it shows from the front", () => {
    const arlo = getFriendModel("armadillo");
    const c = FRIENDS.armadillo;
    const [, eyeY] = arlo.rig.eyes;
    const forehead = seenFromTheFront(arlo.body, 0, eyeY + 0.1);
    expect(forehead, "there is a forehead there").not.toBeNull();
    expect(sameColor(forehead!.color, c.shell) || sameColor(forehead!.color, c.shellBand)).toBe(true);
    const up: (THREE.Color | null)[] = [];
    for (let y = eyeY; y < eyeY + 0.5; y += 0.005) up.push(seenFromTheFront(arlo.body, 0, y)?.color ?? null);
    expect(turns(up, c.shell, c.shellBand)).toBeGreaterThanOrEqual(2);
  });

  it("gives Arlo a long snout that dips forward and down to a little nose, and tall ears standing up on his head", () => {
    const arlo = getFriendModel("armadillo");
    const c = FRIENDS.armadillo;
    const [eyeX, eyeY, eyeZ] = arlo.rig.eyes;
    const eyeFront = eyeZ + Math.max(...eyeSpots(arlo.eyes).map((eye) => eye.front));
    const snout = seenFromTheFront(arlo.body, eyeX, eyeY - 0.13);
    expect(snout, "there is a snout there").not.toBeNull();
    expect(snout!.z).toBeGreaterThan(eyeFront + 0.15);
    const nose = painted(arlo.body, c.nose);
    expect(nose.length).toBeGreaterThan(10);
    expect(Math.max(...nose.map((corner) => corner.z))).toBeGreaterThan(snout!.z - 0.02);
    // The snout dips: from the front, its nose sits well below his eyes, and from his eyes down to his nose the snout comes ever further forward.
    expect(middleOf(nose).y).toBeLessThan(eyeY - 0.2);
    let reach = -Infinity;
    for (let y = eyeY - 0.13; y >= middleOf(nose).y; y -= 0.01) {
      const seen = seenFromTheFront(arlo.body, 0, y);
      expect(seen, `there is snout at ${y}`).not.toBeNull();
      expect(seen!.z, `the snout comes forward at ${y}`).toBeGreaterThan(reach - 0.01);
      reach = seen!.z;
    }
    // His ears stand up tall above his eyes, pink inside, and the pink shows from the front.
    const ears = painted(arlo.body, c.earInside);
    expect(sides(ears).right).toBeGreaterThan(5);
    expect(sides(ears).left).toBe(sides(ears).right);
    expect(Math.max(...ears.map((corner) => corner.y))).toBeGreaterThan(eyeY + 0.25);
    for (const side of [-1, 1]) {
      const own = ears.filter((corner) => corner.x * side > 0);
      for (const corner of own) expect(Math.abs(corner.x)).toBeGreaterThan(0.1);
      const inside = middleOf(own);
      const seen = seenFromTheFront(arlo.body, inside.x, inside.y);
      expect(seen, "there is an ear there").not.toBeNull();
      expect(sameColor(seen!.color, c.earInside)).toBe(true);
    }
    rimmed(arlo.body, c.earInside, c.skin);
  });

  it("ties a pink bow tie under Arlo's chin", () => {
    const arlo = getFriendModel("armadillo");
    const c = FRIENDS.armadillo;
    const [, eyeY] = arlo.rig.eyes;
    const bow = painted(arlo.body, c.bow);
    expect(sides(bow).right).toBeGreaterThan(10);
    expect(sides(bow).left).toBe(sides(bow).right);
    for (const corner of bow) {
      expect(corner.y).toBeLessThan(eyeY - 0.15);
      expect(corner.y).toBeGreaterThan(arlo.rig.armRight[1] - 0.15);
    }
    const bowY = middleOf(bow).y;
    for (const side of [-1, 1]) {
      const seen = seenFromTheFront(arlo.body, side * 0.08, bowY);
      expect(seen, "the bow shows").not.toBeNull();
      expect(sameColor(seen!.color, c.bow)).toBe(true);
    }
    const knot = seenFromTheFront(arlo.body, 0, bowY);
    expect(sameColor(knot!.color, c.bowKnot)).toBe(true);
  });
});

describe("the friends of Builder's Town", () => {
  /** How many corners of a colour lie on each side of the model. */
  const sides = (corners: THREE.Vector3[]) => ({
    left: corners.filter((corner) => corner.x < 0).length,
    right: corners.filter((corner) => corner.x > 0).length,
  });
  /** The middle of some corners. */
  const middleOf = (corners: THREE.Vector3[]) => corners.reduce((sum, corner) => sum.add(corner), new THREE.Vector3()).divideScalar(corners.length);
  /** The box round some corners. */
  const boxOf = (corners: THREE.Vector3[]) => new THREE.Box3().setFromPoints(corners);
  /** How far forward the front of a friend's eyes reaches. */
  const eyeFrontOf = (model: ReturnType<typeof getFriendModel>) => model.rig.eyes[2] + Math.max(...eyeSpots(model.eyes).map((eye) => eye.front));
  /** Whether what someone in front of a model sees first at (x, y) is one of some colours. */
  const shows = (geometry: THREE.BufferGeometry, x: number, y: number, ...colours: string[]) => {
    const seen = seenFromTheFront(geometry, x, y);
    return seen !== null && colours.some((colour) => sameColor(seen.color, colour));
  };
  /** What someone looking straight down on a model sees first at (x, z). */
  const seenFromAbove = (geometry: THREE.BufferGeometry, x: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, material);
    raycaster.set(new THREE.Vector3(x, 10, z), new THREE.Vector3(0, -1, 0));
    const hit = raycaster.intersectObject(mesh)[0];
    if (!hit || !hit.face) return null;
    return { y: hit.point.y, color: new THREE.Color().fromBufferAttribute(geometry.attributes.color, hit.face.a) };
  };
  /** How many times the colour seen changes from one of two colours to the other, walking along some points (anything else seen is skipped). */
  const turns = (seen: (THREE.Color | null)[], one: string, other: string) => {
    const kinds = seen.flatMap((color) => (color && sameColor(color, one) ? ["one"] : color && sameColor(color, other) ? ["other"] : []));
    return kinds.filter((kind, i) => i > 0 && kind !== kinds[i - 1]).length;
  };
  /** How wide a model looks from the front at the height y. */
  const widthAt = (geometry: THREE.BufferGeometry, y: number) => {
    let width = 0;
    for (const side of [-1, 1]) for (let x = 0.005; seenFromTheFront(geometry, side * x, y); x += 0.005) width += 0.005;
    return width;
  };

  it("gives Bea the beaver a broad flat tail on the ground behind her, criss-crossed with scales", () => {
    const bea = getFriendModel("beaver");
    const c = FRIENDS.beaver;
    expect(painted(bea.body, c.tail).length).toBeGreaterThan(20);
    expect(painted(bea.body, c.tailScale).length).toBeGreaterThan(20);
    const tail = boxOf([...painted(bea.body, c.tail), ...painted(bea.body, c.tailScale)]);
    // Flat on the ground, broad, in the middle behind her, and reaching well back.
    expect(tail.min.y).toBeLessThan(0.03);
    expect(tail.max.y).toBeLessThan(0.12);
    expect(tail.max.x - tail.min.x).toBeGreaterThan(0.28);
    expect(Math.abs(tail.min.x + tail.max.x)).toBeLessThan(0.01);
    expect(tail.max.z).toBeLessThan(-0.2);
    expect(tail.min.z).toBeLessThan(-0.7);
    // Seen from above, its scales and the dark between them take turns, along it and across it.
    const along: (THREE.Color | null)[] = [];
    for (let z = tail.max.z; z >= tail.min.z; z -= 0.005) along.push(seenFromAbove(bea.body, 0.02, z)?.color ?? null);
    expect(turns(along, c.tail, c.tailScale)).toBeGreaterThanOrEqual(4);
    const across: (THREE.Color | null)[] = [];
    const middle = (tail.min.z * 2 + tail.max.z) / 3;
    for (let x = tail.min.x; x <= tail.max.x; x += 0.005) across.push(seenFromAbove(bea.body, x, middle)?.color ?? null);
    expect(turns(across, c.tail, c.tailScale)).toBeGreaterThanOrEqual(4);
    // Criss-crossed: walking slantwise over its middle either way, alongside the lines that slant that way, lines
    // slanting the other way cross under the walk.
    const centre = (tail.min.z + tail.max.z) / 2;
    for (const slant of [-1, 1]) {
      const crossings = [0.02, 0.05].map((aside) => {
        const walk: (THREE.Color | null)[] = [];
        for (let t = -0.1; t <= 0.08; t += 0.004) walk.push(seenFromAbove(bea.body, aside + slant * t, centre + t)?.color ?? null);
        return turns(walk, c.tail, c.tailScale);
      });
      expect(Math.max(...crossings), `${slant}`).toBeGreaterThanOrEqual(4);
    }
  });

  it("gives Bea two big front teeth under her nose, and small round ears", () => {
    const bea = getFriendModel("beaver");
    const c = FRIENDS.beaver;
    const [, eyeY] = bea.rig.eyes;
    // Where the right eye is across the face.
    const eyeX = bea.rig.eyes[0] + eyeSpots(bea.eyes)[1].x;
    const teeth = painted(bea.body, c.teeth);
    expect(sides(teeth).right).toBeGreaterThan(5);
    expect(sides(teeth).left).toBe(sides(teeth).right);
    const nose = painted(bea.body, c.nose);
    expect(nose.length).toBeGreaterThan(10);
    expect(Math.max(...teeth.map((corner) => corner.y))).toBeLessThan(Math.min(...nose.map((corner) => corner.y)));
    expect(Math.max(...teeth.map((corner) => corner.y))).toBeLessThan(eyeY - 0.15);
    // Out on the front of her muzzle, where they show.
    expect(Math.max(...teeth.map((corner) => corner.z))).toBeGreaterThan(eyeFrontOf(bea) + 0.05);
    for (const side of [-1, 1]) {
      const tooth = middleOf(teeth.filter((corner) => corner.x * side > 0));
      expect(shows(bea.body, tooth.x, tooth.y, c.teeth), `tooth ${side}`).toBe(true);
    }
    // A small round ear out on each side of her head, its inside facing forward.
    const ears = painted(bea.body, c.earInside);
    expect(sides(ears).right).toBeGreaterThan(5);
    expect(sides(ears).left).toBe(sides(ears).right);
    for (const side of [-1, 1]) {
      const own = ears.filter((corner) => corner.x * side > 0);
      const ear = boxOf(own);
      expect(ear.max.y - ear.min.y, `ear ${side}`).toBeLessThan(0.14);
      expect(ear.min.y, `ear ${side}`).toBeGreaterThan(eyeY - 0.02);
      expect(Math.min(...own.map((corner) => Math.abs(corner.x))), `ear ${side}`).toBeGreaterThan(eyeX + 0.1);
      const inside = middleOf(own);
      expect(shows(bea.body, inside.x, inside.y, c.earInside), `ear ${side}`).toBe(true);
    }
  });

  it("puts a yellow hard hat on Bea's head, its brim out all round over her eyes, her ears and the back of her head", () => {
    const bea = getFriendModel("beaver");
    const c = FRIENDS.beaver;
    const [, eyeY] = bea.rig.eyes;
    const hat = [...painted(bea.body, c.hat), ...painted(bea.body, c.hatShade)];
    expect(hat.length).toBeGreaterThan(60);
    for (const corner of hat) expect(corner.y).toBeGreaterThan(eyeY + 0.05);
    expect(Math.max(...hat.map((corner) => corner.y))).toBeCloseTo(bounds(bea.body).max.y, 3);
    expect(Math.max(...hat.map((corner) => corner.z))).toBeGreaterThan(eyeFrontOf(bea) + 0.04);
    // Looking down on her, walking round her head, it is all hat.
    const crown = middleOf(hat);
    for (let turn = 0; turn < 16; turn++) {
      const angle = (turn / 16) * Math.PI * 2;
      const seen = seenFromAbove(bea.body, crown.x + Math.sin(angle) * 0.36, crown.z + Math.cos(angle) * 0.36);
      expect(seen, `${turn}`).not.toBeNull();
      expect(sameColor(seen!.color, c.hat) || sameColor(seen!.color, c.hatShade), `${turn}`).toBe(true);
    }
  });

  it("gives Digby the badger a white face with a dark stripe up through each eye, and white up the middle between them", () => {
    const digby = getFriendModel("badger");
    const c = FRIENDS.badger;
    const [, eyeY] = digby.rig.eyes;
    // Where the right eye is across the face.
    const eyeX = digby.rig.eyes[0] + eyeSpots(digby.eyes)[1].x;
    for (const rise of [-0.04, 0.04, 0.12]) expect(shows(digby.body, 0, eyeY + rise, c.blaze), `middle ${rise}`).toBe(true);
    for (const side of [-1, 1]) {
      // Just above and below each eye, the dark stripe that runs through it.
      for (const rise of [-0.09, 0.09, 0.16]) expect(shows(digby.body, side * eyeX, eyeY + rise, c.stripe), `${side} ${rise}`).toBe(true);
      // Out beyond it, his cheeks are white again.
      expect(shows(digby.body, side * (eyeX + 0.13), eyeY - 0.06, c.blaze), `cheek ${side}`).toBe(true);
    }
    // The stripes run on up over the top of his head, the same on both sides.
    const stripes = painted(digby.body, c.stripe);
    expect(sides(stripes).right).toBeGreaterThan(30);
    expect(sides(stripes).left).toBe(sides(stripes).right);
    expect(Math.max(...stripes.map((corner) => corner.y))).toBeGreaterThan(eyeY + 0.2);
  });

  it("puts orange ear defenders over Digby's ears, the cups joined by a band over the top of his head", () => {
    const digby = getFriendModel("badger");
    const c = FRIENDS.badger;
    const [, eyeY] = digby.rig.eyes;
    // Where the right eye is across the face.
    const eyeX = digby.rig.eyes[0] + eyeSpots(digby.eyes)[1].x;
    const cups = painted(digby.body, c.muff);
    expect(sides(cups).right).toBeGreaterThan(20);
    expect(sides(cups).left).toBe(sides(cups).right);
    for (const side of [-1, 1]) {
      const cup = middleOf(cups.filter((corner) => corner.x * side > 0));
      expect(Math.abs(cup.x), `cup ${side}`).toBeGreaterThan(eyeX + 0.2);
      expect(cup.y, `cup ${side}`).toBeGreaterThan(eyeY - 0.05);
      expect(cup.y, `cup ${side}`).toBeLessThan(eyeY + 0.2);
    }
    const right = middleOf(cups.filter((corner) => corner.x > 0));
    const seen = seenFromTheRight(digby.body, right.z, right.y);
    expect(seen, "the cup shows from the side").not.toBeNull();
    expect(sameColor(seen!.color, c.muff)).toBe(true);
    // The band reaches from one cup over the top of him to the other.
    const band = painted(digby.body, c.band);
    expect(band.length).toBeGreaterThan(30);
    expect(Math.min(...band.map((corner) => corner.x))).toBeLessThan(-0.3);
    expect(Math.max(...band.map((corner) => corner.x))).toBeGreaterThan(0.3);
    expect(Math.max(...band.map((corner) => corner.y))).toBeCloseTo(bounds(digby.body).max.y, 3);
  });

  it("draws the pelican's beak folded down its chest, so it fits in a kart like everyone else", () => {
    const nell = getFriendModel("pelican");
    const c = FRIENDS.pelican;
    const [, eyeY] = nell.rig.eyes;
    const beak = [c.beak, c.beakTip, c.pouch].flatMap((colour) => painted(nell.body, colour));
    expect(beak.length).toBeGreaterThan(60);
    // A long beak, from under her eyes down past her shoulders...
    const box = boxOf(beak);
    expect(box.max.y).toBeLessThan(eyeY);
    expect(box.max.y).toBeGreaterThan(eyeY - 0.25);
    expect(box.min.y).toBeLessThan(nell.rig.armRight[1] - 0.1);
    expect(box.max.y - box.min.y).toBeGreaterThan(0.55);
    // ...lying down the front of her, not sticking out in front of her.
    expect(box.max.z).toBeLessThan(eyeFrontOf(nell) + 0.3);
    for (let y = box.max.y - 0.05; y > box.min.y + 0.05; y -= 0.05) expect(shows(nell.body, 0, y, c.beak, c.beakTip, c.pouch), `${y}`).toBe(true);
    // The beak itself, not just the pouch under it, reaches down past her shoulders, its tip at the bottom.
    const bill = [c.beak, c.beakTip].flatMap((colour) => painted(nell.body, colour));
    expect(Math.min(...bill.map((corner) => corner.y))).toBeLessThan(nell.rig.armRight[1] - 0.1);
    const tip = painted(nell.body, c.beakTip);
    expect(tip.length).toBeGreaterThan(10);
    expect(Math.max(...tip.map((corner) => corner.y))).toBeLessThan(middleOf(painted(nell.body, c.beak)).y);
    // So in her kart it stays behind the grips of her handlebars, as anyone's face does.
    const driver = buildDriver("nell");
    const inKart = [c.beak, c.beakTip, c.pouch].flatMap((colour) => painted(driver, colour));
    expect(inKart.length).toBeGreaterThan(60);
    for (const corner of inKart) expect(corner.z).toBeLessThan(KART_HANDS[2] - KART_SEAT.z);
  });

  it("puts a crane driver's cap on Nell's head, its peak out over her eyes, with a yellow button on top", () => {
    const nell = getFriendModel("pelican");
    const c = FRIENDS.pelican;
    const [, eyeY] = nell.rig.eyes;
    const cap = [...painted(nell.body, c.cap), ...painted(nell.body, c.capDark)];
    expect(cap.length).toBeGreaterThan(40);
    for (const corner of cap) expect(corner.y).toBeGreaterThan(eyeY + 0.03);
    expect(Math.max(...cap.map((corner) => corner.z))).toBeGreaterThan(eyeFrontOf(nell) + 0.08);
    const button = painted(nell.body, c.button);
    expect(button.length).toBeGreaterThan(5);
    expect(Math.abs(middleOf(button).x)).toBeLessThan(0.01);
    expect(Math.max(...button.map((corner) => corner.y))).toBeCloseTo(bounds(nell.body).max.y, 3);
  });

  it("gives Hazel the woodpecker a red crest, a long pointed beak, and stiff tail feathers propping her up behind", () => {
    const hazel = getFriendModel("woodpecker");
    const c = FRIENDS.woodpecker;
    const [, eyeY] = hazel.rig.eyes;
    const crest = painted(hazel.body, c.crest);
    expect(crest.length).toBeGreaterThan(30);
    for (const corner of crest) expect(corner.y).toBeGreaterThan(eyeY + 0.05);
    expect(Math.abs(middleOf(crest).x)).toBeLessThan(0.01);
    expect(Math.max(...crest.map((corner) => corner.y))).toBeCloseTo(bounds(hazel.body).max.y, 3);
    // Long and straight out in front of her eyes, coming to a point.
    const beak = painted(hazel.body, c.beak);
    expect(beak.length).toBeGreaterThan(10);
    const front = Math.max(...beak.map((corner) => corner.z));
    expect(front).toBeGreaterThan(eyeFrontOf(hazel) + 0.22);
    for (const corner of beak.filter((each) => each.z > front - 0.01)) expect(Math.abs(corner.x)).toBeLessThan(0.01);
    // Stiff tail feathers reach down to the ground behind her, for her to lean on.
    const tail = painted(hazel.body, c.tail);
    expect(tail.length).toBeGreaterThan(20);
    expect(Math.min(...tail.map((corner) => corner.y))).toBeLessThan(0.04);
    expect(Math.min(...tail.map((corner) => corner.z))).toBeLessThan(-0.4);
    for (const corner of tail) expect(Math.abs(corner.x)).toBeLessThan(0.2);
  });

  it("tucks a pencil behind Hazel's crest, sharpened to a point at one end, with a rubber on the other", () => {
    const hazel = getFriendModel("woodpecker");
    const c = FRIENDS.woodpecker;
    const [, eyeY] = hazel.rig.eyes;
    const pencil = painted(hazel.body, c.pencil);
    expect(pencil.length).toBeGreaterThan(20);
    const box = boxOf(pencil);
    // A long yellow pencil across her head, above her eyes, behind her crest.
    expect(box.max.x - box.min.x).toBeGreaterThan(0.35);
    expect(box.min.y).toBeGreaterThan(eyeY + 0.05);
    expect(middleOf(pencil).z).toBeLessThan(middleOf(painted(hazel.body, c.crest)).z);
    // Bare wood sharpened to a dark point at one end, beyond the yellow; a pink rubber at the other.
    const wood = painted(hazel.body, c.wood);
    const lead = painted(hazel.body, c.lead);
    const rubber = painted(hazel.body, c.rubber);
    expect(wood.length).toBeGreaterThan(5);
    expect(lead.length).toBeGreaterThan(3);
    expect(rubber.length).toBeGreaterThan(5);
    const end = Math.sign(middleOf(lead).x);
    expect(end).not.toBe(0);
    const reach = (corner: THREE.Vector3) => corner.x * end;
    const yellowEnd = Math.max(...pencil.map(reach));
    for (const corner of lead) expect(reach(corner)).toBeGreaterThan(yellowEnd);
    expect(reach(middleOf(wood))).toBeGreaterThan(yellowEnd - 0.01);
    expect(reach(middleOf(wood))).toBeLessThan(reach(middleOf(lead)));
    for (const corner of rubber) expect(reach(corner)).toBeLessThan(Math.min(...pencil.map(reach)) + 0.005);
  });

  it("gives Mabel the pig a round pink snout with two nostrils, and a curly tail", () => {
    const mabel = getFriendModel("pig");
    const c = FRIENDS.pig;
    const [, eyeY] = mabel.rig.eyes;
    const snout = painted(mabel.body, c.snout);
    expect(snout.length).toBeGreaterThan(30);
    // Round, and out in front of her face, under her eyes.
    const box = boxOf(snout);
    expect(box.max.z).toBeGreaterThan(eyeFrontOf(mabel) + 0.1);
    expect(box.max.y).toBeLessThan(eyeY);
    expect(Math.abs(box.max.x - box.min.x - (box.max.y - box.min.y))).toBeLessThan(0.06);
    const nostrils = painted(mabel.body, c.nostril);
    expect(sides(nostrils).right).toBeGreaterThan(5);
    expect(sides(nostrils).left).toBe(sides(nostrils).right);
    for (const side of [-1, 1]) {
      const nostril = middleOf(nostrils.filter((corner) => corner.x * side > 0));
      expect(shows(mabel.body, nostril.x, nostril.y, c.nostril), `nostril ${side}`).toBe(true);
    }
    expect(shows(mabel.body, 0, middleOf(nostrils).y, c.snout)).toBe(true);
    // A tail behind her that curls round on itself.
    const tail = painted(mabel.body, c.tail);
    expect(tail.length).toBeGreaterThan(30);
    const curl = boxOf(tail);
    expect(curl.min.z).toBeLessThan(-0.45);
    expect(curl.max.x - curl.min.x).toBeGreaterThan(0.08);
    expect(curl.max.y - curl.min.y).toBeGreaterThan(0.08);
  });

  it("puts a high-vis vest on Mabel, with silver bands round it that show from the front", () => {
    const mabel = getFriendModel("pig");
    const c = FRIENDS.pig;
    const [, eyeY] = mabel.rig.eyes;
    const vest = painted(mabel.body, c.vest);
    const bands = painted(mabel.body, c.band);
    expect(vest.length).toBeGreaterThan(60);
    expect(bands.length).toBeGreaterThan(40);
    // All the way round her body, under her head.
    for (const corner of [...vest, ...bands]) expect(corner.y).toBeLessThan(eyeY - 0.25);
    expect(vest.some((corner) => corner.z < -0.3)).toBe(true);
    expect(bands.some((corner) => corner.z < -0.3)).toBe(true);
    // Walking down her front, vest and band take turns: two bands go round it.
    const box = boxOf([...vest, ...bands]);
    const down: (THREE.Color | null)[] = [];
    for (let y = box.max.y; y >= box.min.y; y -= 0.01) down.push(seenFromTheFront(mabel.body, 0.12, y)?.color ?? null);
    expect(turns(down, c.vest, c.band)).toBeGreaterThanOrEqual(4);
  });

  it("gives Sprout the hamster round puffed-out cheeks, little round ears and a pale tummy", () => {
    const sprout = getFriendModel("hamster");
    const c = FRIENDS.hamster;
    const [, eyeY] = sprout.rig.eyes;
    // Where the right eye is across the face.
    const eyeX = sprout.rig.eyes[0] + eyeSpots(sprout.eyes)[1].x;
    // Her face is widest below her eyes, where her pale cheeks puff out.
    expect(widthAt(sprout.body, eyeY - 0.1)).toBeGreaterThan(widthAt(sprout.body, eyeY + 0.08) + 0.08);
    for (const side of [-1, 1]) expect(shows(sprout.body, side * (eyeX + 0.12), eyeY - 0.1, c.face), `cheek ${side}`).toBe(true);
    const ears = painted(sprout.body, c.earInside);
    expect(sides(ears).right).toBeGreaterThan(5);
    expect(sides(ears).left).toBe(sides(ears).right);
    for (const side of [-1, 1]) {
      const ear = boxOf(ears.filter((corner) => corner.x * side > 0));
      expect(ear.min.y, `ear ${side}`).toBeGreaterThan(eyeY + 0.1);
      expect(ear.max.x - ear.min.x, `ear ${side}`).toBeLessThan(0.15);
    }
    expect(shows(sprout.body, 0, sprout.rig.armRight[1] - 0.3, c.face)).toBe(true);
  });

  it("buckles a tool belt round Sprout's middle, with a hammer hanging from it", () => {
    const sprout = getFriendModel("hamster");
    const c = FRIENDS.hamster;
    const belt = painted(sprout.body, c.belt);
    expect(belt.length).toBeGreaterThan(40);
    const box = boxOf(belt);
    // Round her middle, well below her shoulders, all the way round.
    expect(box.max.y).toBeLessThan(sprout.rig.armRight[1] - 0.25);
    expect(box.min.y).toBeGreaterThan(0.2);
    expect(box.min.z).toBeLessThan(-0.3);
    expect(box.max.z).toBeGreaterThan(0.3);
    // A brass buckle in the middle of its front.
    const buckle = painted(sprout.body, c.buckle);
    expect(buckle.length).toBeGreaterThan(5);
    const middle = middleOf(buckle);
    expect(Math.abs(middle.x)).toBeLessThan(0.01);
    expect(shows(sprout.body, middle.x, middle.y, c.buckle)).toBe(true);
    // A hammer hangs head up from one side of it, its handle down below the belt.
    const head = painted(sprout.body, c.hammer);
    const handle = painted(sprout.body, c.handle);
    expect(head.length).toBeGreaterThan(10);
    expect(handle.length).toBeGreaterThan(10);
    expect(Math.abs(middleOf(head).x)).toBeGreaterThan(0.2);
    expect(middleOf(head).y).toBeGreaterThan(box.min.y - 0.05);
    expect(Math.min(...handle.map((corner) => corner.y))).toBeLessThan(box.min.y - 0.1);
  });

  it("gives Wilf the mole a long snout with a pink nose at the end, and big pink digging paws with claws", () => {
    const wilf = getFriendModel("mole");
    const c = FRIENDS.mole;
    const [, eyeY] = wilf.rig.eyes;
    const nose = painted(wilf.body, c.nose);
    expect(nose.length).toBeGreaterThan(10);
    const tip = middleOf(nose);
    expect(Math.abs(tip.x)).toBeLessThan(0.01);
    expect(tip.y).toBeLessThan(eyeY);
    expect(Math.max(...nose.map((corner) => corner.z))).toBeGreaterThan(eyeFrontOf(wilf) + 0.2);
    expect(shows(wilf.body, 0, tip.y, c.nose)).toBe(true);
    // Each arm ends in a big pink paw, with pale claws at the very end of it.
    const paw = painted(wilf.arm, c.paw);
    const claws = painted(wilf.arm, c.claw);
    expect(paw.length).toBeGreaterThan(20);
    expect(claws.length).toBeGreaterThan(15);
    const spread = boxOf(paw);
    expect(Math.max(spread.max.x - spread.min.x, spread.max.z - spread.min.z)).toBeGreaterThan(0.2);
    expect(Math.min(...claws.map((corner) => corner.y))).toBeCloseTo(bounds(wilf.arm).min.y, 3);
  });

  it("puts round glasses round Wilf's eyes and a head torch on his forehead", () => {
    const wilf = getFriendModel("mole");
    const c = FRIENDS.mole;
    const [, eyeY] = wilf.rig.eyes;
    const rims = painted(wilf.body, c.rims);
    expect(sides(rims).right).toBeGreaterThan(30);
    expect(sides(rims).left).toBe(sides(rims).right);
    // A ring round each eye: on it, a little bigger than it, and in front of it.
    for (const eye of eyeSpots(wilf.eyes)) {
      const ring = rims.filter((corner) => {
        const away = Math.hypot(corner.x - eye.x, corner.y - eyeY);
        return away > 0.05 && away < 0.12;
      });
      expect(ring.length, `${eye.x}`).toBeGreaterThan(20);
      const middle = middleOf(ring);
      expect(Math.abs(middle.x - eye.x), `${eye.x}`).toBeLessThan(0.015);
      expect(Math.abs(middle.y - eyeY), `${eye.x}`).toBeLessThan(0.015);
      const width = boxOf(ring).max.x - boxOf(ring).min.x;
      expect(width / 2, `${eye.x}`).toBeGreaterThan(0.065);
      expect(width / 2, `${eye.x}`).toBeLessThan(0.12);
      expect(middle.z, `${eye.x}`).toBeGreaterThan(eye.front - 0.01);
    }
    // A lamp in the middle of his forehead, above his glasses, its lens looking out the way he does.
    const torch = painted(wilf.body, c.torch);
    expect(torch.length).toBeGreaterThan(20);
    const lamp = middleOf(torch);
    expect(Math.abs(lamp.x)).toBeLessThan(0.01);
    expect(lamp.y).toBeGreaterThan(eyeY + 0.12);
    const lens = painted(wilf.body, c.lens);
    expect(lens.length).toBeGreaterThan(8);
    const glass = middleOf(lens);
    expect(shows(wilf.body, glass.x, glass.y, c.lens)).toBe(true);
    // Its strap goes all the way round his head.
    const strap = painted(wilf.body, c.strap);
    expect(strap.some((corner) => corner.x < -0.25)).toBe(true);
    expect(strap.some((corner) => corner.x > 0.25)).toBe(true);
    expect(Math.min(...strap.map((corner) => corner.z))).toBeLessThan(0);
  });
});

describe("the smooth edges of the friends from the reef, the mountain, the canyon and the town", () => {
  /**
   * How deep the notches are in the edge of a painted part, in metres, looked at from the front: from a point in it, the
   * edge is found in directions 7.5 degrees apart, and no place on it should lie nearer than the straight line between two
   * of its neighbours. An oval has no notches, torn paper has many. Where one of the colours in `over` lies on the edge,
   * such as a scarf, a belt or a chin, there is no edge to look at.
   */
  function notches(geometry: THREE.BufferGeometry, inside: readonly string[], over: readonly string[], [x, y]: readonly [number, number]): { deepest: number; looked: number } {
    const edge = Array.from({ length: 48 }, (_, k) => {
      const out = new THREE.Vector2(Math.cos((k * Math.PI) / 24), Math.sin((k * Math.PI) / 24));
      const seen = (far: number) => seenFromTheFront(geometry, x + out.x * far, y + out.y * far)?.color;
      const isIn = (color: THREE.Color | undefined) => color !== undefined && inside.some((each) => sameColor(color, each));
      let [near, far] = [0, 0.02];
      while (far < 1 && isIn(seen(far))) [near, far] = [far, far + 0.02];
      if ([seen(far), seen(far + 0.012)].some((color) => color && over.some((each) => sameColor(color, each)))) return null;
      for (let i = 0; i < 8; i++) {
        const half = (near + far) / 2;
        if (isIn(seen(half))) near = half;
        else far = half;
      }
      return out.multiplyScalar(near);
    });
    let [deepest, looked] = [0, 0];
    edge.forEach((own, k) => {
      for (const step of [1, 2, 3]) {
        const [before, after] = [edge[(k + 48 - step) % 48], edge[(k + step) % 48]];
        if (!own || !before || !after) continue;
        const along = after.clone().sub(before);
        looked++;
        deepest = Math.max(deepest, -along.cross(own.clone().sub(before)) / -along.length());
      }
    });
    return { deepest, looked };
  }

  const PARTS: readonly (readonly [string, Species, (c: Record<string, string>) => { inside: string[]; over?: string[] }, readonly [number, number]])[] = [
    ["Simon's belly", "seahorse", (c) => ({ inside: [c.belly, c.ridge] }), [0, 0.9]],
    ["Otis's face", "otter", (c) => ({ inside: [c.face, c.nose, c.mouth, c.cheek], over: [c.whisker, c.belly] }), [0, 1.17]],
    ["Della's belly", "dolphin", (c) => ({ inside: [c.belly], over: [c.ribbon, c.whistle, c.whistleShade, c.fluke] }), [0, 0.7]],
    ["the white round Polly's eyes", "pufferfish", (c) => ({ inside: [c.eyeWhite] }), [0.2, 0.64]],
    ["Yuki's tummy", "snowleopard", (c) => ({ inside: [c.belly], over: [c.spot, c.scarf, c.scarfDark] }), [0, 0.45]],
    ["Juno's tummy", "fennec", (c) => ({ inside: [c.face], over: [c.check, c.checkLight] }), [0, 0.55]],
    ["Zola's tummy", "cheetah", (c) => ({ inside: [c.belly], over: [c.spot] }), [0, 0.5]],
    ["Roxy's tummy", "kangaroo", (c) => ({ inside: [c.belly], over: [c.pouch, c.pouchRim] }), [0, 0.9]],
    ["Bea's tummy", "beaver", (c) => ({ inside: [c.face] }), [0, 0.6]],
    ["Digby's dark front", "badger", (c) => ({ inside: [c.belly] }), [0, 0.6]],
    ["Hazel's white chest", "woodpecker", (c) => ({ inside: [c.chest] }), [0, 0.66]],
    ["Sprout's tummy", "hamster", (c) => ({ inside: [c.face], over: [c.belt, c.buckle, c.pouch] }), [0, 0.7]],
    ["Bea's muzzle", "beaver", (c) => ({ inside: [c.face, c.nose, c.mouth], over: [c.teeth] }), [0, 1.24]],
  ];

  it.each(PARTS)("ends %s in a smooth line, not in a jagged one", (_, species, colours, middle) => {
    const { inside, over = [] } = colours(FRIENDS[species as keyof typeof FRIENDS] as unknown as Record<string, string>);
    const { deepest, looked } = notches(getFriendModel(species).body, inside, over, middle);
    expect(looked).toBeGreaterThan(20);
    expect(deepest).toBeLessThan(0.0017);
  });

  it("ends a baby seahorse's belly in a smooth line too", () => {
    const { deepest, looked } = notches(getLittleOneGeometry("seafoal"), [FRIENDS.seafoal.belly], [], [0, 0.35]);
    expect(looked).toBeGreaterThan(20);
    expect(deepest).toBeLessThan(0.001);
  });

  it("brings Hazel's red cap down to one even line round her head", () => {
    const { body } = getFriendModel("woodpecker");
    const { crest } = FRIENDS.woodpecker;
    /** How far down the red reaches at `x`. */
    const hem = (x: number) => {
      const isRed = (y: number) => {
        const seen = seenFromTheFront(body, x, y);
        return !!seen && sameColor(seen.color, crest);
      };
      let [red, white] = [1.6, 1.3];
      expect(isRed(red), `red at ${x.toFixed(2)}`).toBe(true);
      for (let i = 0; i < 14; i++) {
        const half = (red + white) / 2;
        if (isRed(half)) red = half;
        else white = half;
      }
      return red;
    };
    for (let x = -0.16; x < 0.165; x += 0.01) expect(Math.abs(hem(x - 0.015) + hem(x + 0.015) - 2 * hem(x)), `at ${x.toFixed(2)}`).toBeLessThan(0.003);
  });
});

describe("the parts of these friends that hung loose, stopped in the air or were sunk", () => {
  const colours = (species: Species) => FRIENDS[species as keyof typeof FRIENDS] as unknown as Record<string, string>;
  /** Everything a straight look meets, one thing behind the other: how far off, in which colour, and which way it is lit there. Only what faces the looker is drawn. */
  const drawn = new THREE.MeshBasicMaterial();
  const lookAlong = (geometry: THREE.BufferGeometry, from: THREE.Vector3, way: THREE.Vector3) => {
    raycaster.set(from, way);
    return raycaster.intersectObject(new THREE.Mesh(geometry, drawn)).map((hit) => ({
      point: hit.point,
      color: new THREE.Color().fromBufferAttribute(geometry.attributes.color, hit.face!.a),
      lit: hit.normal!.clone().normalize(),
    }));
  };
  const [AWAY, LEFTWARDS, RIGHTWARDS] = [new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(1, 0, 0)];

  /** How far to the side of the middle a neck is looked at. */
  const BESIDE = [0.07, 0.1, 0.13];
  /** Necks and legs that grow out of a body: what it is, whose, the colours of the coat, between which heights to look at it, and how far to the side. */
  const GROWN: readonly (readonly [string, Species, readonly string[], number, number, readonly number[]])[] = [
    ["Gus's neck", "goat", ["coat", "shade"], 0.88, 1.2, BESIDE],
    ["Lola's neck", "llama", ["wool", "shade"], 1.4, 1.85, BESIDE],
    ["Humphrey's neck", "camel", ["coat", "shade"], 0.98, 1.4, BESIDE],
    ["Daisy's neck", "donkey", ["coat", "shade"], 0.88, 1.2, BESIDE],
    ["Nell's neck", "pelican", ["body", "shade"], 1, 1.3, [0.12, 0.13, 0.14]],
    ["Mabel's leg", "pig", ["skin", "shade"], 0.07, 0.35, [0.15, 0.2, 0.25]],
  ];
  it.each(GROWN)("lets %s grow out of the body, with no hard edge where the two meet", (_, species, coat, low, high, beside) => {
    const { body } = getFriendModel(species);
    const [one, other] = coat.map((name) => new THREE.Color(colours(species)[name]));
    /** Whether a colour lies between the two of the coat. */
    const inCoat = ({ r, g, b }: THREE.Color) => {
      const between = (at: number, a: number, z: number) => at > Math.min(a, z) - 0.01 && at < Math.max(a, z) + 0.01;
      return between(r, one.r, other.r) && between(g, one.g, other.g) && between(b, one.b, other.b);
    };
    let [sharpest, looked] = [0, 0];
    for (const x of beside.flatMap((far) => [-far, far])) {
      let below: ReturnType<typeof lookAlong>[number] | undefined;
      for (let y = low; y < high; y += 0.005) {
        const here = lookAlong(body, new THREE.Vector3(x, y, 10), AWAY)[0];
        if (here && below && inCoat(here.color) && inCoat(below.color) && Math.abs(here.point.z - below.point.z) < 0.03) {
          looked++;
          sharpest = Math.max(sharpest, here.lit.angleTo(below.lit));
        }
        below = here;
      }
    }
    expect(looked).toBeGreaterThan(100);
    expect(sharpest).toBeLessThan(0.2);
  });

  /** The friends of these islands who smile with a drawn mouth: whose, how high its corners are, and how wide it is. */
  const SMILING: readonly (readonly [string, Species, number, number])[] = [
    ["Otis", "otter", 1.07, 0.05],
    ["Opal", "octopus", 0.68, 0.085],
    ["Polly", "pufferfish", 0.46, 0.06],
    ["Ruby", "redpanda", 1.205, 0.045],
    ["Yuki", "snowleopard", 1.17, 0.04],
    ["Gus", "goat", 1.4, 0.05],
    ["Lola", "llama", 2.27, 0.035],
    ["Juno", "fennec", 1.14, 0.04],
    ["Zola", "cheetah", 1.135, 0.04],
    ["Roxy", "kangaroo", 1.33, 0.04],
    ["Humphrey", "camel", 2.0, 0.05],
    ["Daisy", "donkey", 1.38, 0.05],
    ["Bea", "beaver", 1.21, 0.035],
    ["Digby", "badger", 1.13, 0.035],
    ["Mabel", "pig", 1.17, 0.05],
    ["Sprout", "hamster", 1.17, 0.03],
    ["Wilf", "mole", 1.05, 0.03],
  ];
  it.each(SMILING)("draws %s's smile on the face, all of it, and hangs no part of it in the air under the chin", (_, species, high, wide) => {
    const { body } = getFriendModel(species);
    const { mouth } = colours(species);
    const [low, top] = [high - wide - 0.025, high + 0.025];
    const smile = painted(body, mouth).filter(({ x, y, z }) => Math.abs(x) < wide + 0.02 && y > low && y < top && z > 0);
    expect(smile.length).toBeGreaterThan(10);
    for (const corner of smile) {
      const face = lookAlong(body, new THREE.Vector3(corner.x, corner.y, 10), AWAY).find((each) => !sameColor(each.color, mouth));
      const where = `at (${corner.x.toFixed(3)}, ${corner.y.toFixed(3)})`;
      expect(face, `there is a face behind the smile ${where}`).toBeDefined();
      expect(corner.z - face!.point.z, `off the face ${where}`).toBeLessThan(0.035);
    }
    // And it is seen from one corner of it to the other.
    let [shown, columns] = [0, 0];
    for (let x = -wide + 0.0025; x < wide; x += 0.005) {
      columns++;
      let seen = false;
      for (let y = low; y < top && !seen; y += 0.004) {
        const here = seenFromTheFront(body, x, y);
        seen = !!here && sameColor(here.color, mouth);
      }
      if (seen) shown++;
    }
    expect(shown / columns).toBeGreaterThan(0.9);
  });

  it("joins Roxy's head to her body with a neck", () => {
    const { body } = getFriendModel("kangaroo");
    for (let y = 1.1; y < 1.35; y += 0.01) {
      const neck = lookAlong(body, new THREE.Vector3(10, y, 0.02), LEFTWARDS)[0];
      expect(neck, `there is something at ${y.toFixed(2)}`).toBeDefined();
      expect(neck.point.x, `at ${y.toFixed(2)}`).toBeGreaterThan(0.08);
    }
  });

  it("stands Roxy on her long feet, with nothing between them and her haunches", () => {
    const { body } = getFriendModel("kangaroo");
    for (let y = 0.02; y < 0.3; y += 0.005) {
      const leg = lookAlong(body, new THREE.Vector3(10, y, 0), LEFTWARDS)[0];
      expect(leg, `there is something at ${y.toFixed(3)}`).toBeDefined();
      expect(leg.point.x, `at ${y.toFixed(3)}`).toBeGreaterThan(0.2);
    }
  });

  it("runs the strap of Humphrey's mailbag down his other side and under his belly, where it does not stop in the air", () => {
    const { body } = getFriendModel("camel");
    const { strap } = FRIENDS.camel;
    for (const y of [1.5, 1.4, 1.3, 1.2, 1.1, 1.02]) {
      const seen = [-0.18, -0.16, -0.14].map((z) => lookAlong(body, new THREE.Vector3(-10, y, z), RIGHTWARDS)[0]);
      expect(seen.some((each) => each && sameColor(each.color, strap)), `strap at ${y}`).toBe(true);
    }
    // It lies against his side all the way down, and does not stand off it.
    for (const corner of painted(body, strap).filter((each) => each.x < -0.2 && each.y < 1.45 && each.y > 1.1)) {
      const [skin] = lookAlong(body, new THREE.Vector3(-10, corner.y, corner.z), RIGHTWARDS).filter((each) => !sameColor(each.color, strap));
      expect(skin.point.x - corner.x, `at ${corner.y.toFixed(2)}`).toBeLessThan(0.08);
    }
  });

  it("gives Arlo claws at the ends of his paws, where they can be seen", () => {
    const { arm } = getFriendModel("armadillo");
    const { claw, shade } = FRIENDS.armadillo;
    const claws = painted(arm, claw);
    expect(claws.length).toBeGreaterThan(10);
    const paw = painted(arm, shade);
    const middle = paw.reduce((sum, corner) => sum.add(corner), new THREE.Vector3()).divideScalar(paw.length);
    // They are on the front of the paw, below its middle, and each of them shows.
    for (const corner of claws) expect(corner.y).toBeLessThan(middle.y);
    const wide = new THREE.Box3().setFromPoints(claws);
    let shown = 0;
    for (let x = wide.min.x; x <= wide.max.x; x += 0.004) {
      const column = [...Array(20).keys()].map((k) => lookAlong(arm, new THREE.Vector3(x, wide.min.y + ((wide.max.y - wide.min.y) * k) / 19, 10), AWAY)[0]);
      if (column.some((each) => each && sameColor(each.color, claw))) shown++;
    }
    expect(shown).toBeGreaterThan(8);
  });

  it("lays Juno's blush on her white cheeks, a round spot on each and not a sliver at the edge of her face", () => {
    const juno = getFriendModel("fennec");
    const { cheek } = FRIENDS.fennec;
    for (const side of [-1, 1]) {
      const pink = painted(juno.body, cheek).filter((corner) => corner.x * side > 0);
      const middle = pink.reduce((sum, corner) => sum.add(corner), new THREE.Vector3()).divideScalar(pink.length);
      let [wide, high] = [0, 0];
      for (let i = -12; i <= 12; i++) {
        const across = seenFromTheFront(juno.body, middle.x + i * 0.005, middle.y);
        const up = seenFromTheFront(juno.body, middle.x, middle.y + i * 0.005);
        if (across && sameColor(across.color, cheek)) wide++;
        if (up && sameColor(up.color, cheek)) high++;
      }
      expect(wide, `across, on the side of ${side}`).toBeGreaterThan(12);
      expect(high, `up, on the side of ${side}`).toBeGreaterThan(8);
    }
  });

  it("shows the ridge along the top of Bea's hard hat, from the front of it over to the back", () => {
    const { body } = getFriendModel("beaver");
    const { hatShade } = FRIENDS.beaver;
    const straight = (from: THREE.Vector3, way: THREE.Vector3) => {
      const [first] = lookAlong(body, from, way);
      return !!first && sameColor(first.color, hatShade);
    };
    for (const x of [-0.02, 0, 0.02]) {
      for (let y = 1.62; y < 1.8; y += 0.02) expect(straight(new THREE.Vector3(x, y, 10), AWAY), `from the front at (${x}, ${y.toFixed(2)})`).toBe(true);
      for (let z = -0.26; z < 0.36; z += 0.02) expect(straight(new THREE.Vector3(x, 10, z), new THREE.Vector3(0, -1, 0)), `from above at (${x}, ${z.toFixed(2)})`).toBe(true);
    }
  });

  it("stands Hazel on her feet, with legs between them and her body", () => {
    const { body } = getFriendModel("woodpecker");
    for (const side of [-1, 1]) {
      for (let y = 0.02; y < 0.25; y += 0.01) expect(seenFromTheFront(body, side * 0.13, y), `something at ${y.toFixed(2)} on the side of ${side}`).not.toBeNull();
    }
  });

  it("runs the arms of Wilf's glasses along the sides of his head in one piece, and lets no end of them poke out of it", () => {
    const { body } = getFriendModel("mole");
    const { rims } = FRIENDS.mole;
    for (const [from, way] of [[10, LEFTWARDS], [-10, RIGHTWARDS]] as const) {
      const gold: boolean[] = [];
      for (let z = 0.5; z > -0.1; z -= 0.005) {
        gold.push([...Array(24).keys()].some((k) => {
          const [first] = lookAlong(body, new THREE.Vector3(from, 1.25 + k * 0.0035, z), way);
          return !!first && sameColor(first.color, rims);
        }));
      }
      const pieces = gold.filter((here, i) => here && !gold[i - 1]).length;
      expect(pieces, `pieces seen from ${from}`).toBe(1);
      // They reach well back from the rims, to where an ear would be.
      expect(gold.filter(Boolean).length * 0.005, `length seen from ${from}`).toBeGreaterThan(0.2);
    }
  });

  /** Tubes that end in a tip of another colour: whose, the two colours, from where it is looked at, and where the border lies. */
  const TIPPED: readonly (readonly [string, () => THREE.BufferGeometry, readonly [string, string], "front" | "side", readonly [number, number], readonly [number, number]])[] = [
    ["Nell's beak", () => getFriendModel("pelican").body, [FRIENDS.pelican.beak, FRIENDS.pelican.beakTip], "front", [-0.08, 0.08], [0.84, 0.96]],
    ["a fennec kit's tail", () => getLittleOneGeometry("kit"), [FRIENDS.kit.tail, FRIENDS.kit.tailTip], "side", [-0.58, -0.4], [0.33, 0.47]],
  ];
  it.each(TIPPED)("ends the tip of %s in one line, with no teeth along it", (_, model, colors, from, [left, right], [low, high]) => {
    const geometry = model();
    let bordered = 0;
    for (let y = low; y < high; y += 0.002) {
      const seen: string[] = [];
      for (let across = left; across <= right; across += 0.002) {
        const [first] = from === "front" ? lookAlong(geometry, new THREE.Vector3(across, y, 10), AWAY) : lookAlong(geometry, new THREE.Vector3(10, y, across), LEFTWARDS);
        const name = first && colors.find((each) => sameColor(first.color, each));
        if (name && name !== seen[seen.length - 1]) seen.push(name);
      }
      if (seen.length > 1) bordered++;
      expect(seen.length, `colours across it at ${y.toFixed(3)}`).toBeLessThan(4);
    }
    expect(bordered).toBeGreaterThan(0);
  });

  it("rings Zola's tail in straight bands, with no teeth along their edges", () => {
    const { body } = getFriendModel("cheetah");
    const { fur, ring, tailTip } = FRIENDS.cheetah;
    // Straight across it there is one colour, or two with one border between them on a slant.
    for (let y = 0.75; y < 1.2; y += 0.005) {
      const seen: string[] = [];
      for (let x = 0.73; x <= 0.86; x += 0.0065) {
        const here = seenFromTheFront(body, x, y);
        const name = here && [fur, ring, tailTip].find((each) => sameColor(here.color, each));
        if (name && name !== seen[seen.length - 1]) seen.push(name);
      }
      expect(seen.length, `colours across the tail at ${y.toFixed(3)}`).toBeGreaterThan(0);
      expect(seen.length, `colours across the tail at ${y.toFixed(3)}`).toBeLessThan(4);
    }
  });
});

describe("the little ones", () => {
  /** The little ones of the reef, the mountain, the canyon and the town. */
  const OF_THESE_ISLANDS = ["seafoal", "cub", "kit", "beaverkit"] as const;

  it.each(OF_THESE_ISLANDS)("puts a white shine in each eye of a %s, where whoever looks at it sees it", (kind) => {
    const baby = getLittleOneGeometry(kind);
    for (const side of [-1, 1]) {
      const eye = new THREE.Box3().setFromPoints(painted(baby, MILO.eye).filter((corner) => corner.z > 0.1 && corner.x * side > 0.02));
      let [white, dark] = [0, 0];
      for (let x = eye.min.x; x <= eye.max.x; x += 0.002) {
        for (let y = eye.min.y; y <= eye.max.y; y += 0.002) {
          const seen = seenFromTheFront(baby, x, y);
          if (seen && sameColor(seen.color, "#ffffff")) white++;
          if (seen && sameColor(seen.color, MILO.eye)) dark++;
        }
      }
      expect(white, `the eye on the side of ${side}`).toBeGreaterThan(12);
      expect(dark, `the eye on the side of ${side}`).toBeGreaterThan(white * 3);
    }
  });

  it.each(["cub", "kit", "beaverkit"] as const)("lets no flat end of a leg look out of a %s's body", (kind) => {
    const baby = getLittleOneGeometry(kind);
    const { position, color } = baby.attributes;
    const { leg, fur } = FRIENDS[kind] as unknown as Record<string, string>;
    const own = (i: number) => (baby.index ? baby.index.getX(i) : i);
    const corner = (i: number) => new THREE.Vector3().fromBufferAttribute(position, own(i));
    const seenAt: string[] = [];
    for (let i = 0; i < triangles(baby) * 3; i += 3) {
      const face = [corner(i), corner(i + 1), corner(i + 2)];
      const level = face.every(({ y }) => Math.abs(y - face[0].y) < 1e-5) && face[0].y > 0.1 && face[0].y < 0.3;
      if (!level || !sameColor(new THREE.Color().fromBufferAttribute(color, own(i)), leg ?? fur)) continue;
      const middle = face[0].clone().add(face[1]).add(face[2]).divideScalar(3);
      // Whether some place near its rim can be seen by anybody who walks round it and looks down on it a little.
      for (const each of face) {
        const spot = each.clone().lerp(middle, 0.1);
        for (let turn = 0; turn < 16; turn++) {
          const angle = (turn / 16) * Math.PI * 2;
          const out = new THREE.Vector3(Math.sin(angle), 0.5, Math.cos(angle)).normalize();
          raycaster.set(spot.clone().addScaledVector(out, 0.002), out);
          if (!raycaster.intersectObject(new THREE.Mesh(baby, material)).length) seenAt.push(`(${spot.x.toFixed(2)}, ${spot.y.toFixed(2)}, ${spot.z.toFixed(2)})`);
        }
      }
    }
    expect([...new Set(seenAt)]).toEqual([]);
  });

  it("gives a baby seahorse a snout, a little crest and a tail that curls forward under it", () => {
    const baby = getLittleOneGeometry("seafoal");
    const c = FRIENDS.seafoal;
    const eyes = painted(baby, MILO.eye).filter((corner) => corner.z > 0.1);
    const front = Math.max(...eyes.map((corner) => corner.z));
    const top = Math.max(...eyes.map((corner) => corner.y));
    const snout = painted(baby, c.snout);
    expect(snout.length).toBeGreaterThan(8);
    expect(Math.max(...snout.map((corner) => corner.z))).toBeGreaterThan(front + 0.06);
    const crest = painted(baby, c.crest);
    expect(crest.length).toBeGreaterThan(5);
    expect(Math.max(...crest.map((corner) => corner.y))).toBeGreaterThan(top + 0.08);
    const tail = painted(baby, c.tail);
    expect(tail.length).toBeGreaterThan(15);
    expect(Math.min(...tail.map((corner) => corner.y))).toBeLessThan(0.04);
    expect(Math.max(...tail.map((corner) => corner.z))).toBeGreaterThan(0.06);
  });

  it("has a model for the little ones of every world", () => {
    expect(LITTLE_KINDS.length).toBeGreaterThanOrEqual(4);
    for (const kind of LITTLE_KINDS) expect(() => getLittleOneGeometry(kind), kind).not.toThrow();
  });

  it.each(LITTLE_KINDS)("makes a %s small enough to trot along behind Milo, feet on the ground", (kind) => {
    const box = bounds(getLittleOneGeometry(kind));
    expect(box.min.y).toBeGreaterThan(-0.02);
    expect(box.min.y).toBeLessThan(0.05);
    expect(box.max.y).toBeGreaterThan(0.4);
    expect(box.max.y).toBeLessThan(0.75);
    expect(box.max.x - box.min.x).toBeLessThan(0.9);
    expect(box.max.z - box.min.z).toBeLessThan(0.9);
    expect(Math.abs(box.min.x + box.max.x)).toBeLessThan(0.02);
  });

  it.each(LITTLE_KINDS)("lets a %s look ahead with two dark eyes", (kind) => {
    const dark = painted(getLittleOneGeometry(kind), MILO.eye);
    const left = dark.filter((corner) => corner.x < -0.02 && corner.z > 0.1);
    const right = dark.filter((corner) => corner.x > 0.02 && corner.z > 0.1);
    expect(left.length).toBeGreaterThan(0);
    expect(right.length).toBe(left.length);
  });

  it.each(LITTLE_KINDS)("draws a %s in under 1,800 triangles", (kind) => {
    expect(triangles(getLittleOneGeometry(kind))).toBeLessThan(1800);
  });

  it("gives an elephant calf a little trunk in front of its face, and ears out to the sides", () => {
    const calf = getLittleOneGeometry("calf");
    const eyes = painted(calf, MILO.eye).filter((corner) => corner.z > 0.1 && Math.abs(corner.x) > 0.02);
    const eyeY = eyes.reduce((sum, corner) => sum + corner.y, 0) / eyes.length;
    const eyeFront = Math.max(...eyes.map((corner) => corner.z));
    for (const drop of [0.08, 0.16]) {
      const seen = seenFromTheFront(calf, 0, eyeY - drop);
      expect(seen, `${drop} below its eyes`).not.toBeNull();
      expect(seen!.z, `${drop} below its eyes`).toBeGreaterThan(eyeFront + 0.03);
    }
    const ears = painted(calf, FRIENDS.calf.earInside);
    expect(ears.filter((corner) => corner.x < -0.2).length).toBeGreaterThan(5);
    expect(ears.filter((corner) => corner.x > 0.2).length).toBeGreaterThan(5);
  });

  it.each(["calf", "pup", "mouseling"] as const)("lights a white shine in each eye of a %s, so that it looks at whoever looks at it", (kind) => {
    const baby = getLittleOneGeometry(kind);
    const eyes = painted(baby, MILO.eye);
    for (const side of [-1, 1]) {
      const eye = new THREE.Box3().setFromPoints(eyes.filter((corner) => corner.x * side > 0));
      const white = between(eye.min.x, eye.max.x, 24).flatMap((x) => between(eye.min.y, eye.max.y, 24).filter((y) => sameColor(seenFromTheFront(baby, x, y)!.color, "#ffffff")));
      expect(white.length, `side ${side}`).toBeGreaterThan(10);
    }
  });

  it.each(["calf", "pup"] as const)("stands a %s on four soft legs, with no flat end of one looking out of its body", (kind) => {
    const baby = getLittleOneGeometry(kind);
    const legs = facesOf(baby).filter((face) => face.is(FRIENDS[kind].shade) && face.middle.y > 0.03 && face.middle.y < 0.24 && face.middle.z > -0.28);
    expect(legs.length).toBeGreaterThan(40);
    for (const face of legs) expect(face.looks.y, `at ${face.middle.toArray().map((value) => value.toFixed(2)).join(", ")}`).toBeLessThan(0.99);
  });

  it("sits a baby mouse on its four feet, with no gap between them and its body", () => {
    const baby = getLittleOneGeometry("mouseling");
    const feet = painted(baby, FRIENDS.mouseling.ear).filter((corner) => corner.y < 0.12);
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        const own = new THREE.Box3().setFromPoints(feet.filter((corner) => corner.x * side > 0 && (corner.z + 0.05) * end > 0));
        const middle = own.getCenter(new THREE.Vector3());
        for (const y of between(middle.y, 0.2, 32)) {
          const seen = fromTheSide(baby, side, middle.z, y);
          expect(seen !== null && seen.p.x * side > 0, `at ${middle.z.toFixed(2)}, ${y.toFixed(3)}`).toBe(true);
        }
      }
    }
  });

  it("gives a baby mouse round ears, pink inside, and a little tail behind it", () => {
    const baby = getLittleOneGeometry("mouseling");
    const c = FRIENDS.mouseling;
    const pink = painted(baby, c.earInside);
    const left = pink.filter((corner) => corner.x < 0);
    const right = pink.filter((corner) => corner.x > 0);
    expect(right.length).toBeGreaterThan(5);
    expect(left.length).toBe(right.length);
    // The ears stand up over its eyes.
    const eyes = painted(baby, MILO.eye).filter((corner) => corner.z > 0.1);
    const eyeY = Math.max(...eyes.map((corner) => corner.y));
    expect(Math.max(...pink.map((corner) => corner.y))).toBeGreaterThan(eyeY + 0.08);
    const tail = painted(baby, c.tail);
    expect(tail.length).toBeGreaterThan(10);
    expect(Math.min(...tail.map((corner) => corner.z))).toBeLessThan(-0.2);
  });

  it("gives a hoglet prickles on its back and a bare little face", () => {
    const hoglet = getLittleOneGeometry("hoglet");
    const tips = painted(hoglet, FRIENDS.hoglet.spikeTip);
    expect(tips.length).toBeGreaterThan(15);
    // Nothing prickly ahead of its eyes.
    const eyes = painted(hoglet, MILO.eye);
    const eyeLine = Math.min(...eyes.map((corner) => corner.z));
    for (const tip of tips) expect(tip.z).toBeLessThan(eyeLine);
  });

  it.each<LittleKind>(["duckling", "chick", "hatchling", "hoglet", "trike"])("puts a small white shine into each eye of a %s", (kind) => {
    const little = getLittleOneGeometry(kind);
    for (const side of [-1, 1]) {
      const eye = painted(little, MILO.eye).filter((corner) => corner.x * side > 0.02 && corner.z > 0.1);
      const middle = eye.reduce((sum, corner) => sum.add(corner), new THREE.Vector3()).divideScalar(eye.length);
      let shine = 0;
      for (let x = -0.015; x <= 0.0151; x += 0.003) for (let y = -0.015; y <= 0.0151; y += 0.003) if (sameColor(seenFromTheFront(little, middle.x + x, middle.y + y)!.color, "#ffffff")) shine++;
      expect(shine).toBeGreaterThan(5);
      expect(shine).toBeLessThan(50);
    }
  });

  it("shows the pale tummy of a baby triceratops between its front legs, from under its chin down", () => {
    const trike = getLittleOneGeometry("trike");
    for (const y of [0.08, 0.095, 0.11, 0.125, 0.14]) for (const x of [-0.035, 0, 0.035]) expect(sameColor(seenFromTheFront(trike, x, y)!.color, FRIENDS.trike.belly), `at ${x}, ${y}`).toBe(true);
  });

  it("gives a fennec kit great big ears, pink inside, and a dark-tipped tail behind it", () => {
    const kit = getLittleOneGeometry("kit");
    const c = FRIENDS.kit;
    const eyes = painted(kit, MILO.eye).filter((corner) => corner.z > 0.1 && Math.abs(corner.x) > 0.02);
    const eyeY = eyes.reduce((sum, corner) => sum + corner.y, 0) / eyes.length;
    const eyeX = Math.max(...eyes.map((corner) => corner.x));
    const pink = painted(kit, c.earInside);
    const right = pink.filter((corner) => corner.x > 0);
    expect(right.length).toBeGreaterThan(5);
    expect(pink.filter((corner) => corner.x < 0).length).toBe(right.length);
    // The ears are nearly as tall as the rest of its head, and stand wide apart.
    expect(Math.max(...pink.map((corner) => corner.y))).toBeGreaterThan(eyeY + 0.16);
    expect(Math.max(...right.map((corner) => corner.x))).toBeGreaterThan(eyeX * 1.6);
    const tip = painted(kit, c.tailTip);
    expect(tip.length).toBeGreaterThan(5);
    for (const corner of tip) expect(corner.z).toBeLessThan(-0.12);
  });

  it("gives a fennec kit a racing cap and a scarf in a colour the canyon's sand never has, seen from every side and from above", () => {
    const kit = getLittleOneGeometry("kit");
    const { cap, capPeak, scarf } = FRIENDS.kit;
    const [found, sand] = [new THREE.Color(), new THREE.Color()];
    for (const worn of [cap, scarf]) {
      for (const ground of [CANYON_GROUND.sand, CANYON_GROUND.sandLight, CANYON_GROUND.sandDeep]) {
        found.set(worn);
        sand.set(ground);
        // Sand is red before it is blue; these are the other way round, by a long way.
        expect(found.b - found.r, worn).toBeGreaterThan(0.25);
        expect(sand.r - sand.b, ground).toBeGreaterThan(0.25);
      }
    }
    // Looked at as Milo's camera does, from above and any side, a good part of what is seen is cap or scarf.
    const mesh = new THREE.Mesh(kit, new THREE.MeshBasicMaterial({ vertexColors: true }));
    const colours = kit.attributes.color;
    for (let side = 0; side < 8; side++) {
      const turn = (side * Math.PI) / 4;
      const along = new THREE.Vector3(Math.sin(turn) * Math.cos(0.4), -Math.sin(0.4), Math.cos(turn) * Math.cos(0.4));
      const across = new THREE.Vector3(Math.cos(turn), 0, -Math.sin(turn));
      const up = new THREE.Vector3().crossVectors(along, across).normalize();
      let all = 0;
      let bright = 0;
      for (let x = -0.4; x <= 0.4; x += 0.02) for (let y = -0.4; y <= 0.4; y += 0.02) {
        const from = new THREE.Vector3(0, 0.3, 0).addScaledVector(along, -3).addScaledVector(across, x).addScaledVector(up, y);
        const hit = new THREE.Raycaster(from, along).intersectObject(mesh)[0];
        if (!hit) continue;
        all++;
        const colour = new THREE.Color().fromBufferAttribute(colours, hit.face!.a);
        if ([cap, capPeak, scarf].some((worn) => sameColor(colour, worn))) bright++;
      }
      expect(bright / all, `turned by ${side * 45} degrees`).toBeGreaterThan(0.2);
    }
    // Its face stays free: the cap ends over its eyes.
    const eyes = painted(kit, MILO.eye).filter((corner) => corner.z > 0.1);
    for (const eye of eyes) expect(sameColor(seenFromTheFront(kit, eye.x, eye.y)!.color, cap)).toBe(false);
  });

  it("gives a red panda cub a white face, ears that are white inside, and a ringed tail behind it", () => {
    const cub = getLittleOneGeometry("cub");
    const c = FRIENDS.cub;
    const eyes = painted(cub, MILO.eye).filter((corner) => corner.z > 0.1 && Math.abs(corner.x) > 0.02);
    const eyeY = eyes.reduce((sum, corner) => sum + corner.y, 0) / eyes.length;
    const eyeX = Math.max(...eyes.map((corner) => corner.x));
    // Its muzzle is white, under and between its eyes, beside its nose.
    for (const side of [-1, 1]) {
      const seen = seenFromTheFront(cub, side * eyeX * 0.55, eyeY - 0.07);
      expect(seen, "there is a muzzle there").not.toBeNull();
      expect(sameColor(seen!.color, c.face)).toBe(true);
    }
    // The white inside each ear reaches up well above its brows, on both sides.
    const white = painted(cub, c.earInside);
    for (const side of [-1, 1]) {
      const top = Math.max(...white.filter((corner) => corner.x * side > 0.04).map((corner) => corner.y));
      expect(top).toBeGreaterThan(eyeY + 0.1);
    }
    const rings = painted(cub, c.tailRing);
    expect(rings.length).toBeGreaterThan(15);
    for (const corner of rings) expect(corner.z).toBeLessThan(-0.12);
  });
  it("gives a beaver kit small round ears, two front teeth and a flat tail on the ground behind it", () => {
    const kit = getLittleOneGeometry("beaverkit");
    const c = FRIENDS.beaverkit;
    const eyes = painted(kit, MILO.eye).filter((corner) => corner.z > 0.1 && Math.abs(corner.x) > 0.02);
    const eyeY = eyes.reduce((sum, corner) => sum + corner.y, 0) / eyes.length;
    const eyeFront = Math.max(...eyes.map((corner) => corner.z));
    const ears = painted(kit, c.earInside);
    const right = ears.filter((corner) => corner.x > 0);
    expect(right.length).toBeGreaterThan(5);
    expect(ears.filter((corner) => corner.x < 0).length).toBe(right.length);
    expect(Math.min(...ears.map((corner) => corner.y))).toBeGreaterThan(eyeY);
    const teeth = painted(kit, c.teeth);
    expect(teeth.filter((corner) => corner.x > 0).length).toBeGreaterThan(5);
    expect(teeth.filter((corner) => corner.x < 0).length).toBe(teeth.filter((corner) => corner.x > 0).length);
    expect(Math.max(...teeth.map((corner) => corner.y))).toBeLessThan(eyeY - 0.05);
    expect(Math.max(...teeth.map((corner) => corner.z))).toBeGreaterThan(eyeFront);
    const tail = new THREE.Box3().setFromPoints(painted(kit, c.tail));
    expect(painted(kit, c.tail).length).toBeGreaterThan(15);
    expect(tail.min.y).toBeLessThan(0.03);
    expect(tail.max.y).toBeLessThan(0.08);
    expect(tail.min.z).toBeLessThan(-0.25);
    expect(tail.max.x - tail.min.x).toBeGreaterThan(0.1);
  });
});
