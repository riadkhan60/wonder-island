import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { distanceToSegment2D } from "@/game/core/math";
import type { Point2 } from "@/game/world/types";
import { CONTINENT_IDS, CONTINENTS, continent, continentAt, inGarden, inside, nearestContinent } from "@/game/world/airfield/continents";
import { HEDGE_ANIMALS, KERB, laidGround, SLAB_TOP } from "@/game/world/airfield/layout";
import { terrainHeight } from "@/game/world/airfield/terrain";
import { apart } from "@/test/colours";
import { bounds, corners, type Face, facesOf, lookingDownOn, paintedIn, ready, triangles } from "@/test/models";
import { GARDEN, GROUND } from "./palette";
import { BEDS, border, buildBeds, buildClump, buildLands, landsSolid, RIVERS } from "./worldGarden";

const lands = buildLands();
const landAt = lookingDownOn(facesOf(lands));

/** How far a point is from the edge of an outline. */
const edge = (outline: readonly Point2[], x: number, z: number) =>
  Math.min(...outline.map((a, i) => distanceToSegment2D(x, z, a.x, a.z, outline[(i + 1) % outline.length].x, outline[(i + 1) % outline.length].z)));
/** A net of points over an outline. */
function* over(outline: readonly Point2[], step: number): Generator<Point2> {
  const [xs, zs] = [outline.map((p) => p.x), outline.map((p) => p.z)];
  for (let x = Math.min(...xs) + step / 2; x < Math.max(...xs); x += step) for (let z = Math.min(...zs) + step / 2; z < Math.max(...zs); z += step) yield { x, z };
}
/** Which land of a continent is a lawn, and which lies under snow. */
const lawnOf = (id: (typeof CONTINENT_IDS)[number], land: number) => (id === "antarctica" || (id === "north-america" && land === 1) ? GARDEN.snow : GARDEN.lawns[id]);

describe("the lands of the World Garden", () => {
  it("are lawns in the very shape of the continents, all at the height Milo walks on, in the green of their continent or under snow", () => {
    let looked = 0;
    for (const c of CONTINENTS) {
      c.lands.forEach((outline, land) => {
        for (const { x, z } of over(outline, 0.6)) {
          if (!inside(outline, x, z)) continue;
          const face = landAt(x, z);
          expect(face, `${c.id} ${x}, ${z}`).not.toBeNull();
          expect(face!.middle.y).toBeGreaterThan(SLAB_TOP - 0.001);
          expect(face!.middle.y).toBeLessThan(SLAB_TOP + 0.031);
          if (edge(outline, x, z) < KERB + 0.01) continue;
          looked++;
          expect(face!.is(lawnOf(c.id, land)), `${c.id} ${x}, ${z}`).toBe(true);
        }
      });
    }
    expect(looked).toBeGreaterThan(3000);
  });

  it("have a kerb of pale stone all round them, and there is only water beyond it", () => {
    const [kerb, bare] = [new Set<string>(), new Set<string>()];
    for (const c of CONTINENTS) {
      for (const outline of c.lands) {
        outline.forEach((a, i) => {
          const b = outline[(i + 1) % outline.length];
          const long = Math.hypot(b.x - a.x, b.z - a.z);
          const [nx, nz] = [(b.z - a.z) / long, -(b.x - a.x) / long];
          for (const t of [0.05, 0.3, 0.6, 0.95]) {
            const [x, z] = [a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t];
            const side = inside(outline, x + nx * 0.01, z + nz * 0.01) ? -1 : 1;
            const near = { x: x + nx * side * KERB * 0.5, z: z + nz * side * KERB * 0.5 };
            // At the end of a bay the other shore may be there already.
            if (!continentAt(near.x, near.z)) kerb.add(`${landAt(near.x, near.z)?.is(GARDEN.kerb)}`);
            const far = { x: x + nx * side * (KERB + 0.06), z: z + nz * side * (KERB + 0.06) };
            // Where two lands lie close together the other one's kerb may be there already.
            if (nearestContinent(far.x, far.z, KERB + 0.02)) continue;
            bare.add(`${landAt(far.x, far.z) === null}`);
          }
          // It goes round every cape as well.
          for (let k = 0; k < 24; k++) {
            const round = { x: a.x + Math.sin((k * Math.PI) / 12) * KERB * 0.92, z: a.z + Math.cos((k * Math.PI) / 12) * KERB * 0.92 };
            if (nearestContinent(round.x, round.z)!.distance > 0.01) kerb.add(`${landAt(round.x, round.z)?.is(GARDEN.kerb)}`);
          }
        });
      }
    }
    expect([...kerb]).toEqual(["true"]);
    expect([...bare]).toEqual(["true"]);
  });

  it("stand in the lagoon with their feet under its bed, and every wall of them looks out over the water", () => {
    const walls = facesOf(lands).filter((face) => Math.abs(face.looks.y) < 0.5);
    expect(walls.length).toBeGreaterThan(500);
    const all = CONTINENTS.flatMap((c) => c.lands);
    for (const { corners: points, middle, looks } of walls) {
      const bottom = Math.min(...points.map((p) => p.y));
      expect(bottom, `${middle.x}, ${middle.z}`).toBeLessThan(terrainHeight(middle.x, middle.z) - 0.1);
      // Straight in from the wall is the edge of its own land, a kerb away, and a finger's breadth out from the wall one is further off.
      const shore = { x: middle.x - looks.x * KERB, z: middle.z - looks.z * KERB };
      const own = all.reduce((best, land) => (edge(land, shore.x, shore.z) < edge(best, shore.x, shore.z) ? land : best));
      expect(edge(own, shore.x, shore.z), `${middle.x}, ${middle.z}`).toBeLessThan(0.02);
      const beyond = { x: middle.x + looks.x * 0.04, z: middle.z + looks.z * 0.04 };
      expect(inside(own, beyond.x, beyond.z), `${middle.x}, ${middle.z}`).toBe(false);
      expect(edge(own, beyond.x, beyond.z), `${middle.x}, ${middle.z}`).toBeGreaterThan(KERB + 0.005);
    }
    expect(bounds(corners(lands)).max.y).toBeLessThan(SLAB_TOP + 0.031);
  });

  it("are cheap, and ready to be drawn", () => {
    ready(lands);
    expect(triangles(lands)).toBeLessThan(4_000);
    for (const face of facesOf(lands)) expect(Math.abs(face.looks.y) < 0.01 || face.looks.y > 0.99).toBe(true);
  });

  it("stop Milo just where they are drawn: level lawns and kerbs, with walls down to the bed", () => {
    const { vertices, indices } = landsSolid();
    const solid = new THREE.BufferGeometry();
    solid.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
    solid.setAttribute("color", new THREE.BufferAttribute(new Float32Array(vertices.length), 3));
    solid.setIndex(new THREE.BufferAttribute(indices, 1));
    expect(Math.max(...indices)).toBeLessThan(vertices.length / 3);
    // Face for face what is drawn, its corners joined where faces meet: an edge that is there twice would catch his feet.
    const drawn = lands.attributes.position;
    expect(indices.length).toBe(drawn.count);
    const off = Array.from(indices).filter((corner, i) => Math.hypot(vertices[corner * 3] - drawn.getX(i), vertices[corner * 3 + 1] - drawn.getY(i), vertices[corner * 3 + 2] - drawn.getZ(i)) > 1e-3);
    expect(off).toEqual([]);
    const places = new Set(Array.from({ length: vertices.length / 3 }, (_, i) => [0, 1, 2].map((k) => vertices[i * 3 + k].toFixed(3)).join()));
    expect(places.size).toBe(vertices.length / 3);
    const faces: Face[] = facesOf(solid);
    const solidAt = lookingDownOn(faces.filter((face) => face.looks.y > 0.9));
    for (let x = -52; x <= 52; x += 0.9) {
      for (let z = -87; z <= -35; z += 0.9) {
        const [drawn, felt] = [landAt(x, z), solidAt(x, z)];
        expect(felt === null, `${x}, ${z}`).toBe(drawn === null);
        // The rules say the same as the ground does.
        if (Math.abs((nearestContinent(x, z)?.distance ?? 9) - KERB) > 0.02) expect(laidGround(x, z) === SLAB_TOP, `${x}, ${z}`).toBe(felt !== null);
        if (felt) expect(felt.middle.y).toBeCloseTo(SLAB_TOP, 6);
      }
    }
    expect(faces.some((face) => Math.abs(face.looks.y) < 0.1)).toBe(true);
    expect(faces.length).toBeLessThan(4_000);
  });
});

describe("the flowers along the coasts of the World Garden", () => {
  const colours = CONTINENT_IDS.filter((id) => id !== "antarctica").map((id) => GARDEN.flowers[id]);

  it("have a colour of their own for every continent, plainly different from each other's and from its lawn, and there are none in the snow", () => {
    colours.forEach((one, i) => {
      for (const other of colours.slice(i + 1)) expect(apart(one!, other!), `${one} ${other}`).toBeGreaterThan(0.1);
      for (const lawn of Object.values(GARDEN.lawns)) expect(apart(one!, lawn), `${one} ${lawn}`).toBeGreaterThan(0.1);
    });
    expect(GARDEN.flowers.antarctica).toBeNull();
    for (const spot of border()) {
      expect(spot.colour).toBe(GARDEN.flowers[continentAt(spot.x, spot.z)!]);
      const greenland = CONTINENTS[0].lands[1];
      expect(inside(greenland, spot.x, spot.z)).toBe(false);
    }
  });

  it("stand in a row a step in from the edge, all along every coast, each with room for itself", () => {
    expect(border().length).toBeGreaterThan(350);
    expect(border().length).toBeLessThan(700);
    border().forEach((spot, i) => {
      const from = nearestContinent(spot.x, spot.z);
      expect(from?.distance, `${spot.x}, ${spot.z}`).toBe(0);
      const outline = CONTINENTS.flatMap((c) => c.lands).find((land) => inside(land, spot.x, spot.z))!;
      const inland = edge(outline, spot.x, spot.z);
      expect(inland, `${spot.x}, ${spot.z}`).toBeGreaterThan(0.3);
      expect(inland, `${spot.x}, ${spot.z}`).toBeLessThan(0.5);
      for (const other of border().slice(i + 1)) expect(Math.hypot(spot.x - other.x, spot.z - other.z)).toBeGreaterThan(0.6);
      for (const animal of HEDGE_ANIMALS) expect(Math.hypot(spot.x - animal.x, spot.z - animal.z)).toBeGreaterThan(animal.radius + 0.25);
      expect(spot.y).toBe(SLAB_TOP);
    });
    // Nowhere along a mainland is there a long stretch without any.
    for (const c of CONTINENTS.filter((each) => each.id !== "antarctica")) {
      const outline = c.lands[0];
      let [bare, longest] = [0, 0];
      outline.forEach((a, i) => {
        const b = outline[(i + 1) % outline.length];
        const long = Math.hypot(b.x - a.x, b.z - a.z);
        for (let s = 0; s < long; s += 0.1) {
          const [x, z] = [a.x + ((b.x - a.x) * s) / long, a.z + ((b.z - a.z) * s) / long];
          bare = border().some((spot) => Math.hypot(spot.x - x, spot.z - z) < 1.2) ? 0 : bare + 0.1;
          longest = Math.max(longest, bare);
        }
      });
      expect(longest, c.id).toBeLessThan(5);
    }
  });

  it("are low cushions of leaves with the blossoms on top, for a colour of their own to be laid over", () => {
    const clump = buildClump();
    ready(clump);
    expect(triangles(clump)).toBeLessThan(24);
    const { min, max } = bounds(corners(clump));
    expect(min.y).toBeLessThanOrEqual(0.001);
    expect(max.y).toBeGreaterThan(0.15);
    expect(max.y).toBeLessThan(0.35);
    // The blossoms are white and take the colour of their continent; the leaves under them stay green.
    const traits = clump.attributes.traits;
    const at = corners(clump);
    let [blossoms, leaves] = [0, 0];
    at.forEach((p, i) => {
      if (traits.getX(i) > 0.5) {
        blossoms++;
        expect(p.y).toBeGreaterThan(0.08);
      } else leaves++;
    });
    expect(blossoms).toBeGreaterThan(5);
    expect(leaves).toBeGreaterThan(5);
    // From the air it is the colour of the flowers that shows, not the leaves.
    const from = lookingDownOn(facesOf(clump));
    let [bloom, all] = [0, 0];
    for (let x = -0.5; x < 0.5; x += 0.04) {
      for (let z = -0.5; z < 0.5; z += 0.04) {
        const face = from(x, z);
        if (!face) continue;
        all++;
        if (face.is("#ffffff")) bloom++;
      }
    }
    expect(bloom / all).toBeGreaterThan(0.72);
  });
});

describe("the beds in the lawns of the World Garden", () => {
  it("are where the great landscapes of the world are: the sands of the Sahara, the forest of the Amazon and the red middle of Australia", () => {
    const beds = buildBeds();
    const bedAt = lookingDownOn(facesOf(beds));
    const atlas = (east: number, north: number) => ({ x: (east - 6) * 0.285, z: -61 - (north + 1) * 0.285 });
    for (const [east, north, colour] of [
      [2, 24, GARDEN.sand],
      [25, 22, GARDEN.sand],
      [-62, -4, GARDEN.forest],
      [132, -25, GARDEN.redEarth],
    ] as const) {
      const { x, z } = atlas(east, north);
      expect(bedAt(x, z)?.is(colour), `${east}, ${north}`).toBe(true);
    }
    expect(BEDS.map((bed) => bed.continent)).toEqual(["africa", "south-america", "australia"]);
    // A little way in from the flowers, a hair above the lawn, and painted in one of the three.
    const all = corners(beds);
    expect(paintedIn(beds, GARDEN.sand, GARDEN.forest, GARDEN.redEarth, GARDEN.river).length).toBe(all.length);
    for (const p of paintedIn(beds, GARDEN.sand, GARDEN.forest, GARDEN.redEarth)) {
      expect(p.y).toBeGreaterThan(SLAB_TOP + 0.003);
      expect(p.y).toBeLessThan(SLAB_TOP + 0.03);
      const outline = CONTINENTS.flatMap((c) => c.lands).find((land) => inside(land, p.x, p.z));
      expect(outline && edge(outline, p.x, p.z), `${p.x}, ${p.z}`).toBeGreaterThan(0.65);
    }
    for (const face of facesOf(beds)) expect(face.looks.y).toBeGreaterThan(0.99);
    expect(triangles(beds)).toBeLessThan(230);
  });

  it("have the two longest rivers of the world run through them to the sea, thin where they spring and wide at their mouths", () => {
    const beds = buildBeds();
    const bedAt = lookingDownOn(facesOf(beds));
    expect(RIVERS.map((river) => river.continent)).toEqual(["south-america", "africa"]);
    for (const { continent: id, way } of RIVERS) {
      const run = way.map(([east, north]) => inGarden(east, north));
      const { lands } = continent(id);
      const [spring, mouth] = [run[0], run[run.length - 1]];
      expect(inside(lands[0], spring.x, spring.z), id).toBe(true);
      // Out over the kerb, but not out into the water.
      expect(inside(lands[0], mouth.x, mouth.z), id).toBe(false);
      expect(edge(lands[0], mouth.x, mouth.z), id).toBeGreaterThan(KERB * 0.4);
      expect(edge(lands[0], mouth.x, mouth.z), id).toBeLessThan(KERB);
      for (const p of run.slice(1, -1)) {
        expect(inside(lands[0], p.x, p.z), id).toBe(true);
        expect(bedAt(p.x, p.z)?.is(GARDEN.river), `${id} ${p.x}, ${p.z}`).toBe(true);
        // Clear of the hedge animal, which has no wet feet.
        for (const hedge of HEDGE_ANIMALS) expect(Math.hypot(p.x - hedge.x, p.z - hedge.z), id).toBeGreaterThan(hedge.radius + 0.25);
      }
      const across = (p: { x: number; z: number }) => {
        let wide = 0;
        for (let a = 0; a < 16; a++) {
          const [dx, dz] = [Math.cos((a * Math.PI) / 16), Math.sin((a * Math.PI) / 16)];
          let [there, back] = [0, 0];
          while (there < 3 && bedAt(p.x + dx * there, p.z + dz * there)?.is(GARDEN.river)) there += 0.01;
          while (back < 3 && bedAt(p.x - dx * back, p.z - dz * back)?.is(GARDEN.river)) back += 0.01;
          wide = a ? Math.min(wide, there + back) : there + back;
        }
        return wide;
      };
      expect(across(run[1]), id).toBeGreaterThan(0.1);
      expect(across(run[run.length - 2]), id).toBeGreaterThan(across(run[1]) * 1.4);
      expect(across(run[run.length - 2]), id).toBeLessThan(0.7);
    }
    // No flower stands in the water.
    for (const spot of border()) expect(bedAt(spot.x, spot.z)?.is(GARDEN.river) ?? false, `${spot.x}, ${spot.z}`).toBe(false);
    for (const bed of [GARDEN.sand, GARDEN.forest, GARDEN.lawns.africa, GARDEN.lawns["south-america"]]) expect(apart(GARDEN.river, bed)).toBeGreaterThan(0.15);
  });
});

describe("the colours of the World Garden", () => {
  it("are those of a map: green land and white snow on a blue sea, with a pale edge between them", () => {
    for (const id of CONTINENT_IDS) {
      if (id !== "antarctica") expect(apart(GARDEN.lawns[id], GROUND.lagoonBed), id).toBeGreaterThan(0.15);
    }
    expect(apart(GARDEN.snow, GROUND.lagoonBed)).toBeGreaterThan(0.15);
    expect(apart(GARDEN.kerb, GROUND.lagoonBed)).toBeGreaterThan(0.15);
    for (const lawn of Object.values(GARDEN.lawns)) expect(apart(GARDEN.kerb, lawn)).toBeGreaterThan(0.08);
  });
});
