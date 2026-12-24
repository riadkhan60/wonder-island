import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { apart, lightness } from "@/test/colours";
import { bounds, corners, facesOf, lookingDownOn, triangles } from "@/test/models";
import { CHUTE_ARMS, MILO_RIG } from "../../characters/miloParts";
import { BUTTERCUP, PARACHUTE_CLOTH } from "./palette";
import { buildParachute, GRIPS, HARNESS, newUmbrella, openUmbrella, parachuteAt, PARACHUTE } from "./parachute";

const model = buildParachute();
const size = bounds(corners(model));
/** Milo hanging under it, so high, going that fast. */
const milo = (vx = 0, vz = 0, chute = true) => ({ x: 4, y: 9, z: -3, yaw: 0, vx, vz, chute });
const put = (at: THREE.Matrix4, x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(at);

describe("Milo's parachute", () => {
  it("is a round roof wide enough to hold him, over his ears, on strings that are tied to his shoulders, and costs little", () => {
    expect(size.max.x - size.min.x).toBeGreaterThan(2.2);
    expect(size.max.x - size.min.x).toBeLessThan(3.2);
    expect(size.max.y).toBeLessThan(3.6);
    expect(triangles(model)).toBeLessThan(700);
    const roof = facesOf(model).filter((face) => Math.min(...face.corners.map((p) => p.y)) >= PARACHUTE.rim - 0.12 && Math.hypot(face.middle.x, face.middle.z) > 0.1);
    // His ears reach to about 1.7 m, and he looks out under the rim.
    expect(Math.min(...roof.flatMap((face) => face.corners.map((p) => p.y)))).toBeGreaterThan(1.9);
    // The strings all come down to two grips, one on each side of him, and a strap goes on from each to his shoulder.
    const strings = facesOf(model).filter((face) => face.is(PARACHUTE_CLOTH.string)).flatMap((face) => face.corners);
    expect(strings.length).toBeGreaterThan(0);
    for (const p of strings) {
      const end = p.y > PARACHUTE.rim - 0.3 ? 0 : Math.min(...[...GRIPS, ...HARNESS].map((at) => p.distanceTo(new THREE.Vector3(...at))));
      expect(end, p.toArray().join(" ")).toBeLessThan(0.05);
    }
    // Each goes to the grip on its own side, so that none hangs before his face; and there are as many on one as on the other.
    const threads = facesOf(model).filter((face) => face.is(PARACHUTE_CLOTH.string) && face.corners.some((p) => p.y > PARACHUTE.rim - 0.3) && face.corners.some((p) => p.y < 1));
    const ends = threads.map((face) => [Math.max(...face.corners.filter((p) => p.y > 1).map((p) => Math.abs(p.x))), face.corners.find((p) => p.y > 1)!.x, face.corners.find((p) => p.y < 1)!.x]);
    for (const [out, above, grip] of ends) if (out > 0.1) expect(Math.sign(above), `${above.toFixed(2)} ${grip.toFixed(2)}`).toBe(Math.sign(grip));
    expect(ends.filter(([, , grip]) => grip > 0).length).toBe(ends.filter(([, , grip]) => grip < 0).length);
    for (const at of [...GRIPS, ...HARNESS]) expect(strings.some((p) => p.distanceTo(new THREE.Vector3(...at)) < 0.03), at.join(" ")).toBe(true);
    for (const [i, shoulder] of [MILO_RIG.shoulderLeft, MILO_RIG.shoulderRight].entries()) {
      expect(Math.hypot(HARNESS[i][0] - shoulder[0], HARNESS[i][1] - shoulder[1], HARNESS[i][2] - shoulder[2])).toBeLessThan(0.3);
    }
  });

  it("has its grips right where his paws are as he hangs there", () => {
    for (const [i, shoulder] of [MILO_RIG.shoulderLeft, MILO_RIG.shoulderRight].entries()) {
      const side = i === 0 ? -1 : 1;
      const paw = new THREE.Vector3(0, -0.26, 0.01).applyEuler(new THREE.Euler(CHUTE_ARMS.swing, 0, side * CHUTE_ARMS.raise)).add(new THREE.Vector3(...shoulder));
      expect(paw.distanceTo(new THREE.Vector3(...GRIPS[i])), `${i}: ${paw.toArray().map((v) => v.toFixed(3))}`).toBeLessThan(0.03);
      // Up beside his cheeks, not in front of his face.
      expect(paw.y).toBeGreaterThan(shoulder[1] + 0.1);
      expect(Math.abs(paw.x)).toBeGreaterThan(0.38);
    }
  });

  it("is in panels of colours that are plain to tell apart, against the sky, the grass and Buttercup, and is seen from above and from below", () => {
    const { colours } = PARACHUTE;
    for (const [i, colour] of colours.entries()) {
      expect(apart(colour, colours[(i + 1) % colours.length])).toBeGreaterThan(0.15);
      expect(apart(colour, BUTTERCUP)).toBeGreaterThan(0.12);
    }
    // Whoever looks from above sees the faces that look up at them, and Milo those that look down.
    const above = lookingDownOn(facesOf(model).filter((face) => face.looks.y > 0));
    const below = lookingDownOn(facesOf(model).filter((face) => face.looks.y < 0 && face.middle.y > PARACHUTE.rim));
    for (let i = 0; i < PARACHUTE.panels; i++) {
      const turn = ((i + 0.5) / PARACHUTE.panels) * Math.PI * 2;
      const [x, z] = [Math.sin(turn) * 0.9, Math.cos(turn) * 0.9];
      const colour = colours[i % colours.length];
      expect(above(x, z)!.is(colour), `panel ${i}`).toBe(true);
      // Inside each panel is a little darker than outside.
      const inside = PARACHUTE_CLOTH.inside[i % colours.length];
      expect(below(x, z)!.is(inside), `panel ${i} from below`).toBe(true);
      expect(lightness(inside)).toBeLessThan(lightness(colour));
      expect(apart(inside, colour)).toBeLessThan(0.3);
    }
  });

  it("opens in a moment as he lets go, springs a little and holds; and folds away as quickly when he lands", () => {
    for (const rate of [24, 60, 144]) {
      const umbrella = newUmbrella();
      expect(umbrella.open).toBe(0);
      const after = (seconds: number, chute: boolean) => {
        let most = 0;
        for (let i = 0; i < Math.round(seconds * rate); i++) {
          openUmbrella(umbrella, milo(0, 0, chute), 1 / rate);
          most = Math.max(most, umbrella.open);
        }
        return most;
      };
      after(0.12, true);
      expect(umbrella.open, `${rate}`).toBeGreaterThan(0.2);
      after(0.4, true);
      expect(umbrella.open, `${rate}`).toBeGreaterThan(0.97);
      expect(after(2, true)).toBeLessThanOrEqual(1);
      after(0.15, false);
      expect(umbrella.open).toBeGreaterThan(0.1);
      after(0.5, false);
      expect(umbrella.open).toBe(0);
    }
  });

  it("hangs straight over him, leans the way he steers, and sways only a little by itself", () => {
    const umbrella = newUmbrella();
    for (let i = 0; i < 60; i++) openUmbrella(umbrella, milo(), 1 / 60);
    const still = Array.from({ length: 100 }, (_, i) => put(parachuteAt(umbrella, milo(), i / 10, false, new THREE.Matrix4()), 0, size.max.y, 0));
    for (const top of still) expect(Math.hypot(top.x - 4, top.z + 3)).toBeLessThan(0.3);
    expect(Math.max(...still.map((p) => p.x)) - Math.min(...still.map((p) => p.x))).toBeGreaterThan(0.05);
    // For whoever wants less motion it does not sway at all.
    const calm = Array.from({ length: 20 }, (_, i) => put(parachuteAt(umbrella, milo(), i / 3, true, new THREE.Matrix4()), 0, size.max.y, 0));
    expect(Math.max(...calm.map((p) => p.distanceTo(calm[0])))).toBeLessThan(1e-9);
    for (const [vx, vz] of [[PLAYER.chuteDrift, 0], [0, -PLAYER.chuteDrift]]) {
      const going = newUmbrella();
      for (let i = 0; i < 90; i++) openUmbrella(going, milo(vx, vz), 1 / 60);
      const top = put(parachuteAt(going, milo(vx, vz), 0, true, new THREE.Matrix4()), 0, size.max.y, 0);
      expect((top.x - 4) * Math.sign(vx) + (top.z + 3) * Math.sign(vz)).toBeGreaterThan(0.25);
      expect(Math.hypot(top.x - 4, top.z + 3)).toBeLessThan(1.1);
      // Its straps stay at his shoulders, and its grips in his paws.
      for (const [near, places] of [[0.06, HARNESS], [0.12, GRIPS]] as const) {
        for (const [x, y, z] of places) {
          const hold = put(parachuteAt(going, milo(vx, vz), 0, true, new THREE.Matrix4()), x, y, z);
          expect(Math.hypot(hold.x - 4 - x, hold.y - 9 - y, hold.z + 3 - z)).toBeLessThan(near);
        }
      }
    }
  });

  it("turns with him, its grips in his paws whichever way he looks", () => {
    const umbrella = newUmbrella();
    for (let i = 0; i < 60; i++) openUmbrella(umbrella, milo(), 1 / 60);
    for (const yaw of [0, 1.1, 2.9, -2]) {
      const at = parachuteAt(umbrella, { ...milo(), yaw }, 0, true, new THREE.Matrix4());
      for (const [x, y, z] of [...GRIPS, ...HARNESS]) {
        const paw = new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(new THREE.Vector3(4, 9, -3));
        expect(put(at, x, y, z).distanceTo(paw), `${yaw}`).toBeLessThan(0.03);
      }
    }
  });

  it("is a small bundle at his shoulders while it opens and folds", () => {
    const umbrella = newUmbrella();
    openUmbrella(umbrella, milo(), 0.03);
    const at = parachuteAt(umbrella, milo(), 0, true, new THREE.Matrix4());
    const [rim, top] = [put(at, size.max.x, PARACHUTE.rim, 0), put(at, 0, size.max.y, 0)];
    expect(Math.hypot(rim.x - 4, rim.z + 3)).toBeLessThan(0.8);
    expect(top.y - 9).toBeLessThan(size.max.y);
    expect(top.y - 9).toBeGreaterThan(HARNESS[0][1]);
  });
});
