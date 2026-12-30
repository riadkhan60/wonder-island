import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { apart, lightness } from "@/test/colours";
import { inFront } from "@/test/models";
import { FRIENDS, FRIEND_SIGNS, MILO } from "../lib/palette";
import { GROUND } from "../worlds/funfair/palette";
import { getFriendModel, getLittleOneGeometry } from "./friendParts";

const KINDS = ["bat", "pangolin", "possum", "kiwi", "tapir", "wombat", "nightingale"] as const;
const IDS = ["vera", "paco", "posy", "kiri", "tulip", "wallace", "nina"] as const;
/** The meadow at the fair, in its two greens. */
const GRASS = [GROUND.grass, GROUND.grassDeep];

function painted(geometry: THREE.BufferGeometry, color: string): THREE.Vector3[] {
  const wanted = new THREE.Color(color);
  const colors = geometry.attributes.color;
  const found: THREE.Vector3[] = [];
  for (let i = 0; i < colors.count; i++) {
    if (Math.abs(colors.getX(i) - wanted.r) + Math.abs(colors.getY(i) - wanted.g) + Math.abs(colors.getZ(i) - wanted.b) < 1e-4) {
      found.push(new THREE.Vector3().fromBufferAttribute(geometry.attributes.position, i));
    }
  }
  return found;
}
const reach = (corners: THREE.Vector3[]) => new THREE.Box3().setFromPoints(corners);
/** The colour somebody in front of a model (or behind it, or at its right side) sees at a height and so far across. */
function seen(geometry: THREE.BufferGeometry, across: number, up: number, from: "front" | "back" = "front"): string | null {
  const sign = from === "front" ? 1 : -1;
  const ray = new THREE.Raycaster(new THREE.Vector3(across, up, 10 * sign), new THREE.Vector3(0, 0, -sign));
  const hit = ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })))[0];
  return hit?.face ? `#${new THREE.Color().fromBufferAttribute(geometry.attributes.color, hit.face.a).getHexString()}` : null;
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

/** The same model turned, so that somebody in front of it looks at another side of it: 90 degrees is its right side. */
const turnedBy = (geometry: THREE.BufferGeometry, degrees: number) => geometry.clone().rotateY((-degrees * Math.PI) / 180);

describe("the friends of Lantern Fair", () => {
  it("all have big round eyes and pink cheeks, and eyes that show on their faces", () => {
    for (const kind of KINDS) {
      const model = getFriendModel(kind);
      model.eyes.computeBoundingBox();
      expect(model.eyes.boundingBox!.max.y, kind).toBeGreaterThan(0.08);
      expect(painted(model.body, FRIENDS[kind].cheek).length, kind).toBeGreaterThan(8);
      // What is round an eye is never as dark as the eye.
      const dark = painted(model.eyes, MILO.eye);
      const x = Math.max(...dark.map((p) => p.x));
      const beside = seen(model.body, x + 0.015, model.rig.eyes[1])!;
      expect(lightness(beside) - lightness(MILO.eye), kind).toBeGreaterThan(0.25);
    }
  });

  it("have signs apart from one another, and from the grass", () => {
    IDS.forEach((a, i) => {
      IDS.slice(i + 1).forEach((b) => expect(apart(FRIEND_SIGNS[a], FRIEND_SIGNS[b]), `${a} and ${b}`).toBeGreaterThan(0.12));
      for (const grass of GRASS) expect(apart(FRIEND_SIGNS[a], grass), a).toBeGreaterThan(0.12);
    });
  });

  it("give Vera the bat two broad ears, rosy inside, and a pair of wide wings behind her that show from the front", () => {
    const { body, rig } = getFriendModel("bat");
    const c = FRIENDS.bat;
    const inside = painted(body, c.earInside);
    const [skin, fingers] = [painted(body, c.wing), painted(body, c.finger)];
    for (const side of [-1, 1]) {
      const own = reach(inside.filter((p) => p.x * side > 0));
      expect(own.max.y).toBeGreaterThan(rig.eyes[1] + 0.4);
      expect(own.max.y - own.min.y).toBeGreaterThan(0.25);
      // Broad, and set wide apart: a bat's ears, not a bunny's.
      expect(own.max.x - own.min.x).toBeGreaterThan((own.max.y - own.min.y) * 0.7);
      expect(Math.min(Math.abs(own.min.x), Math.abs(own.max.x))).toBeGreaterThan(0.08);
      const middle = own.getCenter(new THREE.Vector3());
      expect(seen(body, middle.x, middle.y)).toBe(c.earInside);
      const wing = reach(skin.filter((p) => p.x * side > 0));
      expect(Math.max(Math.abs(wing.min.x), wing.max.x)).toBeGreaterThan(0.8);
      expect(wing.max.y - wing.min.y).toBeGreaterThan(0.6);
      expect([c.wing, c.finger]).toContain(seen(body, side * 0.68, 0.9));
      expect(fingers.filter((p) => p.x * side > 0.3).length).toBeGreaterThan(20);
    }
  });

  it("cover Paco the pangolin in rows of scales down his back and his long tail, and leave his face and his tummy bare", () => {
    const { body, rig } = getFriendModel("pangolin");
    const c = FRIENDS.pangolin;
    const scales = [...painted(body, c.scale), ...painted(body, c.scaleDeep)];
    expect(scales.length).toBeGreaterThan(300);
    expect(scales.filter((p) => p.y < 0.45 && p.z < -0.5).length).toBeGreaterThan(20);
    for (const up of [0.6, 0.9, 1.45]) expect([c.scale, c.scaleDeep]).toContain(seen(body, 0.03, up, "back"));
    expect(seen(body, 0.02, 0.6)).toBe(c.belly);
    expect(scales.filter((p) => p.z > 0.3).length).toBe(0);
    // His snout is long, and ends in a small dark nose.
    const nose = reach(painted(body, c.nose));
    expect(nose.max.z).toBeGreaterThan(0.6);
    expect(nose.max.y).toBeLessThan(rig.eyes[1]);
  });

  it("curl Posy the possum's bare pink tail up beside her where it shows, and give her a white face", () => {
    const { body, rig } = getFriendModel("possum");
    const c = FRIENDS.possum;
    const tail = reach(painted(body, c.tail));
    expect(tail.max.x).toBeGreaterThan(rig.armRight[0] + 0.15);
    expect(tail.max.y).toBeGreaterThan(0.7);
    expect(seen(body, 0, rig.eyes[1] + 0.1)).toBe(c.face);
    expect(reach(painted(body, c.ear)).max.y).toBeGreaterThan(rig.eyes[1] + 0.25);
  });

  it("give Kiri the kiwi a long beak that bends down and ends round, a cap, and three toes to a foot", () => {
    const { body, rig } = getFriendModel("kiwi");
    const c = FRIENDS.kiwi;
    const beak = painted(body, c.beak);
    const tip = beak.reduce((best, p) => (p.z > best.z ? p : best));
    expect(tip.z).toBeGreaterThan(0.75);
    // It bends: the front half of it goes down more than the back half.
    const [root, half] = [beak.filter((p) => p.z < 0.42), beak.filter((p) => Math.abs(p.z - 0.57) < 0.06)].map((ps) => reach(ps).getCenter(new THREE.Vector3()).y);
    expect(half - tip.y).toBeGreaterThan(root - half + 0.05);
    expect(tip.y).toBeLessThan(rig.eyes[1] - 0.25);
    // Nothing on it is sharp: what is within a finger's breadth of its end is as wide as a finger.
    const end = reach(beak.filter((p) => p.distanceTo(tip) < 0.07));
    expect(end.max.x - end.min.x).toBeGreaterThan(0.055);
    expect(reach(painted(body, c.cap)).max.y).toBeGreaterThan(rig.eyes[1] + 0.2);
    for (const side of [-1, 1]) {
      const toes = painted(body, c.leg).filter((p) => p.x * side > 0 && p.y < 0.12 && p.z > 0.2);
      const xs = toes.map((p) => p.x).sort((a, b) => a - b);
      expect(xs.filter((x, i) => i > 0 && x - xs[i - 1] > 0.02).length).toBeGreaterThanOrEqual(2);
    }
  });

  it("make Tulip the tapir dark in front and white round her middle, with a short trunk and a tulip behind her ear", () => {
    const { body, rig } = getFriendModel("tapir");
    const c = FRIENDS.tapir;
    expect(seen(body, 0.02, 0.6)).toBe(c.saddle);
    expect(seen(body, 0.02, 0.6, "back")).toBe(c.saddle);
    expect(seen(body, 0.1, 0.98, "back")).toBe(c.coat);
    const trunk = reach(painted(body, c.nose));
    expect(trunk.max.z).toBeGreaterThan(0.5);
    expect(trunk.min.y).toBeLessThan(rig.eyes[1] - 0.25);
    const flower = reach(painted(body, c.tulip));
    expect(flower.max.y).toBeGreaterThan(rig.eyes[1] + 0.2);
    expect(Math.abs(flower.getCenter(new THREE.Vector3()).x)).toBeGreaterThan(0.2);
  });

  it("make Wallace the wombat broad, with a broad dark nose, a buttoned waistcoat and a cap", () => {
    const wallace = getFriendModel("wombat");
    const c = FRIENDS.wombat;
    wallace.body.computeBoundingBox();
    const { min, max } = wallace.body.boundingBox!;
    expect(max.x - min.x).toBeGreaterThan(1.05);
    const nose = reach(painted(wallace.body, c.nose));
    expect(nose.max.x - nose.min.x).toBeGreaterThan(0.16);
    expect(painted(wallace.body, c.waistcoat).length).toBeGreaterThan(60);
    const buttons = painted(wallace.body, c.button);
    expect(buttons.filter((p) => p.y < 0.7 && p.z > 0.4).length).toBeGreaterThan(20);
    expect(buttons.filter((p) => p.y > wallace.rig.eyes[1] + 0.1).length).toBeGreaterThan(20);
    expect(reach(painted(wallace.body, c.cap)).max.y).toBeGreaterThan(wallace.rig.eyes[1] + 0.3);
  });

  it("make Nina the nightingale small and round, with a pale breast, a short beak, a tail held up and a ribbon with a star", () => {
    const { body, rig, height } = getFriendModel("nightingale");
    const c = FRIENDS.nightingale;
    expect(seen(body, 0.02, 0.6)).toBe(c.breast);
    expect(reach(painted(body, c.beak)).max.z).toBeLessThan(0.65);
    const tail = reach(painted(body, c.tail));
    expect(tail.min.z).toBeLessThan(-0.7);
    expect(tail.max.y).toBeGreaterThan(0.75);
    expect(painted(body, c.star).length).toBeGreaterThan(8);
    expect(height).toBeLessThan(getFriendModel("bat").height);
    expect(rig.eyes[1]).toBeLessThan(getFriendModel("bat").rig.eyes[1]);
  });

  it.each([
    ["Vera's tummy", "bat", FRIENDS.bat.fluff, [0, 0.52], [-210, 30], 0.35],
    ["Vera's mask", "bat", FRIENDS.bat.face, [0, 1.38], [0, 180]],
    ["Paco's tummy", "pangolin", FRIENDS.pangolin.belly, [0, 0.55], [-210, 30]],
    ["Posy's tummy", "possum", FRIENDS.possum.face, [0, 0.5], [-210, 30], 0.35],
    ["Posy's face", "possum", FRIENDS.possum.face, [0, 1.38], [0, 180]],
    ["Kiri's face", "kiwi", FRIENDS.kiwi.face, [0, 1.36], [-60, 10]],
    ["Tulip's face", "tapir", FRIENDS.tapir.face, [0, 1.4], [0, 180]],
    ["Wallace's face", "wombat", FRIENDS.wombat.face, [0, 1.36], [0, 180]],
    ["Nina's breast", "nightingale", FRIENDS.nightingale.breast, [0, 0.55], [-210, 30]],
    ["Nina's face", "nightingale", FRIENDS.nightingale.breast, [0, 1.2], [0, 180]],
  ] as const)("end in a smooth line where one colour meets another: %s", (_, kind, color, at, range, far?: number) => {
    expect(teeth(getFriendModel(kind).body, color, at, range, far)).toBeLessThan(40);
  });

  it("have the rosy inside of an ear lie smoothly in it: Vera", () => {
    const { body } = getFriendModel("bat");
    for (const side of [-1, 1]) {
      const middle = reach(painted(body, FRIENDS.bat.earInside).filter((p) => p.x * side > 0 && p.y > 1.6)).getCenter(new THREE.Vector3());
      expect(teeth(body, FRIENDS.bat.earInside, [middle.x, middle.y], side > 0 ? [-20, 160] : [20, 200], 0.3)).toBeLessThan(40);
    }
  });

  it("wear what they wear level all the way round: Tulip's white saddle and Wallace's waistcoat, with no fur showing through it", () => {
    const [tulip, wallace] = [getFriendModel("tapir").body, getFriendModel("wombat").body];
    const round = [0, 40, 90, 140, 180, 220, 270, 320];
    const edges = (body: THREE.BufferGeometry, color: string, from: number, to: number) =>
      round.map((degrees) => {
        const look = inFront(turnedBy(body, degrees));
        let y = from;
        while (Math.abs(y - to) > 0.001 && look(0.06, y) !== color) y += Math.sign(to - from) * 0.001;
        return y;
      });
    const level = (heights: number[]) => Math.max(...heights) - Math.min(...heights);
    expect(level(edges(tulip, FRIENDS.tapir.saddle, 0.2, 0.6))).toBeLessThan(0.006);
    expect(level(edges(tulip, FRIENDS.tapir.saddle, 1.0, 0.6))).toBeLessThan(0.006);
    expect(level(edges(wallace, FRIENDS.wombat.waistcoat, 0.2, 0.6))).toBeLessThan(0.006);
    for (const degrees of round) {
      const look = inFront(turnedBy(wallace, degrees));
      for (let y = 0.45; y < 0.95; y += 0.01) for (let x = -0.36; x < 0.37; x += 0.02) expect([FRIENDS.wombat.waistcoat, FRIENDS.wombat.button, FRIENDS.wombat.face], `${degrees}: ${x.toFixed(2)}, ${y.toFixed(2)}`).toContain(look(x, y));
    }
  });

  it("wind Paco's scarf round his neck with no scale sticking through it", () => {
    const paco = getFriendModel("pangolin").body;
    for (let degrees = 0; degrees < 360; degrees += 10) expect([FRIENDS.pangolin.scarf, FRIENDS.pangolin.scarfPale], `${degrees}`).toContain(inFront(turnedBy(paco, degrees))(0.001, 1.0));
  });

  it("let Paco's small ears look out round between the scales on either side of his head", () => {
    const paco = getFriendModel("pangolin").body;
    for (const side of [-1, 1]) {
      const look = inFront(turnedBy(paco, side * 90));
      for (let angle = 0; angle < 360; angle += 15) for (const out of [0, 0.03, 0.055]) expect(look(out * Math.cos((angle * Math.PI) / 180), 1.36 + out * Math.sin((angle * Math.PI) / 180)), `${side}: ${angle}, ${out}`).toBe(FRIENDS.pangolin.skin);
    }
  });

  it("check Kiri's cap in even checks", () => {
    // Round the middle of the lowest row of the cap: eight checks, all of them as wide.
    const cap = getFriendModel("kiwi").body.clone().translate(0, 0, -0.074);
    const row = Array.from({ length: 96 }, (_, i) => inFront(turnedBy(cap, i * 3.75 + 1.5))(0, 1.49));
    const first = row.findIndex((color, i) => color !== row[(i + 95) % 96]);
    for (let i = 0; i < 96; i++) expect(row[(first + i) % 96], `${i}`).toBe(row[(first + (Math.floor(i / 12) % 2) * 12) % 96]);
    expect(new Set(row)).toEqual(new Set([FRIENDS.kiwi.cap, FRIENDS.kiwi.capPale]));
  });
});

describe("a batling", () => {
  it("is Vera in little: a round head, big rosy ears and two folded wings, in a violet that shows on the grass", () => {
    const batling = getLittleOneGeometry("batling");
    const c = FRIENDS.batling;
    const ears = painted(batling, c.earInside);
    for (const side of [-1, 1]) expect(ears.filter((p) => p.x * side > 0).length).toBeGreaterThan(8);
    batling.computeBoundingBox();
    const { min, max } = batling.boundingBox!;
    // The ears are a good third of all of it.
    expect(max.y - Math.min(...ears.map((p) => p.y))).toBeGreaterThan((max.y - min.y) * 0.25);
    const wings = painted(batling, c.wing);
    for (const side of [-1, 1]) expect(wings.filter((p) => p.x * side > 0.1).length).toBeGreaterThan(8);
    for (const grass of GRASS) expect(apart(c.fur, grass)).toBeGreaterThan(0.2);
    expect(apart(c.fur, FRIENDS.bat.fur)).toBeLessThan(0.2);
  });

  it("has a mask, a tummy and rosy ears that end in smooth lines, and a shine in both eyes", () => {
    const batling = getLittleOneGeometry("batling");
    const c = FRIENDS.batling;
    expect(teeth(batling, c.face, [0, 0.42], [-8, 188], 0.17)).toBeLessThan(40);
    expect(teeth(batling, c.fluff, [0, 0.17], [-210, 30], 0.13)).toBeLessThan(40);
    for (const side of [-1, 1]) {
      const middle = reach(painted(batling, c.earInside).filter((p) => p.x * side > 0 && p.y > 0.54)).getCenter(new THREE.Vector3());
      expect(teeth(batling, c.earInside, [middle.x, middle.y], side > 0 ? [-20, 160] : [20, 200], 0.15)).toBeLessThan(40);
      expect(painted(batling, "#ffffff").filter((p) => p.x * side > 0.03).length).toBeGreaterThan(6);
    }
  });

  it("has feet close together at the very bottom of it, to hang on by", () => {
    const batling = getLittleOneGeometry("batling");
    const feet = reach(painted(batling, FRIENDS.batling.foot));
    batling.computeBoundingBox();
    expect(feet.min.y).toBeCloseTo(batling.boundingBox!.min.y, 2);
    expect(feet.max.x).toBeLessThan(0.17);
    expect(Math.abs(feet.getCenter(new THREE.Vector3()).z)).toBeLessThan(0.08);
  });
});
