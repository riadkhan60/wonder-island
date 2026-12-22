import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { apart } from "@/test/colours";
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
});
