import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  FLOAT_KINDS,
  FLOAT_THING_KINDS,
  FLOAT_THINGS,
  MORE_KINDS,
  MOST_ON_TRAY,
  PAIR_NUMBERS,
  RACE_LANES,
  RACE_PLACES,
  ROSETTE_X,
  racerX,
  stageShape,
} from "@/game/logic/minigames";
import { GAME_REEF, GAME_TOYS } from "../lib/palette";
import { ROW_HEIGHT, TILE_HEIGHT, itemGeometry, restPose, sparkleColor, targetGeometry, type RestPose } from "./pieces";
import { FLOAT_PLACE, HEAP_TRAY, PEARL_TRAY, RACE_FISH, heapSpot, pearlSpots } from "./reefPieces";

const F = GAME_REEF.floating;
const T = GAME_REEF.twos;
const O = GAME_REEF.ordinals;
const C = GAME_REEF.comparing;
const INK = GAME_TOYS.numeral;

const triangles = (geometry: THREE.BufferGeometry) =>
  (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

const sameColor = (paint: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number, color: THREE.Color) =>
  Math.abs(paint.getX(i) - color.r) < 1e-4 && Math.abs(paint.getY(i) - color.g) < 1e-4 && Math.abs(paint.getZ(i) - color.b) < 1e-4;

/** The corners of a piece, three for every triangle, that are painted in one of these colours (`keep`), or in none of them. */
function pick(piece: THREE.BufferGeometry, colors: string[], keep: boolean): THREE.Vector3[] {
  const geometry = piece.index ? piece.toNonIndexed() : piece;
  const wanted = colors.map((color) => new THREE.Color(color));
  const paint = geometry.attributes.color;
  const positions = geometry.attributes.position;
  const found: THREE.Vector3[] = [];
  for (let i = 0; i < paint.count; i++) {
    if (wanted.some((color) => sameColor(paint, i, color)) === keep) found.push(new THREE.Vector3().fromBufferAttribute(positions, i));
  }
  return found;
}
const painted = (piece: THREE.BufferGeometry, ...colors: string[]) => pick(piece, colors, true);
const unpainted = (piece: THREE.BufferGeometry, ...colors: string[]) => pick(piece, colors, false);
const corners = (piece: THREE.BufferGeometry) => unpainted(piece);

const xs = (points: THREE.Vector3[]) => points.map((point) => point.x);
const ys = (points: THREE.Vector3[]) => points.map((point) => point.y);
const zs = (points: THREE.Vector3[]) => points.map((point) => point.z);
const least = (values: number[]) => values.reduce((a, b) => Math.min(a, b), Infinity);
const most = (values: number[]) => values.reduce((a, b) => Math.max(a, b), -Infinity);
const spread = (values: number[]) => most(values) - least(values);
const middle = (values: number[]) => (least(values) + most(values)) / 2;
/** Where the corners lie, rounded, as one line of text: two pieces with the same line have the same shape. */
const signature = (points: THREE.Vector3[]) => points.map((point) => `${point.x.toFixed(3)},${point.y.toFixed(3)},${point.z.toFixed(3)}`).join(" ");
/** How far from its middle a piece reaches over the mat. */
const reach = (points: THREE.Vector3[]) => most(points.map((point) => Math.hypot(point.x, point.z)));
/** The corners that lie within `radius` of a spot on the mat. */
const near = (points: THREE.Vector3[], spot: { x: number; z: number }, radius: number) =>
  points.filter((point) => Math.hypot(point.x - spot.x, point.z - spot.z) < radius);
/** Where the corners of a piece end up once it has settled with this pose. */
const posed = (points: THREE.Vector3[], pose: RestPose) =>
  points.map((point) => point.clone().multiplyScalar(pose.scale).add(new THREE.Vector3(pose.x, pose.y, pose.z)));

// ---------------------------------------------------------------------------
// Otis: float or sink
// ---------------------------------------------------------------------------

const place = (kind: string) => targetGeometry("floating", { kind });
const thing = (name: string) => itemGeometry("floating", { kind: FLOAT_THINGS[name as keyof typeof FLOAT_THINGS] ?? "floats", shows: [name] });

describe("Otis's two places", () => {
  it("fills the place where things float with water to the brim", () => {
    const surface = painted(place("floats"), F.waterTop);
    expect(most(ys(surface))).toBeCloseTo(FLOAT_PLACE.water, 2);
    expect(least(ys(surface))).toBeGreaterThan(FLOAT_PLACE.water - 0.02);
    expect(spread(xs(surface))).toBeGreaterThan(FLOAT_PLACE.radius * 1.7);
    expect(spread(zs(surface))).toBeGreaterThan(FLOAT_PLACE.radius * 1.7);
    expect(painted(place("floats"), F.sand)).toHaveLength(0);
  });

  it("leaves the place where things sink open, all the way down to the sand", () => {
    const sinks = place("sinks");
    const sand = painted(sinks, F.sand);
    expect(most(ys(sand))).toBeCloseTo(FLOAT_PLACE.sand, 2);
    expect(spread(xs(sand))).toBeGreaterThan(FLOAT_PLACE.radius * 1.7);
    // The sand is far below the top of the water: "down it goes".
    expect(FLOAT_PLACE.sand).toBeLessThan(FLOAT_PLACE.water - 0.25);
    // Nothing stands in front of the middle of the place: a child sees the sand, and what lies on it.
    for (const corner of corners(sinks).filter((each) => each.z > -0.2)) expect(corner.y).toBeLessThan(FLOAT_PLACE.sand + 0.09);
  });

  it("shows behind the sand how high the water is: as high as where things float", () => {
    const sinks = place("sinks");
    const top = painted(sinks, F.waterTop);
    expect(top.length).toBeGreaterThan(6);
    expect(most(ys(top))).toBeCloseTo(FLOAT_PLACE.water, 2);
    for (const corner of top) expect(corner.z).toBeLessThan(-0.25);
    // The wall of water goes round the back half of the place.
    expect(spread(xs(painted(sinks, F.water)))).toBeGreaterThan(FLOAT_PLACE.radius * 1.5);
  });

  it("makes both places the same size, on the same tray", () => {
    const [floats, sinks] = [bounds(place("floats")), bounds(place("sinks"))];
    expect(floats.max.x - floats.min.x).toBeCloseTo(sinks.max.x - sinks.min.x, 2);
    expect(signature(painted(place("floats"), F.tray))).toBe(signature(painted(place("sinks"), F.tray)));
    expect(floats.max.x).toBeGreaterThan(FLOAT_PLACE.radius);
  });

  it("sparkles blue where things float and yellow where they sink", () => {
    expect(sparkleColor("floating", "floats")).toBe(F.water);
    expect(sparkleColor("floating", "sinks")).toBe(F.sand);
  });
});

describe("Otis's eight things", () => {
  it("gives every thing a shape of its own", () => {
    const shapes = FLOAT_THING_KINDS.map((name) => signature(corners(thing(name))));
    expect(new Set(shapes).size).toBe(8);
    // A thing that is not known is drawn as the first one, not as nothing.
    expect(signature(corners(thing("spoon")))).toBe(shapes[0]);
  });

  it("makes them all about as big as one another, so size does not give the answer away", () => {
    for (const name of FLOAT_THING_KINDS) {
      const box = bounds(thing(name));
      const across = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
      expect(across, name).toBeGreaterThan(0.6);
      expect(across, name).toBeLessThan(0.95);
      expect(triangles(thing(name)), name).toBeLessThan(2600);
    }
  });

  it("paints none of them in the blue of the water or the yellow of the sand they are put on", () => {
    for (const name of FLOAT_THING_KINDS) {
      expect(painted(thing(name), F.water, F.waterTop, F.waterDeep, F.sand, F.sandMark), name).toHaveLength(0);
    }
  });

  it.each([1, 2, 3, 4])("rests %i things side by side on a place: up on the water, or down on the sand", (sharing) => {
    const biggest = most(FLOAT_THING_KINDS.map((name) => reach(corners(thing(name)))));
    const widest = most(FLOAT_THING_KINDS.map((name) => bounds(thing(name)).max.x - bounds(thing(name)).min.x));
    for (const kind of FLOAT_KINDS) {
      const poses = Array.from({ length: sharing }, (_, slot) => restPose("floating", { kind }, slot, sharing));
      for (const pose of poses) {
        expect(pose.y).toBeGreaterThanOrEqual(kind === "floats" ? FLOAT_PLACE.water : FLOAT_PLACE.sand);
        expect(pose.y).toBeLessThan((kind === "floats" ? FLOAT_PLACE.water : FLOAT_PLACE.sand) + 0.03);
        // Inside the place, whichever thing it is.
        expect(Math.hypot(pose.x, pose.z) + pose.scale * biggest).toBeLessThan(FLOAT_PLACE.radius);
        // Big enough to still tell what it is.
        expect(pose.scale).toBeGreaterThanOrEqual(0.45);
      }
      for (let a = 0; a < sharing; a++) {
        for (let b = a + 1; b < sharing; b++) {
          const apart = Math.max(Math.abs(poses[a].x - poses[b].x), Math.abs(poses[a].z - poses[b].z));
          expect(apart).toBeGreaterThan(widest * poses[a].scale);
        }
      }
    }
  });

  it("keeps what sank clear of the wall of water behind it", () => {
    const wall = least(zs(painted(place("sinks"), F.water).filter((corner) => Math.abs(corner.x) < 0.45))) ;
    const inner = most(zs(painted(place("sinks"), F.water).filter((corner) => Math.abs(corner.x) < 0.45)));
    expect(inner).toBeLessThan(-0.3);
    expect(wall).toBeLessThan(inner);
    const biggest = most(FLOAT_THING_KINDS.map((name) => most(zs(corners(thing(name)))) - least(zs(corners(thing(name))))));
    for (let slot = 0; slot < 4; slot++) {
      const pose = restPose("floating", { kind: "sinks" }, slot, 4);
      expect(pose.z - (biggest / 2) * pose.scale).toBeGreaterThan(inner);
    }
  });
});

// ---------------------------------------------------------------------------
// Opal: counting in twos
// ---------------------------------------------------------------------------

const pearlTray = (pairs: number) => itemGeometry("twos", { kind: String(pairs * 2), shows: [String(pairs)] });
const pairTile = (kind: string) => targetGeometry("twos", { kind });

describe("Opal's trays of pearls", () => {
  it("lays two pearls in a pod for every pair, one behind the other, and the pairs side by side from the left", () => {
    for (let pairs = 1; pairs <= PEARL_TRAY.pods; pairs++) {
      const pearls = painted(pearlTray(pairs), T.pearl);
      const each = painted(pearlTray(1), T.pearl).length / 2;
      expect(pearls.length, `${pairs} pairs`).toBe(each * pairs * 2);
      for (let pair = 0; pair < pairs; pair++) {
        const [far, close] = pearlSpots(pair);
        // The two of a pair are in one column: that is what makes them a pair to the eye.
        expect(far.x).toBeCloseTo(close.x, 6);
        expect(far.z).toBeLessThan(close.z);
        expect(close.z - far.z).toBeLessThan(PEARL_TRAY.pitch);
        expect(near(pearls, far, PEARL_TRAY.pearl * 1.05).length, `pair ${pair}`).toBe(each);
        expect(near(pearls, close, PEARL_TRAY.pearl * 1.05).length, `pair ${pair}`).toBe(each);
        if (pair > 0) expect(far.x - pearlSpots(pair - 1)[0].x).toBeCloseTo(PEARL_TRAY.pitch, 6);
      }
      // Pairs stand further from each other than the two pearls of a pair do.
      expect(PEARL_TRAY.pitch - PEARL_TRAY.pearl * 2).toBeGreaterThan(0.05);
    }
  });

  it("makes every tray alike but for its pearls, with five pods whether they are full or empty", () => {
    const plain = (pairs: number) => signature(unpainted(pearlTray(pairs), T.pearl, T.pearlShine));
    for (let pairs = 2; pairs <= PEARL_TRAY.pods; pairs++) expect(plain(pairs), `${pairs} pairs`).toBe(plain(1));
    const pods = painted(pearlTray(1), T.pod);
    for (let pair = 0; pair < PEARL_TRAY.pods; pair++) {
      const spot = { x: pearlSpots(pair)[0].x, z: 0 };
      expect(near(pods, spot, PEARL_TRAY.pitch / 2).length, `pod ${pair}`).toBeGreaterThan(8);
    }
    const box = bounds(pearlTray(5));
    expect(box.max.x - box.min.x).toBeCloseTo(PEARL_TRAY.width, 1);
    expect(box.max.z - box.min.z).toBeCloseTo(PEARL_TRAY.depth, 1);
    expect(triangles(pearlTray(5))).toBeLessThan(2600);
  });

  it("writes 2, 4, 6, 8 and 10 across the far half of tiles that are alike but for the number", () => {
    const plain = (kind: string) => signature(unpainted(pairTile(kind), INK));
    const written = PAIR_NUMBERS.map((kind) => signature(painted(pairTile(kind), INK)));
    expect(new Set(written).size).toBe(PAIR_NUMBERS.length);
    for (const kind of PAIR_NUMBERS) {
      expect(plain(kind), kind).toBe(plain("2"));
      const ink = painted(pairTile(kind), INK);
      expect(most(zs(ink)), kind).toBeLessThan(-0.08);
      expect(Math.abs(middle(xs(ink))), kind).toBeLessThan(0.03);
      expect(spread(zs(ink)), kind).toBeGreaterThan(0.4);
      for (const corner of ink) expect(corner.y).toBeGreaterThan(TILE_HEIGHT);
    }
  });

  it("rests a tray in front of its number, small enough to lie on the tile without hiding the number", () => {
    const pose = restPose("twos", { kind: "6" }, 0, 1);
    const tray = posed(corners(pearlTray(3)), pose);
    const tile = bounds(pairTile("6"));
    expect(least(xs(tray))).toBeGreaterThan(tile.min.x + 0.1);
    expect(most(xs(tray))).toBeLessThan(tile.max.x - 0.1);
    expect(most(zs(tray))).toBeLessThan(tile.max.z - 0.08);
    expect(least(zs(tray))).toBeGreaterThan(most(zs(painted(pairTile("10"), INK))) + 0.02);
    expect(least(ys(tray))).toBeGreaterThan(TILE_HEIGHT);
    // Still big enough for the pairs to be counted.
    expect(pose.scale).toBeGreaterThanOrEqual(0.6);
  });

  it("sparkles in the colour of the tiles", () => {
    expect(sparkleColor("twos", "4")).toBe(T.tile);
    expect(sparkleColor("twos", "10")).toBe(T.tile);
  });
});

// ---------------------------------------------------------------------------
// Della: first, second, third
// ---------------------------------------------------------------------------

const raceCard = (place: string, racers: number) => targetGeometry("ordinals", { kind: place, shows: [String(racers)] });
const rosette = (place: string) => itemGeometry("ordinals", { kind: place });

describe("Della's race cards", () => {
  it("lines the fish up in single file behind the flag, with the fish in the card's place painted orange", () => {
    const one = painted(raceCard("1", 3), O.racer).length;
    expect(one).toBeGreaterThan(20);
    for (let racers = 3; racers <= RACE_LANES; racers++) {
      for (const place of RACE_PLACES.slice(0, racers)) {
        const card = raceCard(place, racers);
        const orange = painted(card, O.racer);
        const others = painted(card, O.fish);
        expect(orange.length, `${place} of ${racers}`).toBe(one);
        expect(others.length, `${place} of ${racers}`).toBe(one * (racers - 1));
        expect(Math.abs(middle(xs(orange)) - racerX(Number(place))), `${place} of ${racers}`).toBeLessThan(0.03);
        for (let lane = 1; lane <= racers; lane++) {
          const spot = { x: racerX(lane), z: 0 };
          const here = near(lane === Number(place) ? orange : others, spot, RACE_FISH.length * 0.62);
          expect(here.length, `${place} of ${racers}, fish ${lane}`).toBe(one);
        }
        // In single file: every fish is on the middle line of the card.
        expect(Math.abs(middle(zs([...orange, ...others])))).toBeLessThan(0.02);
      }
    }
  });

  it("leaves room between one fish and the next, so they can be counted", () => {
    expect(racerX(2) - racerX(1) - RACE_FISH.length).toBeGreaterThan(0.03);
    const orange = painted(raceCard("2", 4), O.racer);
    expect(spread(xs(orange))).toBeCloseTo(RACE_FISH.length, 1);
  });

  it("points every fish at the flag: its eye is at the front, which is the left", () => {
    const card = raceCard("3", 5);
    const eyes = painted(card, O.eye);
    for (let lane = 1; lane <= 5; lane++) {
      const eye = near(eyes, { x: racerX(lane) - RACE_FISH.length * 0.25, z: 0 }, RACE_FISH.length * 0.25);
      expect(eye.length, `fish ${lane}`).toBeGreaterThan(3);
      expect(near(eyes, { x: racerX(lane) + RACE_FISH.length * 0.25, z: 0 }, RACE_FISH.length * 0.24)).toHaveLength(0);
    }
  });

  it("stands the finish flag at the left end, ahead of the first fish, where counting starts", () => {
    const flag = painted(raceCard("1", 3), O.flagLight, O.flagDark, O.pole);
    expect(flag.length).toBeGreaterThan(20);
    expect(most(xs(flag))).toBeLessThan(racerX(1) - RACE_FISH.length / 2);
    expect(least(xs(flag))).toBeGreaterThan(-stageShape("ordinals").targetWidth / 2);
    // Light and dark squares, like the flag at the end of a race.
    expect(painted(raceCard("1", 3), O.flagLight).length).toBeGreaterThan(4);
    expect(painted(raceCard("1", 3), O.flagDark).length).toBeGreaterThan(4);
  });

  it("keeps an open place for the rosette at the right end, clear of the last fish", () => {
    const card = raceCard("5", 5);
    const ring = painted(card, GAME_TOYS.gap);
    expect(ring.length).toBeGreaterThan(20);
    expect(middle(xs(ring))).toBeCloseTo(ROSETTE_X, 2);
    expect(least(xs(ring))).toBeGreaterThan(racerX(RACE_LANES) + RACE_FISH.length / 2);
    expect(most(xs(ring))).toBeLessThan(stageShape("ordinals").targetWidth / 2);
  });

  it("makes the cards of one race alike but for which fish is orange", () => {
    const shape = (place: string) => signature(corners(raceCard(place, 4)));
    for (const place of ["2", "3", "4"]) expect(shape(place)).toBe(shape("1"));
    expect(triangles(raceCard("5", 5))).toBeLessThan(2600);
    const board = bounds(raceCard("5", 5));
    expect(board.max.z - board.min.z).toBeLessThan(stageShape("ordinals").targetDepth + 0.02);
  });
});

describe("Della's rosettes", () => {
  it("writes its place on every rosette, and makes them alike but for the number", () => {
    const written = RACE_PLACES.map((place) => signature(painted(rosette(place), INK)));
    expect(new Set(written).size).toBe(RACE_PLACES.length);
    for (const place of RACE_PLACES) {
      expect(signature(unpainted(rosette(place), INK)), place).toBe(signature(unpainted(rosette("1"), INK)));
      const ink = painted(rosette(place), INK);
      expect(Math.abs(middle(xs(ink))), place).toBeLessThan(0.05);
      expect(spread(zs(ink)), place).toBeGreaterThan(0.28);
    }
    expect(painted(rosette("1"), O.rosette).length).toBeGreaterThan(20);
    expect(painted(rosette("1"), O.ribbon).length).toBeGreaterThan(5);
  });

  it("lets a rosette settle in the open place at the end of its card", () => {
    const target = { kind: "3", shows: ["5"] };
    const pose = restPose("ordinals", target, 0, 1);
    expect(pose.x).toBeCloseTo(ROSETTE_X, 6);
    expect(pose.y).toBeGreaterThan(ROW_HEIGHT);
    const lying = posed(corners(rosette("3")), pose);
    const card = bounds(raceCard("3", 5));
    expect(most(xs(lying))).toBeLessThan(card.max.x + 0.02);
    expect(least(xs(lying))).toBeGreaterThan(racerX(RACE_LANES) + RACE_FISH.length / 2);
    expect(most(zs(lying))).toBeLessThan(card.max.z + 0.04);
    expect(least(zs(lying))).toBeGreaterThan(card.min.z - 0.04);
  });

  it("sparkles in the colour of the rosettes", () => {
    expect(sparkleColor("ordinals", "2")).toBe(O.rosette);
  });
});

// ---------------------------------------------------------------------------
// Polly: which has more
// ---------------------------------------------------------------------------

const heapTray = (starfish: number, shells: number) =>
  itemGeometry("comparing", { kind: starfish === shells ? "same" : starfish > shells ? "starfish" : "shells", shows: [String(starfish), String(shells)] });
const sign = (kind: string) => targetGeometry("comparing", { kind });

describe("Polly's trays", () => {
  it("lays as many starfish on the left and as many shells on the right as the tray says", () => {
    const star = painted(heapTray(1, 1), C.starfish).length;
    const shell = painted(heapTray(1, 1), C.shell).length;
    expect(star).toBeGreaterThan(10);
    expect(shell).toBeGreaterThan(10);
    for (let starfish = 1; starfish <= MOST_ON_TRAY; starfish++) {
      for (let shells = 1; shells <= MOST_ON_TRAY; shells++) {
        const tray = heapTray(starfish, shells);
        const stars = painted(tray, C.starfish);
        const scallops = painted(tray, C.shell);
        expect(stars.length, `${starfish} and ${shells}`).toBe(star * starfish);
        expect(scallops.length, `${starfish} and ${shells}`).toBe(shell * shells);
        expect(most(xs(stars))).toBeLessThan(-0.02);
        expect(least(xs(scallops))).toBeGreaterThan(0.02);
        for (let i = 0; i < starfish; i++) expect(near(stars, heapSpot(i, -1), HEAP_TRAY.thing * 1.1).length).toBe(star);
        for (let i = 0; i < shells; i++) expect(near(scallops, heapSpot(i, 1), HEAP_TRAY.thing * 1.1).length).toBe(shell);
      }
    }
  });

  it("lines both heaps up the same way, so that they can be matched one to one", () => {
    const shift = heapSpot(0, 1).x - heapSpot(0, -1).x;
    for (let i = 0; i < MOST_ON_TRAY; i++) {
      expect(heapSpot(i, 1).x - heapSpot(i, -1).x).toBeCloseTo(shift, 6);
      expect(heapSpot(i, 1).z).toBeCloseTo(heapSpot(i, -1).z, 6);
      // No two things of a heap touch.
      for (let j = 0; j < i; j++) {
        expect(Math.hypot(heapSpot(i, 1).x - heapSpot(j, 1).x, heapSpot(i, 1).z - heapSpot(j, 1).z)).toBeGreaterThan(HEAP_TRAY.thing * 2);
      }
    }
    // The far row fills first, from the left, the way a line of writing does.
    expect(heapSpot(1, -1).x).toBeGreaterThan(heapSpot(0, -1).x);
    expect(heapSpot(1, -1).z).toBeCloseTo(heapSpot(0, -1).z, 6);
    expect(heapSpot(MOST_ON_TRAY - 1, -1).z).toBeGreaterThan(heapSpot(0, -1).z);
  });

  it("makes every tray alike but for its heaps", () => {
    const plain = (starfish: number, shells: number) => signature(unpainted(heapTray(starfish, shells), C.starfish, C.starfishDot, C.shell, C.shellRib));
    expect(plain(6, 5)).toBe(plain(1, 1));
    expect(plain(2, 4)).toBe(plain(1, 1));
    const box = bounds(heapTray(6, 6));
    expect(box.max.x - box.min.x).toBeCloseTo(HEAP_TRAY.width, 1);
    expect(box.max.z - box.min.z).toBeCloseTo(HEAP_TRAY.depth, 1);
    expect(triangles(heapTray(6, 6))).toBeLessThan(2600);
  });
});

describe("Polly's signs", () => {
  it("draws a big starfish, a big shell, or two little lines for just as many, on tiles that are otherwise alike", () => {
    const pictures = [C.starfish, C.starfishDot, C.shell, C.shellRib, INK];
    const plain = (kind: string) => signature(unpainted(sign(kind), ...pictures));
    for (const kind of MORE_KINDS) expect(plain(kind), kind).toBe(plain("starfish"));
    expect(painted(sign("starfish"), C.starfish).length).toBeGreaterThan(10);
    expect(painted(sign("starfish"), C.shell)).toHaveLength(0);
    expect(painted(sign("shells"), C.shell).length).toBeGreaterThan(10);
    expect(painted(sign("shells"), C.starfish)).toHaveLength(0);
    expect(painted(sign("same"), C.starfish, C.shell)).toHaveLength(0);
    // The pictures are much bigger than the things on a tray.
    expect(spread(xs(painted(sign("starfish"), C.starfish)))).toBeGreaterThan(HEAP_TRAY.thing * 5);
    expect(spread(xs(painted(sign("shells"), C.shell)))).toBeGreaterThan(HEAP_TRAY.thing * 5);
  });

  it("writes just as many as two lines of the same length, one above the other", () => {
    const ink = painted(sign("same"), INK);
    expect(ink.length).toBeGreaterThan(10);
    const far = ink.filter((corner) => corner.z < middle(zs(ink)));
    const close = ink.filter((corner) => corner.z > middle(zs(ink)));
    expect(spread(xs(far))).toBeCloseTo(spread(xs(close)), 3);
    expect(spread(xs(far))).toBeGreaterThan(0.4);
    // There is a clear gap between the two lines.
    expect(least(zs(close)) - most(zs(far))).toBeGreaterThan(0.06);
    expect(spread(zs(far))).toBeLessThan(0.14);
  });

  it("puts every picture on the far half of its tile, and rests the two trays for a sign in front of it, one behind the other", () => {
    for (const kind of MORE_KINDS) {
      const picture = painted(sign(kind), C.starfish, C.shell, INK);
      expect(most(zs(picture)), kind).toBeLessThan(-0.05);
      for (const corner of picture) expect(corner.y).toBeGreaterThan(TILE_HEIGHT);
    }
    const tile = bounds(sign("same"));
    const trays = [0, 1].map((slot) => posed(corners(heapTray(6, 6)), restPose("comparing", { kind: "same" }, slot, 2)));
    for (const tray of trays) {
      expect(least(xs(tray))).toBeGreaterThan(tile.min.x + 0.1);
      expect(most(xs(tray))).toBeLessThan(tile.max.x - 0.1);
      expect(most(zs(tray))).toBeLessThan(tile.max.z - 0.04);
      expect(least(zs(tray))).toBeGreaterThan(most(zs(painted(sign("starfish"), C.starfish))) + 0.01);
      expect(least(ys(tray))).toBeGreaterThan(TILE_HEIGHT);
    }
    expect(least(zs(trays[1]))).toBeGreaterThan(most(zs(trays[0])));
    // A tray that has the sign to itself lies in the middle of that room.
    const alone = restPose("comparing", { kind: "same" }, 0, 1);
    const both = [0, 1].map((slot) => restPose("comparing", { kind: "same" }, slot, 2));
    expect(alone.z).toBeCloseTo((both[0].z + both[1].z) / 2, 6);
  });

  it("sparkles in the colour of what there is more of", () => {
    expect(sparkleColor("comparing", "starfish")).toBe(C.starfish);
    expect(sparkleColor("comparing", "shells")).toBe(C.shell);
    expect(sparkleColor("comparing", "same")).toBe(C.tile);
  });
});
