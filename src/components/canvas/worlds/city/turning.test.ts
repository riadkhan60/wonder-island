import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { GREAT_GEARS, greatGearAngle } from "@/game/world/city/greatGears";
import { ENGINE, MOVERS, PARK_GEAR, TOWER, WHEELHOUSE, WIND_ENGINE } from "@/game/world/city/layout";
import { CANAL, GEAR_TRAIN_Z, PAVEMENT, WHEEL_SITE } from "@/game/world/city/sites";
import { terrainHeight } from "@/game/world/city/terrain";
import { TUBE, TUBE_LINE } from "@/game/world/city/tube";
import { bounds, corners, paintedIn, triangles } from "@/test/models";
import { propMaterial } from "../../lib/materials";
import { SIZES } from "./buildings";
import { buildDistrict } from "./districts";
import { ENAMEL } from "./palette";
import { DRUM } from "./street";
import { batchTurning, beltAt, DRIVE, SHAPES, turnAll, TURNERS, turnsFor, type Turner } from "./turning";

const named = (id: string): Turner => {
  const found = TURNERS.find((turner) => turner.id === id);
  if (!found) throw new Error(`nothing called ${id} turns`);
  return found;
};
const models = new Map(Object.entries(SHAPES).map(([shape, build]) => [shape, build()]));
/** The corners of a thing as it stands after so many seconds. */
function standing(turner: Turner, seconds: number, paint?: string): THREE.Vector3[] {
  const model = models.get(turner.shape)!;
  const place = turner.place(seconds, new THREE.Matrix4());
  return (paint ? paintedIn(model, paint) : corners(model)).map((p) => p.clone().applyMatrix4(place));
}
const middleOf = (points: readonly THREE.Vector3[]) => bounds([...points]).min.add(bounds([...points]).max).multiplyScalar(0.5);
/** How far one angle is from another, the short way round. */
const between = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const TIMES = [0, 0.7, 3.1, 11.9, 40.3];

describe("everything that turns in Cogwheel City", () => {
  it("is painted, uses every shape, has a name each, and costs little enough", () => {
    for (const [shape, model] of models) {
      for (const name of ["color", "traits", "normal", "position"]) expect(model.attributes[name], `${shape} ${name}`).toBeDefined();
      for (const value of model.attributes.position.array) expect(Number.isFinite(value)).toBe(true);
      expect(TURNERS.some((turner) => turner.shape === shape), shape).toBe(true);
    }
    expect(new Set(TURNERS.map((turner) => turner.id)).size).toBe(TURNERS.length);
    const drawn = TURNERS.reduce((sum, turner) => sum + triangles(models.get(turner.shape)!), 0);
    // The four helper robots, who move without turning, among them.
    expect(drawn).toBeLessThan(12500);
  });

  it("turns each great gear as the rules of the train say, its painted tooth going round with it", () => {
    GREAT_GEARS.slice(1).forEach((gear, i) => {
      const turner = named(`gear-${i + 2}`);
      const marks = Object.values(ENAMEL).map((paint) => ({ paint, points: standing(turner, 0, paint) }));
      const mark = marks.filter(({ points }) => points.length > 0 && points.every((p) => Math.hypot(p.x - gear.x, p.y - gear.y) > gear.radius * 0.8 && between(Math.atan2(p.y - gear.y, p.x - gear.x), gear.angle) < Math.PI / gear.teeth));
      expect(mark, `one painted tooth on ${turner.id}`).toHaveLength(1);
      for (const seconds of TIMES) {
        const tooth = standing(turner, seconds, mark[0].paint);
        const angle = greatGearAngle(gear, seconds);
        // It reaches just as far to one side of there as to the other.
        const off = tooth.map((p) => Math.atan2(p.y - gear.y, p.x - gear.x) - angle).map((a) => Math.atan2(Math.sin(a), Math.cos(a)));
        expect(Math.max(...off) + Math.min(...off), turner.id).toBeCloseTo(0, 3);
        expect(Math.max(...off)).toBeLessThan(Math.PI / gear.teeth);
        expect(Math.abs(middleOf(tooth).z - GEAR_TRAIN_Z)).toBeLessThan(0.02);
      }
    });
  });

  it("gives gears that touch faces of different colours", () => {
    const face = (id: string) => {
      const model = models.get(named(id).shape)!;
      const count = new Map<string, number>();
      const { color, position } = model.attributes;
      for (let i = 0; i < color.count; i++) {
        if (Math.abs(Math.abs(position.getZ(i)) - 0.13) > 0.002) continue;
        const key = [color.getX(i), color.getY(i), color.getZ(i)].map((v) => v.toFixed(2)).join();
        count.set(key, (count.get(key) ?? 0) + 1);
      }
      return [...count].sort((a, b) => b[1] - a[1])[0][0];
    };
    for (let i = 3; i <= 8; i++) expect(face(`gear-${i}`)).not.toBe(face(`gear-${i - 1}`));
  });

  it("turns the first gear with the water wheel, on one shaft that runs through the wheelhouse", () => {
    const wheel = named("water-wheel");
    const [first] = GREAT_GEARS;
    const box = bounds(standing(wheel, 0));
    expect(box.max.z).toBeGreaterThan(GEAR_TRAIN_Z + 0.1);
    expect(box.max.z).toBeLessThan(GEAR_TRAIN_Z + 0.5);
    expect(GEAR_TRAIN_Z).toBeGreaterThan(WHEELHOUSE.z + SIZES.wheelhouse.half);
    // The gear on the end of it has a tooth where the rules say, and a gap half way to the next.
    const tips = standing(wheel, 0).filter((p) => p.z > GEAR_TRAIN_Z - 0.2 && Math.hypot(p.x - first.x, p.y - first.y) > first.radius + 0.2);
    expect(tips.length).toBeGreaterThan(20);
    for (const p of tips) {
      const angle = Math.atan2(p.y - first.y, p.x - first.x) - first.angle;
      expect(Math.abs(Math.sin((angle * first.teeth) / 2))).toBeLessThan(0.75);
    }
    for (const seconds of TIMES) {
      const paddle = middleOf(standing(wheel, seconds, ENAMEL.red));
      const start = middleOf(standing(wheel, 0, ENAMEL.red));
      const went = Math.atan2(paddle.y - first.y, paddle.x - first.x) - Math.atan2(start.y - first.y, start.x - first.x);
      expect(between(went, first.spin * seconds)).toBeLessThan(0.02);
    }
  });

  it("dips the water wheel into the canal, clear of its bed, its banks and the ground", () => {
    let lowest = Infinity;
    for (let turn = 0; turn < 12; turn++) {
      for (const p of standing(named("water-wheel"), turn * 0.17)) {
        if (p.z > WHEEL_SITE.z + WHEEL_SITE.halfWidth + 0.6) continue;
        lowest = Math.min(lowest, p.y);
        expect(p.y - terrainHeight(p.x, p.z), `${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`).toBeGreaterThan(0.04);
      }
    }
    expect(lowest).toBeLessThan(-0.15);
    expect(lowest).toBeGreaterThan(CANAL.bed);
  });

  it("runs a belt from the last gear down to the copper drum, both turning just as fast as it runs", () => {
    const last = GREAT_GEARS[GREAT_GEARS.length - 1];
    expect(DRIVE.speed).toBeCloseTo(DRIVE.pulley.radius * last.spin, 6);
    expect(DRIVE.speed).toBeCloseTo(DRIVE.drum.radius * DRIVE.drum.spin, 6);
    expect(DRIVE.drum).toMatchObject({ x: ENGINE.x });
    expect(DRIVE.drum.y).toBeCloseTo(ENGINE.y + DRUM.up, 6);
    // All the way round it lies on one wheel or the other, or runs straight between them, and never jumps.
    for (let s = 0; s < DRIVE.length; s += 0.05) {
      const [here, next] = [beltAt(s), beltAt(s + 0.01)];
      expect(Math.hypot(next.x - here.x, next.y - here.y)).toBeCloseTo(0.01, 4);
      const [a, b] = [Math.hypot(here.x - last.x, here.y - last.y), Math.hypot(here.x - DRIVE.drum.x, here.y - DRIVE.drum.y)];
      expect(a).toBeGreaterThan(DRIVE.pulley.radius - 1e-6);
      expect(b).toBeGreaterThan(DRIVE.drum.radius - 1e-6);
      // It goes the way the wheels turn: against the clock, with the wheel's middle on its left.
      if (a < DRIVE.pulley.radius + 1e-6) expect((next.y - here.y) * (here.x - last.x) - (next.x - here.x) * (here.y - last.y)).toBeGreaterThan(0);
    }
    expect(Math.hypot(beltAt(DRIVE.length).x - beltAt(0).x, beltAt(DRIVE.length).y - beltAt(0).y)).toBeLessThan(1e-6);
    // The buckles ride on it.
    for (const turner of TURNERS.filter((each) => each.shape === "buckle")) {
      for (const seconds of TIMES) {
        const [then, now] = [middleOf(standing(turner, seconds)), middleOf(standing(turner, seconds + 0.02))];
        expect(Math.hypot(now.x - then.x, now.y - then.y) / 0.02).toBeCloseTo(DRIVE.speed, 1);
        expect(Math.abs(then.z - DRIVE.z)).toBeLessThan(0.01);
        // Round the same way as both wheels: against the clock, about a place inside the belt.
        const [x, y] = [(last.x + DRIVE.drum.x) / 2, (last.y + DRIVE.drum.y) / 2];
        expect(Math.sign((then.x - x) * (now.y - then.y) - (then.y - y) * (now.x - then.x))).toBe(Math.sign(last.spin));
      }
    }
    expect(TURNERS.filter((each) => each.shape === "buckle").length).toBeGreaterThan(4);
  });

  it("keeps the belt and the drum clear of the letter tube, the roofs and the gears", () => {
    for (let s = 0; s < DRIVE.length; s += 0.2) {
      const { x, y } = beltAt(s);
      for (const p of TUBE_LINE) expect(Math.hypot(p.x - x, p.y - y, p.z - DRIVE.z)).toBeGreaterThan(TUBE.radius + 0.4);
      for (const gear of GREAT_GEARS.slice(0, -1)) expect(Math.abs(DRIVE.z - GEAR_TRAIN_Z), gear.x.toFixed(1)).toBeGreaterThan(0.4);
    }
    const drum = bounds(standing(named("drum"), 0));
    expect(drum.min.z).toBeGreaterThan(ENGINE.z - DRUM.long / 2 - 0.05);
    expect(drum.max.z).toBeLessThan(ENGINE.z + DRUM.long / 2 + 0.05);
    expect(drum.min.y - ENGINE.y).toBeGreaterThan(0.9);
  });

  it("stands the head of the tower on its crown, with wind cups above that turn it", () => {
    const floor = TOWER.y + SIZES.tower.head;
    for (const seconds of TIMES) {
      const head = bounds(standing(named("tower-head"), seconds));
      expect(Math.abs(head.min.y - floor)).toBeLessThan(0.08);
      for (const p of standing(named("tower-head"), seconds)) expect(Math.hypot(p.x - TOWER.x, p.z - TOWER.z)).toBeLessThan(SIZES.tower.radius - 1.6);
      const cups = bounds(standing(named("wind-cups"), seconds));
      expect(cups.min.y).toBeLessThan(head.max.y);
      expect(cups.max.y).toBeGreaterThan(head.max.y + 0.4);
    }
    const [head, cups] = [named("tower-head"), named("wind-cups")];
    expect(Math.sign(head.spin)).toBe(Math.sign(cups.spin));
    expect(Math.abs(cups.spin)).toBeGreaterThan(Math.abs(head.spin) * 2);
  });

  it("turns the park gear under his feet just as the ground there carries him, its top where he stands", () => {
    const mover = MOVERS.find((each) => each.kind === "wheel")!;
    if (mover.kind !== "wheel") throw new Error("not a wheel");
    const gear = named("park-gear");
    const [then, now] = [standing(gear, 5), standing(gear, 5.001)];
    then.forEach((p, i) => {
      expect((now[i].x - p.x) / 0.001).toBeCloseTo(mover.spin * (p.z - mover.z), 2);
      expect((now[i].z - p.z) / 0.001).toBeCloseTo(-mover.spin * (p.x - mover.x), 2);
    });
    const box = bounds(then);
    expect(box.max.y - mover.y).toBeLessThan(0.03);
    expect(box.max.y - mover.y).toBeGreaterThan(-0.005);
    expect(box.min.y).toBeLessThan(PARK_GEAR.y);
    const far = Math.max(...then.map((p) => Math.hypot(p.x - PARK_GEAR.x, p.z - PARK_GEAR.z)));
    expect(far).toBeGreaterThan(PARK_GEAR.radius);
    expect(far).toBeLessThan(PARK_GEAR.radius + 0.5);
  });

  it("turns it by a wheel in the wind, which goes round over everybody's heads, the other way, and quicker", () => {
    const [sails, gear] = [named("wind-sails"), named("park-gear")];
    expect(Math.sign(sails.spin)).toBe(-Math.sign(gear.spin));
    expect(Math.abs(sails.spin)).toBeGreaterThan(Math.abs(gear.spin) * 2);
    const points = standing(sails, 2);
    for (const p of points) if (Math.hypot(p.x - WIND_ENGINE.x, p.z - WIND_ENGINE.z) > 0.3) expect(p.y - WIND_ENGINE.y).toBeGreaterThan(2.9);
    expect(Math.max(...points.map((p) => p.y)) - WIND_ENGINE.y).toBeGreaterThan(4);
    // Its house stands beside the gear and not on it.
    expect(Math.hypot(WIND_ENGINE.x - PARK_GEAR.x, WIND_ENGINE.z - PARK_GEAR.z) - WIND_ENGINE.radius).toBeGreaterThan(PARK_GEAR.radius + 0.3);
  });

  it("slides the arrows of each moving pavement along with the ground there, pointing the way it goes, and hides them where they turn back", () => {
    const belts = MOVERS.filter((each) => each.kind === "belt");
    expect(belts).toHaveLength(2);
    for (const belt of belts) {
      if (belt.kind !== "belt") continue;
      const arrows = TURNERS.filter((turner) => turner.id.startsWith(`${belt.id}-arrow`));
      expect(arrows.length).toBeGreaterThan(9);
      const [vx, vz] = [Math.sin(belt.yaw) * belt.speed, Math.cos(belt.yaw) * belt.speed];
      for (const seconds of TIMES) {
        const alongs = arrows.map((arrow) => {
          const [then, now] = [middleOf(standing(arrow, seconds)), middleOf(standing(arrow, seconds + 0.01))];
          const along = (then.x - belt.x) * Math.sin(belt.yaw) + (then.z - belt.z) * Math.cos(belt.yaw);
          expect(Math.abs(along)).toBeLessThan(belt.halfLength + 0.01);
          if (along < belt.halfLength - 0.05) {
            expect((now.x - then.x) / 0.01).toBeCloseTo(vx, 1);
            expect((now.z - then.z) / 0.01).toBeCloseTo(vz, 1);
          }
          expect(Math.abs((then.x - belt.x) * Math.cos(belt.yaw) - (then.z - belt.z) * Math.sin(belt.yaw))).toBeLessThan(0.01);
          expect(then.y - belt.y).toBeGreaterThan(0.03);
          expect(then.y - belt.y).toBeLessThan(0.09);
          return along;
        }).sort((a, b) => a - b);
        for (let i = 1; i < alongs.length; i++) expect(alongs[i] - alongs[i - 1]).toBeCloseTo((belt.halfLength * 2) / arrows.length, 2);
      }
      // The tip is one point in the middle at the front, the two tails are at the back.
      const points = standing(arrows[0], 1);
      const ahead = (p: THREE.Vector3) => p.x * Math.sin(belt.yaw) + p.z * Math.cos(belt.yaw);
      const aside = (p: THREE.Vector3) => Math.abs((p.x - belt.x) * Math.cos(belt.yaw));
      const [front, back] = [Math.max(...points.map(ahead)), Math.min(...points.map(ahead))];
      for (const p of points.filter((q) => ahead(q) > front - 0.01)) expect(aside(p)).toBeLessThan(0.02);
      for (const p of points.filter((q) => ahead(q) < back + 0.01)) expect(aside(p)).toBeGreaterThan(0.5);
      expect(front - back).toBeLessThan(0.62);
      for (const p of points) expect(aside(p)).toBeLessThan(PAVEMENT.halfWidth - 0.15);
    }
    // Over each end of each belt lies a plate, higher than the arrows and at least as long as one.
    const plates = new THREE.Mesh(buildDistrict("middle"), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    for (const x of [-PAVEMENT.x, PAVEMENT.x]) {
      for (const end of [PAVEMENT.from, PAVEMENT.to]) {
        for (const off of [-0.28, 0, 0.28]) {
          const hit = new THREE.Raycaster(new THREE.Vector3(x + 0.4, 5, end + off), new THREE.Vector3(0, -1, 0)).intersectObject(plates)[0];
          expect(5 - hit.distance - terrainHeight(x, end), `${x}, ${end + off}`).toBeGreaterThan(0.085);
          expect(5 - hit.distance - terrainHeight(x, end)).toBeLessThan(0.15);
        }
      }
    }
  });

  it("moves nothing fast", () => {
    for (const turner of TURNERS) {
      expect(Math.abs(turner.spin), turner.id).toBeLessThan(1.5);
      const [then, now] = [standing(turner, 1), standing(turner, 1.01)];
      then.forEach((p, i) => expect(p.distanceTo(now[i]) / 0.01, turner.id).toBeLessThan(2.6));
    }
  });
});

describe("the batch it is all drawn in", () => {
  it("holds each thing once, and puts it where it belongs at any moment", () => {
    const batch = batchTurning(propMaterial);
    expect(batch.instanceCount).toBe(TURNERS.length);
    const [is, should] = [new THREE.Matrix4(), new THREE.Matrix4()];
    for (const seconds of [0, 8.25]) {
      turnAll(batch, seconds, { x: 0, z: 0 }, "high");
      TURNERS.forEach((turner, i) => {
        batch.getMatrixAt(i, is);
        turner.place(seconds, should).elements.forEach((value, k) => expect(is.elements[k], turner.id).toBeCloseTo(value, 4));
        expect(batch.getGeometryRangeAt(batch.getGeometryIdAt(i))!.count / 3).toBe(triangles(models.get(turner.shape)!));
      });
    }
    batch.dispose();
  });

  it("lets things far off keep still on the lowest graphics, and nothing that turns another keeps still while that turns", () => {
    expect(turnsFor("high", 500) && turnsFor("medium", 500)).toBe(true);
    expect(turnsFor("low", 20)).toBe(true);
    expect(turnsFor("low", 90)).toBe(false);
    const batch = batchTurning(propMaterial);
    const angles = (from: { x: number; z: number }) => {
      turnAll(batch, 0, { x: 0, z: 0 }, "high");
      const before = TURNERS.map((_, i) => batch.getMatrixAt(i, new THREE.Matrix4()).elements.join());
      turnAll(batch, 3.3, from, "low");
      return TURNERS.filter((_, i) => batch.getMatrixAt(i, new THREE.Matrix4()).elements.join() !== before[i]).map((turner) => turner.id);
    };
    const train = TURNERS.filter((turner) => /gear-\d|water-wheel|drum|buckle|arrow/.test(turner.id)).map((turner) => turner.id);
    for (const from of [{ x: 0, z: 64 }, { x: 0, z: -60 }, { x: 60, z: 20 }, { x: -50, z: 10 }, { x: 40, z: -70 }]) {
      const turning = angles(from);
      const some = train.filter((id) => turning.includes(id));
      expect([0, train.length], `seen from ${from.x}, ${from.z}`).toContain(some.length);
      expect(turning.includes("tower-head")).toBe(turning.includes("wind-cups"));
      expect(turning.includes("park-gear")).toBe(turning.includes("wind-sails"));
    }
    expect(angles({ x: -30, z: 10 })).toEqual(expect.arrayContaining(train));
    expect(angles({ x: -30, z: 10 })).not.toContain("tower-head");
    batch.dispose();
  });

  it("melts away before the camera like everything else that stands: the shared shader knows how high a thing in a batch is", () => {
    const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
    propMaterial.onBeforeCompile(shader as unknown as Parameters<typeof propMaterial.onBeforeCompile>[0], undefined as unknown as THREE.WebGLRenderer);
    expect(shader.vertexShader.replace(/\s+/g, " ")).toContain("#ifdef USE_BATCHING seeWorld = batchingMatrix * seeWorld; #endif");
  });
});
