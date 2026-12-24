import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { LOG_TOP } from "@/game/world/props";
import { buildChime, singingLogBox } from "./chimeModels";

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

/** The furthest any corner is from the upright line through the middle. */
function reach(geometry: THREE.BufferGeometry): number {
  const positions = geometry.attributes.position;
  let furthest = 0;
  for (let i = 0; i < positions.count; i++) furthest = Math.max(furthest, Math.hypot(positions.getX(i), positions.getZ(i)));
  return furthest;
}

/** The highest corner of the part that takes the note's colour, and the highest corner of the rest. */
function tops(geometry: THREE.BufferGeometry): { coloured: number; plain: number } {
  const positions = geometry.attributes.position;
  const traits = geometry.attributes.traits;
  const result = { coloured: -Infinity, plain: -Infinity };
  for (let i = 0; i < positions.count; i++) {
    const key = traits.getX(i) > 0.5 ? "coloured" : "plain";
    result[key] = Math.max(result[key], positions.getY(i));
  }
  return result;
}

/** Every corner of a singing toy: where it is, how light it is painted, and whether it takes the colour of its note. */
function corners(geometry: THREE.BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const positions = flat.attributes.position;
  const paint = flat.attributes.color;
  const traits = flat.attributes.traits;
  return Array.from({ length: positions.count }, (_, i) => ({
    at: new THREE.Vector3().fromBufferAttribute(positions, i),
    shade: paint.getX(i) + paint.getY(i) + paint.getZ(i),
    coloured: traits.getX(i) > 0.5,
  }));
}

/** The flat top of a singing shell, which takes the colour of its note: its triangles, how high it lies, and the point at its hinge. */
function shellTop() {
  const all = corners(buildChime("shells"));
  const height = Math.max(...all.filter((corner) => corner.coloured).map((corner) => corner.at.y));
  const triangles: (typeof all)[] = [];
  for (let i = 0; i + 2 < all.length; i += 3) {
    const triangle = all.slice(i, i + 3);
    if (triangle.every((corner) => corner.coloured && corner.at.y > height - 1e-6)) triangles.push(triangle);
  }
  const face = triangles.flat();
  const hinge = face.reduce((back, corner) => (corner.at.z < back.at.z ? corner : back)).at;
  return { triangles, face, height, hinge };
}

describe("the singing stones, the little drums, the singing logs, the singing crystals, the singing shells, the singing barrels, the singing pipes, the singing sleepers, the singing floats, the singing toadstools, the singing cogs, the singing cushions, the singing lanterns and the singing propellers", () => {
  for (const word of ["stones", "drums", "logs", "crystals", "shells", "barrels", "pipes", "sleepers", "floats", "toadstools", "cogs", "cushions", "lanterns", "propellers"] as const) {
    it(`makes one of the singing ${word} about one unit across, with its top where it is drawn and its foot in the ground`, () => {
      const chime = buildChime(word);
      expect(reach(chime)).toBeGreaterThan(0.95);
      expect(reach(chime)).toBeLessThan(1.1);
      expect(bounds(chime).max.y).toBeLessThan(0.07);
      expect(bounds(chime).min.y).toBeLessThan(-0.2);
    });

    it(`paints the top of one of the singing ${word} white, so it shows the colour of its note`, () => {
      const { coloured, plain } = tops(buildChime(word));
      expect(coloured).toBeGreaterThan(0);
      // Nothing plain covers the coloured top, though a rim may stand round it.
      expect(coloured).toBeGreaterThan(plain - 0.04);
    });
  }

  it("makes a singing sleeper a squared beam, more than twice as long as it is wide, with an iron chair for a rail near each end", () => {
    const sleeper = buildChime("sleepers");
    const box = bounds(sleeper);
    expect(box.max.z - box.min.z).toBeGreaterThan((box.max.x - box.min.x) * 2);
    // The chairs are the only dark things standing over its painted top, one near each end.
    const { coloured } = tops(sleeper);
    const iron = corners(sleeper).filter((corner) => !corner.coloured && corner.at.y > coloured + 0.01);
    expect(iron.length).toBeGreaterThan(20);
    for (const corner of iron) expect(Math.abs(corner.at.z)).toBeGreaterThan(0.45);
    expect(iron.some((corner) => corner.at.z > 0) && iron.some((corner) => corner.at.z < 0)).toBe(true);
  });

  it("dots the cap of a singing toadstool with spots that stay white whatever its note, and leaves most of the cap to the colour of the note", () => {
    const all = corners(buildChime("toadstools"));
    const area = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2;
    let [cap, spots] = [0, 0];
    for (let i = 0; i + 2 < all.length; i += 3) {
      const [a, b, c] = all.slice(i, i + 3);
      if (Math.min(a.at.y, b.at.y, c.at.y) < 0.015) continue;
      if (a.coloured) cap += area(a.at, b.at, c.at);
      else if (Math.max(Math.hypot(a.at.x, a.at.z), Math.hypot(b.at.x, b.at.z)) < 0.85) {
        spots += area(a.at, b.at, c.at);
        expect(a.shade).toBeGreaterThan(2.4);
      }
    }
    expect(spots).toBeGreaterThan(cap * 0.1);
    expect(spots).toBeLessThan(cap * 0.3);
  });

  it("makes a singing cushion a round of plump velvet with a gold button in the middle, gold cord round its edge and a tassel at each of four sides", () => {
    const all = corners(buildChime("cushions"));
    const top = Math.max(...all.filter((c) => c.coloured).map((c) => c.at.y));
    // Plump: highest half way out, and drawn in at the button.
    const height = (from: number, to: number) => Math.max(...all.filter((c) => c.coloured && Math.hypot(c.at.x, c.at.z) >= from && Math.hypot(c.at.x, c.at.z) < to).map((c) => c.at.y));
    expect(height(0.35, 0.65)).toBeGreaterThan(top - 0.006);
    expect(height(0.88, 1)).toBeLessThan(top - 0.02);
    const gold = all.filter((c) => !c.coloured && c.shade > 0.6);
    expect(gold.some((c) => Math.hypot(c.at.x, c.at.z) < 0.12)).toBe(true);
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) expect(gold.some((c) => c.at.x * x + c.at.z * z > 1)).toBe(true);
  });

  it("rings the paper of a singing lantern lighter and darker by turns, round a cream star in the middle", () => {
    const all = corners(buildChime("lanterns"));
    const shades: number[] = [];
    for (let out = 0.82; out > 0.3; out -= 0.14) {
      const ring = all.filter((_, i) => {
        const three = all.slice(i - (i % 3), i - (i % 3) + 3);
        const far = three.map((corner) => Math.hypot(corner.at.x, corner.at.z));
        return three.every((corner) => corner.coloured) && Math.min(...far) < out - 0.02 && Math.max(...far) > out + 0.02;
      });
      expect(ring.length, `${out.toFixed(2)} from the middle`).toBeGreaterThan(30);
      expect(new Set(ring.map((corner) => corner.shade.toFixed(3))).size).toBe(1);
      shades.push(ring[0].shade);
    }
    expect(shades.length).toBe(4);
    for (let i = 1; i < shades.length; i++) expect(Math.abs(shades[i] - shades[i - 1])).toBeGreaterThan(0.3);
    const star = all.filter((corner) => !corner.coloured && corner.at.y > 0.04 && Math.hypot(corner.at.x, corner.at.z) < 0.3);
    expect(star.length).toBeGreaterThan(20);
  });

  it("makes a singing log a log lying along the ground, longer than it is wide", () => {
    const box = bounds(buildChime("logs"));
    expect(box.max.x - box.min.x).toBeGreaterThan((box.max.z - box.min.z) * 1.4);
    expect(box.max.z - box.min.z).toBeGreaterThan(0.7);
  });

  it("stands a singing log up out of the grass, its round bark bulging out below its flat top", () => {
    const log = buildChime("logs");
    // Its flat top is level with where it is drawn, which is LOG_TOP above the ground...
    expect(bounds(log).max.y).toBeGreaterThan(0);
    expect(bounds(log).max.y).toBeLessThan(0.02);
    expect(LOG_TOP).toBeGreaterThan(0.18);
    // ...and below the top, the bark bulges out past the top's edges, down to the grass.
    const positions = log.attributes.position;
    const traits = log.attributes.traits;
    let topEdge = 0;
    let shoulder = 0;
    for (let i = 0; i < positions.count; i++) {
      const y = positions.getY(i);
      const z = Math.abs(positions.getZ(i));
      if (traits.getX(i) > 0.5) topEdge = Math.max(topEdge, z);
      else if (y > -LOG_TOP && y < -0.05) shoulder = Math.max(shoulder, z);
    }
    expect(shoulder).toBeGreaterThan(topEdge + 0.08);
  });

  it("gives Milo a box to stand on as high as a singing log's top, and no bigger than the log", () => {
    const chime = { id: "log", x: 3, y: 1, z: -2, radius: 0.8, note: 0, yaw: 0.6, stretch: 1.1, top: LOG_TOP };
    const box = singingLogBox(chime);
    const log = bounds(buildChime("logs"));
    expect(box.top).toBeCloseTo(LOG_TOP, 3);
    expect(box.halfLength).toBeLessThanOrEqual(log.max.x * chime.radius * chime.stretch + 1e-6);
    expect(box.halfLength).toBeGreaterThan(log.max.x * chime.radius * chime.stretch * 0.9);
    expect(box.halfWidth).toBeLessThanOrEqual(log.max.z * chime.radius + 1e-6);
    expect(box.halfWidth).toBeGreaterThan(log.max.z * chime.radius * 0.6);
  });

  it("cuts a singing crystal like a jewel: a flat six-sided top with slanted sides, all in the colour of its note", () => {
    const crystal = buildChime("crystals");
    const positions = crystal.attributes.position;
    const traits = crystal.attributes.traits;
    const high: { x: number; z: number }[] = [];
    const low: { x: number; z: number }[] = [];
    let top = -Infinity;
    let foot = Infinity;
    for (let i = 0; i < positions.count; i++) {
      if (traits.getX(i) < 0.5) continue;
      top = Math.max(top, positions.getY(i));
      foot = Math.min(foot, positions.getY(i));
    }
    // The jewel stands a little proud of the rock that holds it.
    expect(top - foot).toBeGreaterThan(0.03);
    for (let i = 0; i < positions.count; i++) {
      if (traits.getX(i) < 0.5) continue;
      const corner = { x: positions.getX(i), z: positions.getZ(i) };
      if (positions.getY(i) > top - 0.01) high.push(corner);
      else if (positions.getY(i) < foot + 0.01) low.push(corner);
    }
    const furthest = (corners: { x: number; z: number }[]) => Math.max(...corners.map((c) => Math.hypot(c.x, c.z)));
    // Its top is smaller than its foot, so its sides slant...
    expect(furthest(high)).toBeLessThan(furthest(low) * 0.8);
    expect(furthest(high)).toBeGreaterThan(0.4);
    // ...and it has six corners, like a crystal.
    const bearings = new Set(
      low.filter((c) => Math.hypot(c.x, c.z) > furthest(low) - 0.01).map((c) => Math.round((Math.atan2(c.z, c.x) / Math.PI) * 180 + 360) % 360),
    );
    expect(bearings.size).toBe(6);
  });

  it("makes a singing crystal look like a crystal, not a stone", () => {
    const stone = buildChime("stones").attributes.color;
    const crystal = buildChime("crystals").attributes.color;
    let different = stone.count !== crystal.count;
    for (let i = 0; !different && i < stone.count; i++) different = Math.abs(stone.getX(i) - crystal.getX(i)) > 0.01;
    expect(different).toBe(true);
  });

  it("makes a singing shell look like a shell, not a stone", () => {
    const stone = buildChime("stones").attributes.color;
    const shell = buildChime("shells").attributes.color;
    let different = stone.count !== shell.count;
    for (let i = 0; !different && i < stone.count; i++) different = Math.abs(stone.getX(i) - shell.getX(i)) > 0.01;
    expect(different).toBe(true);
  });

  it("spreads a singing shell like a fan: a point at its hinge at the back, wide and wavy round the front", () => {
    const { face, hinge } = shellTop();
    // Its top comes to a point in the middle of the back, towards -z...
    expect(hinge.z).toBeLessThan(-0.6);
    expect(Math.abs(hinge.x)).toBeLessThan(1e-6);
    for (const { at } of face) if (at.z < hinge.z + 0.02) expect(at.distanceTo(hinge)).toBeLessThan(1e-6);
    // ...and spreads wide to both sides and to the front.
    expect(Math.max(...face.map(({ at }) => at.x))).toBeGreaterThan(0.75);
    expect(Math.min(...face.map(({ at }) => at.x))).toBeLessThan(-0.75);
    expect(Math.max(...face.map(({ at }) => at.z))).toBeGreaterThan(0.75);
    // Going round its edge from one side of the hinge to the other, it goes out and in seven times: the lobes of a scallop.
    const edge = new Map<string, THREE.Vector3>();
    for (const { at } of face) if (at.distanceTo(hinge) > 1e-6) edge.set(`${at.x.toFixed(4)} ${at.z.toFixed(4)}`, at);
    // How far round the middle a point is, counted from straight behind (0) all the way round (a whole turn).
    const around = (at: THREE.Vector3) => (Math.atan2(at.x, -at.z) + Math.PI * 2) % (Math.PI * 2);
    const round = [...edge.values()].sort((a, b) => around(a) - around(b));
    const out = round.map((at) => Math.hypot(at.x, at.z));
    let lobes = 0;
    for (let i = 1; i + 1 < out.length; i++) if (out[i] > out[i - 1] + 1e-6 && out[i] > out[i + 1] + 1e-6) lobes += 1;
    expect(lobes).toBe(7);
    // The dips between the lobes are plain to see, and shallow enough that the top stays a wide place to stand.
    expect(Math.max(...out) - Math.min(...out)).toBeGreaterThan(0.06);
    expect(Math.min(...out)).toBeGreaterThan(0.7);
  });

  it("stripes a singing shell in two shades of its note, each stripe running from the hinge out to one lobe", () => {
    const { triangles, hinge } = shellTop();
    expect(triangles.length).toBeGreaterThan(0);
    for (const triangle of triangles) {
      // Every part of the top starts at the hinge, and is one flat shade with crisp edges.
      expect(triangle.some(({ at }) => at.distanceTo(hinge) < 1e-6)).toBe(true);
      expect(triangle[1].shade).toBe(triangle[0].shade);
      expect(triangle[2].shade).toBe(triangle[0].shade);
    }
    expect(new Set(triangles.map((triangle) => triangle[0].shade.toFixed(3))).size).toBe(2);
    // Going round the fan, the shade changes six times: seven stripes, one to each lobe.
    const bearing = (triangle: (typeof triangles)[number]) => {
      const middle = triangle.reduce((sum, { at }) => sum.add(at), new THREE.Vector3()).divideScalar(3);
      return Math.atan2(middle.x, middle.z - hinge.z);
    };
    const round = [...triangles].sort((a, b) => bearing(a) - bearing(b));
    let changes = 0;
    for (let i = 1; i < round.length; i++) if (round[i][0].shade !== round[i - 1][0].shade) changes += 1;
    expect(changes).toBe(6);
    // Both shades are light: they take the note's colour, and the darker one must not turn it muddy.
    // (Paint is kept as light, not as a screen value: 0.6 is the grey #cccccc.)
    for (const triangle of triangles) expect(triangle[0].shade / 3).toBeGreaterThan(0.6);
  });

  it("lays a singing shell's top flat and level for Milo's feet, with a plain little hinge behind it", () => {
    const { triangles, height } = shellTop();
    // Each part of the top is drawn on its upper side.
    for (const [a, b, c] of triangles) {
      const facing = new THREE.Vector3().subVectors(b.at, a.at).cross(new THREE.Vector3().subVectors(c.at, a.at)).normalize();
      expect(facing.y).toBeGreaterThan(0.999);
    }
    expect(height).toBeGreaterThan(0.01);
    // What stands up out of the pale shell without taking the note's colour is its hinge, at the back.
    const knob = corners(buildChime("shells")).filter((corner) => !corner.coloured && corner.at.y > 0.01);
    expect(knob.length).toBeGreaterThan(0);
    for (const { at } of knob) expect(at.z).toBeLessThan(-0.55);
  });

  it("makes a little drum look like a drum, not a stone", () => {
    const stone = buildChime("stones").attributes.color;
    const drum = buildChime("drums").attributes.color;
    let different = stone.count !== drum.count;
    for (let i = 0; !different && i < stone.count; i++) different = Math.abs(stone.getX(i) - drum.getX(i)) > 0.01;
    expect(different).toBe(true);
  });

  it("makes a singing barrel look like a barrel, not a stone", () => {
    const stone = buildChime("stones").attributes.color;
    const barrel = buildChime("barrels").attributes.color;
    let different = stone.count !== barrel.count;
    for (let i = 0; !different && i < stone.count; i++) different = Math.abs(stone.getX(i) - barrel.getX(i)) > 0.01;
    expect(different).toBe(true);
  });

  it("sinks a singing barrel to its lid in the sand: a rolled steel rim all round a flat lid in the colour of its note", () => {
    const all = corners(buildChime("barrels"));
    const coloured = all.filter((corner) => corner.coloured);
    const lid = Math.max(...coloured.map((corner) => corner.at.y));
    // The lid is wide enough to stand on, and flat: all of it within a finger's width of level.
    expect(Math.max(...coloured.map((corner) => Math.hypot(corner.at.x, corner.at.z)))).toBeGreaterThan(0.8);
    expect(lid - Math.min(...coloured.map((corner) => corner.at.y))).toBeLessThan(0.03);
    // The rim stands a little proud of it, all the way round its edge, in plain bright steel.
    const rim = all.filter((corner) => !corner.coloured && corner.at.y > lid + 0.005 && Math.hypot(corner.at.x, corner.at.z) > 0.8);
    expect(rim.length).toBeGreaterThan(0);
    const bearings = new Set(rim.map((corner) => (Math.round((Math.atan2(corner.at.z, corner.at.x) / Math.PI) * 6) + 12) % 12));
    expect(bearings.size).toBe(12);
    for (const corner of rim) expect(corner.shade / 3).toBeGreaterThan(0.5);
    // The barrel under it is darker than its rim, and goes down into the sand.
    const side = all.filter((corner) => corner.at.y < -0.05);
    expect(side.length).toBeGreaterThan(0);
    for (const corner of side) expect(corner.shade / 3).toBeLessThan(0.45);
  });

  it("presses two rings into a singing barrel's lid, a shade deeper than the rest of it, as a steel barrel has", () => {
    const coloured = corners(buildChime("barrels")).filter((corner) => corner.coloured);
    const plain = coloured.filter((corner) => corner.shade > 2.95);
    const deeper = coloured.filter((corner) => corner.shade <= 2.95);
    expect(plain.length).toBeGreaterThan(0);
    expect(deeper.length).toBeGreaterThan(0);
    // Both shades are light: they take the note's colour, and the deeper one must not turn it muddy.
    for (const corner of coloured) expect(corner.shade / 3).toBeGreaterThan(0.6);
    // Two rings, one inside the other, with the lid showing between them and in the middle.
    const edges = [...new Set(deeper.map((corner) => Math.hypot(corner.at.x, corner.at.z).toFixed(2)))].map(Number).sort((a, b) => a - b);
    expect(edges).toHaveLength(4);
    expect(edges[0]).toBeGreaterThan(0.15);
    expect(edges[2] - edges[1]).toBeGreaterThan(0.1);
    expect(edges[1] - edges[0]).toBeLessThan(0.12);
    expect(edges[3] - edges[2]).toBeLessThan(0.12);
    // They lie on the lid, not under it, and no higher than a pebble.
    const top = Math.max(...plain.map((corner) => corner.at.y));
    for (const corner of deeper) {
      expect(corner.at.y).toBeGreaterThan(top);
      expect(corner.at.y).toBeLessThan(top + 0.012);
    }
  });

  it("gives a singing barrel a dark bung in its lid, off to one side, too low to trip on", () => {
    const all = corners(buildChime("barrels"));
    const lid = Math.max(...all.filter((corner) => corner.coloured).map((corner) => corner.at.y));
    const bung = all.filter((corner) => !corner.coloured && corner.at.y > lid + 0.005 && Math.hypot(corner.at.x, corner.at.z) < 0.8);
    expect(bung.length).toBeGreaterThan(0);
    const box = new THREE.Box3().setFromPoints(bung.map((corner) => corner.at));
    const middle = box.getCenter(new THREE.Vector3());
    expect(Math.hypot(middle.x, middle.z)).toBeGreaterThan(0.3);
    expect(box.max.x - box.min.x).toBeLessThan(0.3);
    expect(box.max.z - box.min.z).toBeLessThan(0.3);
    expect(box.max.y - lid).toBeLessThan(0.04);
    for (const corner of bung) expect(corner.shade / 3).toBeLessThan(0.45);
  });

  it("sets a singing barrel's bung between its two rings, touching neither, so both show whole", () => {
    const all = corners(buildChime("barrels"));
    const lid = Math.max(...all.filter((corner) => corner.coloured).map((corner) => corner.at.y));
    const rings = all.filter((corner) => corner.coloured && corner.shade <= 2.95);
    const edges = [...new Set(rings.map((corner) => Math.hypot(corner.at.x, corner.at.z).toFixed(2)))].map(Number).sort((a, b) => a - b);
    const bung = all.filter((corner) => !corner.coloured && corner.at.y > lid + 0.005 && Math.hypot(corner.at.x, corner.at.z) < 0.8);
    expect(bung.length).toBeGreaterThan(0);
    for (const corner of bung) {
      const from = Math.hypot(corner.at.x, corner.at.z);
      expect(from).toBeGreaterThan(edges[1]);
      expect(from).toBeLessThan(edges[2]);
    }
  });

  it("makes a singing pipe look like a pipe, not a stone or a barrel", () => {
    const pipe = buildChime("pipes").attributes.color;
    for (const other of ["stones", "barrels"] as const) {
      const colours = buildChime(other).attributes.color;
      let different = colours.count !== pipe.count;
      for (let i = 0; !different && i < colours.count; i++) different = Math.abs(colours.getX(i) - pipe.getX(i)) > 0.01;
      expect(different, other).toBe(true);
    }
  });

  it("sinks each pipe top level with the ground and leaves its top white", () => {
    const all = corners(buildChime("pipes"));
    const lid = all.filter((corner) => corner.coloured);
    const top = Math.max(...lid.map((corner) => corner.at.y));
    // The lid in the pipe lies level with the grass, flat and wide enough to stand on,
    // and all of it is white, so that the colour of its note shows true.
    expect(top).toBeGreaterThan(0);
    expect(top).toBeLessThan(0.02);
    expect(top - Math.min(...lid.map((corner) => corner.at.y))).toBeLessThan(0.03);
    const lidReach = Math.max(...lid.map((corner) => Math.hypot(corner.at.x, corner.at.z)));
    expect(lidReach).toBeGreaterThan(0.7);
    for (const corner of lid) expect(corner.shade).toBeCloseTo(3, 3);
    // The pipe's wall stands round it all the way: a thick ring of concrete, just proud of the grass...
    const wall = all.filter((corner) => !corner.coloured && corner.at.y > top + 0.01);
    const bearings = new Set(wall.map((corner) => (Math.round((Math.atan2(corner.at.z, corner.at.x) / Math.PI) * 6) + 12) % 12));
    expect(bearings.size).toBe(12);
    const rim = Math.max(...wall.map((corner) => corner.at.y));
    expect(rim).toBeLessThan(0.06);
    const ring = wall.filter((corner) => corner.at.y > rim - 1e-6).map((corner) => Math.hypot(corner.at.x, corner.at.z));
    expect(Math.max(...ring) - Math.min(...ring)).toBeGreaterThan(0.15);
    expect(Math.min(...ring)).toBeGreaterThanOrEqual(lidReach - 1e-6);
    // ...in a pale grey that is plainly not the white lid inside it...
    for (const corner of wall) expect(corner.shade / 3).toBeLessThan(0.85);
    // ...and it goes down into the ground.
    expect(Math.min(...all.filter((corner) => !corner.coloured).map((corner) => corner.at.y))).toBeLessThan(-0.2);
  });

  it("sets a singing pipe's lid in a dark joint all round, inside its wall, so it looks set down into the pipe", () => {
    const all = corners(buildChime("pipes"));
    const lid = all.filter((corner) => corner.coloured);
    const top = Math.max(...lid.map((corner) => corner.at.y));
    const lidReach = Math.max(...lid.map((corner) => Math.hypot(corner.at.x, corner.at.z)));
    const wall = all.filter((corner) => !corner.coloured && corner.at.y > top + 0.01);
    const inside = Math.min(...wall.map((corner) => Math.hypot(corner.at.x, corner.at.z)));
    // The joint is far darker than the concrete round it (paint is kept as light: 0.15 is the grey #6b6b6b).
    const joint = all.filter((corner) => !corner.coloured && corner.shade / 3 < 0.15 && corner.at.y <= top && corner.at.y > top - 0.02);
    expect(joint.length).toBeGreaterThan(0);
    for (const corner of joint) {
      const from = Math.hypot(corner.at.x, corner.at.z);
      expect(from).toBeGreaterThanOrEqual(lidReach - 1e-6);
      expect(from).toBeLessThanOrEqual(inside + 1e-6);
    }
    const bearings = new Set(joint.map((corner) => (Math.round((Math.atan2(corner.at.z, corner.at.x) / Math.PI) * 6) + 12) % 12));
    expect(bearings.size).toBe(12);
  });

  it("turns the rings pressed into a singing barrel's lid up to the sky, so they show from above", () => {
    const all = corners(buildChime("barrels"));
    let seen = 0;
    for (let i = 0; i + 2 < all.length; i += 3) {
      const [a, b, c] = all.slice(i, i + 3);
      if (![a, b, c].every((corner) => corner.coloured && corner.shade <= 2.95)) continue;
      const facing = new THREE.Vector3().subVectors(b.at, a.at).cross(new THREE.Vector3().subVectors(c.at, a.at));
      if (facing.lengthSq() < 1e-12) continue;
      expect(facing.normalize().y).toBeGreaterThan(0.99);
      seen++;
    }
    expect(seen).toBeGreaterThan(0);
  });
});
