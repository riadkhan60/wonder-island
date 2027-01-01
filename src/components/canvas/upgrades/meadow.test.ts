import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { OnTheChip } from "@/test/chip";
import { BUNCH, BUNCHES, Meadow, REACH, ROWS, SOWINGS, SOWN, SQUARE, TUFTS, thickness } from "./meadow";
import type { Place, Turf } from "./turf";

/** A lawn without end, that keeps count of the tufts it was asked for. */
function lawn(tall: (x: number, z: number) => number = () => 0.2) {
  const asked: [x: number, z: number][] = [];
  const turf: Turf = {
    look: () => undefined,
    tall(x, z, place: Place) {
      asked.push([x, z]);
      Object.assign(place, { y: 2, r: 0.25, g: 0.5, b: 0.09, nx: 0.1, nz: -0.2, grassy: 1, edge: -3 });
      return tall(x, z);
    },
  };
  return { turf, asked };
}
const MANY = 100_000;
const milo = (x: number, z: number, y = 2) => new THREE.Vector4(x, y, z, 0);
function camera(from: THREE.Vector3Tuple, to: THREE.Vector3Tuple, wide = 16 / 9, open = 50): THREE.PerspectiveCamera {
  const eye = new THREE.PerspectiveCamera(open, wide, 0.1, 400);
  eye.position.set(...from);
  eye.lookAt(...to);
  eye.updateMatrixWorld(true);
  return eye;
}
/** Sows all there is to sow round a place, and lets it come up. */
function grown(meadow: Meadow, at: THREE.Vector4, eye: THREE.PerspectiveCamera): void {
  while (meadow.sow(at.x, at.z, 50));
  meadow.look(eye, at, 10);
  meadow.look(eye, at, 10);
}
/** The bunches that are drawn: the corner of their square, and which of its bunches they are. */
function drawn({ sown, count }: Meadow) {
  return Array.from({ length: count }, (_, i) => ({ x: sown.getX(i), z: sown.getY(i), first: sown.getZ(i), bunch: (sown.getZ(i) % TUFTS) / BUNCH, grown: sown.getW(i) }));
}

describe("a square of the meadow", () => {
  it("is sown six times over, each time evenly all over it", () => {
    const { turf, asked } = lawn();
    new Meadow(turf, REACH[2], MANY).sow(1, 1, 1);
    expect(asked).toHaveLength(TUFTS);
    expect(SOWINGS * SOWN).toBe(TUFTS);
    const place = SQUARE / ROWS;
    // No two of the six in one place stand close together.
    expect(new Set(asked.map(([x, z]) => `${Math.floor((x / place) * 2)} ${Math.floor((z / place) * 3)}`)).size).toBe(TUFTS);
    for (let sowing = 0; sowing < SOWINGS; sowing++) {
      const own = asked.slice(sowing * SOWN, (sowing + 1) * SOWN);
      expect(new Set(own.map(([x, z]) => `${Math.floor(x / place)} ${Math.floor(z / place)}`)).size, `sowing ${sowing}`).toBe(SOWN);
      // And so is the first half of each: the corners of the square have tufts, and its middle has.
      const half = own.slice(0, 12);
      for (const [x, z] of [[0.75, 0.75], [2.25, 0.75], [0.75, 2.25], [2.25, 2.25]]) expect(Math.min(...half.map(([hx, hz]) => Math.hypot(hx - x, hz - z))), `sowing ${sowing}`).toBeLessThan(1);
    }
  });

  it("has no two rows alike", () => {
    const { turf, asked } = lawn();
    new Meadow(turf, REACH[2], MANY).sow(1, 1, 2);
    const within = (i: number) => [asked[i][0] % SQUARE, asked[i][1] % SQUARE].map((v) => ((v + SQUARE) % SQUARE).toFixed(2)).join();
    let alike = 0;
    for (let i = 0; i < TUFTS; i++) if (within(i) === within(TUFTS + i)) alike++;
    expect(alike).toBeLessThan(5);
  });
});

describe("the meadow round Milo", () => {
  it("is sown from him outwards, a few squares at a time, and only once while he stays", () => {
    const { turf, asked } = lawn();
    const meadow = new Meadow(turf, REACH[2], MANY);
    const away: number[] = [];
    let turns = 0;
    while (meadow.sow(10, -20, 3)) {
      turns++;
      expect(asked.length).toBeLessThanOrEqual(turns * 3 * TUFTS);
      away.push(Math.hypot(asked[asked.length - 1][0] - 10, asked[asked.length - 1][1] + 20));
    }
    expect(turns).toBeGreaterThan(50);
    expect(away[0]).toBeLessThan(6);
    for (let i = 8; i < away.length; i++) expect(away[i]).toBeGreaterThan(Math.max(...away.slice(0, i)) - 5);
    const before = asked.length;
    for (let i = 0; i < 5; i++) expect(meadow.sow(10.4, -20.3, 3)).toBe(false);
    expect(asked).toHaveLength(before);
    // All that he can see grass in is sown.
    for (let turn = 0; turn < 60; turn++) {
      const [x, z] = [10 + Math.sin(turn) * (REACH[2].last - 0.1), -20 + Math.cos(turn) * (REACH[2].last - 0.1)];
      const [ix, iz] = [Math.floor(x / SQUARE), Math.floor(z / SQUARE)];
      expect(asked.some(([ax, az]) => Math.floor(ax / SQUARE) === ix && Math.floor(az / SQUARE) === iz), `${x}, ${z}`).toBe(true);
    }
  });

  it("is sown on only where no grass is to be seen yet as he walks: nothing pops up", () => {
    for (const reach of [REACH[1], REACH[2]]) {
      const { turf, asked } = lawn();
      const meadow = new Meadow(turf, reach, MANY);
      while (meadow.sow(0, 0, 50));
      let sown = 0;
      for (let i = 0; i < 400; i++) {
        const [x, z] = [i * 0.31, Math.sin(i / 40) * 20];
        asked.length = 0;
        meadow.sow(x, z, 3);
        sown += asked.length;
        const near = Math.min(...asked.map(([ax, az]) => Math.hypot(ax - x, az - z)));
        if (asked.length) expect(near).toBeGreaterThan(reach.last - 0.5);
      }
      expect(sown).toBeGreaterThan(20 * TUFTS);
    }
  });

  it("is drawn where the camera looks, all that is in sight and nothing behind it", () => {
    const meadow = new Meadow(lawn().turf, REACH[2], MANY);
    for (const turn of [0, 1, 2.4, 4, 5.5]) {
      const [x, z] = [7, -31];
      const eye = camera([x - Math.sin(turn) * 8, 6, z - Math.cos(turn) * 8], [x, 3, z]);
      grown(meadow, milo(x, z), eye);
      const squares = new Set(drawn(meadow).map((one) => `${one.x} ${one.z}`));
      const point = new THREE.Vector3();
      let seen = 0;
      for (let ix = -8; ix <= 8; ix++) {
        for (let iz = -8; iz <= 8; iz++) {
          const [sx, sz] = [(Math.floor(x / SQUARE) + ix) * SQUARE, (Math.floor(z / SQUARE) + iz) * SQUARE];
          let [inside, close] = [false, false];
          for (let i = 0; i <= 6; i++) {
            for (let k = 0; k <= 6; k++) {
              point.set(sx + i * 0.5, 2.1, sz + k * 0.5);
              if (Math.hypot(point.x - x, point.z - z) < REACH[2].last - 1) close = true;
              point.project(eye);
              if (Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && Math.abs(point.z) < 1) inside = true;
            }
          }
          if (inside && close) {
            seen++;
            expect(squares.has(`${sx} ${sz}`), `${sx}, ${sz} looking ${turn}`).toBe(true);
          }
        }
      }
      expect(seen).toBeGreaterThan(30);
      // Behind the camera, and a square to spare.
      const [aheadX, aheadZ] = [Math.sin(turn), Math.cos(turn)];
      for (const one of drawn(meadow)) expect((one.x + 1.5 - eye.position.x) * aheadX + (one.z + 1.5 - eye.position.z) * aheadZ).toBeGreaterThan(-3);
    }
  });

  it("is thick round Milo and thinner and thinner away from him, down to nothing", () => {
    for (const reach of [REACH[1], REACH[2]]) {
      expect(thickness(0, reach)).toBe(1);
      expect(thickness(reach.full, reach)).toBe(1);
      expect(thickness(reach.last, reach)).toBe(0);
      expect(thickness(reach.last + 5, reach)).toBe(0);
      for (let away = 0; away < reach.last; away += 0.5) expect(thickness(away + 0.5, reach)).toBeLessThanOrEqual(thickness(away, reach));
      const meadow = new Meadow(lawn().turf, reach, MANY);
      grown(meadow, milo(0, 0), camera([0, 12, 0.1], [0, 0, 0], 1, 140));
      const bunches = (from: number, to: number) => {
        const near = new Map<string, number>();
        for (const one of drawn(meadow)) {
          const away = Math.hypot(one.x + 1.5, one.z + 1.5);
          if (away >= from && away < to) near.set(`${one.x} ${one.z}`, Math.max(near.get(`${one.x} ${one.z}`) ?? 0, one.bunch + 1));
        }
        return [...near.values()];
      };
      expect(Math.min(...bunches(0, reach.full))).toBe(BUNCHES);
      expect(bunches(reach.last - 2, reach.last).length).toBeGreaterThan(5);
      expect(Math.max(...bunches(reach.last - 2, reach.last))).toBeLessThanOrEqual(3);
      expect(bunches(reach.last + 2.2, 99)).toHaveLength(0);
    }
  });

  it("is not drawn round Milo when he is high up in the air, nor when the camera is far away from him", () => {
    const meadow = new Meadow(lawn().turf, REACH[2], MANY);
    grown(meadow, milo(0, 0, 40), camera([0, 45, -8], [0, 40, 0]));
    expect(meadow.count).toBe(0);
    grown(meadow, milo(0, 0), camera([0, 20, -60], [0, 0, 0]));
    expect(meadow.count).toBe(0);
  });

  it("never takes more than it may, from wherever it is looked at, and thins out evenly instead", () => {
    const most = 400;
    const meadow = new Meadow(lawn().turf, REACH[2], most);
    const [above, low] = [camera([0, 16, 0.1], [0, 0, 0], 2), camera([0, 4, -8], [0, 1, 0])];
    grown(meadow, milo(0, 0), above);
    expect(meadow.count).toBeLessThanOrEqual(most);
    expect(meadow.count).toBeGreaterThan(most * 0.9);
    expect(meadow.thin).toBeLessThan(1);
    // As few as that only while it has to be, and then slowly more again.
    const few = meadow.thin;
    meadow.look(low, milo(0, 0), 1 / 60);
    expect(meadow.thin).toBeLessThan(few + 0.05);
    for (let i = 0; i < 300; i++) {
      meadow.look(low, milo(0, 0), 1 / 60);
      expect(meadow.count).toBeLessThanOrEqual(most);
    }
    const roomy = new Meadow(lawn().turf, REACH[2], MANY);
    grown(roomy, milo(0, 0), low);
    expect(roomy.thin).toBe(1);
    expect(roomy.count).toBeGreaterThan(most);
  });

  it("keeps still when there is no room for all of it: no blade trembles while nobody moves, and as he walks it changes by little at a time", () => {
    const most = 400;
    const meadow = new Meadow(lawn().turf, REACH[2], most);
    const eye = camera([0, 5, -8], [0, 1, 0]);
    grown(meadow, milo(0, 0), eye);
    const shares = new Set<number>();
    for (let i = 0; i < 120; i++) {
      meadow.look(eye, milo(0, 0), 1 / 60);
      if (i > 60) shares.add(meadow.thin);
    }
    expect(meadow.thin).toBeLessThan(0.95);
    expect(shares.size).toBe(1);
    let [before, step] = [meadow.thin, 0];
    for (let i = 0; i < 240; i++) {
      const z = i / 10;
      while (meadow.sow(0, z, 50));
      meadow.look(camera([0, 5, z - 8], [0, 1, z]), milo(0, z), 1 / 60);
      step = Math.max(step, Math.abs(meadow.thin - before));
      before = meadow.thin;
      expect(meadow.count).toBeLessThanOrEqual(most);
    }
    expect(step).toBeLessThan(0.02);
  });

  it("comes up slowly where it was not sown before", () => {
    const meadow = new Meadow(lawn().turf, REACH[2], MANY);
    const [at, eye] = [milo(0, 0), camera([0, 6, -8], [0, 1, 0])];
    while (meadow.sow(0, 0, 50));
    meadow.look(eye, at, 1 / 60);
    for (const one of drawn(meadow)) expect(one.grown).toBeLessThan(0.1);
    meadow.look(eye, at, 0.3);
    expect(drawn(meadow)[0].grown).toBeGreaterThan(0.1);
    meadow.look(eye, at, 2);
    for (const one of drawn(meadow)) expect(one.grown).toBe(1);
  });

  it("draws no square, and no bunch of one, in which nothing grows", () => {
    const { turf } = lawn((x, z) => (x > 0 && z % SQUARE < 1.5 ? 0.2 : 0));
    const meadow = new Meadow(turf, REACH[2], MANY);
    grown(meadow, milo(0, 0), camera([0, 30, 0.1], [0, 0, 0]));
    expect(meadow.count).toBeGreaterThan(20);
    for (const one of drawn(meadow)) {
      expect(one.x).toBeGreaterThanOrEqual(0);
      const first = one.first * 4;
      expect(Array.from({ length: BUNCH }, (_, i) => meadow.picture.image.data![first + i * 4]).some((tuft) => tuft > 0)).toBe(true);
    }
  });

  it("keeps all it knows in the same few arrays, and hands on only what is new", () => {
    const meadow = new Meadow(lawn().turf, REACH[2], MANY);
    const [{ data }, { array }] = [meadow.picture.image, meadow.sown];
    grown(meadow, milo(0, 0), camera([0, 6, -8], [0, 1, 0]));
    meadow.picture.clearUpdateRanges();
    meadow.sow(3.5, 0, 1);
    expect(meadow.picture.updateRanges).toHaveLength(1);
    expect(meadow.picture.updateRanges[0].count).toBe(TUFTS * 4);
    expect(meadow.picture.updateRanges[0].start % (TUFTS * 4)).toBe(0);
    expect(meadow.picture.image.data).toBe(data);
    expect(meadow.sown.array).toBe(array);
    expect(meadow.sown.meshPerAttribute).toBe(BUNCH);
  });

  it("hands on the list of what is drawn only from where it is another one than before: nothing at all while nobody moves", () => {
    const meadow = new Meadow(lawn().turf, REACH[1], 400);
    const chip = new OnTheChip(meadow.sown);
    grown(meadow, milo(0, 0), camera([0, 6, -8], [0, 1, 0]));
    for (let i = 0; i < 400; i++) meadow.look(camera([0, 6, -8], [0, 1, 0]), milo(0, 0), 1 / 60);
    chip.draw();
    let [sent, still, less] = [0, 0, 0];
    for (let i = 0; i < 600; i++) {
      // He walks for a while, turns round, and stands.
      const [x, turn] = [Math.min(i, 200) * 0.05, Math.max(0, Math.min(i, 400) - 200) * 0.01];
      while (meadow.sow(x, 0, 50));
      meadow.look(camera([x - Math.sin(turn) * 8, 6, -Math.cos(turn) * 8], [x, 1, 0]), milo(x, 0), 1 / 60);
      const now = chip.draw();
      const drawn = meadow.count * 4;
      expect(chip.numbers.slice(0, drawn), `picture ${i}`).toEqual(Array.from(meadow.sown.array.slice(0, drawn)));
      expect(now).toBeLessThanOrEqual(drawn);
      sent += now;
      if (now > 0 && now < drawn) less++;
      if (i >= 480) still += now;
    }
    expect(still).toBe(0);
    expect(sent).toBeGreaterThan(0);
    // Most of what is sent is not all of it.
    expect(less).toBeGreaterThan(100);
  });

  it("is sown anew when something else lies on the ground", () => {
    let there = 0.2;
    const { turf, asked } = lawn(() => there);
    const meadow = new Meadow(turf, REACH[1], MANY);
    const eye = camera([0, 6, -8], [0, 1, 0]);
    grown(meadow, milo(0, 0), eye);
    expect(meadow.count).toBeGreaterThan(0);
    there = 0;
    asked.length = 0;
    meadow.sowAnew(turf);
    // What stands stays as it is until its square is sown again.
    meadow.look(eye, milo(0, 0), 1 / 60);
    expect(drawn(meadow).every((one) => one.grown === 1)).toBe(true);
    while (meadow.sow(0, 0, 4)) meadow.look(eye, milo(0, 0), 1 / 60);
    expect(asked.length).toBeGreaterThan(40 * TUFTS);
    meadow.look(eye, milo(0, 0), 1 / 60);
    expect(meadow.count).toBe(0);
  });
});
