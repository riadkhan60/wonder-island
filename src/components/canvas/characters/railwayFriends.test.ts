import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { facesOf } from "@/test/models";
import { FRIENDS, MILO } from "../lib/palette";
import { seatFriend } from "../worlds/canyon/karts";
import { getFriendModel, getLittleOneGeometry } from "./friendParts";

/** What tells each friend of the railway apart, as a child would say it. The rules every friend keeps are in friendParts.test. */

/** The box round everything a model has in one colour. */
function boxOf(geometry: THREE.BufferGeometry, colour: string): THREE.Box3 {
  const wanted = new THREE.Color(colour);
  const { color, position } = geometry.attributes;
  const box = new THREE.Box3();
  for (let i = 0; i < color.count; i++) {
    if (Math.abs(color.getX(i) - wanted.r) + Math.abs(color.getY(i) - wanted.g) + Math.abs(color.getZ(i) - wanted.b) < 3e-4) box.expandByPoint(new THREE.Vector3().fromBufferAttribute(position, i));
  }
  return box;
}
const size = (box: THREE.Box3) => box.getSize(new THREE.Vector3());

const BOTH_SIDES = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
/** How much of what a model has in one colour can be seen: the share of its faces with nothing of the model in front of them. */
function shown(geometry: THREE.BufferGeometry, colour: string, which: (middle: THREE.Vector3) => boolean = () => true): number {
  const mesh = new THREE.Mesh(geometry, BOTH_SIDES);
  const faces = facesOf(geometry).filter((face) => face.is(colour) && which(face.middle));
  const free = faces.filter(({ middle, looks }) => new THREE.Raycaster(middle.clone().addScaledVector(looks, 1e-3), looks).intersectObject(mesh).length === 0);
  return free.length / faces.length;
}
/** The colour someone standing in front of a model sees at (x, y). */
function seenAt(geometry: THREE.BufferGeometry, x: number, y: number): string | null {
  const [hit] = new THREE.Raycaster(new THREE.Vector3(x, y, 10), new THREE.Vector3(0, 0, -1)).intersectObject(new THREE.Mesh(geometry, BOTH_SIDES));
  return hit ? `#${new THREE.Color().fromBufferAttribute(geometry.attributes.color as THREE.BufferAttribute, hit.face!.a).getHexString()}` : null;
}

describe("the friends of Whistle Junction", () => {
  it("gives Daphne the deer white spots down both sides of her back, and a garland of bluebells round her neck", () => {
    const { body, rig } = getFriendModel("deer");
    const spots = boxOf(body, FRIENDS.deer.spot);
    expect(spots.min.x).toBeLessThan(-0.15);
    expect(spots.max.x).toBeGreaterThan(0.15);
    expect(size(spots).z).toBeGreaterThan(0.4);
    const bells = boxOf(body, FRIENDS.deer.petal);
    expect(bells.max.y).toBeLessThan(rig.eyes[1] - 0.2);
    expect(bells.min.y).toBeGreaterThan(1);
  });

  it("gives Angus the moose antlers far wider than his head, high above his eyes, and a waistcoat", () => {
    const { body, rig } = getFriendModel("moose");
    const antlers = boxOf(body, FRIENDS.moose.antler);
    expect(size(antlers).x).toBeGreaterThan(1);
    expect(antlers.min.y).toBeGreaterThan(rig.eyes[1]);
    expect(boxOf(body, FRIENDS.moose.waistcoat).isEmpty()).toBe(false);
  });

  it("shows the brass button on each side of Angus's waistcoat", () => {
    const { body } = getFriendModel("moose");
    for (const side of [-1, 1]) expect(shown(body, FRIENDS.moose.button, (middle) => middle.x * side > 0), `${side}`).toBeGreaterThan(0.45);
  });

  it("gives Maggie the magpie a white front, a long tail behind her that shines blue, and a red cap on top", () => {
    const { body } = getFriendModel("magpie");
    expect(boxOf(body, FRIENDS.magpie.white).max.z).toBeGreaterThan(0.35);
    const tail = boxOf(body, FRIENDS.magpie.sheen);
    expect(size(tail).z).toBeGreaterThan(0.7);
    expect(tail.max.z).toBeLessThan(0);
    expect(boxOf(body, FRIENDS.magpie.cap).max.y).toBeCloseTo(new THREE.Box3().setFromBufferAttribute(body.attributes.position as THREE.BufferAttribute).max.y, 3);
  });

  it("gives Clyde the horse feathery white feet, a pale mane down his neck and a blue stationmaster's cap", () => {
    const { body, arm } = getFriendModel("horse");
    const feet = boxOf(arm, FRIENDS.horse.feather);
    expect(feet.min.y).toBeLessThan(-0.7);
    expect(feet.max.y).toBeLessThan(-0.4);
    expect(size(boxOf(body, FRIENDS.horse.mane)).y).toBeGreaterThan(0.6);
    expect(boxOf(body, FRIENDS.horse.cap).min.y).toBeGreaterThan(1.9);
  });

  it("gives Gilbert the rooster a red comb on top, green tail feathers behind him and a gold watch on his front", () => {
    const { body } = getFriendModel("rooster");
    expect(boxOf(body, FRIENDS.rooster.comb).max.y).toBeGreaterThan(1.6);
    expect(boxOf(body, FRIENDS.rooster.tail).min.z).toBeLessThan(-0.85);
    expect(boxOf(body, FRIENDS.rooster.gold).min.z).toBeGreaterThan(0.3);
  });

  it("shows the whole white face of Gilbert's watch, with a gold rim all round it", () => {
    const { body } = getFriendModel("rooster");
    expect(shown(body, FRIENDS.rooster.white)).toBe(1);
    const { min, max } = boxOf(body, FRIENDS.rooster.white);
    const [x, y] = [(min.x + max.x) / 2, (min.y + max.y) / 2];
    for (const [across, up] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) expect(seenAt(body, x + across * ((max.x - min.x) / 2 + 0.006), y + up * ((max.y - min.y) / 2 + 0.007)), `${across}, ${up}`).toBe(FRIENDS.rooster.gold);
  });

  it("shows the gold chain of Gilbert's watch all the way across his waistcoat", () => {
    const { body } = getFriendModel("rooster");
    for (const turn of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7]) expect(seenAt(body, 0.04 - Math.cos(turn * Math.PI) * 0.1, 0.72 - Math.sin(turn * Math.PI) * 0.1), `${turn}`).toBe(FRIENDS.rooster.gold);
  });

  it("sweeps Pippa the porcupine's quills up and back, away from her face and from anyone in front of her", () => {
    const { body, rig } = getFriendModel("porcupine");
    const tips = boxOf(body, FRIENDS.porcupine.tip);
    expect(tips.min.z).toBeLessThan(-0.6);
    expect(tips.max.z).toBeLessThan(0.1);
    expect(tips.max.y).toBeGreaterThan(rig.eyes[1] + 0.3);
  });

  it.each(["porcupine", "ferret"] as const)("ties the kerchief of the %s round the outside of its neck, a corner of it hanging down in front", (species) => {
    const { body } = getFriendModel(species);
    const { scarf } = FRIENDS[species];
    const ring = boxOf(body, scarf);
    // The ring sticks out of the neck on both sides, where the head does not cover it.
    const wide = ring.max.x;
    expect(ring.min.x).toBeCloseTo(-wide, 3);
    expect(shown(body, scarf)).toBeGreaterThan(0.35);
    // The corner: as wide on the left as on the right, and a good way down.
    for (const across of [-0.06, 0, 0.06]) expect(seenAt(body, across, ring.min.y + 0.17), `${across}`).toBe(scarf);
    expect(seenAt(body, 0, ring.min.y + 0.03)).toBe(scarf);
  });

  it("gives Freddie the ferret a dark mask, a driver's cap with white stripes, and a red kerchief", () => {
    const { body, rig } = getFriendModel("ferret");
    expect(boxOf(body, FRIENDS.ferret.capStripe).min.y).toBeGreaterThan(rig.eyes[1] + 0.15);
    expect(boxOf(body, FRIENDS.ferret.scarf).max.y).toBeLessThan(rig.eyes[1]);
    expect(size(boxOf(body, FRIENDS.ferret.dark)).x).toBeGreaterThan(0.4);
  });

  it("shows the white stripes on Freddie's cap whole, not only the ends of them", () => {
    expect(shown(getFriendModel("ferret").body, FRIENDS.ferret.capStripe)).toBeGreaterThan(0.9);
  });

  it("gives a fawn ears too big for it and white spots", () => {
    const fawn = getLittleOneGeometry("fawn");
    expect(size(boxOf(fawn, FRIENDS.fawn.earInside)).x).toBeGreaterThan(0.3);
    expect(boxOf(fawn, FRIENDS.fawn.spot).isEmpty()).toBe(false);
  });

  it("gives a fawn a white shine in each of its dark eyes", () => {
    const fawn = getLittleOneGeometry("fawn");
    for (const side of [-1, 1]) {
      const eye = new THREE.Box3().setFromPoints(facesOf(fawn).filter((face) => face.is(MILO.eye) && face.middle.x * side > 0).map((face) => face.middle));
      const shine = facesOf(fawn).filter((face) => face.is("#ffffff") && face.middle.x * side > 0);
      expect(shine.length, `${side}`).toBeGreaterThan(5);
      for (const { middle } of shine) expect(eye.clone().expandByScalar(0.01).containsPoint(middle)).toBe(true);
    }
    expect(shown(fawn, "#ffffff")).toBe(1);
  });

  it.each(["deer", "moose", "magpie", "horse", "rooster", "porcupine", "ferret"] as const)("fits the %s in a kart, not shrunk to nothing, for when the railway joins the Canyon Cup", (species) => {
    const { scale, sunk } = seatFriend(species);
    expect(scale).toBeGreaterThan(0.3);
    expect(sunk).toBeLessThan(getFriendModel(species).rig.eyes[1]);
  });
});
