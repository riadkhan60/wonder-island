/** The clouds: a blanket over an island as long as they sleep, a boat with room for the whole family once they are awake, and a face that lies on them either way. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { CLOUD_ROOM } from "@/game/chapter/partyMoves";
import { CANOPY, HOME_ISLET, HOME_LID, ISLETS, LID, BOAT, isletHeight, isletShore, lidHeight, type Islet } from "@/game/chapter/sea";
import { seatsOn } from "@/game/chapter/seats";
import { sizeOf } from "@/game/chapter/sizes";
import { apart, lightness } from "@/test/colours";
import { bounds, corners, facesOf, paintedIn, triangles } from "@/test/models";
import { topAt } from "../lib/geometry";
import { BLANKET, FACES, GREAT_BLANKET, PUFFS_EACH, UNDER_DECK, blended, boatOf, buildFace, buildPuff, buildRoll, faceAt, rollsOf, type Puff } from "./clouds";
import { CLOUDS, TINTS } from "./palette";

/** How high a puff's back is over a place, or nothing where there is none of it. */
const over = ({ x, y, z, sx, sy, sz }: Puff, at: { x: number; z: number }): number => {
  const rest = 1 - ((at.x - x) / sx) ** 2 - ((at.z - z) / sz) ** 2;
  return rest <= 0 ? -Infinity : y + sy * Math.sqrt(rest);
};
const under = (puff: Puff, at: { x: number; z: number }): number => {
  const top = over(puff, at);
  return top === -Infinity ? Infinity : 2 * puff.y - top;
};
const back = (puffs: readonly Puff[], at: { x: number; z: number }): number => Math.max(...puffs.map((puff) => over(puff, at)));
/** Places all over an island, every metre and a half. */
const overIsland = (islet: Islet): { x: number; z: number; far: number }[] => {
  const all: { x: number; z: number; far: number }[] = [];
  for (let x = -40; x <= 40; x += 1.5)
    for (let z = -40; z <= 40; z += 1.5) {
      const far = Math.hypot(x, z);
      if (far < isletShore(islet, Math.atan2(z, x))) all.push({ x, z, far });
    }
  return all;
};

describe("a cloud asleep on its island", () => {
  it("covers all of it and everything low that stands there, whichever way it looks, so that only the highest thing sticks out", () => {
    const faults: string[] = [];
    for (const islet of ISLETS) {
      for (const yaw of [0, 0.8, 1.7, 2.9, 4.4]) {
        const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
        for (const at of overIsland(islet)) {
          const ground = isletHeight(islet, at.x, at.z);
          // The mountain is what sticks out of its own cloud.
          if (islet.world === "peaks" && ground > 3) continue;
          const top = back(BLANKET, { x: at.x * cos - at.z * sin, z: at.x * sin + at.z * cos }) + BOAT.deck;
          const shore = isletShore(islet, Math.atan2(at.z, at.x));
          // On a hill nothing tall stands: the islands' own test sees to that.
          const stands = ground + (at.far < shore - 4 ? Math.min(CANOPY, Math.max(1, 6.6 - ground)) : 0.6);
          if (top < stands) faults.push(`${islet.world} at ${at.x}, ${at.z}: ${top.toFixed(1)} over ${stands.toFixed(1)}`);
        }
      }
    }
    expect(faults.slice(0, 8)).toEqual([]);
    const home = overIsland(HOME_ISLET).filter((at) => back(GREAT_BLANKET, at) + BOAT.deck < isletHeight(HOME_ISLET, at.x, at.z) + 8);
    expect(home.length).toBeLessThan(overIsland(HOME_ISLET).length * 0.08);
  });

  it("is no higher than the rules hold her over it, and comes down to the water all round", () => {
    for (const [islet, blanket, lid] of [
      [ISLETS[0], BLANKET, LID],
      [HOME_ISLET, GREAT_BLANKET, HOME_LID],
    ] as const) {
      const faults: string[] = [];
      for (let far = 0; far < lid.radius + 6; far += 1)
        for (let i = 0; i < 48; i++) {
          const at = { x: Math.sin((i / 48) * 2 * Math.PI) * far, z: Math.cos((i / 48) * 2 * Math.PI) * far };
          const top = back(blanket, at) + BOAT.deck;
          // She flies two metres over what the rules say, and has wheels.
          if (top > lidHeight(islet, far) + 1.2 && top > 1.2) faults.push(`${far} m out it is ${top.toFixed(1)} high, and ${lidHeight(islet, far).toFixed(1)} by the rules`);
        }
      expect(faults.slice(0, 6)).toEqual([]);
      // Nor are the rules far over it: she would fly round a cloud that is not there.
      for (let far = 0; far < lid.radius + 2; far += 1) {
        const top = Math.max(...Array.from({ length: 48 }, (_, i) => back(blanket, { x: Math.sin((i / 48) * 2 * Math.PI) * far, z: Math.cos((i / 48) * 2 * Math.PI) * far })));
        expect(lidHeight(islet, far) - (top + BOAT.deck), `${far} m out`).toBeLessThan(2);
      }
      // Its rim dips into the sea: nobody can look under it.
      const rim = Array.from({ length: 72 }, (_, i) => (i / 72) * 2 * Math.PI).map((turn) => {
        const at = { x: Math.sin(turn) * (lid.radius - 1.5), z: Math.cos(turn) * (lid.radius - 1.5) };
        return Math.min(...blanket.map((puff) => under(puff, at))) + BOAT.deck;
      });
      expect(Math.max(...rim)).toBeLessThan(0.5);
    }
  });
});

describe("a cloud that carries a family", () => {
  it("has a soft roll under the feet of every row, each a step higher", () => {
    const faults: string[] = [];
    for (const world of GUEST_WORLDS) {
      const rolls = rollsOf(world);
      const seats = seatsOn(world).filter((seat) => !seat.flies);
      expect(rolls, world).toHaveLength(new Set(seats.map((seat) => seat.row)).size);
      const shapes = rolls.map(({ sx, sy, sz, x, y, z }) => buildRoll().scale(sx, sy, sz).translate(x, y, z));
      for (const { who, x, y, z, row } of seats) {
        const floor = topAt(shapes[row], x, z) ?? -Infinity;
        if (floor < y - 0.12) faults.push(`${world}: ${who.id} hovers ${(y - floor).toFixed(2)}`);
        if (floor > y + 0.16) faults.push(`${world}: ${who.id} is sunk in ${(floor - y).toFixed(2)}`);
      }
    }
    expect(faults).toEqual([]);
  });

  it("holds everybody in its rim, hides nobody's face, and keeps to its room", () => {
    const faults: string[] = [];
    for (const world of GUEST_WORLDS) {
      const boat = boatOf(world);
      expect(boat, world).toHaveLength(PUFFS_EACH);
      const parts = [...boat, ...rollsOf(world)];
      for (const { x, y, z, sx, sy, sz } of parts) {
        if (Math.abs(x) + sx > CLOUD_ROOM.wide + 0.02 || Math.abs(z) + sz > CLOUD_ROOM.wide + 0.02) faults.push(`${world}: a puff reaches out to ${(Math.abs(x) + sx).toFixed(1)}, ${(Math.abs(z) + sz).toFixed(1)}`);
        if (y - sy < -CLOUD_ROOM.under - 0.02) faults.push(`${world}: a puff hangs down to ${(y - sy).toFixed(2)}`);
      }
      for (const { who, x, y, z, flies, row } of seatsOn(world)) {
        const { tall, wide, long } = sizeOf(who);
        if (flies) {
          // Clear of the cloud beside them.
          if (back(boat, { x: x - Math.sign(x) * wide, z }) > y) faults.push(`${world}: ${who.id} flies through the cloud`);
          continue;
        }
        // Something of the cloud is on every side of them.
        for (const [dx, dz] of [
          [wide, 0],
          [-wide, 0],
          [0, long],
          [0, -long],
        ])
          if (Math.max(back(boat, { x: x + dx, z: z + dz }), back(rollsOf(world), { x: x + dx, z: z + dz })) < y - 1.6) faults.push(`${world}: ${who.id} sits at the very edge`);
        // From ahead and a little above, their upper half is to be seen over the rim.
        for (let ahead = long; ahead < 9; ahead += 0.25) {
          const line = y + tall * 0.45 + (ahead - long) * 0.12;
          const rim = back(boat, { x, z: z + ahead });
          if (rim > line) {
            faults.push(`${world}: ${who.id} in row ${row} is behind the rim`);
            break;
          }
        }
        // And nobody sits inside a puff.
        if (back(boat, { x, z }) > y + 0.35) faults.push(`${world}: ${who.id} sits in a puff up to ${(back(boat, { x, z }) - y).toFixed(2)}`);
      }
    }
    expect(faults.slice(0, 14)).toEqual([]);
  });

  it("has a face and a rim that come up to the deck, and under it all the others", () => {
    for (const world of GUEST_WORLDS) expect(boatOf(world).map(({ y, sy }) => y + sy > 0), world).toEqual(Array.from({ length: PUFFS_EACH }, (_, i) => i < UNDER_DECK));
  });

  it("hides what hangs under its deck from everybody who looks from above and from in front", () => {
    const [ball, soft] = [buildPuff(2), buildRoll()];
    const laid = (geometry: THREE.BufferGeometry, { x, y, z, sx, sy, sz }: Puff) => {
      const mesh = new THREE.Mesh(geometry);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      mesh.updateMatrixWorld();
      return mesh;
    };
    const ray = new THREE.Raycaster();
    const to = new THREE.Vector3();
    const wrong: string[] = [];
    for (const world of GUEST_WORLDS) {
      const boat = boatOf(world);
      const meshes = [...boat.map((puff) => laid(ball, puff)), ...rollsOf(world).map((roll) => laid(soft, roll))];
      const hanging = new Set(meshes.slice(UNDER_DECK, PUFFS_EACH));
      let [seen, all] = [0, 0];
      for (const [round, up, far] of [[-1.5, 0.3, 14], [-0.8, 3, 40], [0, 0.3, 24], [0, 8, 14], [0.8, 0.3, 14], [1.5, 3, 24]]) {
        ray.ray.origin.set(Math.sin(round) * far, up, Math.cos(round) * far);
        for (const { x, y, z, sx, sy, sz } of boat.slice(UNDER_DECK)) {
          for (let i = 0; i < 24; i++) {
            const [high, turn] = [1 - (2 * i + 1) / 24, i * 2.4];
            const wide = Math.sqrt(1 - high * high);
            to.set(x + Math.cos(turn) * wide * sx, y + high * sy, z + Math.sin(turn) * wide * sz);
            ray.ray.direction.copy(to).sub(ray.ray.origin).normalize();
            all++;
            const [first] = ray.intersectObjects(meshes, false);
            if (first && hanging.has(first.object as THREE.Mesh)) seen++;
          }
        }
      }
      if (seen > all * 0.005) wrong.push(`${world}: ${seen} of ${all}`);
    }
    expect(wrong).toEqual([]);
  });

  it("is as big as its family", () => {
    const wide = (world: (typeof GUEST_WORLDS)[number]) => Math.max(...boatOf(world).map(({ x, sx }) => Math.abs(x) + sx));
    const long = (world: (typeof GUEST_WORLDS)[number]) => Math.max(...boatOf(world).map(({ z, sz }) => z + sz)) - Math.min(...boatOf(world).map(({ z, sz }) => z - sz));
    expect(wide("castle")).toBeGreaterThan(wide("forest") + 0.5);
    expect(long("castle")).toBeGreaterThan(long("forest") + 3);
    expect(long("forest")).toBeGreaterThan(8);
  });
});

describe("a cloud getting up", () => {
  it("goes from the one shape to the other puff by puff, without a jump, a hole or a puff that turns inside out", () => {
    const out: Puff[] = BLANKET.map((puff) => ({ ...puff }));
    let was: Puff[] | null = null;
    for (let boat = 0; boat <= 1.0001; boat += 0.02) {
      blended("castle", Math.min(1, boat), out);
      for (const [i, puff] of out.entries()) {
        expect(Math.min(puff.sx, puff.sy, puff.sz)).toBeGreaterThan(0.8);
        if (was) expect(Math.hypot(puff.x - was[i].x, puff.y - was[i].y, puff.z - was[i].z)).toBeLessThan(0.7);
      }
      was = out.map((puff) => ({ ...puff }));
    }
    expect(blended("castle", 0, out)).toEqual(BLANKET);
    expect(blended("castle", 1, out)).toEqual(boatOf("castle"));
    // Whatever is on its left stays on its left.
    BLANKET.forEach((puff, i) => {
      const to = boatOf("castle")[i];
      if (Math.hypot(puff.x, puff.z) < 4 || Math.hypot(to.x, to.z) < 1.5) return;
      const turn = Math.atan2(puff.x, puff.z) - Math.atan2(to.x, to.z);
      expect(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))), `puff ${i}`).toBeLessThan(1);
    });
  });
});

describe("a cloud's face", () => {
  it("looks out: nothing of it is seen from behind only", () => {
    for (const kind of FACES) {
      const inwards = facesOf(buildFace(kind)).filter(({ corners: [a, b, c] }) => {
        const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
        return normal.length() > 1e-9 && normal.dot(a) <= 0;
      });
      expect(inwards, kind).toHaveLength(0);
    }
  });

  it("lies on the puff in front, in every shape the cloud has", () => {
    for (const kind of FACES) {
      const shape = corners(buildFace(kind));
      expect(shape.length, kind).toBeGreaterThan(20);
      for (const p of shape) {
        const far = Math.hypot(p.x, p.y, p.z);
        // A touch outside a ball of a metre, and in front of it.
        expect(far, kind).toBeGreaterThan(0.985);
        expect(far, kind).toBeLessThan(1.1);
        expect(p.z, kind).toBeGreaterThan(0.45);
      }
    }
    for (const world of GUEST_WORLDS) {
      for (const boat of [0, 0.4, 1]) {
        const out: Puff[] = BLANKET.map((puff) => ({ ...puff }));
        const puffs = blended(world, boat, out);
        const face = faceAt(world, boat);
        expect(puffs).toContainEqual(face);
        // Nothing of the rest of the cloud covers it.
        const covered = (boat < 0.5 ? (["asleep", "peeping", "yawning"] as const) : (["awake", "blinking"] as const)).flatMap((kind) =>
          corners(buildFace(kind)).filter((p) => {
            const [x, y, z] = [face.x + p.x * face.sx, face.y + p.y * face.sy, face.z + p.z * face.sz];
            return puffs.some((puff) => puff.x !== face.x || puff.z !== face.z ? ((x - puff.x) / puff.sx) ** 2 + ((y - puff.y) / puff.sy) ** 2 + ((z - puff.z) / puff.sz) ** 2 < 1 : false);
          }),
        );
        expect(covered.length, `${world} at ${boat}`).toBe(0);
      }
    }
  });

  /** How wide and how high something of a face is on its puff, and where its middle is. */
  const measure = (points: readonly THREE.Vector3[], { sx, sy }: Puff) => {
    const { min, max } = bounds(points);
    return { wide: (max.x - min.x) * sx, high: (max.y - min.y) * sy, up: ((max.y + min.y) / 2) * sy, out: max.x * sx };
  };
  const right = (points: readonly THREE.Vector3[]) => points.filter((p) => p.x > 0);

  it("is round on the shape it is seen in: shut eyes and a small mouth asleep, a big one for a yawn, bright eyes and a smile once awake", () => {
    const [blanket, boat] = [BLANKET[0], boatOf("castle")[0]];
    const asleep = { eye: measure(right(paintedIn(buildFace("asleep"), CLOUDS.eye)), blanket), mouth: measure(paintedIn(buildFace("asleep"), CLOUDS.mouth), blanket) };
    const yawn = measure(paintedIn(buildFace("yawning"), CLOUDS.mouth), blanket);
    const awake = { eye: measure(right(paintedIn(buildFace("awake"), CLOUDS.eye)), boat), mouth: measure(paintedIn(buildFace("awake"), CLOUDS.mouth), boat), cheek: measure(right(paintedIn(buildFace("awake"), CLOUDS.cheek)), boat) };
    const shut = measure(right(paintedIn(buildFace("blinking"), CLOUDS.eye)), boat);
    // Shut eyes are lines, open ones are round.
    expect(asleep.eye.wide / asleep.eye.high).toBeGreaterThan(1.6);
    expect(shut.wide / shut.high).toBeGreaterThan(1.6);
    expect(awake.eye.wide / awake.eye.high).toBeGreaterThan(0.6);
    expect(awake.eye.wide / awake.eye.high).toBeLessThan(1.15);
    expect(yawn.high).toBeGreaterThan(asleep.mouth.high * 1.8);
    expect(awake.mouth.wide).toBeGreaterThan(awake.mouth.high * 1.3);
    // The mouth is under the eyes, and the cheeks are outside of them.
    for (const { eye, mouth } of [asleep, awake]) expect(mouth.up).toBeLessThan(eye.up - eye.high / 2);
    expect(awake.cheek.out).toBeGreaterThan(awake.eye.out);
    expect(paintedIn(buildFace("awake"), CLOUDS.glint).length).toBeGreaterThan(8);
    expect(paintedIn(buildFace("asleep"), CLOUDS.glint)).toHaveLength(0);
    // When it peeps one eye is wide open, with a glint in it, and the other as shut as before.
    const peeps = paintedIn(buildFace("peeping"), CLOUDS.eye);
    const [open, dreams] = [right(peeps), peeps.filter((p) => !right(peeps).includes(p))].map((eye) => measure(eye, blanket));
    expect(open.high).toBeGreaterThan(dreams.high * 1.5);
    expect(dreams.high).toBeCloseTo(asleep.eye.high, 1);
    const glint = paintedIn(buildFace("peeping"), CLOUDS.glint);
    expect(glint.length).toBeGreaterThan(8);
    expect(right(glint)).toHaveLength(glint.length);
    // Big enough to be seen from forty metres: an eye as big as a head on the boat, twice that on the blanket.
    expect(awake.eye.high).toBeGreaterThan(0.8);
    expect(asleep.eye.wide).toBeGreaterThan(2);
    // Nothing of the sleeping face is under water.
    for (const face of ["asleep", "peeping", "yawning"] as const) expect(Math.min(...corners(buildFace(face)).map((p) => p.y * blanket.sy + blanket.y + BOAT.deck)), face).toBeGreaterThan(0.6);
  });

  it("has eyes, cheeks and a tongue without a gap, and as round as they look from as near as they come", () => {
    for (const [kind, color, least] of [["awake", CLOUDS.eye, 14], ["awake", CLOUDS.cheek, 12], ["yawning", CLOUDS.cheek, 12], ["awake", CLOUDS.glint, 8], ["awake", CLOUDS.tongue, 10]] as const) {
      const mine = facesOf(buildFace(kind)).filter((face) => face.is(color) && (color === CLOUDS.tongue || face.middle.x > 0));
      const covered = mine.reduce((sum, { corners: [a, b, c] }) => sum + Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2, 0);
      const points = mine.flatMap((face) => face.corners);
      const { min, max } = bounds(points);
      const round = points.map((p) => ({ x: (2 * p.x - max.x - min.x) / (max.x - min.x), y: (2 * p.y - max.y - min.y) / (max.y - min.y) })).filter(({ x, y }) => Math.hypot(x, y) > 0.9);
      const rim = [...new Map(round.map((p) => [Math.atan2(p.y, p.x).toFixed(2), p] as const)).entries()].sort(([a], [b]) => Number(a) - Number(b)).map(([, p]) => p);
      expect(rim.length, `${kind} ${color}`).toBeGreaterThanOrEqual(least);
      const inside = rim.reduce((sum, { x, y }, i) => sum + (x * rim[(i + 1) % rim.length].y - rim[(i + 1) % rim.length].x * y) / 2, 0) * ((max.x - min.x) / 2) * ((max.y - min.y) / 2);
      expect(covered / inside, `${kind} ${color}`).toBeGreaterThan(0.99);
      expect(covered / inside, `${kind} ${color}`).toBeLessThan(1.01);
    }
  });

  it("has puffs and rolls that are white above and bluish below", () => {
    for (const shape of [buildPuff(1), buildPuff(2), buildRoll()]) {
      const { position, color } = shape.attributes;
      const at = (pick: (y: number) => boolean) => Array.from({ length: position.count }, (_, i) => i).filter((i) => pick(position.getY(i))).map((i) => `#${new THREE.Color(color.getX(i), color.getY(i), color.getZ(i)).getHexString()}`);
      for (const hex of at((y) => y > 0.97)) expect(apart(hex, CLOUDS.top)).toBeLessThan(0.03);
      for (const hex of at((y) => y < -0.97)) expect(apart(hex, CLOUDS.shade)).toBeLessThan(0.03);
    }
  });

  it("costs a phone next to nothing", () => {
    for (const kind of FACES) expect(triangles(buildFace(kind)), kind).toBeLessThan(240);
    expect(triangles(buildPuff(1))).toBeLessThan(100);
    expect(triangles(buildPuff(3))).toBeLessThan(340);
    // Only for the great one, right before the camera.
    expect(triangles(buildPuff(5)) * GREAT_BLANKET.length).toBeLessThan(22_000);
    expect(triangles(buildRoll())).toBeLessThan(130);
    expect(PUFFS_EACH).toBeLessThan(22);
  });
});

describe("the clouds' colours", () => {
  it("are a breath of a colour for every family, no two alike beside each other, and a sleeping one is dimmer than any of them", () => {
    expect(Object.keys(TINTS).sort()).toEqual([...GUEST_WORLDS].sort());
    expect(new Set(Object.values(TINTS)).size).toBe(GUEST_WORLDS.length);
    for (const world of GUEST_WORLDS) expect(lightness(TINTS[world]), world).toBeGreaterThan(0.87);
    GUEST_WORLDS.slice(1).forEach((world, i) => expect(apart(TINTS[world], TINTS[GUEST_WORLDS[i]]), world).toBeGreaterThan(0.03));
  });
});
