import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { apart } from "@/test/colours";
import { facesOf, inFront, undersideAt } from "@/test/models";
import { topAt } from "../lib/geometry";
import { FRIENDS, FRIEND_SIGNS } from "../lib/palette";
import { getFriendModel, getLittleOneGeometry } from "./friendParts";

const KINDS = ["ladybird", "dragonfly", "ant", "firefly", "beetle", "bee", "grasshopper"] as const;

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

describe("the friends of Dewdrop Garden", () => {
  it("all have big round eyes, bigger than the town's friends have, and pink cheeks", () => {
    const wide = (kind: Parameters<typeof getFriendModel>[0]) => {
      const { eyes } = getFriendModel(kind);
      eyes.computeBoundingBox();
      return eyes.boundingBox!.max.y;
    };
    for (const kind of KINDS) {
      expect(wide(kind), kind).toBeGreaterThan(wide("beaver") * 1.25);
      expect(painted(getFriendModel(kind).body, FRIENDS[kind].cheek).length, kind).toBeGreaterThan(8);
    }
  });

  it("have two feelers each, one on either side of the head", () => {
    for (const kind of KINDS) {
      const model = getFriendModel(kind);
      const tips = painted(model.body, FRIENDS[kind].feelerTip);
      const left = tips.filter((p) => p.x < 0);
      expect(left.length, kind).toBeGreaterThan(5);
      expect(tips.length, kind).toBe(left.length * 2);
      expect(Math.min(...tips.map((p) => p.y)), kind).toBeGreaterThan(model.rig.eyes[1]);
    }
  });

  it("wear a red coat with dark spots on both sides (Lacey), and carry four long wings and a long tail (Darcy)", () => {
    const lacey = getFriendModel("ladybird").body;
    const spots = painted(lacey, FRIENDS.ladybird.spot);
    expect(spots.filter((p) => p.x < -0.1).length).toBeGreaterThan(20);
    expect(spots.filter((p) => p.x > 0.1).length).toBeGreaterThan(20);
    const darcy = getFriendModel("dragonfly").body;
    const wings = painted(darcy, FRIENDS.dragonfly.wing);
    expect(reach(wings).max.x).toBeGreaterThan(0.75);
    // An upper and a lower pair, with a gap between them at their ends.
    const ends = wings.filter((p) => p.x > 0.7).map((p) => p.y).sort((a, b) => a - b);
    expect(Math.max(...ends.slice(1).map((y, i) => y - ends[i]))).toBeGreaterThan(0.12);
    expect(reach(painted(darcy, FRIENDS.dragonfly.ring)).min.z).toBeLessThan(-0.45);
  });

  it("stripe Barnaby yellow and brown, with a baker's hat and nothing sharp at the back", () => {
    const bee = getFriendModel("bee").body;
    const dark = painted(bee, FRIENDS.bee.stripe);
    const heights = dark.map((p) => p.y).sort((a, b) => a - b);
    expect(heights.filter((y, i) => i > 0 && y - heights[i - 1] > 0.04).length).toBeGreaterThanOrEqual(1);
    expect(reach(painted(bee, FRIENDS.bee.hat)).max.y).toBeGreaterThan(getFriendModel("bee").rig.eyes[1] + 0.25);
    // His back is round: no corner sticks out past the back of his tummy.
    const back = reach(dark).min.z;
    bee.computeBoundingBox();
    expect(back - bee.boundingBox!.min.z).toBeLessThan(0.12);
  });

  it("light Ember's tummy, dress Anton and Bert for their games, and fold Griff's long legs beside him", () => {
    expect(painted(getFriendModel("firefly").body, FRIENDS.firefly.glow).length).toBeGreaterThan(30);
    expect(painted(getFriendModel("ant").body, FRIENDS.ant.hat).length).toBeGreaterThan(20);
    expect(painted(getFriendModel("beetle").body, FRIENDS.beetle.beret).length).toBeGreaterThan(20);
    const knees = painted(getFriendModel("grasshopper").body, FRIENDS.grasshopper.knee);
    expect(reach(knees).max.x).toBeGreaterThan(0.45);
    expect(reach(knees).max.y).toBeGreaterThan(0.7);
  });

  it.each([
    ["Lacey's tummy", "ladybird", FRIENDS.ladybird.belly, [0, 0.62], [-240, 60]],
    ["Lacey's face", "ladybird", FRIENDS.ladybird.face, [0, 1.33], [-55, 235]],
    ["Darcy's tummy", "dragonfly", FRIENDS.dragonfly.belly, [0, 0.66], [0, 360]],
    ["Bert's tummy", "beetle", FRIENDS.beetle.belly, [0, 0.6], [-240, 60]],
    ["Griff's tummy", "grasshopper", FRIENDS.grasshopper.belly, [0, 0.58], [-240, 60]],
  ] as const)("end in a smooth line where one colour meets another: %s", (_, kind, color, at, range) => {
    expect(teeth(getFriendModel(kind).body, color, at, range)).toBeLessThan(40);
  });

  it("have mittens that end in a level line at the wrist", () => {
    const f = FRIENDS;
    const mittens = [["dragonfly", f.dragonfly.bodyShade], ["ant", f.ant.shade], ["firefly", f.firefly.shade], ["beetle", f.beetle.shellShade], ["bee", f.bee.stripe], ["grasshopper", f.grasshopper.shade]] as const;
    for (const [kind, mitten] of mittens) {
      const seen = inFront(getFriendModel(kind).arm);
      const tops = [-0.06, -0.04, -0.02, 0, 0.02, 0.04, 0.06].map((x) => {
        let y = -0.42;
        while (seen(x, y) === mitten) y += 0.001;
        return y;
      });
      expect(Math.min(...tops), kind).toBeGreaterThan(-0.4);
      expect(Math.max(...tops) - Math.min(...tops), kind).toBeLessThan(0.004);
    }
  });

  it("ring Darcy's tail all the way round, and light Ember's lamp as high at her back as at her front", () => {
    const darcy = getFriendModel("dragonfly").body;
    for (const [from, turn] of [["above", 1], ["below", -1]] as const) {
      const seen = inFront(darcy.clone().rotateX((turn * Math.PI) / 2));
      const along = Array.from({ length: 160 }, (_, i) => seen(0, turn * (0.36 + i * 0.004)) === FRIENDS.dragonfly.ring);
      expect(along.filter((ring, i) => ring && !along[i - 1]).length, `rings seen from ${from}`).toBe(3);
    }
    const ember = getFriendModel("firefly").body;
    const tops = [0, 60, 90, 180, 270, 300].map((turn) => {
      const seen = inFront(ember.clone().rotateY((turn * Math.PI) / 180));
      let y = 0.75;
      while (y > 0 && seen(0, y) !== FRIENDS.firefly.glowBand) y -= 0.002;
      expect(seen(0, y - 0.07), `under the upper band, from ${turn} degrees`).toBe(FRIENDS.firefly.glow);
      return y;
    });
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(0.01);
  });

  it("sit Anton's hat on his head and not in it, and Bert's beret between his feelers", () => {
    const above = inFront(getFriendModel("ant").body.clone().rotateX(Math.PI / 2));
    for (let x = -0.2; x <= 0.2; x += 0.04) for (let z = -0.4; z <= 0.36; z += 0.02) expect([FRIENDS.ant.hat, FRIENDS.ant.dungarees], `${x.toFixed(2)}, ${z.toFixed(2)}`).toContain(above(x, -z));
    const { body } = getFriendModel("beetle");
    const beret = new THREE.BufferGeometry().setFromPoints(facesOf(body).filter((face) => face.is(FRIENDS.beetle.beret)).flatMap((face) => face.corners));
    const feelers = painted(body, FRIENDS.beetle.shellShade).filter((p) => p.y > 1.55 && Math.abs(p.x) > 0.25);
    expect(feelers.length).toBeGreaterThan(20);
    for (const { x, y, z } of feelers) expect(y < (undersideAt(beret, x, z) ?? Infinity) || y > (topAt(beret, x, z) ?? -Infinity), `${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`).toBe(true);
  });

  it("have signs apart from one another, and from the grass", () => {
    const ids = ["lacey", "darcy", "anton", "ember", "bert", "barnaby", "griff"] as const;
    ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => expect(apart(FRIEND_SIGNS[a], FRIEND_SIGNS[b]), `${a} and ${b}`).toBeGreaterThan(0.12)));
  });
});

describe("a buglet", () => {
  it("is Lacey in little: a red coat with dark spots, and two feelers", () => {
    const buglet = getLittleOneGeometry("buglet");
    const c = FRIENDS.buglet;
    expect(painted(buglet, c.spot).length).toBeGreaterThan(20);
    expect(painted(buglet, c.feelerTip).length).toBeGreaterThan(8);
    expect(apart(c.shell, FRIENDS.ladybird.shell)).toBeLessThan(0.12);
    // Plain to see on the garden's grass from far away.
    expect(apart(c.shell, "#6fb552")).toBeGreaterThan(0.2);
  });

  it("has a round face that ends in a smooth line against its hood, and a shine in both eyes", () => {
    const buglet = getLittleOneGeometry("buglet");
    expect(teeth(buglet, FRIENDS.buglet.face, [0, 0.34], [0, 360], 0.2)).toBeLessThan(40);
    for (const side of [-1, 1]) expect(painted(buglet, "#ffffff").filter((p) => p.x * side > 0.04).length).toBeGreaterThan(6);
  });
});
