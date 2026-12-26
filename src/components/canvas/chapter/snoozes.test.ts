/** The little Z's that float up from whoever is asleep. */
import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { passenger } from "@/game/chapter/cast";
import { FLIERS, WALKERS } from "@/game/chapter/formations";
import { sizeOf } from "@/game/chapter/sizes";
import { bounds, corners, facesOf, triangles } from "@/test/models";
import { newPerson, type Person } from "./crowdMeshes";
import { SNORES } from "./palette";
import { Snoozes } from "./snoozes";

const ALL = [...WALKERS, ...FLIERS].map(({ who }) => who);
/** Everybody on a square of grass, asleep as the field has them. */
const sleepers = (asleep = 1): Person[] =>
  ALL.map((who, i) => {
    const { legs } = sizeOf(who);
    return { ...newPerson(who.id, who.world), x: (i % 15) * 3 - 21, y: 0.4, z: Math.floor(i / 15) * 3 - 21, hidden: false, asleep: legs === 0 ? 0 : asleep, hop: legs === 0 ? 0 : -asleep * legs };
  });

const lens = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 400);
lens.position.set(4, 12, 40);
lens.lookAt(0, 1, 0);
lens.updateMatrixWorld();

let drawn: Snoozes | null = null;
afterEach(() => {
  drawn?.dispose();
  drawn = null;
});
const make = () => (drawn = new Snoozes());

interface Letter {
  /** The middle of it, and how tall it is. */
  at: THREE.Vector3;
  tall: number;
  turn: THREE.Quaternion;
}
/** All the letters there are in a picture, with nothing about those too small to be seen. */
function letters(snoozes: Snoozes): Letter[] {
  const { mesh } = snoozes;
  const matrix = new THREE.Matrix4();
  return Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, matrix);
    const [at, turn, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
    matrix.decompose(at, turn, size);
    return { at, turn, tall: size.y };
  }).filter(({ tall }) => tall > 0.02);
}

describe("the Z's of whoever is asleep", () => {
  it("is a Z, a metre high, standing up and facing whoever looks at it, violet on a white rim, in few triangles", () => {
    const { mesh } = make();
    const box = bounds(corners(mesh.geometry));
    expect(box.max.y - box.min.y).toBeCloseTo(1, 1);
    expect(Math.abs(box.max.y + box.min.y)).toBeLessThan(0.02);
    expect(Math.abs(box.max.x + box.min.x)).toBeLessThan(0.02);
    expect(box.max.z - box.min.z).toBeLessThan(0.1);
    const faces = facesOf(mesh.geometry);
    for (const { looks } of faces) expect(looks.z).toBeCloseTo(1, 6);
    const [ink, rim] = [SNORES.note, SNORES.rim].map((hex) => faces.filter((face) => face.is(hex)));
    expect(ink.length + rim.length).toBe(faces.length);
    // The rim lies behind the ink, and sticks out all round it.
    expect(Math.max(...rim.map(({ middle }) => middle.z))).toBeLessThan(Math.min(...ink.map(({ middle }) => middle.z)) - 0.01);
    const [inner, outer] = [ink, rim].map((some) => bounds(some.flatMap((face) => face.corners)));
    for (const side of ["x", "y"] as const) {
      expect(outer.max[side]).toBeGreaterThan(inner.max[side] + 0.04);
      expect(outer.min[side]).toBeLessThan(inner.min[side] - 0.04);
    }
    // From the top right down to the bottom left, as a Z goes and an N or a mirrored one does not.
    const inkAt = (x: number, y: number) => ink.some(({ corners: [a, b, c] }) => new THREE.Triangle(a.clone().setZ(0), b.clone().setZ(0), c.clone().setZ(0)).containsPoint(new THREE.Vector3(x, y, 0)));
    expect([inkAt(0, 0), inkAt(0.12, 0.17), inkAt(-0.12, -0.17), inkAt(-0.2, 0.17), inkAt(0.2, -0.17)]).toEqual([true, true, true, false, false]);
    expect([inkAt(0, 0.36), inkAt(0, -0.36)]).toEqual([true, true]);
    expect(triangles(mesh.geometry)).toBeLessThanOrEqual(40);
  });

  it("there are none as long as everybody is awake, or only nods", () => {
    const snoozes = make();
    for (const asleep of [0, 0.5]) {
      snoozes.draw(sleepers(asleep), lens, 100, false);
      expect(snoozes.mesh.count).toBe(0);
      // It is in the picture all the same, so that everything is ready for the first one.
      expect(snoozes.mesh.visible).toBe(true);
    }
  });

  it("float up from many of the sleepers, over their heads and near them, in one draw", () => {
    const snoozes = make();
    const people = sleepers();
    const from = new Set<string>();
    let [fewest, most] = [Infinity, 0];
    for (let now = 50; now < 58; now += 0.1) {
      snoozes.draw(people, lens, now, false);
      const seen = letters(snoozes);
      fewest = Math.min(fewest, seen.length);
      most = Math.max(most, seen.length);
      for (const { at, tall } of seen) {
        // Whoever is nearest is whose it is.
        const whose = people.reduce((best, one) => (Math.hypot(one.x - at.x, one.z - at.z) < Math.hypot(best.x - at.x, best.z - at.z) ? one : best));
        expect(whose.asleep, whose.who).toBe(1);
        const size = sizeOf(passenger(whose.who));
        expect(Math.hypot(whose.x - at.x, whose.z - at.z), whose.who).toBeLessThan(1.4);
        const over = at.y - (whose.y + size.tall - size.legs);
        expect(over, whose.who).toBeGreaterThan(-0.35 * size.tall);
        expect(over, whose.who).toBeLessThan(1.9);
        expect(tall).toBeLessThan(0.75);
        from.add(whose.who);
      }
    }
    expect(fewest).toBeGreaterThan(35);
    expect(most).toBeLessThan(150);
    expect(from.size).toBeGreaterThan(50);
    expect(from.size).toBeLessThan(110);
    expect(snoozes.group.children).toEqual([snoozes.mesh]);
  });

  it("come from fewer of the little ones, who lie close together round Milo and would be hidden behind them", () => {
    const snoozes = make();
    const share = (some: readonly Person[]) => {
      const with_ = some.filter((one) => {
        snoozes.draw([one], lens, 30, true);
        return letters(snoozes).length > 0;
      });
      return with_.length / some.length;
    };
    const walkers = sleepers().filter(({ asleep }) => asleep === 1);
    const [little, others] = [true, false].map((is) => share(walkers.filter(({ who }) => (passenger(who).kind === "little") === is)));
    expect(little).toBeGreaterThan(0.1);
    expect(little).toBeLessThan(0.27);
    expect(others).toBeGreaterThan(0.33);
    expect(others).toBeLessThan(0.5);
  });

  it("each rises, drifts to the side and grows, and is gone again small as it came", () => {
    const snoozes = make();
    // One of those who have some.
    const one = sleepers().find((person) => {
      snoozes.draw([person], lens, 20, false);
      return letters(snoozes).length > 0;
    })!;
    const right = new THREE.Vector3().setFromMatrixColumn(lens.matrixWorld, 0);
    const tops: number[] = [];
    let before = letters(snoozes);
    let [came, went] = [0, 0];
    for (let now = 20 + 1 / 60; now < 30; now += 1 / 60) {
      snoozes.draw([one], lens, now, false);
      const seen = letters(snoozes);
      expect(seen.length).toBeLessThanOrEqual(3);
      for (const letter of seen) {
        const was = before.filter(({ at }) => at.distanceTo(letter.at) < 0.06);
        if (was.length === 0) {
          // A new one comes at their head, and small.
          came++;
          expect(letter.tall).toBeLessThan(0.12);
          continue;
        }
        const [old] = was;
        expect(letter.at.y).toBeGreaterThan(old.at.y);
        expect(Math.abs(letter.tall - old.tall)).toBeLessThan(0.05);
      }
      for (const old of before) {
        if (seen.some(({ at }) => at.distanceTo(old.at) < 0.06)) continue;
        went++;
        tops.push(old.at.clone().sub(new THREE.Vector3(one.x, 0, one.z)).dot(right));
        expect(old.tall).toBeLessThan(0.12);
      }
      before = seen;
    }
    expect(came).toBeGreaterThan(3);
    expect(went).toBeGreaterThan(3);
    // Away to the right, as in a picture book.
    for (const side of tops) expect(side).toBeGreaterThan(0.3);
  });

  it("looks at the camera, wherever that is", () => {
    const snoozes = make();
    for (const from of [new THREE.Vector3(30, 9, 5), new THREE.Vector3(-3, 60, 2)]) {
      const eye = lens.clone();
      eye.position.copy(from);
      eye.lookAt(0, 1, 0);
      eye.updateMatrixWorld();
      snoozes.draw(sleepers(), eye, 77, false);
      const seen = letters(snoozes);
      expect(seen.length).toBeGreaterThan(20);
      for (const { turn } of seen) expect(Math.abs(turn.dot(eye.quaternion))).toBeCloseTo(1, 6);
    }
  });

  it("are small for whoever is close to them too: none takes up much of the picture", () => {
    const snoozes = make();
    const eye = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 400);
    let biggest = 0;
    for (const far of [2, 4, 7, 10, 16, 26]) {
      eye.position.set(0, 1 + far * 0.4, far);
      eye.lookAt(0, 1, 0);
      eye.updateMatrixWorld();
      for (let now = 0; now < 8; now += 0.4) {
        snoozes.draw(sleepers(), eye, now, false);
        for (const { at, tall } of letters(snoozes)) {
          const ahead = -at.clone().applyMatrix4(eye.matrixWorldInverse).z;
          const { x, y } = at.clone().project(eye);
          if (ahead > 0.1 && Math.abs(x) < 1 && Math.abs(y) < 1) biggest = Math.max(biggest, tall / (2 * ahead * Math.tan((25 * Math.PI) / 180)));
        }
      }
    }
    // Of the picture's height; those at its edges are a little nearer than they are far.
    expect(biggest).toBeLessThan(0.12);
    expect(biggest).toBeGreaterThan(0.05);
  });

  it("vanish as they wake, and do not jump: a letter shrinks with their sleep", () => {
    const snoozes = make();
    const tallest = (asleep: number) => {
      snoozes.draw(sleepers(asleep), lens, 64, false);
      return Math.max(0, ...letters(snoozes).map(({ tall }) => tall));
    };
    const all = [1, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65].map(tallest);
    all.forEach((tall, i) => {
      if (i === 0) return;
      expect(tall).toBeLessThan(all[i - 1]);
      expect(all[i - 1] - tall).toBeLessThan(0.3);
    });
  });

  it("with less motion wanted there is one over each of them, and it stays where it is", () => {
    const snoozes = make();
    snoozes.draw(sleepers(), lens, 10, true);
    const first = letters(snoozes);
    expect(first.length).toBeGreaterThan(50);
    for (const { tall } of first) expect(tall).toBeGreaterThan(0.3);
    first.forEach(({ at }, i) => expect(Math.min(...first.slice(i + 1).map((other) => other.at.distanceTo(at)))).toBeGreaterThan(0.5));
    for (const now of [10.4, 11.7, 13]) {
      snoozes.draw(sleepers(), lens, now, true);
      const later = letters(snoozes);
      expect(later).toHaveLength(first.length);
      later.forEach(({ at, tall }, i) => {
        expect(at.distanceTo(first[i].at)).toBeLessThan(1e-6);
        expect(tall).toBeCloseTo(first[i].tall, 6);
      });
    }
  });

  it("has room for all of them, and gives back what is its own", () => {
    const snoozes = new Snoozes();
    const both = [...sleepers(), ...sleepers()];
    expect(() => snoozes.draw(both, lens, 5, false)).not.toThrow();
    expect(snoozes.mesh.count).toBeLessThanOrEqual(snoozes.mesh.instanceMatrix.count);
    let gone = 0;
    snoozes.mesh.geometry.addEventListener("dispose", () => gone++);
    snoozes.dispose();
    expect(gone).toBe(1);
  });

  it("shows nothing of whoever is not there", () => {
    const snoozes = make();
    snoozes.draw(sleepers().map((one) => ({ ...one, hidden: true })), lens, 5, false);
    expect(letters(snoozes)).toEqual([]);
  });
});
