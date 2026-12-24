import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { LittleKind, Species } from "@/game/world/types";
import { ALL_WORLDS } from "@/game/world/worlds";
import { corners } from "@/test/models";
import { mirrored, topAt } from "../lib/geometry";
import { FRIENDS, MILO } from "../lib/palette";
import { buildNest } from "../worlds/peaks/models";
import { buildDriver, KART_HANDS, KART_SEAT } from "../worlds/canyon/karts";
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

describe("the friends of Sunny Savanna", () => {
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
    // The strap goes all the way round the back of her head.
    const strap = painted(yuki.body, c.strap);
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

describe("the little ones", () => {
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
