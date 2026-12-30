import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { apart, lightness } from "@/test/colours";
import { bounds, corners, facesOf, floating, holes, inFront, paintedIn, runs, triangles } from "@/test/models";
import { FRIENDS, FRIEND_SIGNS, MILO } from "../lib/palette";
import { BUTTERCUP, GROUND, PAINT } from "../worlds/airfield/palette";
import { buildGlider, buildGoose, buildMacaw, buildQuokka, buildRhino, buildStork, buildSugarGlider, buildYak } from "./airfieldFriends";
import { inOnePiece, type FriendModel } from "./friendParts";

const middle = (points: readonly THREE.Vector3[]) => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
  z: points.reduce((sum, p) => sum + p.z, 0) / points.length,
});
const sides = (points: readonly THREE.Vector3[]) => ({ left: points.filter((p) => p.x > 0.02).length, right: points.filter((p) => p.x < -0.02).length });
const onSide = (points: readonly THREE.Vector3[], side: number) => points.filter((p) => p.x * side > 0.02);
const BOTH = [-1, 1] as const;

const ALL: Record<string, FriendModel> = {
  sugarglider: buildSugarGlider(),
  goose: buildGoose(),
  macaw: buildMacaw(),
  stork: buildStork(),
  quokka: buildQuokka(),
  yak: buildYak(),
  rhino: buildRhino(),
};
/** Everyone in one piece, with their eyes in place and their arms at rest. */
const WHOLE = Object.fromEntries(Object.entries(ALL).map(([who, model]) => [who, inOnePiece(model)]));
const IDS = ["suki", "amelia", "marco", "stefan", "quinn", "yasmin", "rufus"] as const;
/** The lawns and the meadow, in all their greens. */
const GRASS = [GROUND.grass, GROUND.grassDeep, ...GROUND.mown];

const FROM = { front: new THREE.Vector3(0, 0, 1), back: new THREE.Vector3(0, 0, -1), right: new THREE.Vector3(1, 0, 0), left: new THREE.Vector3(-1, 0, 0) } as const;
/** The colour somebody sees who looks straight at a point of a model from one side of it; null where they look past it. */
function seen(geometry: THREE.BufferGeometry, at: readonly [x: number, y: number, z: number], from: keyof typeof FROM = "front"): string | null {
  const way = FROM[from];
  const aim = new THREE.Vector3(...at);
  aim.addScaledVector(way, 10 - aim.dot(way));
  const hit = new THREE.Raycaster(aim, way.clone().negate()).intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })))[0];
  return hit?.face ? `#${new THREE.Color().fromBufferAttribute(geometry.attributes.color, hit.face.a).getHexString()}` : null;
}
/** How much of a model's skin, by its area, is painted in colours that pass. */
function share(geometry: THREE.BufferGeometry, passes: (colour: THREE.Color) => boolean): number {
  const triangle = new THREE.Triangle();
  let [all, some] = [0, 0];
  for (const { corners: [a, b, c], colour } of facesOf(geometry)) {
    const area = triangle.set(a, b, c).getArea();
    all += area;
    if (passes(colour)) some += area;
  }
  return some / all;
}
/** The middle of each dark eye in the picture, and how wide it is. */
function eyesOf(model: FriendModel): { x: number; y: number; wide: number }[] {
  const [ex, ey] = model.rig.eyes;
  return BOTH.map((side) => {
    const box = bounds(onSide(paintedIn(model.eyes, MILO.eye), side));
    return { x: ex + (box.min.x + box.max.x) / 2, y: ey + (box.min.y + box.max.y) / 2, wide: box.max.x - box.min.x };
  });
}
/** How blunt something ends: how wide it is two centimetres from its tip, which is no less than a fingertip on anything round. */
function widthAtTip(points: readonly THREE.Vector3[], tip: THREE.Vector3): number {
  // The way back from the tip, by the middle of what is near it.
  const near = points.filter((p) => p.distanceTo(tip) < 0.1);
  const way = near.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(near.length).sub(tip).normalize();
  const from = (p: THREE.Vector3) => p.clone().sub(tip);
  const aside = near.filter((p) => from(p).dot(way) < 0.02).map((p) => from(p).addScaledVector(way, -from(p).dot(way)));
  return Math.max(...aside.flatMap((a) => aside.map((b) => a.distanceTo(b))));
}
/** How far under a piece of clothing the skin is that a look from one side meets first. */
function under(geometry: THREE.BufferGeometry, clothes: string, at: readonly [x: number, y: number, z: number], from: keyof typeof FROM): number {
  const way = FROM[from];
  const aim = new THREE.Vector3(...at);
  aim.addScaledVector(way, 10 - aim.dot(way));
  const hits = new THREE.Raycaster(aim, way.clone().negate()).intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
  const isClothes = ({ face }: THREE.Intersection) => `#${new THREE.Color().fromBufferAttribute(geometry.attributes.color, face!.a).getHexString()}` === clothes;
  return hits.find((hit) => !isClothes(hit))!.distance - hits.find(isClothes)!.distance;
}
/** The separate things that some faces make up: those that share a corner belong together. The biggest comes first. */
function pieces(geometry: THREE.BufferGeometry, ...hexes: string[]): THREE.Vector3[][] {
  const groups: { keys: Set<string>; points: THREE.Vector3[] }[] = [];
  for (const face of facesOf(geometry).filter((f) => hexes.some((hex) => f.is(hex)))) {
    const keys = face.corners.map((p) => `${p.x.toFixed(4)} ${p.y.toFixed(4)} ${p.z.toFixed(4)}`);
    const own = groups.filter((group) => keys.some((key) => group.keys.has(key)));
    const joined = own[0] ?? { keys: new Set<string>(), points: [] };
    if (!own.length) groups.push(joined);
    for (const other of own.slice(1)) {
      other.keys.forEach((key) => joined.keys.add(key));
      joined.points.push(...other.points);
      groups.splice(groups.indexOf(other), 1);
    }
    keys.forEach((key) => joined.keys.add(key));
    joined.points.push(...face.corners);
  }
  const size = (points: THREE.Vector3[]) => bounds(points).getSize(new THREE.Vector3()).length();
  return groups.map((group) => group.points).sort((a, b) => size(b) - size(a));
}
/**
 * How far the edge of a patch of colour turns to and fro, in degrees, looked at from straight in front and
 * followed round a point in it. An oval turns one way only, which is nothing; a torn edge turns back at every
 * tooth. What is hidden by a chin or a hat is left out by where to start and where to end, from +x upwards.
 */
function teeth(geometry: THREE.BufferGeometry, color: string, [x, y]: readonly [number, number], [from, to]: readonly [number, number] = [0, 360], far = 0.5): number {
  const seen = inFront(geometry);
  expect(seen(x, y)).toBe(color);
  const edge: THREE.Vector2[] = [];
  for (let angle = from; angle <= to; angle += 4) {
    const way = new THREE.Vector2(Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180));
    const own = (out: number) => seen(x + way.x * out, y + way.y * out) === color;
    let [inside, outside] = [far, far];
    while (inside > 0 && !own(inside)) [inside, outside] = [inside - 0.02, inside];
    for (let i = 0; i < 12; i++) {
      const half = (inside + outside) / 2;
      if (own(half)) inside = half;
      else outside = half;
    }
    edge.push(way.multiplyScalar(inside));
  }
  const steps = edge.slice(1).map((p, i) => p.clone().sub(edge[i]));
  const turns = steps.slice(1).map((step, i) => Math.atan2(steps[i].cross(step), steps[i].dot(step)));
  const total = (list: number[]) => list.reduce((sum, turn) => sum + turn, 0);
  return ((total(turns.map(Math.abs)) - Math.abs(total(turns))) * 180) / Math.PI;
}

const furthest = (points: readonly THREE.Vector3[], by: (p: THREE.Vector3) => number) => points.reduce((best, p) => (by(p) > by(best) ? p : best));

describe("the friends of Skylark Airfield", () => {
  it("stand on the ground, face forward and keep inside the room they are given", () => {
    for (const [who, model] of Object.entries(ALL)) {
      const box = bounds(corners(model.body));
      expect(Math.abs(box.min.y), who).toBeLessThan(0.03);
      expect(box.max.y, who).toBeLessThanOrEqual(model.height + 0.01);
      expect(model.rig.eyes[1], who).toBeLessThan(model.height);
      const eyes = corners(model.eyes);
      expect(Math.min(...eyes.map((p) => p.z)) + model.rig.eyes[2], who).toBeGreaterThan(0);
      expect(sides(eyes).left, who).toBe(sides(eyes).right);
      expect(triangles(model.body) + triangles(model.eyes) + triangles(model.arm) * 2, who).toBeLessThan(4_600);
    }
  });

  it("have skins that face outwards: nothing is lit from inside", () => {
    for (const [who, model] of Object.entries(ALL)) {
      const faces = facesOf(model.body);
      const about = middle(corners(model.body));
      const outward = faces.filter((f) => f.looks.x * (f.middle.x - about.x) + f.looks.z * (f.middle.z - about.z) + f.looks.y * (f.middle.y - about.y) > 0);
      expect(outward.length / faces.length, who).toBeGreaterThan(0.6);
    }
  });

  it("are whole: no part of them hangs loose, and nowhere does one look in at a back", () => {
    const faults = Object.entries({ ...WHOLE, glider: buildGlider() }).flatMap(([who, piece]) => [...floating(piece).map((where) => `${who} loose at ${where}`), ...holes(piece, 600).map((where) => `${who} open at ${where}`)]);
    expect(faults).toEqual([]);
  });

  it("show both their eyes, dark on something lighter, and wave without hiding them", () => {
    for (const [who, model] of Object.entries(ALL)) {
      for (const eye of eyesOf(model)) {
        const beside = seen(WHOLE[who], [eye.x + Math.sign(eye.x) * (eye.wide / 2 + 0.018), eye.y, 0])!;
        expect(lightness(beside) - lightness(MILO.eye), `${who}, beside an eye`).toBeGreaterThan(0.25);
      }
      for (const lift of [0.5, 1, 1.5, 2, 2.46]) {
        const waving = inOnePiece({ ...model, armRest: model.armRest + lift });
        for (const eye of eyesOf(model)) expect([MILO.eye, "#ffffff"], `${who}, an arm raised by ${lift}`).toContain(seen(waving, [eye.x, eye.y, 0]));
      }
    }
  });

  it("have pink cheeks", () => {
    for (const [who, model] of Object.entries(ALL)) {
      const cheeks = paintedIn(model.body, FRIENDS[who as keyof typeof FRIENDS & "goose"].cheek);
      expect(sides(cheeks).left, who).toBeGreaterThan(8);
      expect(sides(cheeks).right, who).toBe(sides(cheeks).left);
      expect(middle(cheeks).y, who).toBeLessThan(model.rig.eyes[1]);
    }
  });

  it.each([
    ["Suki's tummy", "sugarglider", FRIENDS.sugarglider.belly, [0, 0.52]],
    ["Suki's face", "sugarglider", FRIENDS.sugarglider.face, [0, 1.25], [-8, 64]],
    ["the dark end of Suki's tail", "sugarglider", FRIENDS.sugarglider.stripe, [0.68, 0.95], [-130, -50], 0.3],
    ["Amelia's breast", "goose", FRIENDS.goose.breast, [0, 0.5]],
    ["the white of Marco's face", "macaw", FRIENDS.macaw.face, [0.2, 1.37], [-15, 100]],
    ["Quinn's tummy", "quokka", FRIENDS.quokka.belly, [0, 0.42], [-50, 40]],
    ["Quinn's full cheeks", "quokka", FRIENDS.quokka.face, [0.2, 1.15], [-80, 20]],
    ["Yasmin's face", "yak", FRIENDS.yak.face, [0.15, 1.36], [-60, 20]],
    ["the dark ends of Yasmin's horns", "yak", FRIENDS.yak.hornTip, [0.63, 1.92], [-140, -60], 0.2],
    ["Rufus's tummy", "rhino", FRIENDS.rhino.belly, [0, 0.5], [-150, -30]],
  ] as const)("end in a smooth line where one colour meets another: %s", (_, who, color, at, range?: readonly [number, number], far?: number) => {
    expect(teeth(ALL[who].body, color, at, range, far)).toBeLessThan(40);
  });

  it("leave the yellow of a buttercup to Buttercup", () => {
    for (const [who, piece] of Object.entries({ ...WHOLE, glider: buildGlider() })) expect(share(piece, (colour) => apart(colour, BUTTERCUP) < 0.1), who).toBeLessThan(0.02);
  });

  it("have signs apart from one another, and from the grass", () => {
    IDS.forEach((a, i) => {
      IDS.slice(i + 1).forEach((b) => expect(apart(FRIEND_SIGNS[a], FRIEND_SIGNS[b]), `${a} and ${b}`).toBeGreaterThan(0.12));
      for (const grass of GRASS) expect(apart(FRIEND_SIGNS[a], grass), a).toBeGreaterThan(0.12);
    });
  });

  it("stands Stefan on long red legs, white all over but for the black feathers of his wings and tail, with a long straight red beak", () => {
    const c = FRIENDS.stork;
    const { body, arm, height, rig } = ALL.stork;
    const legs = bounds(paintedIn(body, c.legs));
    expect(legs.max.y - legs.min.y).toBeGreaterThan(height * 0.25);
    expect(sides(paintedIn(body, c.legs)).left).toBe(sides(paintedIn(body, c.legs)).right);
    const beak = bounds(paintedIn(body, c.beak));
    // Longer than his head is, straight ahead, at the height of his face.
    expect(beak.max.z - beak.min.z).toBeGreaterThan(0.5);
    expect(beak.max.y - beak.min.y).toBeLessThan(0.25);
    expect(Math.abs((beak.max.y + beak.min.y) / 2 - rig.eyes[1])).toBeLessThan(0.15);
    // Black at the ends of his wings and at his tail, behind him.
    const feathers = paintedIn(arm, c.feather);
    expect(feathers.length).toBeGreaterThan(20);
    expect(middle(feathers).y).toBeLessThan(middle(corners(arm)).y);
    expect(middle(paintedIn(body, c.feather)).z).toBeLessThan(-0.35);
  });

  it("dresses Stefan as the postman he is: a blue cap with a red band and a gold badge, and a bag of letters at his side", () => {
    const c = FRIENDS.stork;
    const { body, rig } = ALL.stork;
    const [cap, band, badge] = [c.cap, c.capBand, c.badge].map((colour) => paintedIn(body, colour));
    for (const part of [cap, band, badge]) expect(middle(part).y).toBeGreaterThan(rig.eyes[1] + 0.08);
    expect(middle(badge).z).toBeGreaterThan(middle(band).z + 0.1);
    const [bag, letters] = [c.bag, c.letter].map((colour) => paintedIn(body, colour));
    expect(Math.abs(middle(bag).x)).toBeGreaterThan(0.25);
    expect(middle(letters).y).toBeGreaterThan(middle(bag).y);
    expect(Math.sign(middle(letters).x)).toBe(Math.sign(middle(bag).x));
    // A cap to the eyes, not a hat box: it hides neither his eyes nor his beak.
    expect(Math.min(...cap.map((p) => p.y))).toBeGreaterThan(rig.eyes[1] + 0.06);
  });

  it("sit Stefan's cap over his forehead: nothing of his head looks out between its band and its peak", () => {
    const c = FRIENDS.stork;
    for (let x = -0.18; x < 0.19; x += 0.03) {
      const down = Array.from({ length: 140 }, (_, i) => seen(ALL.stork.body, [x, 2.42 - i * 0.002, 0]));
      expect(down, x.toFixed(2)).toContain(c.visor);
      expect(down.slice(0, down.lastIndexOf(c.visor)), x.toFixed(2)).not.toContain(c.body);
    }
  });

  it("spread Suki's arms, and between each of them and her side the skin she sails on, down to her ankles", () => {
    const c = FRIENDS.sugarglider;
    const suki = ALL.sugarglider;
    // Out to the sides, like somebody who plays at being a plane.
    expect(suki.armRest).toBeGreaterThan(0.5);
    for (const side of BOTH) {
      const own = bounds(onSide(paintedIn(WHOLE.sugarglider, c.skin), side));
      expect(own.min.y).toBeLessThan(0.25);
      expect(own.max.y).toBeGreaterThan(0.75);
      // Seen from in front and from behind, beside her body and all the way up to her arm.
      for (const [across, up] of [[0.4, 0.4], [0.42, 0.55], [0.38, 0.68]]) for (const from of ["front", "back"] as const) expect(seen(WHOLE.sugarglider, [side * across, up, 0], from), `${side * across}, ${up} from the ${from}`).toBe(c.skin);
      // A pale hem runs along its edge.
      expect(bounds(onSide(paintedIn(WHOLE.sugarglider, c.hem), side)).max.y - own.min.y).toBeGreaterThan(0.3);
    }
  });

  it("draw a dark stripe over Suki's head and down her back, as sugar gliders have, and give her big rosy ears and a thick tail with a dark end", () => {
    const c = FRIENDS.sugarglider;
    const { body, rig } = ALL.sugarglider;
    for (const up of [0.08, 0.16, 0.24]) expect(seen(body, [0, rig.eyes[1] + up, 0]), `${up} over her eyes`).toBe(c.stripe);
    for (const [y, across] of [[1.35, 0.2], [0.75, 0.16], [0.6, 0.16]]) {
      expect(seen(body, [0, y, 0], "back"), `behind, at ${y}`).toBe(c.stripe);
      expect(seen(body, [across, y, 0], "back"), `behind, beside it at ${y}`).not.toBe(c.stripe);
    }
    const inside = paintedIn(body, c.earInside);
    for (const side of BOTH) {
      const ear = bounds(onSide(inside, side));
      expect(ear.max.y).toBeGreaterThan(rig.eyes[1] + 0.35);
      expect(ear.max.x - ear.min.x).toBeGreaterThan(0.17);
      const at = ear.getCenter(new THREE.Vector3());
      expect(seen(body, [at.x, at.y, 0])).toBe(c.earInside);
    }
    // Her tail curls up beside her, further out than her paw, and it is as thick as an arm at its dark end.
    const tip = bounds(paintedIn(body, c.stripe).filter((p) => Math.abs(p.x) > 0.45));
    expect(tip.isEmpty()).toBe(false);
    expect(tip.max.y - tip.min.y).toBeGreaterThan(0.18);
    expect(tip.max.x - tip.min.x).toBeGreaterThan(0.12);
    expect(seen(WHOLE.sugarglider, tip.getCenter(new THREE.Vector3()).toArray())).toBe(c.stripe);
  });

  it("knit Suki a scarf in the red and white stripes of the windsock", () => {
    const c = FRIENDS.sugarglider;
    expect(apart(c.scarf, PAINT.red)).toBeLessThan(0.02);
    expect(apart(c.scarfPale, PAINT.white)).toBeLessThan(0.02);
    // All round her neck, one after the other.
    const round = facesOf(ALL.sugarglider.body)
      .filter((face) => (face.is(c.scarf) || face.is(c.scarfPale)) && Math.hypot(face.middle.x, face.middle.z) > 0.28 && Math.hypot(face.middle.x, face.middle.z) < 0.36)
      .sort((a, b) => Math.atan2(a.middle.x, a.middle.z) - Math.atan2(b.middle.x, b.middle.z));
    expect(round.length).toBeGreaterThan(40);
    expect(runs(round.map((face) => face.is(c.scarf)))).toBeGreaterThanOrEqual(10);
    // One end of it flies out behind her.
    expect(Math.min(...paintedIn(ALL.sugarglider.body, c.scarf).map((p) => p.z))).toBeLessThan(-0.4);
  });

  it("make Amelia a plump goose on short legs with broad webbed feet, so that nobody takes her for Stefan", () => {
    const [c, amelia, stefan] = [FRIENDS.goose, ALL.goose, ALL.stork];
    const feet = paintedIn(amelia.body, c.feet);
    expect(bounds(feet).max.y).toBeLessThan(0.42);
    expect(bounds(feet).max.y).toBeLessThan(bounds(paintedIn(stefan.body, FRIENDS.stork.legs)).max.y / 2);
    for (const side of BOTH) {
      const web = bounds(onSide(feet, side).filter((p) => p.y < 0.07));
      expect(web.max.x - web.min.x).toBeGreaterThan(0.2);
      expect(web.max.z).toBeGreaterThan(0.2);
    }
    expect(amelia.height).toBeLessThan(stefan.height - 0.3);
    // A long neck all the same, a pale breast, and a broad beak that ends round.
    expect(amelia.rig.eyes[1] - amelia.rig.armRight[1]).toBeGreaterThan(0.5);
    expect(seen(amelia.body, [0, 0.6, 0])).toBe(c.breast);
    const beak = paintedIn(amelia.body, c.beak, c.beakTip);
    const [own, his] = [bounds(beak), bounds(paintedIn(stefan.body, FRIENDS.stork.beak))];
    expect(own.max.x - own.min.x).toBeGreaterThan((his.max.x - his.min.x) * 1.2);
    expect(own.max.z - own.min.z).toBeLessThan((his.max.z - his.min.z) * 0.65);
    expect(widthAtTip(beak, furthest(beak, (p) => p.z))).toBeGreaterThan(0.05);
    expect(apart(c.beak, FRIENDS.stork.beak)).toBeGreaterThan(0.05);
  });

  it("dress Amelia to fly: a leather cap over the top and back of her head, goggles pushed up on it, and a collar of fleece", () => {
    const c = FRIENDS.goose;
    const { body, rig } = ALL.goose;
    const [, eyeY] = rig.eyes;
    for (const [at, from] of [[[0, eyeY + 0.02, 0], "back"], [[0, eyeY, 0.02], "right"], [[0, eyeY, 0.02], "left"]] as const) expect([c.leather, c.leatherDeep, c.strap], from).toContain(seen(body, at, from));
    // Her face looks out of it.
    for (const side of BOTH) expect([c.body, c.cheek]).toContain(seen(body, [side * 0.15, eyeY - 0.09, 0]));
    const glass = paintedIn(body, c.glass);
    for (const side of BOTH) {
      const lens = bounds(onSide(glass, side));
      const at = lens.getCenter(new THREE.Vector3());
      expect(at.y).toBeGreaterThan(eyeY + 0.11);
      expect(at.z).toBeGreaterThan(0.2);
      expect(seen(body, at.toArray())).toBe(c.glass);
      expect(lens.max.x - lens.min.x).toBeGreaterThan(0.09);
    }
    expect(bounds(onSide(glass, 1)).getCenter(new THREE.Vector3()).x).toBeCloseTo(-bounds(onSide(glass, -1)).getCenter(new THREE.Vector3()).x, 2);
    const fleece = paintedIn(body, c.fleece);
    const at = middle(fleece);
    for (let turn = 0; turn < 8; turn++) {
      const angle = (turn / 8) * Math.PI * 2;
      expect(fleece.some((p) => (p.x - at.x) * Math.sin(angle) + (p.z - at.z) * Math.cos(angle) > 0.18), `fleece at ${turn} of 8`).toBe(true);
    }
    expect(at.y).toBeLessThan(eyeY - 0.4);
  });

  it("paint Marco as a macaw: red, with wings that go from red over green to blue, a white face, and a long tail behind him", () => {
    const c = FRIENDS.macaw;
    const { body, arm, rig } = ALL.macaw;
    expect(share(body, (colour) => apart(colour, c.body) < 0.12)).toBeGreaterThan(0.35);
    const [red, green, blue] = [c.body, c.green, c.blue].map((colour) => middle(paintedIn(arm, colour)).y);
    expect(red).toBeGreaterThan(green + 0.08);
    expect(green).toBeGreaterThan(blue + 0.08);
    for (const eye of eyesOf(ALL.macaw)) expect(seen(body, [eye.x, eye.y, 0])).toBe(c.face);
    const tail = [...paintedIn(body, c.blue), ...paintedIn(body, c.shade)].filter((p) => p.z < -0.35);
    expect(bounds(tail).max.y - bounds(tail).min.y).toBeGreaterThan(0.35);
    expect(bounds(tail).min.y).toBeLessThan(0.2);
    expect(rig.eyes[1]).toBeGreaterThan(1.2);
  });

  it.each([
    ["red over green", "macaw", FRIENDS.macaw.body, [0, -0.13], [-135, -55]],
    ["green over blue", "macaw", FRIENDS.macaw.green, [-0.03, -0.3], [-130, -65]],
    ["grey over its dark tip", "goose", FRIENDS.goose.body, [-0.05, -0.16], [-160, -80]],
  ] as const)("lay the colours of a wing over one another in smooth lines: %s", (_, who, color, at, range) => {
    // Seen from beside the bird, with its front to the right of the picture.
    expect(teeth(ALL[who].arm.clone().rotateY(Math.PI / 2), color, at, range, 0.4)).toBeLessThan(40);
  });

  it("give Marco a big beak, pale above and dark below, that hooks over and ends round", () => {
    const c = FRIENDS.macaw;
    const { body } = ALL.macaw;
    const [upper, lower] = [paintedIn(body, c.beak), paintedIn(body, c.beakDark)];
    expect(middle(upper).y).toBeGreaterThan(middle(lower).y + 0.04);
    const [front, tip] = [furthest(upper, (p) => p.z), furthest(upper, (p) => -p.y)];
    expect(front.z).toBeGreaterThan(0.58);
    // Its lowest point is far below its foremost, and nearly as far forward.
    expect(front.y - tip.y).toBeGreaterThan(0.09);
    expect(tip.z).toBeGreaterThan(0.45);
    expect(widthAtTip(upper, tip)).toBeGreaterThan(0.05);
    expect(bounds(upper).max.x - bounds(upper).min.x).toBeGreaterThan(0.16);
  });

  it("let everyone see that Marco draws: a painter's cap worn aslant, with a brush stuck in it", () => {
    const c = FRIENDS.macaw;
    const { body, rig } = ALL.macaw;
    const cap = paintedIn(body, c.beret);
    expect(bounds(cap).max.y).toBeGreaterThan(rig.eyes[1] + 0.3);
    expect(bounds(cap).max.x - bounds(cap).min.x).toBeGreaterThan(0.5);
    // One side of it hangs lower than the other.
    const [left, right] = BOTH.map((side) => furthest(cap, (p) => p.x * side).y);
    expect(Math.abs(left - right)).toBeGreaterThan(0.12);
    const paint = paintedIn(body, c.paint);
    expect(paint.length).toBeGreaterThan(8);
    expect(middle(paint).y).toBeGreaterThan(middle(cap).y + 0.08);
    expect([c.paint]).toContain(seen(body, [middle(paint).x, middle(paint).y, 0]));
  });

  it("let Quinn smile from cheek to cheek under two small round ears", () => {
    const c = FRIENDS.quokka;
    const { body, rig } = ALL.quokka;
    const mouth = paintedIn(body, c.mouth);
    const { min, max } = bounds(mouth);
    expect(max.x - min.x).toBeGreaterThan(0.26);
    // The ends of it go up.
    expect(middle(mouth.filter((p) => Math.abs(p.x) > max.x - 0.04)).y).toBeGreaterThan(middle(mouth.filter((p) => Math.abs(p.x) < 0.04)).y + 0.05);
    expect(max.y).toBeLessThan(rig.eyes[1]);
    for (const side of BOTH) {
      const ear = bounds(onSide(paintedIn(body, c.earInside), side));
      const [wide, tall] = [ear.max.x - ear.min.x, ear.max.y - ear.min.y];
      expect(tall / wide).toBeGreaterThan(0.8);
      expect(tall / wide).toBeLessThan(1.3);
      expect(tall).toBeLessThan(0.24);
      expect(ear.min.y).toBeGreaterThan(rig.eyes[1]);
    }
  });

  it("hang a camera on Quinn's chest, on a red strap round the neck, over an open waistcoat", () => {
    const c = FRIENDS.quokka;
    const { body } = ALL.quokka;
    const lens = bounds(paintedIn(body, c.glass)).getCenter(new THREE.Vector3());
    expect(Math.abs(lens.x)).toBeLessThan(0.03);
    expect(seen(body, lens.toArray())).toBe(c.glass);
    const camera = bounds(paintedIn(body, c.camera));
    expect(camera.max.x - camera.min.x).toBeGreaterThan(0.24);
    expect(lens.z).toBeGreaterThan(camera.max.z - 0.03);
    const strap = paintedIn(body, c.strap);
    expect(bounds(strap).min.z).toBeLessThan(-0.15);
    expect(sides(strap).left).toBe(sides(strap).right);
    // Open in front, whole behind, and close on the body.
    for (const across of [-0.14, 0, 0.14]) expect(seen(body, [across, 0.42, 0]), `${across}`).toBe(c.belly);
    for (const side of ["right", "left", "back"] as const) expect(under(body, c.vest, [0, 0.6, 0], side), side).toBeLessThan(0.07);
    for (const side of BOTH) expect(seen(body, [side * 0.36, 0.6, 0])).toBe(c.vest);
    expect(seen(body, [0, 0.62, 0], "back")).toBe(c.vest);
  });

  it("let Yasmin's hair hang nearly to the ground all round her", () => {
    const c = FRIENDS.yak;
    const hair = [...paintedIn(ALL.yak.body, c.hair), ...paintedIn(ALL.yak.body, c.shade), ...paintedIn(ALL.yak.body, c.fringe)];
    for (let turn = 0; turn < 12; turn++) {
      const angle = (turn / 12) * Math.PI * 2;
      const own = hair.filter((p) => Math.hypot(p.x, p.z) > 0.35 && Math.cos(Math.atan2(p.x, p.z) - angle) > Math.cos(Math.PI / 12));
      expect(Math.min(...own.map((p) => p.y)), `at ${turn} of 12`).toBeLessThan(0.2);
      expect(Math.min(...own.map((p) => p.y)), `at ${turn} of 12`).toBeGreaterThan(0.02);
    }
  });

  it("give Yasmin two broad horns that curve up and end round, and the headset of the tower with its microphone", () => {
    const c = FRIENDS.yak;
    const { body, rig } = ALL.yak;
    const horns = paintedIn(body, c.horn, c.hornTip);
    for (const side of BOTH) {
      const horn = onSide(horns, side);
      const tip = furthest(horn, (p) => p.y);
      expect(Math.abs(tip.x)).toBeGreaterThan(0.45);
      expect(tip.y).toBeGreaterThan(rig.eyes[1] + 0.5);
      expect(widthAtTip(horn, tip)).toBeGreaterThan(0.05);
      const cup = bounds(onSide(paintedIn(body, c.cup), side));
      expect(Math.abs(cup.getCenter(new THREE.Vector3()).x)).toBeGreaterThan(0.3);
      expect(Math.abs(cup.getCenter(new THREE.Vector3()).y - rig.eyes[1])).toBeLessThan(0.15);
      expect(cup.max.y - cup.min.y).toBeGreaterThan(0.18);
      expect(seen(body, [0, cup.getCenter(new THREE.Vector3()).y, cup.getCenter(new THREE.Vector3()).z], side > 0 ? "right" : "left")).toBe(c.cup);
    }
    const microphone = middle(paintedIn(body, c.microphone));
    expect(microphone.y).toBeLessThan(rig.eyes[1] - 0.12);
    expect(microphone.z).toBeGreaterThan(0.4);
    expect(Math.abs(microphone.x)).toBeLessThan(0.25);
  });

  it("stand Rufus broad and grey, with a great round-tipped horn on his nose and a small one behind it", () => {
    const c = FRIENDS.rhino;
    const { body, rig } = ALL.rhino;
    const box = bounds(corners(body));
    expect(box.max.x - box.min.x).toBeGreaterThan(1.05);
    const horns = pieces(body, c.horn);
    expect(horns).toHaveLength(2);
    const [great, small] = horns.map((points) => bounds(points));
    expect(great.max.y - great.min.y).toBeGreaterThan((small.max.y - small.min.y) * 1.4);
    expect(small.max.y - small.min.y).toBeGreaterThan(0.15);
    expect(great.max.z).toBeGreaterThan(0.6);
    expect(great.min.z).toBeGreaterThan(small.min.z + 0.1);
    expect(great.max.y).toBeGreaterThan(rig.eyes[1] + 0.25);
    for (const horn of horns) {
      expect(Math.abs(bounds(horn).getCenter(new THREE.Vector3()).x)).toBeLessThan(0.02);
      expect(widthAtTip(horn, furthest(horn, (p) => p.y))).toBeGreaterThan(0.05);
    }
    // Three pale toes to a foot.
    for (const side of BOTH) {
      const toes = pieces(body, c.toe).filter((toe) => bounds(toe).getCenter(new THREE.Vector3()).x * side > 0);
      expect(toes).toHaveLength(3);
      for (const toe of toes) expect(bounds(toe).max.z).toBeGreaterThan(0.2);
    }
  });

  it("dress Rufus for the ramp: an orange waistcoat, open in front, with two pale bands round it that show from everywhere", () => {
    const c = FRIENDS.rhino;
    const { body } = ALL.rhino;
    for (const [from, at] of [["front", [0.34, 0]], ["back", [0, 0]], ["right", [0, -0.05]], ["left", [0, -0.05]]] as const) {
      const up = Array.from({ length: 70 }, (_, i) => seen(body, [at[0], 0.36 + i * 0.01, at[1]], from)).filter((colour) => colour === c.vest || colour === c.band);
      expect(runs(up), from).toBeGreaterThanOrEqual(5);
    }
    // Nothing but his pale tummy looks out of it in front, from one side of it to the other.
    for (let x = -0.24; x < 0.25; x += 0.02) expect(seen(body, [x, 0.62, 0]), x.toFixed(2)).toBe(c.belly);
    for (const side of ["right", "left", "back"] as const) expect(under(body, c.vest, [0, 0.7, 0], side), side).toBeLessThan(0.07);
  });
});

describe("a little glider", () => {
  const c = FRIENDS.glider;
  const glider = buildGlider();

  it("is Suki in little: the stripe, the big ears, and arms spread like a kite with the skin between", () => {
    const { min, max } = bounds(corners(glider));
    expect(max.x - min.x).toBeGreaterThan(0.44);
    expect(max.x - min.x).toBeLessThan(0.66);
    for (const side of BOTH) {
      const skin = bounds(onSide(paintedIn(glider, c.skin), side));
      expect(skin.max.y - skin.min.y).toBeGreaterThan(0.15);
      const at = skin.getCenter(new THREE.Vector3());
      for (const from of ["front", "back"] as const) expect(seen(glider, [side * 0.15, at.y, 0], from), from).toBe(c.skin);
      expect(onSide(paintedIn(glider, c.earInside), side).length).toBeGreaterThan(8);
    }
    const eyes = paintedIn(glider, MILO.eye);
    expect(seen(glider, [0, middle(eyes).y + 0.05, 0])).toBe(c.stripe);
    expect(seen(glider, [0, middle(eyes).y, 0], "back")).toBe(c.stripe);
    expect(apart(c.fur, FRIENDS.sugarglider.fur)).toBeLessThan(0.15);
  });

  it("has a face, a tummy, rosy ears and a dark tail that end in smooth lines, and a shine in both eyes", () => {
    expect(teeth(glider, c.face, [0, 0.36], [-160, -20], 0.15)).toBeLessThan(40);
    expect(teeth(glider, c.belly, [0, 0.17], [0, 360], 0.12)).toBeLessThan(40);
    for (const side of BOTH) {
      const ear = bounds(onSide(paintedIn(glider, c.earInside), side)).getCenter(new THREE.Vector3());
      expect(teeth(glider, c.earInside, [ear.x, ear.y], side > 0 ? [-20, 160] : [20, 200], 0.1)).toBeLessThan(40);
      expect(onSide(paintedIn(glider, "#ffffff"), side).length).toBeGreaterThan(20);
    }
    // The tail from beside it: it is dark from one line on.
    expect(teeth(glider.clone().rotateY(-Math.PI / 2), c.stripe, [0.26, 0.18], [-145, -80], 0.1)).toBeLessThan(40);
  });

  it("shows on every green of the island, and costs little", () => {
    for (const grass of GRASS) for (const colour of [c.fur, c.skin]) expect(apart(colour, grass)).toBeGreaterThan(0.2);
    expect(triangles(glider)).toBeLessThan(1_300);
  });
});
