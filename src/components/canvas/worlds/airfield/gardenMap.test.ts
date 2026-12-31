import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PARTY_START } from "@/game/chapter/partyPlaces";
import { POST, POST_FIELD } from "@/game/logic/worldPost";
import { CONTINENTS, continent, continentAt, inside, type ContinentId } from "@/game/world/airfield/continents";
import { HEDGE_ANIMALS, HEDGE_LYING, SLAB_TOP } from "@/game/world/airfield/layout";
import { getWorld } from "@/game/world/worlds";
import { apart } from "@/test/colours";
import { bounds, corners, type Face, facesOf, holes, inkOn, lookingDownOn, paintedIn, penOf, ready, triangles } from "@/test/models";
import { finish } from "../../lib/background";
import { DETAIL_TOLERANCE, sightScale } from "../../lib/detail";
import { MILO } from "../../lib/palette";
import { simplifierReady } from "../../lib/simplify";
import { AnimalBatch, buildCoast, buildFill, buildLight, buildName, buildPlate, COAST, linesOf, lyingOf, NAME, nameCard, PLATE, poseOf } from "./gardenMap";
import { buildAnimal, farAnimalSteps, HEDGE_FAR } from "./hedges";
import { border, toEdge } from "./worldGarden";
import { GARDEN, MARK_FRAME, PAINT, PLATE_COAT } from "./palette";

const IDS = CONTINENTS.map((c) => c.id);
const animals = HEDGE_ANIMALS.map((spec) => {
  const figure = buildAnimal(spec.animal);
  return { spec, figure, lying: lyingOf(figure) };
});
const posed = ({ spec, figure, lying }: (typeof animals)[number], share: number) => figure.clone().applyMatrix4(poseOf(spec, lying, share, new THREE.Matrix4()));
/** How high the flowers along the coasts reach. */
const FLOWERS = Math.max(...border().map(({ y, scale }) => y + 0.3 * scale));

describe("the plate an animal lies on", () => {
  it("is round and pale with a dark rim, stands over the flowers, and lets a parcel pass over it", () => {
    const plate = buildPlate();
    ready(plate);
    const { min, max } = bounds(corners(plate));
    for (const reach of [max.x, -min.x, max.z, -min.z]) expect(reach).toBeCloseTo(PLATE.radius, 1);
    expect(max.y).toBeCloseTo(PLATE.top, 6);
    expect(min.y).toBeLessThan(0);
    expect(PLATE.top).toBeGreaterThan(FLOWERS);
    expect(PLATE.top + PLATE.animal).toBeLessThan(POST.hangs - 1.5);
    const over = lookingDownOn(facesOf(plate));
    for (let a = 0; a < 12; a++) {
      const [x, z] = [Math.cos(a / 2 + 0.03), Math.sin(a / 2 + 0.03)];
      expect(over(x * (PLATE.face - 0.1), z * (PLATE.face - 0.1))!.is(PLATE_COAT.face)).toBe(true);
      expect(over(x * (PLATE.radius - 0.12), z * (PLATE.radius - 0.12))!.is(PLATE_COAT.rim)).toBe(true);
    }
    expect(holes(plate, 120)).toEqual([]);
    expect(triangles(plate)).toBeLessThan(260);
  });

  it("has a colour of its own that every animal stands out from, and an edge that stands out from every lawn", () => {
    for (const lawn of Object.values(GARDEN.lawns)) for (const coat of Object.values(PLATE_COAT)) expect(apart(coat, lawn), lawn).toBeGreaterThan(0.2);
    expect(apart(PLATE_COAT.rim, PLATE_COAT.face)).toBeGreaterThan(0.25);
    for (const { animal } of HEDGE_ANIMALS) {
      // What of it looks up once it lies on its back.
      const up = facesOf(buildAnimal(animal)).filter(({ looks }) => looks.z > 0.2);
      const area = (faces: readonly Face[]) => faces.reduce((sum, { corners: [a, b, c], looks }) => sum + b.clone().sub(a).cross(c.clone().sub(a)).length() * looks.z, 0);
      const pale = up.filter(({ colour }) => apart(`#${colour.getHexString()}`, PLATE_COAT.face) < 0.17);
      expect(area(pale) / area(up), animal).toBeLessThan(0.02);
    }
  });

  it("has an animal on it that is as broad and as long as the rules think, which let no parcel down on it", () => {
    for (const each of animals) {
      const { min, max } = bounds(corners(posed(each, 1)));
      const { x, z, animal } = each.spec;
      const half = Math.max(x - min.x, max.x - x);
      expect(HEDGE_LYING.half[animal], animal).toBeGreaterThanOrEqual(half - 0.02);
      expect(HEDGE_LYING.half[animal], animal).toBeLessThan(half + 0.1);
      expect(Math.max(z - min.z, max.z - z), animal).toBeLessThanOrEqual(HEDGE_LYING.long + 0.02);
    }
    expect(HEDGE_LYING.long).toBe(PLATE.face);
  });

  it("is clear of every other plate", () => {
    for (const [i, a] of HEDGE_ANIMALS.entries()) for (const b of HEDGE_ANIMALS.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.animal} ${b.animal}`).toBeGreaterThan(PLATE.radius * 2 + 0.5);
  });
});

describe("an animal of the garden", () => {
  it("stands on its foot as it always did, as long as nobody plays", () => {
    for (const each of animals) {
      const { spec, figure } = each;
      const [was, now] = [corners(figure), corners(posed(each, 0))];
      was.forEach((p, i) => {
        const at = new THREE.Vector3(Math.sin(spec.yaw) * p.z + Math.cos(spec.yaw) * p.x + spec.x, p.y + SLAB_TOP, Math.cos(spec.yaw) * p.z - Math.sin(spec.yaw) * p.x + spec.z);
        if (at.distanceTo(now[i]) > 1e-4) expect(now[i], spec.animal).toEqual(at);
      });
    }
  });

  it("lies on its back in the middle of its plate, its head in the north and its eyes on the sky, and fills it", () => {
    for (const each of animals) {
      const { spec } = each;
      const lies = posed(each, 1);
      const points = corners(lies);
      const out = points.map((p) => Math.hypot(p.x - spec.x, p.z - spec.z));
      expect(Math.max(...out), spec.animal).toBeLessThan(PLATE.face + 1e-3);
      expect(Math.max(...out), spec.animal).toBeGreaterThan(PLATE.face - 0.1);
      const { min, max } = bounds(points);
      // It is as thick as it is to be, and does not float.
      expect(max.y, spec.animal).toBeCloseTo(PLATE.top + PLATE.animal, 2);
      expect(min.y, spec.animal).toBeLessThan(PLATE.top);
      expect(min.y, spec.animal).toBeGreaterThan(0);
      // Much bigger than it stood there.
      expect(max.z - min.z, spec.animal).toBeGreaterThan(spec.height * 1.8);
      const eyes = facesOf(lies).filter((face) => face.is(MILO.eye));
      expect(eyes.length, spec.animal).toBeGreaterThan(20);
      const middle = eyes.reduce((sum, { middle: { z } }) => sum + z, 0) / eyes.length;
      expect(middle, spec.animal).toBeLessThan(spec.z - 0.6);
      // Whoever looks down on it sees both of them.
      const over = lookingDownOn(facesOf(lies));
      for (const side of [-1, 1]) {
        const looks = eyes.filter(({ middle: { x }, looks: way }) => (x - spec.x) * side > 0 && way.y > 0.8);
        expect(looks.filter(({ middle: { x, z } }) => over(x, z)!.is(MILO.eye)).length, `${spec.animal} ${side}`).toBeGreaterThan(looks.length * 0.5);
      }
    }
  });

  it("lies down in one movement, without a jump, and never under the lawn", () => {
    for (const each of animals) {
      const { spec } = each;
      const some = corners(each.figure).filter((_, i) => i % 97 === 0);
      const at = (share: number) => some.map((p) => p.clone().applyMatrix4(poseOf(spec, each.lying, share, new THREE.Matrix4())));
      let before = at(0);
      for (let i = 1; i <= 50; i++) {
        const now = at(i / 50);
        now.forEach((p, k) => {
          if (p.distanceTo(before[k]) > 0.8) expect(p.distanceTo(before[k]), `${spec.animal} at ${i / 50}`).toBeLessThan(0.8);
          if (p.y < SLAB_TOP - 0.1) expect(p.y, `${spec.animal} at ${i / 50}`).toBeGreaterThan(SLAB_TOP - 0.1);
        });
        before = now;
      }
    }
  });
});

describe("all the animals in one batch", () => {
  it("stand there with their feet, and each lies down by itself", () => {
    const batch = new AnimalBatch(new THREE.MeshBasicMaterial());
    expect(batch.mesh.instanceCount).toBe(HEDGE_ANIMALS.length * 2);
    const at = new THREE.Matrix4();
    const matrices = () => Array.from({ length: batch.mesh.instanceCount }, (_, i) => batch.mesh.getMatrixAt(i, at).toArray().map((v) => Math.round(v * 1e4) / 1e4));
    const before = matrices();
    batch.lay([0, 0, 0, 0, 0, 0, 0]);
    expect(matrices()).toEqual(before);
    batch.lay([0, 0, 1, 0, 0, 0, 0]);
    const changed = matrices().flatMap((matrix, i) => (matrix.some((v, k) => v !== before[i][k]) ? [i] : []));
    expect(changed).toEqual([2]);
    const { spec, lying } = animals[2];
    expect(matrices()[2]).toEqual(poseOf(spec, lying, 1, new THREE.Matrix4()).toArray().map((v) => Math.round(Math.fround(v) * 1e4) / 1e4));
    batch.lay([0, 0, 0, 0, 0, 0, 0]);
    expect(matrices()).toEqual(before);
    batch.dispose();
  });

  describe("from further off", () => {
    const HIGH = { scale: sightScale(720, 50), tolerance: DETAIL_TOLERANCE.high };
    const STANDING = HEDGE_ANIMALS.map(() => 0);
    /** How many triangles of each of them are drawn. */
    const drawn = (batch: AnimalBatch) => HEDGE_ANIMALS.map((_, i) => batch.mesh.getGeometryRangeAt(batch.mesh.getGeometryIdAt(i))!.count / 3);
    const eyeAt = (spec: { x: number; y: number; z: number }, away: number) => new THREE.Vector3(spec.x, spec.y, spec.z + away);
    const made = async () => {
      expect(await simplifierReady()).toBe(true);
      const batch = new AnimalBatch(new THREE.MeshBasicMaterial());
      const whole = drawn(batch);
      return { batch, whole };
    };

    it("they are drawn as they are until their simpler shapes are made", async () => {
      const { batch, whole } = await made();
      batch.see(new THREE.Vector3(0, 5, 400), HIGH);
      expect(drawn(batch)).toEqual(whole);
      const work = batch.farSteps();
      expect(work.next().done).toBe(false);
      batch.see(new THREE.Vector3(0, 5, 400), HIGH);
      expect(drawn(batch)).toEqual(whole);
      batch.dispose();
    });

    it("each is drawn simpler from where nobody can tell, and as it is from close by", async () => {
      const { batch, whole } = await made();
      finish(batch.farSteps());
      expect(drawn(batch)).toEqual(whole);
      // And no room is kept for more than that.
      expect(batch.mesh.unusedVertexCount / 3).toBeLessThan(2_000);
      batch.see(new THREE.Vector3(0, 5, 400), HIGH);
      const simple = drawn(batch);
      simple.forEach((count, i) => expect(count, HEDGE_ANIMALS[i].animal).toBeLessThan(whole[i] / 2));
      // Each in a shape of its own kind.
      expect(simple).toEqual(HEDGE_ANIMALS.map(({ animal }) => triangles(finish(farAnimalSteps(animal)))));
      // Milo walks up to one of them: only that one, and whoever stands beside it, has all its leaves again.
      const [first] = HEDGE_ANIMALS;
      batch.see(eyeAt(first, 12), HIGH);
      expect(drawn(batch)[0]).toBe(whole[0]);
      expect(drawn(batch).some((count, i) => count === simple[i])).toBe(true);
      // Nobody can tell: what it is out by is less than a pixel of the screen.
      for (let away = 400; away > 5; away -= 1) {
        batch.see(eyeAt(first, away), HIGH);
        if (drawn(batch)[0] !== whole[0]) expect((2 * HEDGE_FAR * HIGH.scale) / away, `${away} m`).toBeLessThanOrEqual(HIGH.tolerance);
      }
      expect(drawn(batch)[0]).toBe(whole[0]);
      // Their feet stay as they are, and all of them where they are.
      const feet = HEDGE_ANIMALS.map((_, i) => batch.mesh.getGeometryIdAt(HEDGE_ANIMALS.length + i));
      batch.see(new THREE.Vector3(0, 5, 400), HIGH);
      expect(HEDGE_ANIMALS.map((_, i) => batch.mesh.getGeometryIdAt(HEDGE_ANIMALS.length + i))).toEqual(feet);
      expect(drawn(batch)).toEqual(simple);
      batch.dispose();
    });

    it("one that has grown on its plate goes simpler only from further off, by as much as it has grown", async () => {
      const { batch, whole } = await made();
      finish(batch.farSteps());
      const from = (shares: readonly number[]) => {
        batch.lay(shares);
        batch.see(eyeAt(HEDGE_ANIMALS[0], 0), HIGH);
        for (let away = 10; away < 400; away += 0.5) {
          batch.see(eyeAt(HEDGE_ANIMALS[0], away), HIGH);
          if (drawn(batch)[0] !== whole[0]) return away;
        }
        return Infinity;
      };
      const standing = from(STANDING);
      expect(standing).toBeLessThan(75);
      expect(from(STANDING.map((_, i) => (i === 0 ? 1 : 0))) / standing).toBeCloseTo(animals[0].lying.big, 1);
      batch.dispose();
    });

    it("all seven are seen from the party in their simpler shapes", async () => {
      const { batch } = await made();
      finish(batch.farSteps());
      // Behind Milo where he comes to the party, and at the front edge of the apron.
      for (const z of [PARTY_START.z + 9, PARTY_START.z + 16]) {
        batch.see(new THREE.Vector3(0, PARTY_START.y + 3.8, z), HIGH);
        expect(drawn(batch).reduce((sum, count) => sum + count, 0), `${z}`).toBeLessThan(8_000);
      }
      batch.dispose();
    });
  });
});

describe("a lawn that lights up", () => {
  /** Places all over the garden. */
  const spots = Array.from({ length: 90 * 54 }, (_, i) => ({ x: -53.5 + (i % 90) * 1.2, z: -88.4 + Math.floor(i / 90) }));

  it("is laid with light from coast to coast, all its lands and nothing else", () => {
    for (const id of IDS) {
      const fill = buildFill(id);
      ready(fill);
      const over = lookingDownOn(facesOf(fill));
      let on = 0;
      for (const { x, z } of spots) {
        const here = continentAt(x, z) === id;
        if (here) on++;
        if ((over(x, z) !== null) !== here) expect({ id, x, z, lit: over(x, z) !== null }).toEqual({ id, x, z, lit: here });
      }
      expect(on, id).toBeGreaterThan(40);
      // Every place of it once: it is laid over the lawn like tinted glass.
      const area = facesOf(fill).reduce((sum, { corners: [a, b, c] }) => sum + new THREE.Triangle(a, b, c).getArea(), 0);
      const lands = continent(id).lands.reduce((sum, outline) => sum + Math.abs(THREE.ShapeUtils.area(outline.map(({ x, z }) => new THREE.Vector2(x, z)))), 0);
      expect(area, id).toBeCloseTo(lands, 1);
    }
  });

  it("has a bright line all along its coast, over the flowers and as broad everywhere", () => {
    for (const id of IDS) {
      const coast = buildCoast(id);
      ready(coast);
      const over = lookingDownOn(facesOf(coast));
      const { lands } = continent(id);
      const off = (x: number, z: number) => Math.min(...lands.map((outline) => toEdge(outline, x, z)));
      for (const outline of lands) {
        outline.forEach((a, i) => {
          const b = outline[(i + 1) % outline.length];
          for (const share of [0.03, 0.3, 0.5, 0.7, 0.97]) {
            const [x, z] = [a.x + (b.x - a.x) * share + 1e-4, a.z + (b.z - a.z) * share + 1e-4];
            if (over(x, z) === null) expect.fail(`${id}: no light at ${x.toFixed(1)}, ${z.toFixed(1)}`);
          }
        });
      }
      let beside = 0;
      for (const { x, z } of spots) {
        const far = off(x, z);
        if (far > COAST.half + 0.02 && over(x, z)) expect.fail(`${id}: light ${far.toFixed(2)} m from its coast`);
        if (far < COAST.half * 0.8 && !over(x, z)) expect.fail(`${id}: no light ${far.toFixed(2)} m from its coast`);
        if (far < COAST.half) beside++;
      }
      expect(beside, id).toBeGreaterThan(5);
      const { min, max } = bounds(corners(coast));
      expect(min.y).toBeGreaterThan(FLOWERS);
      expect(max.y).toBeLessThan(PLATE.top);
      expect(triangles(coast), id).toBeLessThan(900);
    }
    expect(COAST.half * 2).toBeGreaterThan(0.6);
  });
});

describe("the light on a lawn", () => {
  it("is one piece: soft all over the lawn, so that it is still to be seen, and strong along the coast", () => {
    for (const id of IDS) {
      const light = buildLight(id);
      const [fill, coast] = [buildFill(id), buildCoast(id)];
      const { color, position, normal } = light.attributes;
      expect(color.itemSize).toBe(4);
      expect([position.count, normal.count, color.count]).toEqual([color.count, color.count, color.count]);
      expect(triangles(light), id).toBe(triangles(fill) + triangles(coast));
      const strong = Array.from({ length: color.count }, (_, i) => color.getW(i));
      const [least, most] = [Math.min(...strong), Math.max(...strong)];
      // The flowers and the sands are to be seen through it.
      expect(least).toBeGreaterThan(0.12);
      expect(least).toBeLessThan(0.25);
      expect(most).toBeGreaterThan(0.85);
      // White, to be tinted.
      for (let i = 0; i < color.count; i += 7) expect([color.getX(i), color.getY(i), color.getZ(i)]).toEqual([1, 1, 1]);
      // The strong part is the coast and nothing else.
      const over = new Set(facesOf(coast).flatMap((face) => face.corners.map((p) => `${p.x.toFixed(3)} ${p.z.toFixed(3)}`)));
      let edge = 0;
      for (let i = 0; i < position.count; i++) {
        if (strong[i] < 0.5) continue;
        edge++;
        if (!over.has(`${position.getX(i).toFixed(3)} ${position.getZ(i).toFixed(3)}`)) expect.fail(`${id}: strong light off the coast`);
      }
      expect(edge).toBeGreaterThan(30);
    }
  });
});

describe("the name of a continent", () => {
  /** The box of a card on the map. */
  const boxes = Object.fromEntries(
    IDS.map((id) => {
      const { x, z } = nameCard(id);
      return [id, bounds(corners(buildName(id)).map((p) => p.add(new THREE.Vector3(x, 0, z))))];
    }),
  ) as Record<ContinentId, THREE.Box3>;

  it("is written on a card in big letters, a word on each line, and all of it", () => {
    expect(linesOf("north-america")).toEqual(["NORTH", "AMERICA"]);
    expect(linesOf("asia")).toEqual(["ASIA"]);
    for (const id of IDS) {
      const card = buildName(id);
      ready(card);
      const lines = linesOf(id);
      expect(lines.join(" ")).toBe(continent(id).name.toUpperCase());
      const faces = facesOf(card.clone().rotateX(Math.PI / 2));
      const ink = faces.filter((face: Face) => face.is(PAINT.ink) && face.looks.z > 0.9);
      const written = inkOn(ink);
      lines.forEach((line, i) => {
        const up = ((lines.length - 1) / 2 - i) * NAME.line;
        expect(penOf(line, NAME).filter((p) => !written(p.x, p.y + up)), `${id} ${line}`).toEqual([]);
        // Every letter stands by itself, with clear card on either side of it.
        const across = ink
          .filter(({ middle }) => Math.abs(middle.y - up) < NAME.line / 2)
          .map(({ corners: points }) => points.map(({ x }) => x))
          .map((xs) => [Math.min(...xs), Math.max(...xs)])
          .sort(([a], [b]) => a - b);
        const clear: number[] = [];
        let end = across[0][1];
        for (const [from, to] of across) {
          if (from > end) clear.push(from - end);
          end = Math.max(end, to);
        }
        expect(clear.length + 1, `${id} ${line}`).toBe(line.length);
        expect(Math.min(...clear), `${id} ${line}`).toBeGreaterThan(0.24);
      });
      // The letters lie on the card, clear of its edge.
      const { min, max } = bounds(ink.flatMap((face) => [...face.corners]));
      const all = bounds(corners(card));
      expect(Math.min(min.x - all.min.x, all.max.x - max.x), id).toBeGreaterThan(0.35);
      expect(Math.min(-max.y - all.min.z, all.max.z + min.y), id).toBeGreaterThan(0.35);
      expect(Math.max(...faces.filter((face) => !face.is(PAINT.ink)).flatMap((face) => face.corners.map((p) => p.z)))).toBeLessThan(min.z - 0.015);
      expect(apart(PAINT.ink, PAINT.cream)).toBeGreaterThan(0.4);
      expect(triangles(card), id).toBeLessThan(1100);
      expect(paintedIn(card, MARK_FRAME.lit).length).toBe(0);
    }
  });

  it("lies beside the plate of its animal: on no plate, no other card and not in the bank", () => {
    const ground = getWorld("airfield");
    for (const id of IDS) {
      const { min, max } = boxes[id];
      const { x, z, halfX, halfZ } = nameCard(id);
      expect([min.x, max.x, min.z, max.z].map((v) => Math.round(v * 100))).toEqual([x - halfX, x + halfX, z - halfZ, z + halfZ].map((v) => Math.round(v * 100)));
      for (const { x, z, animal } of HEDGE_ANIMALS) {
        const off = Math.hypot(Math.max(min.x - x, 0, x - max.x), Math.max(min.z - z, 0, z - max.z));
        expect(off, `${id} and the ${animal}`).toBeGreaterThan(PLATE.radius);
      }
      for (const other of IDS) if (other !== id) expect(boxes[id].intersectsBox(boxes[other]), `${id} and ${other}`).toBe(false);
      for (const x of [min.x, max.x]) for (const z of [min.z, max.z]) expect(ground.groundHeight(x, z), `${id} at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.3);
      // On the water or on its own lawn, never on that of another.
      for (let east = min.x + 0.2; east < max.x; east += 0.4) {
        for (let south = min.z + 0.2; south < max.z; south += 0.4) {
          const on = continentAt(east, south);
          if (on !== null && on !== id) expect.fail(`the name ${id} lies on ${on}`);
        }
      }
      // Near enough to belong to it, and where Buttercup can fly.
      const own = HEDGE_ANIMALS.find((spec) => spec.continent === id)!;
      expect(Math.hypot(Math.max(min.x - own.x, 0, own.x - max.x), Math.max(min.z - own.z, 0, own.z - max.z)), id).toBeLessThan(PLATE.radius + 1);
      expect(Math.max(Math.abs(min.x - POST_FIELD.x), Math.abs(max.x - POST_FIELD.x))).toBeLessThan(POST_FIELD.halfX);
      // Over the flowers, and under a parcel.
      expect(min.y).toBeLessThan(SLAB_TOP);
      expect(max.y).toBeGreaterThan(FLOWERS);
      expect(max.y).toBeLessThan(POST.hangs - 2);
      expect(inside([{ x: min.x, z: min.z }, { x: max.x, z: min.z }, { x: max.x, z: max.z }, { x: min.x, z: max.z }], own.x, own.z)).toBe(false);
    }
  });
});
