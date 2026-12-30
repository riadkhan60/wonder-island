import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { GALLOP } from "@/game/logic/gallopRace";
import { GAITS, PONY, type Gait } from "@/game/logic/pony";
import { apart } from "@/test/colours";
import { bounds, corners, facesOf, triangles, undersideAt, type Face } from "@/test/models";
import { topAt } from "../../lib/geometry";
import { CASTLE_FRIENDS } from "@/game/world/castle/layout";
import { HANDLE, PASSENGER_SEATS, PONIES, PONY_NAMES, PONY_PLACES, RIDERS, buildBaskets, buildPassenger, buildPony, buildRider, noseAt, placeParts, riderFit, type PonyModel, type PonyName, type RiderName } from "./ponies";
import { LEGS, PONY_RIG, hoofAt, muzzleAt, newPose, ponyPose, type PonyPose } from "./ponyPose";

const only = (gait: Gait) => Object.fromEntries(GAITS.map((g) => [g, g === gait ? 1 : 0])) as Record<Gait, number>;
const standing = ponyPose({ mix: only("stand"), stride: 0 });
const HALF_WIDE = GALLOP.apart / 2;
const HALF_LONG = GALLOP.long / 2;

const matrices = () => PONY_PLACES.map(() => new THREE.Matrix4());
/** Every part of a pony where it is in a pose, her body at the origin and her hooves on y = 0. */
function posed(model: PonyModel, pose: PonyPose): THREE.BufferGeometry[] {
  // As her body is lifted and tipped about its middle.
  const { middle } = PONY_RIG;
  const body = new THREE.Matrix4().makeTranslation(0, middle + pose.rise, 0).multiply(new THREE.Matrix4().makeRotationX(pose.pitch)).multiply(new THREE.Matrix4().makeTranslation(0, -middle, 0));
  const places = placeParts(body, pose, matrices());
  return PONY_PLACES.map(({ part }, i) => model[part].clone().applyMatrix4(places[i]));
}
/** How far a point is from the nearest face of a shape. */
function gap(geometry: THREE.BufferGeometry, point: THREE.Vector3): number {
  const nearest = new THREE.Vector3();
  return Math.min(...facesOf(geometry).map(({ corners: [a, b, c] }) => new THREE.Triangle(a, b, c).closestPointToPoint(point, nearest).distanceTo(point)));
}
const allCorners = (parts: readonly THREE.BufferGeometry[]) => parts.flatMap(corners);

describe("the ponies", () => {
  const models = new Map<PonyName, PonyModel>();
  beforeAll(() => {
    for (const name of PONY_NAMES) models.set(name, buildPony(name));
  });
  const of = (name: PonyName) => models.get(name)!;

  it("are Domino and one for each friend of the castle", () => {
    expect([...PONY_NAMES].sort()).toEqual(["domino", ...CASTLE_FRIENDS].sort());
  });

  it.each(PONY_NAMES)("%s stands on her hooves in the room a pony has on the course", (name) => {
    const parts = posed(of(name), standing);
    const box = bounds(allCorners(parts));
    expect(box.max.x).toBeLessThan(HALF_WIDE);
    expect(box.min.x).toBeGreaterThan(-HALF_WIDE);
    expect(box.max.z).toBeLessThan(HALF_LONG);
    expect(box.min.z).toBeGreaterThan(-HALF_LONG);
    expect(box.max.y).toBeGreaterThan(1.4);
    expect(box.max.y).toBeLessThan(1.75);
    PONY_PLACES.forEach(({ part }, i) => {
      if (part === "foreShin" || part === "hindShin") expect(bounds(corners(parts[i])).min.y).toBeCloseTo(0, 1);
      expect(bounds(corners(parts[i])).min.y).toBeGreaterThan(-0.03);
    });
  });

  it("have a saddle where Milo sits, with a soft handle to hold on to in front of it", () => {
    const { body } = of("domino");
    const [, seat, z] = PONY_RIG.seat;
    expect(topAt(body, 0, z)).toBeCloseTo(seat, 1.7);
    // The middle of Milo's body is as high as the rules of the riding have it: his feet, and the seat, are 0.6 below it.
    expect(seat + 0.6).toBeCloseTo(PONY.seat, 5);
    const [x, y, handleZ] = HANDLE;
    for (const side of [-1, 1]) expect(gap(body, new THREE.Vector3(side * x, y, handleZ))).toBeLessThan(0.03);
  });

  it("hold together at every joint, in every gait and in the middle of a leap", () => {
    const model = of("domino");
    const poses = [
      ...GAITS.flatMap((gait) => [0, 0.2, 0.4, 0.6, 0.8].map((stride) => ponyPose({ mix: only(gait), stride }))),
      ...[0.1, 0.3, 0.5, 0.7, 0.9].map((leap) => ponyPose({ mix: only("canter"), stride: 0, leap })),
      ponyPose({ mix: only("stand"), stride: 0, graze: 1 }),
    ];
    for (const pose of poses) {
      const places = placeParts(new THREE.Matrix4(), pose, matrices());
      // The body is not moved here, so whatever joins it starts inside it.
      PONY_PLACES.forEach(({ part }, i) => {
        const joint = new THREE.Vector3().setFromMatrixPosition(places[i]);
        if (part === "foreThigh" || part === "hindThigh" || part === "neck" || part === "tail") {
          const top = topAt(model.body, joint.x, joint.z);
          const under = undersideAt(model.body, joint.x, joint.z);
          expect(top, part).not.toBeNull();
          expect(joint.y, part).toBeLessThan(top!);
          expect(joint.y, part).toBeGreaterThan(under!);
        }
      });
      // A shin starts where its thigh ends, and the head where the neck ends.
      const end = (i: number, reach: THREE.Vector3) => reach.clone().applyMatrix4(places[i]);
      const at = (part: string, side?: number) => PONY_PLACES.findIndex((place) => place.part === part && (side === undefined || place.side === side));
      for (const pair of ["fore", "hind"]) {
        for (const side of [-1, 1]) {
          const knee = new THREE.Vector3().setFromMatrixPosition(places[at(`${pair}Shin`, side)]);
          expect(knee.distanceTo(end(at(`${pair}Thigh`, side), new THREE.Vector3(0, -PONY_RIG.upper, 0)))).toBeLessThan(1e-6);
        }
      }
      const poll = new THREE.Vector3().setFromMatrixPosition(places[at("head")]);
      const { neckLong, neckUp } = PONY_RIG;
      expect(poll.distanceTo(end(at("neck"), new THREE.Vector3(0, neckLong * Math.sin(neckUp), neckLong * Math.cos(neckUp))))).toBeLessThan(1e-6);
    }
  });

  it("stand on the very hooves that are drawn", () => {
    const model = of("domino");
    for (const gait of GAITS) {
      for (const stride of [0.1, 0.35, 0.6, 0.85]) {
        const pose = ponyPose({ mix: only(gait), stride });
        const parts = posed(model, pose);
        for (const leg of LEGS) {
          const part = leg < 2 ? "foreShin" : "hindShin";
          const i = PONY_PLACES.findIndex((place) => place.part === part && place.side === (leg % 2 === 0 ? 1 : -1));
          // The lowest of the hoof is where the pose says the sole is, give or take its rim when it is tipped.
          expect(Math.abs(bounds(corners(parts[i])).min.y - hoofAt(pose, leg).y), `${gait} ${stride} ${leg}`).toBeLessThan(0.09);
        }
      }
    }
  });

  it("give Domino black patches and white ones on both sides and behind, where the child looks at her all the way round the course", () => {
    const { coat, patch } = PONIES.domino;
    const faces = facesOf(of("domino").body);
    const seen = (from: THREE.Vector3) => {
      let [black, white] = [0, 0];
      for (const face of faces) {
        const facing = face.looks.dot(from);
        if (facing <= 0.1) continue;
        const [a, b, c] = face.corners;
        const area = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).length() * facing;
        if (face.is(patch!)) black += area;
        else if (face.is(coat) || !face.is(PONIES.domino.cloth)) white += area;
      }
      return black / (black + white);
    };
    for (const from of [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0.5, -1).normalize()]) {
      expect(seen(from)).toBeGreaterThan(0.12);
      expect(seen(from)).toBeLessThan(0.6);
    }
  });

  it("lay Domino's patches clear on her coat and her ribbon over them: nothing grows through either of them", () => {
    const { coat, shade, patch, cloth } = PONIES.domino;
    const [body, neck] = posed(of("domino"), standing);
    const around = [body, neck].map((part) => ({ faces: facesOf(part), mesh: new THREE.Mesh(part, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })) }));
    const pale = (color: THREE.Color) => apart(color, coat) < apart(coat, shade) + 0.01;
    /** The places on faces of a colour that lie inside something of another: going straight out from there, one leaves it from within. */
    const under = (faces: readonly Face[], own: string, over: (color: THREE.Color) => boolean, far: number) =>
      faces
        .filter((face) => face.is(own))
        .flatMap(({ corners, middle, looks }) => [...corners.map((p) => p.clone().lerp(middle, 0.02)), middle].map((p) => ({ p, looks })))
        .filter(({ p, looks }) =>
          around.some(({ faces: others, mesh }) => {
            const colors = (mesh.geometry as THREE.BufferGeometry).attributes.color as THREE.BufferAttribute;
            return new THREE.Raycaster(p, looks, 1e-4, far).intersectObject(mesh).some(({ faceIndex, face }) => over(new THREE.Color().fromBufferAttribute(colors, face!.a)) && others[faceIndex!].looks.dot(looks) > 0.1);
          }),
        )
        .map(({ p }) => p.toArray().map((v) => v.toFixed(2)).join(" "));
    expect(under(around[0].faces, patch!, pale, 0.12)).toEqual([]);
    expect(under(around[1].faces, cloth, (color) => apart(color, patch!) < 0.01, 0.012)).toEqual([]);
  });

  it("are every one of another colour", () => {
    const colours = PONY_NAMES.map((name) => new THREE.Color(PONIES[name].coat));
    const manes = PONY_NAMES.map((name) => new THREE.Color(PONIES[name].mane));
    const far = (a: THREE.Color, b: THREE.Color) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
    PONY_NAMES.forEach((one, i) =>
      PONY_NAMES.forEach((other, j) => {
        if (j > i) expect(far(colours[i], colours[j]) + far(manes[i], manes[j]), `${one} and ${other}`).toBeGreaterThan(0.12);
      }),
    );
  });

  it("cost little enough for eight of them", () => {
    for (const name of PONY_NAMES) {
      const all = PONY_PLACES.reduce((sum, { part }) => sum + triangles(of(name)[part]), 0);
      expect(all, name).toBeLessThan(name === "domino" ? 3900 : 3200);
    }
  });
});

describe("a pony who turns her head", () => {
  const still = { mix: { stand: 1, walk: 0, trot: 0, canter: 0, gallop: 0 }, stride: 0 };
  const nose = (turn: number) => noseAt(new THREE.Matrix4(), ponyPose({ ...still, turn }), new THREE.Vector3());

  it("has her nose where the sums say, straight ahead", () => {
    const { y, z } = muzzleAt(ponyPose(still));
    const ahead = nose(0);
    expect(Math.abs(ahead.x)).toBeLessThan(1e-6);
    expect(Math.hypot(ahead.y - y, ahead.z - z)).toBeLessThan(1e-6);
  });

  it("brings it round to whoever stands by her shoulder, and as far to the other side", () => {
    const left = nose(1);
    // Round to her left, which is the +x side, and back towards the saddle.
    expect(left.x).toBeGreaterThan(0.45);
    expect(left.z).toBeLessThan(nose(0).z - 0.25);
    expect(left.y).toBeGreaterThan(1.1);
    const right = nose(-1);
    expect(right.x).toBeCloseTo(-left.x, 5);
    expect(right.z).toBeCloseTo(left.z, 5);
  });
});

describe("the friends on their ponies", () => {
  const riders = new Map<RiderName, THREE.BufferGeometry>();
  beforeAll(() => {
    for (const name of CASTLE_FRIENDS) riders.set(name as RiderName, buildRider(name as RiderName));
  });
  /** A rider on the saddle, in the frame of a pony's body. */
  const seated = (name: RiderName) => corners(riders.get(name)!).map((p) => p.add(new THREE.Vector3(...PONY_RIG.seat)));

  it.each(CASTLE_FRIENDS)("%s keeps to the room a pony has, and is big enough to be known", (name) => {
    const box = bounds(seated(name as RiderName));
    expect(box.max.x).toBeLessThan(HALF_WIDE + 0.01);
    expect(box.min.x).toBeGreaterThan(-HALF_WIDE - 0.01);
    expect(box.min.z).toBeGreaterThan(-HALF_LONG - 0.12);
    expect(box.max.z).toBeLessThan(0.62);
    // Taller than the pony's ears.
    expect(box.max.y).toBeGreaterThan(1.78);
    expect(box.max.y).toBeLessThan(2.3);
  });

  it.each(CASTLE_FRIENDS)("%s sits astride, a foot hanging down on each side", (name) => {
    const points = seated(name as RiderName);
    for (const side of [-1, 1]) {
      const foot = points.filter((p) => p.x * side > 0.24 && p.y < 1.0 && p.y > 0.6 && Math.abs(p.z) < 0.35);
      expect(foot.length, `side ${side}`).toBeGreaterThan(6);
    }
    // Nothing of them comes out under the pony, and no foot is left standing on her back.
    expect(Math.min(...points.map((p) => p.y))).toBeGreaterThan(0.6);
    // Where the toes of their own feet were, as they stand at home, there is nothing now. (A bird's are close under it.)
    const { scale, sunk } = riderFit(name as RiderName);
    const atHome = corners(riders.get(name as RiderName)!).map((p) => new THREE.Vector3(p.x / scale, p.y / scale + sunk, p.z / scale));
    const home = corners(RIDERS[name as RiderName].model().body).filter((p) => p.y < 0.12 && p.z > (RIDERS[name as RiderName].bird ? 0 : 0.25));
    expect(home.length).toBeGreaterThan(6);
    for (const toe of home) expect(Math.min(...atHome.map((p) => p.distanceTo(toe)))).toBeGreaterThan(0.02);
  });

  it("have a pony each in the list, and hold on or keep their wings to themselves", () => {
    for (const name of CASTLE_FRIENDS) expect(RIDERS[name as RiderName]).toBeDefined();
    for (const name of ["leo", "tabitha", "walter", "pandora", "esme"] as const) {
      for (const side of [-1, 1]) {
        const [x, y, z] = HANDLE;
        const near = Math.min(...seated(name).map((p) => p.distanceTo(new THREE.Vector3(side * x, y, z))));
        expect(near, name).toBeLessThan(0.09);
      }
    }
  });
});

describe("the dragonets riding with Esme", () => {
  it("have a seat each, none in another's place", () => {
    expect(PASSENGER_SEATS).toHaveLength(5);
    const one = bounds(corners(buildPassenger()));
    const size = one.getSize(new THREE.Vector3());
    expect(size.y).toBeGreaterThan(0.25);
    expect(size.y).toBeLessThan(0.45);
    PASSENGER_SEATS.forEach((a, i) => {
      expect(Math.abs(a[0])).toBeLessThan(HALF_WIDE - 0.08);
      expect(a[2]).toBeGreaterThan(-0.8);
      PASSENGER_SEATS.forEach((b, j) => {
        if (j > i) expect(Math.hypot(a[0] - b[0], a[2] - b[2])).toBeGreaterThan(0.22);
      });
    });
    // All but the first are in the baskets, on both sides.
    const baskets = bounds(corners(buildBaskets()));
    expect(baskets.max.x).toBeLessThan(HALF_WIDE + 0.03);
    expect(baskets.min.x).toBeCloseTo(-baskets.max.x, 2);
    for (const [x, y, z] of PASSENGER_SEATS.slice(1)) {
      expect(Math.abs(x)).toBeGreaterThan(0.27);
      expect(y).toBeLessThan(baskets.max.y);
      expect(z).toBeGreaterThan(baskets.min.z);
      expect(z).toBeLessThan(baskets.max.z);
    }
  });
});

it("keeps a pose of its own when it is given one to fill in", () => {
  const mine = newPose();
  expect(ponyPose({ mix: only("walk"), stride: 0.3 }, mine)).toBe(mine);
});
