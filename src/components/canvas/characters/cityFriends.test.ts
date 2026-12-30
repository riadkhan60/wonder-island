import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { apart } from "@/test/colours";
import { bounds, corners, facesOf, paintedIn, runs, triangles } from "@/test/models";
import { FRIEND_SIGNS, FRIENDS, MILO } from "../lib/palette";
import { GROUND, PAVING } from "../worlds/city/palette";
import { cityFriends, buildJoey } from "./cityFriends";

const FRIENDS_HERE = cityFriends();
const KINDS = Object.keys(FRIENDS_HERE) as (keyof typeof FRIENDS_HERE)[];
const ALL = Object.fromEntries(KINDS.map((kind) => [kind, FRIENDS_HERE[kind]()])) as Record<keyof typeof FRIENDS_HERE, ReturnType<(typeof FRIENDS_HERE)["koala"]>>;

const middle = (points: readonly THREE.Vector3[]) => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
  z: points.reduce((sum, p) => sum + p.z, 0) / points.length,
});
const sides = (points: readonly THREE.Vector3[]) => ({ left: points.filter((p) => p.x > 0.02).length, right: points.filter((p) => p.x < -0.02).length });

const BOTH_SIDES = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
/** What someone meets who looks at a model along a line: how far off it is, and its colour. */
function seenAlong(geometry: THREE.BufferGeometry, from: THREE.Vector3, way: THREE.Vector3): { distance: number; colour: string } | null {
  const [hit] = new THREE.Raycaster(from, way.clone().normalize()).intersectObject(new THREE.Mesh(geometry, BOTH_SIDES));
  return hit ? { distance: hit.distance, colour: `#${new THREE.Color().fromBufferAttribute(geometry.attributes.color as THREE.BufferAttribute, hit.face!.a).getHexString()}` } : null;
}
/** The colour someone standing in front of a model sees at (x, y). */
const seenAt = (geometry: THREE.BufferGeometry, x: number, y: number) => seenAlong(geometry, new THREE.Vector3(x, y, 10), new THREE.Vector3(0, 0, -1))?.colour ?? null;
/** A model without what it has in some colours. */
const without = (geometry: THREE.BufferGeometry, ...colours: string[]) =>
  new THREE.Mesh(new THREE.BufferGeometry().setFromPoints(facesOf(geometry).filter((face) => !colours.some(face.is)).flatMap((face) => face.corners)), BOTH_SIDES);
/** How far a point is from the nearest place on a model. */
function offSkin(skin: THREE.Mesh, p: THREE.Vector3): number {
  const { position } = skin.geometry.attributes;
  const [face, near] = [new THREE.Triangle(), new THREE.Vector3()];
  let least = Infinity;
  for (let i = 0; i < position.count; i += 3) least = Math.min(least, face.setFromAttributeAndIndices(position, i, i + 1, i + 2).closestPointToPoint(p, near).distanceTo(p));
  return least;
}
/** How much of what a model has in one colour can be seen: the share of its faces with nothing of the model in front of them. */
function shown(geometry: THREE.BufferGeometry, colour: string): number {
  const mesh = new THREE.Mesh(geometry, BOTH_SIDES);
  const faces = facesOf(geometry).filter((face) => face.is(colour));
  return faces.filter(({ middle: at, looks }) => new THREE.Raycaster(at.clone().addScaledVector(looks, 1e-3), looks).intersectObject(mesh).length === 0).length / faces.length;
}
/** How many edges there are between faces of one colour and faces of another. */
function borders(geometry: THREE.BufferGeometry, one: string, other: string): number {
  const key = (p: THREE.Vector3) => p.toArray().map((v) => Math.round(v * 1e4)).join();
  const met = new Map<string, Set<string>>();
  for (const face of facesOf(geometry)) {
    const colour = face.is(one) ? one : face.is(other) ? other : null;
    if (colour) for (let i = 0; i < 3; i++) {
      const edge = [key(face.corners[i]), key(face.corners[(i + 1) % 3])].sort().join("|");
      met.set(edge, (met.get(edge) ?? new Set()).add(colour));
    }
  }
  return [...met.values()].filter((colours) => colours.size === 2).length;
}

describe("the friends of Cogwheel City", () => {
  it("are the seven the city has: a koala, a lynx, a crow, a gorilla, a gecko, a lemur and a platypus", () => {
    expect(KINDS).toEqual(["koala", "lynx", "crow", "gorilla", "gecko", "lemur", "platypus"]);
  });

  it("stand on the ground, look ahead, and have pink cheeks and a smile", () => {
    for (const kind of KINDS) {
      const model = ALL[kind];
      const box = bounds(corners(model.body));
      expect(Math.abs(box.min.y), kind).toBeLessThan(0.03);
      expect(box.max.y, kind).toBeCloseTo(model.height, 2);
      const eyes = corners(model.eyes);
      expect(Math.min(...eyes.map((p) => p.z)), kind).toBeGreaterThan(0);
      expect(sides(eyes).left, kind).toBe(sides(eyes).right);
      const cheeks = paintedIn(model.body, FRIENDS[kind].cheek);
      expect(sides(cheeks).left, kind).toBeGreaterThan(8);
      expect(sides(cheeks).right, kind).toBe(sides(cheeks).left);
      const smile = paintedIn(model.body, FRIENDS[kind].mouth);
      expect(middle(smile).z, kind).toBeGreaterThan(0.2);
      expect(middle(smile).y, kind).toBeLessThan(model.rig.eyes[1]);
      // A smile, not a frown: its ends are higher than its middle.
      const ends = smile.filter((p) => Math.abs(p.x) > Math.max(...smile.map((q) => q.x)) * 0.8);
      const dip = smile.filter((p) => Math.abs(p.x) < Math.max(...smile.map((q) => q.x)) * 0.3);
      expect(middle(ends).y, kind).toBeGreaterThan(middle(dip).y);
    }
  });

  it("give Kora big round ears, pale and fluffy inside, a large dark nose, an apron with a pouch and a sprig of gum leaves", () => {
    const { body, rig } = ALL.koala;
    const c = FRIENDS.koala;
    const inside = paintedIn(body, c.earInside);
    expect(sides(inside).left).toBe(sides(inside).right);
    const ear = bounds(inside.filter((p) => p.x > 0));
    expect(middle(inside).y).toBeGreaterThan(rig.eyes[1]);
    expect(ear.max.x).toBeGreaterThan(0.55);
    expect(ear.max.y - ear.min.y).toBeGreaterThan(0.28);
    // The nose: taller than it is wide, in the middle, in front of everything else in her face.
    const nose = bounds(paintedIn(body, c.nose));
    expect(nose.max.y - nose.min.y).toBeGreaterThan((nose.max.x - nose.min.x) * 1.2);
    expect(Math.abs(nose.min.x + nose.max.x)).toBeLessThan(0.02);
    expect(nose.max.z).toBeGreaterThan(Math.max(...corners(body).filter((p) => p.y > 1).map((p) => p.z)) - 0.02);
    const pouch = bounds(paintedIn(body, c.pouch));
    expect(pouch.max.z).toBeGreaterThan(0.35);
    expect(pouch.max.y).toBeLessThan(rig.armRight[1]);
    // The leaves sit by one ear only.
    const leaves = paintedIn(body, c.leaf).filter((p) => p.y > rig.eyes[1]);
    expect(leaves.length).toBeGreaterThan(10);
    expect(Math.min(sides(leaves).left, sides(leaves).right)).toBe(0);
  });

  it("carry the straps of Kora's and Gordon's aprons all the way round behind their necks, lying on them", () => {
    const [apron, strap] = [FRIENDS.koala.apron, FRIENDS.gorilla.strap];
    for (const [kind, colour, low, high] of [["koala", apron, 0.9, 1.12], ["gorilla", strap, 1.2, 1.5]] as const) {
      const { body } = ALL[kind];
      const skin = without(body, colour);
      for (const x of [-0.2, -0.1, 0, 0.1, 0.2]) {
        const seen = Array.from({ length: 40 }, (_, i) => seenAlong(body, new THREE.Vector3(x, low + ((high - low) * i) / 39, -10), new THREE.Vector3(0, 0, 1))?.colour);
        expect(seen, `${kind} from behind at ${x}`).toContain(colour);
      }
      // Above the apron itself there is only the strap.
      for (const p of paintedIn(body, colour).filter((q) => q.y > low + 0.05)) expect(offSkin(skin, p), `${kind} ${p.toArray().map((v) => v.toFixed(2)).join()}`).toBeLessThan(0.06);
    }
  });

  it("pass the strap of Jett's goggles below her ears, not through them", () => {
    const { body } = ALL.lynx;
    for (const side of [-1, 1]) {
      const seen = Array.from({ length: 50 }, (_, i) => seenAlong(body, new THREE.Vector3(side * 10, 1.36 + i * 0.005, 0), new THREE.Vector3(-side, 0, 0))?.colour);
      // All six centimetres of it are to be seen where it goes by an ear.
      expect(seen.filter((colour) => colour === FRIENDS.lynx.strap).length * 0.005, `${side}`).toBeGreaterThan(0.05);
    }
  });

  it("give Jett pointed ears with dark tufts, a ruff either side of her face, goggles pushed up and a scarf that flies out behind", () => {
    const { body, rig, height } = ALL.lynx;
    const c = FRIENDS.lynx;
    const tufts = paintedIn(body, c.tuft).filter((p) => p.y > rig.eyes[1] + 0.3);
    expect(sides(tufts).left).toBe(sides(tufts).right);
    expect(bounds(tufts).max.y).toBeCloseTo(height, 2);
    const ruff = paintedIn(body, c.ruff).filter((p) => Math.abs(p.x) > 0.33);
    expect(sides(ruff).left).toBeGreaterThan(5);
    expect(sides(ruff).left).toBe(sides(ruff).right);
    expect(middle(ruff).y).toBeLessThan(rig.eyes[1]);
    const lenses = paintedIn(body, c.lens);
    expect(sides(lenses).left).toBe(sides(lenses).right);
    expect(Math.min(...lenses.map((p) => p.y))).toBeGreaterThan(rig.eyes[1] + 0.06);
    expect(Math.min(...paintedIn(body, c.scarf).map((p) => p.z))).toBeLessThan(-0.5);
    expect(paintedIn(body, c.spot).length).toBeGreaterThan(40);
    // A lynx's tail is short: a stump with a dark tip.
    const tip = paintedIn(body, c.tailTip);
    expect(Math.min(...tip.map((p) => p.z))).toBeGreaterThan(-0.65);
  });

  it("give Ada a strong beak, a pale ring round each eye, and a belt with a spanner and a screwdriver", () => {
    const { body, rig } = ALL.crow;
    const c = FRIENDS.crow;
    const beak = bounds(paintedIn(body, c.beak));
    expect(beak.max.z).toBeGreaterThan(0.6);
    expect(beak.max.z - beak.min.z).toBeGreaterThan((beak.max.x - beak.min.x) * 1.3);
    const rings = paintedIn(body, c.eyeRing);
    expect(sides(rings).left).toBe(sides(rings).right);
    expect(Math.abs(middle(rings).y - rig.eyes[1])).toBeLessThan(0.04);
    // Without it a dark eye would be lost on dark feathers.
    expect(apart(c.eyeRing, MILO.eye)).toBeGreaterThan(0.4);
    expect(apart(c.eyeRing, c.body)).toBeGreaterThan(0.3);
    const belt = bounds(paintedIn(body, c.belt));
    for (const tool of [c.spanner, c.handle]) {
      const at = middle(paintedIn(body, tool));
      expect(Math.abs(at.y - (belt.min.y + belt.max.y) / 2)).toBeLessThan(0.25);
      expect(at.z).toBeGreaterThan(-0.1);
    }
    // One on her left and one on her right.
    expect(middle(paintedIn(body, c.spanner)).x * middle(paintedIn(body, c.handle)).x).toBeLessThan(0);
  });

  it("make Gordon the biggest of them, silver down his back, with long heavy arms and a brass cog on his apron", () => {
    const { body, arm, rig, height, radius } = ALL.gorilla;
    const c = FRIENDS.gorilla;
    for (const kind of KINDS.filter((other) => other !== "gorilla")) {
      expect(height, kind).toBeGreaterThan(ALL[kind].height);
      expect(radius, kind).toBeGreaterThan(ALL[kind].radius);
    }
    // From behind, between his shoulders, silver is what you see.
    const back = facesOf(body).filter((face) => Math.abs(face.middle.x) < 0.3 && face.middle.y > 0.8 && face.middle.y < 1.25);
    const last = Math.min(...back.map((face) => face.middle.z));
    expect(back.filter((face) => face.middle.z < last + 0.03).every((face) => face.is(c.silver))).toBe(true);
    const reach = bounds(corners(arm));
    expect(rig.armRight[1] + reach.min.y).toBeLessThan(height * 0.28);
    expect(reach.max.x - reach.min.x).toBeGreaterThan(0.28);
    const cog = bounds(paintedIn(body, c.cog));
    expect(cog.min.z).toBeGreaterThan(0.2);
    expect(cog.max.x - cog.min.x).toBeGreaterThan(0.18);
    // Never a frown: his brow is over his eyes, not on them.
    expect(Math.min(...paintedIn(body, c.brow).map((p) => p.y))).toBeGreaterThan(rig.eyes[1] + 0.02);
  });

  it("hang a string of little lamps in five colours round Greta's neck, dot her with orange and round off her toes", () => {
    const { body, arm, rig } = ALL.gecko;
    const c = FRIENDS.gecko;
    const lamps = [c.lampA, c.lampB, c.lampC, c.lampD, c.lampE];
    lamps.forEach((a, i) => lamps.slice(i + 1).forEach((b) => expect(apart(a, b), `${a} and ${b}`).toBeGreaterThan(0.12)));
    for (const lamp of lamps) {
      const at = middle(paintedIn(body, lamp));
      expect(at.z, lamp).toBeGreaterThan(0.15);
      expect(at.y, lamp).toBeLessThan(rig.eyes[1] - 0.2);
    }
    const spots = paintedIn(body, c.spot);
    expect(sides(spots).left).toBeGreaterThan(20);
    expect(sides(spots).right).toBeGreaterThan(20);
    const pads = paintedIn(body, c.pad).filter((p) => p.y < 0.12);
    expect(sides(pads).left).toBeGreaterThan(20);
    expect(sides(pads).left).toBe(sides(pads).right);
    expect(paintedIn(arm, c.pad).length).toBeGreaterThan(20);
    // Her tail curls up at its end.
    const tail = corners(body).filter((p) => p.z < -0.45);
    expect(Math.max(...tail.map((p) => p.y))).toBeGreaterThan(0.45);
  });

  it("lay the string of Greta's lamps on her shoulders all the way round, not in the air", () => {
    const { body } = ALL.gecko;
    const c = FRIENDS.gecko;
    const skin = without(body, c.cord, c.lampA, c.lampB, c.lampC, c.lampD, c.lampE);
    for (const p of paintedIn(body, c.cord)) expect(offSkin(skin, p), p.toArray().map((v) => v.toFixed(2)).join()).toBeLessThan(0.045);
    for (const lamp of [c.lampA, c.lampB, c.lampC, c.lampD, c.lampE]) expect(shown(body, lamp), lamp).toBeGreaterThan(0.45);
  });

  it("change the colour of Greta's and Iris's tails along clean rings", () => {
    // Nine bands meet along eight rings, and thirteen along twelve, each ring with the eight corners of the tail.
    expect(borders(ALL.gecko.body, FRIENDS.gecko.skin, FRIENDS.gecko.spot)).toBe(8 * 8);
    expect(borders(ALL.lemur.body, FRIENDS.lemur.ringDark, FRIENDS.lemur.ringPale)).toBe(12 * 8);
  });

  it("show a whole ring of amber round each of Iris's eyes, and dark fur all round that", () => {
    const { body, rig } = ALL.lemur;
    const c = FRIENDS.lemur;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const [across, up] = [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)];
        expect(seenAt(body, side * 0.135 + across * 0.055, rig.eyes[1] + up * 0.058), `${side}, ${i}`).toBe(c.amber);
        expect(seenAt(body, side * 0.135 + across * 0.078, rig.eyes[1] + up * 0.088), `${side}, ${i}`).toBe(c.mask);
      }
    }
  });

  it("keep Iris's arms under her cape while she stands", () => {
    const { body, arm, armRest, rig } = ALL.lemur;
    const cape = new THREE.Mesh(body, BOTH_SIDES);
    const hem = Math.min(...paintedIn(body, FRIENDS.lemur.capeShade).map((p) => p.y));
    for (const p of corners(arm).map((q) => q.applyAxisAngle(new THREE.Vector3(0, 0, 1), armRest).add(new THREE.Vector3(...rig.armRight)))) {
      if (p.y < hem + 0.03) continue;
      const out = new THREE.Vector3(p.x, 0, p.z).normalize();
      expect(new THREE.Raycaster(p, out).intersectObject(cape).length, p.toArray().map((v) => v.toFixed(2)).join()).toBeGreaterThan(0);
    }
  });

  it("ring Iris's long tail dark and pale by turns, higher than her eyes, and hang a little mirror round her neck", () => {
    const { body, rig } = ALL.lemur;
    const c = FRIENDS.lemur;
    const tail = facesOf(body).filter((face) => (face.is(c.ringDark) || face.is(c.ringPale)) && face.middle.z < -0.3);
    expect(Math.max(...tail.map((face) => face.middle.y))).toBeGreaterThan(rig.eyes[1]);
    const up = tail.filter((face) => face.middle.y > 0.5).sort((a, b) => a.middle.y - b.middle.y);
    const row = Array.from({ length: 24 }, (_, i) => 0.55 + i * 0.045).map((y) => up.filter((face) => Math.abs(face.middle.y - y) < 0.05).filter((face) => face.is(c.ringDark)).length > up.filter((face) => Math.abs(face.middle.y - y) < 0.05).length / 2);
    expect(runs(row)).toBeGreaterThanOrEqual(4);
    const eyes = paintedIn(body, c.amber);
    expect(sides(eyes).left).toBe(sides(eyes).right);
    expect(Math.abs(middle(eyes).y - rig.eyes[1])).toBeLessThan(0.03);
    const mirror = facesOf(body).filter((face) => face.is(c.mirror) && face.looks.z > 0.8);
    expect(mirror.length).toBeGreaterThan(4);
    expect(middle(mirror.map((face) => face.middle)).y).toBeLessThan(rig.eyes[1] - 0.3);
    // As tall as it is wide, seen from in front: she wears it facing out.
    const seen = bounds(mirror.flatMap((face) => [...face.corners]));
    expect(seen.max.y - seen.min.y).toBeGreaterThan(0.14);
    expect((seen.max.y - seen.min.y) / (seen.max.x - seen.min.x)).toBeGreaterThan(0.85);
  });

  it("give Pascal a wide flat bill, a flat tail, and a cap of four colours with a propeller on top", () => {
    const { body, rig, height } = ALL.platypus;
    const c = FRIENDS.platypus;
    const bill = bounds(paintedIn(body, c.bill));
    expect(bill.max.x - bill.min.x).toBeGreaterThan(0.44);
    expect(bill.max.x - bill.min.x).toBeGreaterThan((bill.max.y - bill.min.y) * 1.6);
    expect(bill.max.z).toBeGreaterThan(0.6);
    expect(bill.max.y).toBeLessThan(rig.eyes[1]);
    const tail = bounds(paintedIn(body, c.tail));
    expect(tail.max.y - tail.min.y).toBeLessThan((tail.max.z - tail.min.z) * 0.6);
    const quarters = [c.capA, c.capB, c.capC, c.capD].map((colour) => middle(paintedIn(body, colour)));
    // Each colour has a quarter of its own.
    expect(new Set(quarters.map((q) => `${q.x > 0},${q.z > 0.04}`)).size).toBe(4);
    const blades = bounds(paintedIn(body, c.propeller));
    expect(blades.max.y).toBeGreaterThan(height - 0.06);
    expect(blades.max.x - blades.min.x).toBeGreaterThan(0.3);
  });

  it("cut Pascal's cap into its four colours along straight lines, the front ones from the back ones", () => {
    const { body } = ALL.platypus;
    const c = FRIENDS.platypus;
    expect(Math.min(...paintedIn(body, c.capA, c.capC).map((p) => p.z))).toBeGreaterThan(-0.03);
    expect(Math.max(...paintedIn(body, c.capB, c.capD).map((p) => p.z))).toBeLessThan(0.03);
  });

  it("stand Pascal on two short legs, with no daylight between him and his feet", () => {
    const { body } = ALL.platypus;
    for (const side of [-1, 1]) for (const y of [0.06, 0.075, 0.09]) expect(seenAt(body, side * 0.21, y), `${side}, ${y}`).not.toBeNull();
    for (const y of [0.075, 0.09]) expect(seenAlong(body, new THREE.Vector3(10, y, 0.03), new THREE.Vector3(-1, 0, 0)), `${y}`).not.toBeNull();
  });

  it("tie Pascal's bow tie at his neck and draw his smile on his bill and his face, neither of them in the air", () => {
    const { body } = ALL.platypus;
    const { tie, mouth } = FRIENDS.platypus;
    const skin = without(body, tie, mouth);
    // The back of the knot in the middle of the tie.
    const knot = paintedIn(body, tie).filter((p) => Math.abs(p.x) < 0.02);
    const back = Math.min(...knot.map((p) => p.z));
    for (const p of knot.filter((q) => q.z < back + 0.005)) expect(offSkin(skin, p)).toBeLessThan(0.02);
    for (const p of paintedIn(body, mouth)) expect(offSkin(skin, p), p.toArray().map((v) => v.toFixed(2)).join()).toBeLessThan(0.03);
  });

  it("have skins that face outwards: nothing is lit from inside", () => {
    for (const kind of KINDS) {
      const faces = facesOf(ALL[kind].body);
      const about = middle(corners(ALL[kind].body));
      const outward = faces.filter((f) => f.looks.x * (f.middle.x - about.x) + f.looks.z * (f.middle.z - about.z) + f.looks.y * (f.middle.y - about.y) > 0);
      expect(outward.length / faces.length, kind).toBeGreaterThan(0.6);
    }
  });

  it("have signs plainly apart from one another", () => {
    const ids = ["kora", "jett", "ada", "gordon", "greta", "iris", "pascal"] as const;
    ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => expect(apart(FRIEND_SIGNS[a], FRIEND_SIGNS[b]), `${a} and ${b}`).toBeGreaterThan(0.12)));
  });
});

describe("a joey", () => {
  const joey = buildJoey();
  const c = FRIENDS.joey;

  it("is Kora in little: the same big round ears and dark nose, less than half as tall", () => {
    const box = bounds(corners(joey));
    expect(box.max.y).toBeLessThan(ALL.koala.height * 0.45);
    const inside = paintedIn(joey, c.earInside);
    expect(sides(inside).left).toBe(sides(inside).right);
    expect(sides(inside).left).toBeGreaterThan(8);
    const nose = bounds(paintedIn(joey, c.nose));
    expect(nose.max.y - nose.min.y).toBeGreaterThan(nose.max.x - nose.min.x);
    expect(apart(c.fur, FRIENDS.koala.fur)).toBeLessThan(0.12);
  });

  it("has its neckerchief tied round the outside of its neck, where it shows from both sides and from behind", () => {
    // The other half of the ring is in the crease.
    expect(shown(joey, c.scarf)).toBeGreaterThan(0.25);
    for (const side of [-1, 1]) {
      const seen = Array.from({ length: 50 }, (_, i) => seenAlong(joey, new THREE.Vector3(side * 10, 0.2 + i * 0.005, 0.02), new THREE.Vector3(-side, 0, 0))?.colour);
      expect(seen, `${side}`).toContain(c.scarf);
    }
    // And looking down on it from behind.
    const back = Array.from({ length: 50 }, (_, i) => seenAlong(joey, new THREE.Vector3(0, 10 + i * 0.005, -9.8), new THREE.Vector3(0, -1, 1))?.colour);
    expect(back).toContain(c.scarf);
  });

  it("wears a bright neckerchief, so that it can be found on the grass and on the paving", () => {
    expect(paintedIn(joey, c.scarf).length).toBeGreaterThan(20);
    for (const ground of [GROUND.grass, GROUND.grassDeep, GROUND.hill, ...PAVING.tiles]) expect(apart(c.scarf, ground), ground).toBeGreaterThan(0.2);
    expect(triangles(joey)).toBeLessThan(1500);
  });
});
