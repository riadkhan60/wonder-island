import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { apart } from "@/test/colours";
import { bounds, corners, facesOf, holes, inFront, paintedIn, reach } from "@/test/models";
import { buildBaskets, buildRider, familySeats, KART_BASKETS } from "../worlds/canyon/karts";
import { TREES, GROUND, STONE } from "../worlds/castle/palette";
import { FRIENDS, MILO } from "../lib/palette";
import { buildDragon, buildDragonet, buildLion, buildPanda, buildPeacock, buildSwan, buildTiger, buildWolf } from "./castleFriends";

const middle = (points: readonly THREE.Vector3[]) => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
  z: points.reduce((sum, p) => sum + p.z, 0) / points.length,
});
const sides = (points: readonly THREE.Vector3[]) => ({ left: points.filter((p) => p.x < -0.02).length, right: points.filter((p) => p.x > 0.02).length });
const evenly = (points: readonly THREE.Vector3[], least: number) => {
  expect(sides(points).left).toBeGreaterThan(least);
  expect(sides(points).right).toBe(sides(points).left);
};

const ALL = { dragon: buildDragon(), lion: buildLion(), tiger: buildTiger(), swan: buildSwan(), peacock: buildPeacock(), wolf: buildWolf(), panda: buildPanda() };

const paint = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
/** The colour someone in front of a model sees at (x, y), or null where they see past it. */
function seen(model: THREE.BufferGeometry, x: number, y: number): THREE.Color | null {
  const hit = new THREE.Raycaster(new THREE.Vector3(x, y, 10), new THREE.Vector3(0, 0, -1)).intersectObject(new THREE.Mesh(model, paint))[0];
  return hit?.face ? new THREE.Color().fromBufferAttribute(model.attributes.color as THREE.BufferAttribute, hit.face.a) : null;
}
const isPaint = (color: THREE.Color | null, ...wanted: string[]) =>
  color !== null && wanted.some((each) => {
    const w = new THREE.Color(each);
    return Math.abs(color.r - w.r) + Math.abs(color.g - w.g) + Math.abs(color.b - w.b) < 1e-3;
  });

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

describe("the friends of Storybook Castle", () => {
  it("stand on the ground, face forward and keep inside the room they are given", () => {
    for (const [who, model] of Object.entries(ALL)) {
      const box = bounds(corners(model.body));
      expect(Math.abs(box.min.y), who).toBeLessThan(0.03);
      expect(box.max.y, who).toBeLessThanOrEqual(model.height + 0.01);
      expect(model.rig.eyes[1], who).toBeLessThan(model.height);
      const eyes = corners(model.eyes);
      expect(Math.min(...eyes.map((p) => p.z)) + model.rig.eyes[2], who).toBeGreaterThan(0);
      expect(sides(eyes).left, who).toBe(sides(eyes).right);
      // Nobody is so big that Milo has to look up at them, nor so small that he looks down.
      expect(model.rig.eyes[1], who).toBeGreaterThan(1.3);
      expect(model.rig.eyes[1], who).toBeLessThan(2.1);
    }
  });

  it("gives Esme two gold horns that end softly, plum wings either side of her back, and a pale tummy with bands across it", () => {
    const c = FRIENDS.dragon;
    const horns = paintedIn(ALL.dragon.body, c.horn).filter((p) => p.y > ALL.dragon.rig.eyes[1]);
    evenly(horns, 20);
    // The tip of a horn is as round as a fingertip.
    const top = Math.max(...horns.map((p) => p.y));
    const wide = (down: number) => {
      const slice = bounds(horns.filter((p) => p.x > 0 && p.y > top - down));
      return slice.max.x - slice.min.x;
    };
    expect(wide(0.004)).toBeLessThan(0.03);
    expect(wide(0.04)).toBeGreaterThan(0.05);

    const wings = paintedIn(ALL.dragon.body, c.wing, c.wingSkin);
    evenly(wings, 30);
    expect(middle(wings).z).toBeLessThan(-0.3);
    const body = bounds(paintedIn(ALL.dragon.body, c.belly));
    const spread = bounds(wings);
    expect(spread.max.x - spread.min.x).toBeGreaterThan((body.max.x - body.min.x) * 2);

    const bands = paintedIn(ALL.dragon.body, c.band);
    expect(new Set(bands.map((p) => Math.round(p.y * 12))).size).toBeGreaterThan(3);
    for (const p of bands) expect(p.z).toBeGreaterThan(0);
  });

  it("curls Esme's tail round beside her on the ground, with a leaf at its end, and hangs her bubble ring from a ribbon", () => {
    const c = FRIENDS.dragon;
    const leaf = paintedIn(ALL.dragon.body, c.leaf);
    expect(leaf.length).toBeGreaterThan(20);
    expect(middle(leaf).x).toBeLessThan(-0.6);
    const ring = paintedIn(ALL.dragon.body, c.ring);
    const box = bounds(ring);
    // A ring with nothing in it: from the front its middle shows her tummy.
    expect(box.max.x - box.min.x).toBeGreaterThan(0.12);
    expect(middle(ring).z).toBeGreaterThan(0.3);
    expect(isPaint(seen(ALL.dragon.body, (box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2), c.ring)).toBe(false);
    expect(paintedIn(ALL.dragon.body, c.ribbon).length).toBeGreaterThan(20);
  });

  it("puts Leo's face in the middle of a chestnut mane that goes all the way round it", () => {
    const c = FRIENDS.lion;
    const face = ALL.lion.rig.eyes[1] - 0.06;
    for (let k = 0; k < 24; k++) {
      const a = (k * Math.PI) / 12;
      const colour = seen(ALL.lion.body, Math.cos(a) * 0.5, face + Math.sin(a) * 0.48);
      // His ears stand up out of it.
      expect(isPaint(colour, c.mane, c.maneShade, c.fur, c.shade, c.earInside), `${Math.round((a * 180) / Math.PI)} degrees round`).toBe(true);
      if (Math.sin(a) < 0.5) expect(isPaint(colour, c.mane, c.maneShade), `${Math.round((a * 180) / Math.PI)} degrees round`).toBe(true);
    }
    // None of it hangs over his eyes, his nose or his mouth.
    for (const [x, y] of [[0.15, 0.06], [-0.15, 0.06], [0, 0], [0, -0.1], [0.22, -0.02], [-0.22, -0.02]]) {
      expect(isPaint(seen(ALL.lion.body, x, face + y), c.mane, c.maneShade)).toBe(false);
    }
  });

  it("gives Leo a tail with a tuft, a green waistcoat with gold buttons and a prize rosette", () => {
    const c = FRIENDS.lion;
    const tuft = paintedIn(ALL.lion.body, c.mane).filter((p) => p.y < 0.95 && Math.hypot(p.x, p.z) > 0.6);
    expect(tuft.length).toBeGreaterThan(20);
    const coat = paintedIn(ALL.lion.body, c.waistcoat);
    evenly(coat, 20);
    // It is open down the front, where the buttons are, and goes round his back.
    expect(coat.some((p) => p.z < -0.3)).toBe(true);
    expect(coat.some((p) => Math.abs(p.x) < 0.05 && p.z > 0.2)).toBe(false);
    expect(paintedIn(ALL.lion.body, c.button).length).toBeGreaterThan(20);
    const rosette = paintedIn(ALL.lion.body, c.rosette);
    expect(middle(rosette).z).toBeGreaterThan(0.25);
    expect(middle(rosette).y).toBeLessThan(face(ALL.lion) - 0.3);
  });

  it("stripes Tabitha all over: her head, her back, her sides, her arms and her tail, the same on both sides", () => {
    const c = FRIENDS.tiger;
    const stripes = paintedIn(ALL.tiger.body, c.stripe);
    const eyes = ALL.tiger.rig.eyes[1];
    const head = stripes.filter((p) => p.y > eyes - 0.35 && Math.hypot(p.x, p.z) < 0.6);
    const trunk = stripes.filter((p) => p.y < 0.95 && Math.hypot(p.x, p.z) < 0.55);
    evenly(head, 30);
    evenly(trunk, 40);
    expect(trunk.some((p) => p.z < -0.25)).toBe(true);
    expect(stripes.filter((p) => Math.hypot(p.x, p.z) > 0.62).length).toBeGreaterThan(20);
    expect(paintedIn(ALL.tiger.arm, c.stripe).length).toBeGreaterThan(10);
    // Between them she is orange, and her muzzle and her tummy are pale.
    expect(paintedIn(ALL.tiger.body, c.pale).length).toBeGreaterThan(40);
  });

  it("dresses Tabitha to read out the orders: a plum cap with a gold feather, a sash across her front and a scroll", () => {
    const c = FRIENDS.tiger;
    const eyes = ALL.tiger.rig.eyes[1];
    for (const colour of [c.cap, c.feather]) expect(middle(paintedIn(ALL.tiger.body, colour)).y).toBeGreaterThan(eyes + 0.1);
    const front = paintedIn(ALL.tiger.body, c.sash).filter((p) => p.z > 0.1);
    const high = front.filter((p) => p.y > 0.75);
    const low = front.filter((p) => p.y < 0.45);
    // It runs from one shoulder down to the other hip.
    expect(middle(high).x * middle(low).x).toBeLessThan(0);
    expect(paintedIn(ALL.tiger.body, c.scroll).length).toBeGreaterThan(12);
    expect(paintedIn(ALL.tiger.body, c.seal).length).toBeGreaterThan(8);
  });

  it("holds Cordelia's head high on a long curved white neck, with a dark knob over her orange beak", () => {
    const c = FRIENDS.swan;
    const eyes = ALL.swan.rig.eyes[1];
    const beak = paintedIn(ALL.swan.body, c.beak);
    const knob = paintedIn(ALL.swan.body, c.knob);
    expect(middle(beak).z).toBeGreaterThan(0.35);
    expect(bounds(knob).max.y).toBeGreaterThan(bounds(beak).max.y + 0.05);
    expect(middle(knob).z).toBeLessThan(middle(beak).z);
    // The neck: slim all the way between her breast and her head, and curved like an S.
    const slim = (y: number) => paintedIn(ALL.swan.body, c.body).filter((p) => Math.abs(p.y - y) < 0.06 && p.z > -0.2);
    for (const y of [1.2, 1.35, 1.5]) {
      const ring = bounds(slim(y));
      expect(ring.max.x - ring.min.x, `at ${y}`).toBeLessThan(0.42);
    }
    expect(eyes).toBeGreaterThan(1.75);
    const at = (y: number) => middle(slim(y)).z;
    expect(at(1.1)).toBeGreaterThan(at(1.6) + 0.1);
  });

  it("ties a blue ribbon round Cordelia's neck and puts a water lily on her head", () => {
    const c = FRIENDS.swan;
    expect(paintedIn(ALL.swan.body, c.ribbon).length).toBeGreaterThan(30);
    const lily = paintedIn(ALL.swan.body, c.lily);
    expect(middle(lily).y).toBeGreaterThan(ALL.swan.rig.eyes[1]);
    expect(paintedIn(ALL.swan.body, c.lilyHeart).length).toBeGreaterThan(5);
  });

  it("spreads Percy's tail in a great fan behind him, with an eye of gold, blue and ink at the end of every feather", () => {
    const c = FRIENDS.peacock;
    const fan = bounds(paintedIn(ALL.peacock.body, c.fan, c.fanShade));
    expect(fan.max.x - fan.min.x).toBeGreaterThan(1.9);
    expect(fan.max.y).toBeGreaterThan(ALL.peacock.rig.eyes[1] + 0.2);
    expect(fan.max.z).toBeLessThan(0);
    for (const colour of [c.eyeGold, c.eyeBlue, c.eyeInk]) {
      const { left, right } = sides(paintedIn(ALL.peacock.body, colour).filter((p) => p.z < 0));
      expect(Math.min(left, right)).toBeGreaterThan(80);
      expect(Math.abs(left - right)).toBeLessThan(6);
    }
    // Seen from in front, the eyes really show, gold round blue round ink.
    let rings = 0;
    for (let x = -1.2; x <= 1.2; x += 0.04) for (let y = 0.4; y <= 2; y += 0.04) if (isPaint(seen(ALL.peacock.body, x, y), c.eyeInk)) rings++;
    expect(rings).toBeGreaterThan(25);
    // The inner row of eyes keeps to the upper feathers: the lowest ones are behind his wings.
    const inner = paintedIn(ALL.peacock.body, c.eyeInk).filter((p) => p.z < 0 && Math.hypot(p.x, p.y - 0.55) < 1);
    expect(inner.length).toBeGreaterThan(40);
    expect(Math.min(...inner.map((p) => p.y))).toBeGreaterThan(0.85);
  });

  it("folds Percy's tail into a long train when he sits on a pony", () => {
    const c = FRIENDS.peacock;
    const riding = buildPeacock("train");
    const train = bounds(paintedIn(riding.body, c.fan, c.fanShade));
    expect(train.max.x - train.min.x).toBeLessThan(0.8);
    expect(train.max.y).toBeLessThan(riding.rig.eyes[1] - 0.3);
    expect(train.min.z).toBeLessThan(-0.9);
    expect(paintedIn(riding.body, c.eyeInk).length).toBeGreaterThan(20);
    expect(riding.rig).toEqual(ALL.peacock.rig);
  });

  it("half closes Percy's fan when he sits at the wheel of a kart: a sheaf of a few feathers up behind his head, no wider than his seat", () => {
    const c = FRIENDS.peacock;
    const driving = buildPeacock("half");
    const sheaf = bounds(paintedIn(driving.body, c.fan, c.fanShade));
    expect(sheaf.max.x - sheaf.min.x).toBeLessThan(1.6);
    expect(sheaf.max.x + sheaf.min.x).toBeCloseTo(0, 3);
    expect(sheaf.max.y).toBeGreaterThan(driving.rig.eyes[1] + 0.2);
    // The eyes of its feathers are as big and as far apart as in the whole fan, and none lies over another.
    for (const colour of [c.eyeGold, c.eyeBlue, c.eyeInk]) evenly(paintedIn(driving.body, colour).filter((p) => p.z < 0), 30);
    let rings = 0;
    for (let x = -0.8; x <= 0.8; x += 0.04) for (let y = 0.8; y <= 2; y += 0.04) if (isPaint(seen(driving.body, x, y), c.eyeInk)) rings++;
    expect(rings).toBeGreaterThan(8);
    expect(driving.rig).toEqual(ALL.peacock.rig);
  });

  it("crowns Percy with a crest of little plumes, and gives him a poet's bow and a quill", () => {
    const c = FRIENDS.peacock;
    const tips = paintedIn(ALL.peacock.body, c.crestTip);
    expect(middle(tips).y).toBeGreaterThan(ALL.peacock.rig.eyes[1] + 0.25);
    evenly(tips, 10);
    expect(middle(paintedIn(ALL.peacock.body, c.bow)).z).toBeGreaterThan(0.15);
    expect(paintedIn(ALL.peacock.body, c.quill).length).toBeGreaterThan(10);
  });

  it("gives Walter tall ears, a pale muzzle, a bushy tail with a pale tip, and a long warm scarf", () => {
    const c = FRIENDS.wolf;
    const eyes = ALL.wolf.rig.eyes[1];
    const ears = paintedIn(ALL.wolf.body, c.earInside);
    evenly(ears, 6);
    expect(middle(ears).y).toBeGreaterThan(eyes + 0.25);
    const muzzle = paintedIn(ALL.wolf.body, c.pale).filter((p) => p.y > eyes - 0.3 && p.z > 0.3);
    expect(muzzle.length).toBeGreaterThan(20);
    const tail = paintedIn(ALL.wolf.body, c.pale).filter((p) => p.z < -0.3);
    expect(tail.length).toBeGreaterThan(20);
    expect(paintedIn(ALL.wolf.body, c.scarf).length).toBeGreaterThan(60);
    // Kind eyes and a smile: no teeth anywhere on him.
    expect(paintedIn(ALL.wolf.body, c.smile).length).toBeGreaterThan(10);
  });

  it("sets half-moon glasses low on Walter's nose, so that he looks over them, and hangs his storybook at his side", () => {
    const c = FRIENDS.wolf;
    const rims = paintedIn(ALL.wolf.body, c.rims);
    evenly(rims, 20);
    expect(bounds(rims).max.y).toBeLessThan(ALL.wolf.rig.eyes[1] - 0.05);
    expect(middle(rims).z).toBeGreaterThan(0.3);
    const book = paintedIn(ALL.wolf.body, c.book);
    const pages = paintedIn(ALL.wolf.body, c.pages);
    expect(middle(book).x).toBeLessThan(-0.35);
    // Its pages show, and stay inside its covers.
    const [cover, paper] = [bounds(book), bounds(pages)];
    expect(paper.max.y).toBeLessThan(cover.max.y);
    expect(paper.max.y).toBeGreaterThan(cover.max.y - 0.06);
  });

  it("paints Pandora black and white, with a dark patch round each eye that her eyes still show in", () => {
    const c = FRIENDS.panda;
    const eyes = ALL.panda.rig.eyes[1];
    const x = Math.max(...paintedIn(ALL.panda.eyes, MILO.eye).map((p) => p.x)) - 0.05;
    for (const side of [-1, 1]) {
      // Round the eye it is dark; between the eyes and on her brow she is white.
      expect(isPaint(seen(ALL.panda.body, side * (x + 0.05), eyes - 0.05), c.black)).toBe(true);
      expect(isPaint(seen(ALL.panda.body, side * x, eyes + 0.2), c.black)).toBe(false);
    }
    expect(isPaint(seen(ALL.panda.body, 0, eyes + 0.02), c.black)).toBe(false);
    // A pale rim round each dark eye, wider than it, that shuts with it.
    const rim = bounds(paintedIn(ALL.panda.eyes, c.eyeRim).filter((p) => p.x > 0));
    const dark = bounds(paintedIn(ALL.panda.eyes, MILO.eye).filter((p) => p.x > 0));
    expect(rim.max.x - rim.min.x).toBeGreaterThan(dark.max.x - dark.min.x + 0.015);
    evenly(paintedIn(ALL.panda.body, c.black).filter((p) => p.y > eyes + 0.2), 20);
    expect(paintedIn(ALL.panda.arm, c.black).length).toBeGreaterThan(30);
  });

  it("gives Pandora a librarian's apron with three books in its pocket, and a pencil behind her ear", () => {
    const c = FRIENDS.panda;
    const apron = bounds(paintedIn(ALL.panda.body, c.apron));
    expect(apron.min.z).toBeGreaterThan(0);
    for (const colour of c.books) {
      const book = paintedIn(ALL.panda.body, colour);
      expect(book.length).toBeGreaterThan(7);
      expect(middle(book).z).toBeGreaterThan(0.3);
      expect(bounds(book).max.y).toBeGreaterThan(apron.min.y + 0.2);
    }
    expect(paintedIn(ALL.panda.body, c.pencil).length).toBeGreaterThan(8);
  });

  it.each([
    ["the rosy inside of Leo's ear", ALL.lion.body, FRIENDS.lion.earInside, [0.305, 1.79], [0, 360], 0.5],
    ["the rosy inside of Tabitha's ear", ALL.tiger.body, FRIENDS.tiger.earInside, [-0.31, 1.65], [0, 360], 0.5],
    ["the dark end of Tabitha's tail", ALL.tiger.body, FRIENDS.tiger.stripe, [-0.72, 0.91], [-160, -20], 0.15],
    ["the dark end of Cordelia's beak", turnedBy(ALL.swan.body, 90), FRIENDS.swan.beakTip, [-0.68, 1.79], [-80, 80], 0.5],
    ["the pale end of Walter's tail", ALL.wolf.body, FRIENDS.wolf.pale, [0.75, 0.86], [-150, -30], 0.5],
  ] as const)("end in a smooth line where one colour meets another: %s", (_, body, color, at, range, far) => {
    expect(teeth(body, color, at, range, far)).toBeLessThan(40);
  });

  it("have hands that meet the arm in a level line at the wrist: Leo, Tabitha and Walter", () => {
    for (const who of ["lion", "tiger", "wolf"] as const) {
      const at = inFront(ALL[who].arm);
      const tops = [-0.08, -0.05, -0.02, 0, 0.02, 0.05, 0.08].map((x) => {
        let y = -0.47;
        while (at(x, y) === FRIENDS[who].pale) y += 0.001;
        return y;
      });
      expect(Math.min(...tops), who).toBeGreaterThan(-0.44);
      expect(Math.max(...tops) - Math.min(...tops), who).toBeLessThan(0.004);
    }
  });

  it("stripe Tabitha's arms and her tail with whole rings, as broad on every side of them", () => {
    const { stripe } = FRIENDS.tiger;
    /** How broad each dark ring is that somebody going up at x passes. */
    const rings = (at: (x: number, y: number) => string, x: (y: number) => number, from: number, to: number) => {
      const broad: number[] = [];
      let dark = false;
      for (let y = from; y < to; y += 0.002) {
        const now = at(x(y), y) === stripe;
        if (now && !dark) broad.push(0);
        if (now) broad[broad.length - 1] += 0.002;
        dark = now;
      }
      return broad;
    };
    for (const turn of [0, 90, 180, 270]) {
      const arm = inFront(turnedBy(ALL.tiger.arm, turn));
      for (const x of [-0.07, 0, 0.07]) {
        const broad = rings(arm, () => x, -0.36, -0.05);
        expect(broad.length, `arm from ${turn} at ${x}`).toBe(2);
        for (const each of broad) expect(each, `arm from ${turn} at ${x}`).toBeGreaterThan(0.04);
      }
    }
    // Where her tail climbs beside her, on its middle line and to either side of it.
    for (const turn of [0, 180]) {
      const way = turn ? -1 : 1;
      const tail = inFront(turnedBy(ALL.tiger.body, turn));
      const middle = (y: number) => {
        const own = Array.from({ length: 80 }, (_, i) => way * (-1 + i * 0.005)).filter((x) => tail(x, y));
        return (own[0] + own[own.length - 1]) / 2;
      };
      for (const aside of [-0.04, 0, 0.04]) {
        const broad = rings(tail, (y) => middle(y) + aside, 0.36, 0.8);
        expect(broad.length, `tail from ${turn} at ${aside}`).toBe(2);
        for (const each of broad) expect(each, `tail from ${turn} at ${aside}`).toBeGreaterThan(0.03);
      }
    }
  });

  it("set Tabitha's cap between her ears: both of them are whole, and the gold pin that holds the feather shows", () => {
    const c = FRIENDS.tiger;
    const at = inFront(ALL.tiger.body);
    const ear = (side: number) => {
      let own = 0;
      for (let x = 0.18; x < 0.45; x += 0.01) for (let y = 1.52; y < 1.79; y += 0.01) if ([c.fur, c.earInside].includes(at(side * x, y) as never)) own++;
      return own;
    };
    expect(ear(-1)).toBeGreaterThan(150);
    expect(ear(1) / ear(-1)).toBeGreaterThan(0.93);
    let pin = 0;
    for (let x = -0.3; x < 0.4; x += 0.01) for (let y = 1.68; y < 1.98; y += 0.01) if (at(x, y) === c.sashEdge) pin++;
    expect(pin).toBeGreaterThan(10);
  });

  it("let Leo's ears stand in front of his mane: no lock grows through one", () => {
    const c = FRIENDS.lion;
    const at = inFront(ALL.lion.body);
    for (const side of [-1, 1]) {
      for (let k = 0; k < 24; k++) {
        const a = (k * Math.PI) / 12;
        expect([c.fur, c.earInside], `${side} ${k * 15}`).toContain(at(side * 0.31 + Math.cos(a) * 0.115, 1.8 + Math.sin(a) * 0.115));
      }
    }
  });

  it("draw Walter's smile right round his muzzle, under his nose and up at both ends", () => {
    const { smile } = FRIENDS.wolf;
    const at = inFront(ALL.wolf.body);
    const line = [-0.075, -0.05, -0.025, 0, 0.025, 0.05, 0.075].map((x) => {
      const own = Array.from({ length: 200 }, (_, i) => 1.18 + i * 0.001).filter((y) => at(x, y) === smile);
      expect(own.length, `at ${x}`).toBeGreaterThan(8);
      return own[own.length >> 1];
    });
    for (let i = 0; i < 3; i++) {
      expect(line[i]).toBeGreaterThan(line[i + 1]);
      expect(line[6 - i]).toBeGreaterThan(line[5 - i]);
    }
  });

  it("tuck Percy's quill at the side of his head with its gold nib out, and keep his feathers' eyes to the front of his fan", () => {
    const c = FRIENDS.peacock;
    const beside = inFront(turnedBy(ALL.peacock.body, 90));
    // All of the nib, in one piece with the feather, from where the one ends to the point of the other.
    const nib = Array.from({ length: 40 }, (_, i) => i * 0.01).flatMap((x) => Array.from({ length: 40 }, (_, j) => [-0.3 + x, 1.35 + j * 0.01] as const)).filter(([x, y]) => beside(x, y) === c.nib);
    expect(nib.length).toBeGreaterThan(8);
    const rows = new Set(nib.map(([, y]) => Math.round(y * 100)));
    expect(rows.size).toBe(Math.max(...rows) - Math.min(...rows) + 1);
    expect(rows.size).toBeGreaterThan(5);
    const behind = inFront(turnedBy(ALL.peacock.body, 180));
    for (let x = -1.4; x < 1.4; x += 0.01) for (let y = 0.3; y < 2; y += 0.01) expect([c.eyeGold, c.eyeBlue, c.eyeInk, c.rib], `${x.toFixed(2)}, ${y.toFixed(2)}`).not.toContain(behind(x, y));
  });

  it("let Percy's neck grow out of his chest in the same blue", () => {
    const c = FRIENDS.peacock;
    // With his tail folded away behind him, so that nothing but he is to be seen.
    const at = inFront(buildPeacock("train").body);
    for (const x of [-0.22, -0.19, -0.16, 0.16, 0.19, 0.22]) {
      const down = Array.from({ length: 90 }, (_, i) => at(x, 1.1 - i * 0.005)).filter((colour) => colour && colour !== c.bow);
      for (let i = 1; i < down.length; i++) expect(apart(down[i - 1], down[i]), `${x}, ${i} down`).toBeLessThan(0.02);
    }
  });

  it("keep Pandora black right up to her chin, all the way round", () => {
    const c = FRIENDS.panda;
    for (let turn = 0; turn < 360; turn += 15) {
      const at = inFront(turnedBy(ALL.panda.body, turn));
      for (const x of [-0.15, 0, 0.15]) {
        const up = Array.from({ length: 80 }, (_, i) => at(x, 0.96 + i * 0.002)).filter((colour) => colour !== c.apron);
        const chin = up.find((colour) => colour !== c.black)!;
        expect(apart(chin, c.shade), `${turn} at ${x}`).toBeLessThan(apart(chin, c.white));
      }
    }
  });

  it("leave no gap behind the dragonets' tummies, from any side", () => {
    // Its head begins at 0.4: the cheeks on it are too small to need a hem.
    expect(holes(buildDragonet(), 2000).filter((at) => Number(at.split(" ")[1]) < 0.4)).toEqual([]);
  });

  it("makes a dragonet a small warm-coloured dragon with two little wings, two horn buds and a leaf at the end of its tail", () => {
    const dragonet = buildDragonet();
    const c = FRIENDS.dragonet;
    const box = bounds(corners(dragonet));
    expect(box.max.y - box.min.y).toBeLessThan(ALL.dragon.height * 0.4);
    expect(reach(corners(dragonet))).toBeLessThan(0.55);
    evenly(paintedIn(dragonet, c.wing), 10);
    evenly(paintedIn(dragonet, c.horn), 8);
    expect(middle(paintedIn(dragonet, c.leaf)).z).toBeLessThan(-0.2);
    expect(isPaint(seen(dragonet, 0, 0.22), c.belly)).toBe(true);
  });

  it("makes the dragonets small enough across the wings to ride along in the Canyon Cup, all five of them down inside the baskets of a kart", () => {
    const baskets = corners(buildBaskets("dragonet", 5));
    const rider = corners(buildRider("dragonet"));
    for (const [x, y, z] of familySeats(5)) {
      // Those at the sides have a basket on each side of the kart, and the odd one out has the one on its nose.
      const basket = new THREE.Box3().setFromPoints(baskets.filter((corner) => (x === 0 ? Math.abs(corner.x) < 0.3 : corner.x * x > 0.3 * Math.abs(x))));
      for (const corner of rider.map((each) => each.clone().add(new THREE.Vector3(x, y, z))).filter((each) => each.y <= KART_BASKETS.rim)) {
        expect(basket.containsPoint(corner), `${x} ${z}: ${corner.toArray().map((n) => n.toFixed(3)).join(" ")}`).toBe(true);
      }
    }
  });

  it("colours the dragonets so that they show in the grass, on the paths and against a hedge", () => {
    const far = (a: string, b: string) => {
      const [x, y] = [new THREE.Color(a), new THREE.Color(b)];
      return Math.hypot(x.r - y.r, x.g - y.g, x.b - y.b);
    };
    for (const ground of [GROUND.grass, STONE.mid, TREES.oak[1]]) expect(far(FRIENDS.dragonet.skin, ground), ground).toBeGreaterThan(0.35);
  });

  it("lie their tummies and their clothes on them the right way out", () => {
    const from = (model: THREE.BufferGeometry, colour: string) => facesOf(model).filter((f) => f.is(colour));
    for (const [model, colour] of [
      [ALL.dragon.body, FRIENDS.dragon.belly],
      [buildDragonet(), FRIENDS.dragonet.belly],
      [ALL.lion.body, FRIENDS.lion.waistcoat],
      [ALL.panda.body, FRIENDS.panda.pocket],
      [ALL.tiger.body, FRIENDS.tiger.sash],
      [ALL.tiger.body, FRIENDS.tiger.stripe],
    ] as const) {
      const faces = from(model, colour);
      expect(faces.length, colour).toBeGreaterThan(10);
      const out = faces.filter((f) => f.looks.x * f.middle.x + f.looks.z * f.middle.z > 0);
      expect(out.length / faces.length, colour).toBeGreaterThan(0.75);
    }
  });

  it("have skins that face outwards: nothing is lit from inside", () => {
    for (const [who, model] of Object.entries({ ...ALL, peacock: buildPeacock("train") })) {
      const faces = facesOf(model.body);
      const about = middle(corners(model.body));
      const outward = faces.filter((f) => f.looks.x * (f.middle.x - about.x) + f.looks.z * (f.middle.z - about.z) + f.looks.y * (f.middle.y - about.y) > 0);
      expect(outward.length / faces.length, who).toBeGreaterThan(0.55);
    }
  });
});

const face = (model: { rig: { eyes: readonly number[] } }) => model.rig.eyes[1];
