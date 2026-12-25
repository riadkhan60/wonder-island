/** The golden star over Milo's place in the photograph: it comes up when he is missing, and goes when he is there. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { PARTY, askForPhoto, newParty, tickParty, type PartyState } from "@/game/chapter/party";
import { PARTY_START } from "@/game/chapter/partyPlaces";
import { STAR, photoShot } from "@/game/chapter/photo";
import type { Point3 } from "@/game/world/types";
import { bounds, corners, paintedIn, ready } from "@/test/models";
import { SCREENS, seen } from "@/test/screen";
import { COATS_ORDER } from "../lib/materials";
import { STAR as GOLD } from "../lib/palette";
import { GoldenStar, goldenStar, type StarShown } from "./goldenStar";

const FPS = 30;
const MIDDLE = { x: STAR.x, y: 1.6, z: STAR.z };

/** Lets the party go on through both pictures: Milo comes to the star so many seconds after he is missed, or never. */
function pictures(comes: number, look: (party: PartyState) => void): void {
  let party = newParty(0, false);
  let placed: Point3 = PARTY_START;
  for (let i = 1; i < 60 * FPS && party.stage !== "end"; i++) {
    const milo = party.stage === "missing" && party.now - party.since >= comes ? MIDDLE : placed;
    if (party.stage === "party") party = askForPhoto(party);
    const next = tickParty(party, i / FPS, { milo, hands: comes < Infinity, hopped: false, ready: () => true });
    party = next.state;
    for (const event of next.events) if (event.type === "place") placed = event;
    look(party);
  }
}
const blank = (): StarShown => ({ y: 0, turn: 0, size: 0 });

describe("the golden star over his place", () => {
  it("is there as long as he is missing or on his way, and at no other time", () => {
    for (const comes of [4, Infinity]) {
      const stages = new Set<string>();
      pictures(comes, (party) => {
        const { size } = goldenStar(party, false, blank());
        const spent = party.now - party.since;
        if (party.stage === "missing" && spent > 0.7) expect(size).toBeGreaterThan(0.9);
        if (party.stage === "fetched") expect(size).toBeGreaterThan(0.9);
        if (!["missing", "fetched", "smile"].includes(party.stage)) expect(size, party.stage).toBe(0);
        // It is gone well before the picture is taken.
        if (party.stage === "smile" && spent > PARTY.smiles - 1) expect(size).toBe(0);
        stages.add(party.stage);
      });
      expect(stages.has("second")).toBe(true);
      expect(stages.has("fetched")).toBe(comes === Infinity);
    }
  });

  it("grows and goes softly, turns, and sways up and down high over his ears", () => {
    let before: StarShown | null = null;
    const heights: number[] = [];
    let turned = 0;
    pictures(6, (party) => {
      const now = goldenStar(party, false, blank());
      if (before && (before.size > 0 || now.size > 0)) expect(Math.abs(now.size - before.size), party.stage).toBeLessThan(0.22);
      if (before && before.size > 0 && now.size > 0) {
        turned += now.turn - before.turn;
        // Once round in four seconds or so: one can see that it is a star.
        expect((now.turn - before.turn) * FPS).toBeLessThan(2.2);
      }
      if (now.size > 0.9) heights.push(now.y);
      before = now;
    });
    // Milo is not a metre high.
    expect(Math.min(...heights)).toBeGreaterThan(1.6 + 2.2);
    expect(Math.max(...heights)).toBeLessThan(1.6 + 4);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.2);
    expect(turned).toBeGreaterThan(3);
  });

  it("hangs still, with its face to the south, for whoever wants less motion", () => {
    const heights = new Set<number>();
    pictures(6, (party) => {
      const { size, y, turn } = goldenStar(party, true, blank());
      if (party.stage === "missing" && party.now - party.since > 0.7) expect(size).toBe(1);
      expect(turn).toBe(0);
      heights.add(y);
    });
    expect(heights.size).toBe(1);
  });

  it("is drawn in gold over the mark on the ground, big enough to be seen from Quinn's camera, and not at all when it is gone", () => {
    const star = new GoldenStar(new THREE.MeshBasicMaterial());
    const [, light] = star.hanging.children;
    const facing = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.4, 0.7, 0, "YXZ"));
    let looked = 0;
    pictures(4, (party) => {
      star.draw(party, facing, false);
      const { size, y, turn } = goldenStar(party, false, blank());
      expect(star.hanging.visible).toBe(size > 0);
      expect([star.hanging.scale.x, star.hanging.scale.y, star.body.rotation.y]).toEqual([size, size, turn]);
      // The light round it is flat, and always turned to whoever looks.
      expect(light.quaternion.toArray()).toEqual(facing.toArray());
      if (size < 0.95) return;
      looked++;
      expect([star.hanging.position.x, star.hanging.position.z]).toEqual([STAR.x, STAR.z]);
      expect(star.hanging.position.y).toBeCloseTo(y, 6);
      const { min, max } = bounds(corners(star.body.geometry));
      expect(max.y - min.y).toBeGreaterThan(1.2);
      for (const [wide, high] of SCREENS) {
        const aspect = wide / high;
        const shot = photoShot(aspect);
        const low = seen({ x: STAR.x, y: y + min.y, z: STAR.z }, shot, aspect);
        const top = seen({ x: STAR.x, y: y + max.y, z: STAR.z }, shot, aspect);
        expect(((top.y - low.y) / 2) * high, `${wide}x${high}`).toBeGreaterThan(18);
      }
    });
    expect(looked).toBeGreaterThan(20);
  });
});

describe("the golden star on the runway", () => {
  const star = new GoldenStar(new THREE.MeshBasicMaterial());
  const { mark } = star;

  it("lies flat, right on the ground where Milo's place is, and is big enough for him", () => {
    const { min, max } = bounds(corners(mark.geometry));
    expect((min.x + max.x) / 2).toBeCloseTo(0, 1);
    expect(max.y - min.y).toBeLessThan(0.12);
    expect(max.y).toBeGreaterThan(0.02);
    expect(max.x - min.x).toBeGreaterThan(2);
    expect(max.x - min.x).toBeLessThan(3.4);
    expect([mark.position.x, mark.position.z]).toEqual([STAR.x, STAR.z]);
    expect(mark.position.y).toBeCloseTo(PARTY_START.y, 5);
    // The first step of the cloud and the front row behind it stay free.
    expect(STAR.z + min.z).toBeGreaterThan(-3.95);
    ready(mark.geometry);
    // Gold on a white one, which shows all round it, and then a ring: one of its points is to the great cloud.
    const far = (p: THREE.Vector3) => Math.hypot(p.x, p.z);
    const [gold, white] = [paintedIn(mark.geometry, GOLD.body), paintedIn(mark.geometry, "#ffffff")];
    expect(gold.length).toBeGreaterThan(20);
    const north = gold.reduce((a, b) => (b.z < a.z ? b : a));
    expect(Math.abs(north.x)).toBeLessThan(0.02);
    expect(-north.z).toBeCloseTo(Math.max(...gold.map(far)), 2);
    const between = white.filter((p) => far(p) > Math.max(...gold.map(far)) + 0.1 && far(p) < 1.4);
    for (let i = 0; i < 5; i++) {
      const [x, z] = [Math.sin((i / 5) * 2 * Math.PI) * 1.3, -Math.cos((i / 5) * 2 * Math.PI) * 1.3];
      expect(between.some((p) => Math.hypot(p.x - x, p.z - z) < 0.05), `point ${i}`).toBe(true);
    }
  });

  it("is there all the while, painted over the lines of the runway and under the shadow of whoever stands on it", () => {
    for (const comes of [4, Infinity]) {
      pictures(comes, (party) => {
        star.draw(party, new THREE.Quaternion(), false);
        let shown = mark.visible;
        mark.traverseAncestors((one) => {
          shown &&= one.visible;
        });
        expect(shown, party.stage).toBe(true);
        expect(mark.rotation.y).toBe(0);
      });
    }
    // Were it only a little higher than the paint, the paint would come through it on a small screen: so it is a coat of paint itself.
    const { depthWrite, polygonOffset } = mark.material;
    expect([depthWrite, polygonOffset]).toEqual([false, true]);
    expect(mark.renderOrder).toBeGreaterThan(COATS_ORDER);
    expect(mark.renderOrder).toBeLessThan(2);
    expect([mark.receiveShadow, mark.castShadow]).toEqual([true, false]);
  });

  it("goes with the star over it when the party is over", () => {
    let gone = 0;
    star.group.traverse((one) => {
      if (one instanceof THREE.Mesh) one.geometry.addEventListener("dispose", () => gone++);
    });
    star.dispose();
    expect(gone).toBe(3);
  });
});
