import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  CLOCK_HOURS,
  LIFE_CYCLES,
  LIFE_CYCLE_KINDS,
  OPPOSITE_KINDS,
  OPPOSITE_PAIRS,
  SEQUENCE_GAP,
  SEQUENCE_PLACES,
  WEATHER_KINDS,
  WEATHER_THINGS,
  WEATHER_THING_KINDS,
  sequencePlaceX,
  stageShape,
  type StageKind,
  type WeatherKind,
  type WeatherThing,
} from "@/game/logic/minigames";
import { GAME_JUNGLE, GAME_TOYS } from "../lib/palette";
import { CARD_PLACES, CLOCK_DIAL, ROW_STAGE_SCALE, WEATHER_MAT, hourAngle } from "./junglePieces";
import { ROW_HEIGHT, itemGeometry, restPose, sparkleColor, targetGeometry, type RestPose } from "./pieces";

const C = GAME_JUNGLE.cards;
const P = GAME_JUNGLE.pictures;
const W = GAME_JUNGLE.weather;
const G = GAME_JUNGLE.growing;
const K = GAME_JUNGLE.clocks;

/** Every side of every pair of opposites: happy, sad, full, empty... */
const SIDES = OPPOSITE_KINDS.flatMap((kind) => [...OPPOSITE_PAIRS[kind]]);
const pairOf = (side: string) => OPPOSITE_KINDS.find((kind) => (OPPOSITE_PAIRS[kind] as readonly string[]).includes(side))!;
const STAGES = LIFE_CYCLE_KINDS.flatMap((cycle) => [...LIFE_CYCLES[cycle]]) as StageKind[];

const triangles = (geometry: THREE.BufferGeometry) =>
  (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

/** A piece with three corners of its own for every triangle, however it was put together. */
const flat = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.toNonIndexed() : geometry);

const sameColor = (paint: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number, color: THREE.Color) =>
  Math.abs(paint.getX(i) - color.r) < 1e-4 && Math.abs(paint.getY(i) - color.g) < 1e-4 && Math.abs(paint.getZ(i) - color.b) < 1e-4;

/** The corners of a piece that were painted in any of these colours: three for every triangle of those colours. */
function painted(piece: THREE.BufferGeometry, ...colors: string[]): THREE.Vector3[] {
  const geometry = flat(piece);
  const wanted = colors.map((color) => new THREE.Color(color));
  const paint = geometry.attributes.color;
  const positions = geometry.attributes.position;
  const found: THREE.Vector3[] = [];
  for (let i = 0; i < paint.count; i++) {
    if (wanted.some((color) => sameColor(paint, i, color))) found.push(new THREE.Vector3().fromBufferAttribute(positions, i));
  }
  return found;
}

/** Every corner that is not painted in one of these colours. */
function unpainted(piece: THREE.BufferGeometry, ...colors: string[]): THREE.Vector3[] {
  const geometry = flat(piece);
  const skip = colors.map((color) => new THREE.Color(color));
  const paint = geometry.attributes.color;
  const positions = geometry.attributes.position;
  const rest: THREE.Vector3[] = [];
  for (let i = 0; i < paint.count; i++) {
    if (!skip.some((color) => sameColor(paint, i, color))) rest.push(new THREE.Vector3().fromBufferAttribute(positions, i));
  }
  return rest;
}

/** Every corner of a piece. */
const corners = (piece: THREE.BufferGeometry) => unpainted(piece);

const xs = (points: THREE.Vector3[]) => points.map((point) => point.x);
const ys = (points: THREE.Vector3[]) => points.map((point) => point.y);
const zs = (points: THREE.Vector3[]) => points.map((point) => point.z);
const least = (values: number[]) => values.reduce((a, b) => Math.min(a, b), Infinity);
const most = (values: number[]) => values.reduce((a, b) => Math.max(a, b), -Infinity);
const spread = (values: number[]) => most(values) - least(values);
const middle = (values: number[]) => (least(values) + most(values)) / 2;
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
/** Where the corners lie, rounded, as one line of text: two pieces with the same line look the same. */
const signature = (points: THREE.Vector3[]) => points.map((point) => `${point.x.toFixed(3)},${point.y.toFixed(3)},${point.z.toFixed(3)}`).join(" ");
/** How far a corner is from the upright line through the middle of a piece. */
const out = (point: THREE.Vector3) => Math.hypot(point.x, point.z);

/** Where the corners of a piece end up once it has settled with this pose. */
const posed = (points: THREE.Vector3[], pose: RestPose) =>
  points.map((point) => point.clone().multiplyScalar(pose.scale).add(new THREE.Vector3(pose.x, pose.y, pose.z)));

// ---------------------------------------------------------------------------
// The pieces of each game
// ---------------------------------------------------------------------------

const picture = (side: string) => itemGeometry("opposites", { kind: pairOf(side), shows: [side] });
const card = (side: string) => targetGeometry("opposites", { kind: pairOf(side), shows: [side] });
const thing = (name: WeatherThing) => itemGeometry("weather", { kind: WEATHER_THINGS[name], shows: [name] });
const weatherCard = (kind: WeatherKind) => targetGeometry("weather", { kind });
const stagePicture = (stage: StageKind) => itemGeometry("growing", { kind: stage });
const growingRow = (shows: readonly string[]) => targetGeometry("growing", { kind: "?", shows });
const clock = (hour: string) => targetGeometry("clocks", { kind: hour });
const hourToken = (hour: string) => itemGeometry("clocks", { kind: hour });

/** The colours of a card and of a loose tile themselves, as against the picture on them. */
const CARD_COLOURS = [C.card, C.panel, C.spot, C.spotFill];
const TILE_COLOURS = [C.tile, C.panel];

describe("Cleo's cards and pictures", () => {
  it("draws a picture of its own for each of the twelve sides", () => {
    const seen = new Set(SIDES.map((side) => signature(unpainted(picture(side), ...TILE_COLOURS))));
    expect(SIDES).toHaveLength(12);
    expect(seen.size).toBe(12);
  });

  it("puts every picture on the same tile, and every card is the same card, so only the pictures tell them apart", () => {
    expect(new Set(SIDES.map((side) => signature(painted(picture(side), ...TILE_COLOURS)))).size).toBe(1);
    expect(new Set(SIDES.map((side) => signature(painted(card(side), ...CARD_COLOURS)))).size).toBe(1);
  });

  it("shows on a card the same picture as on a loose tile, on its left, and keeps a dotted spot on its right", () => {
    for (const side of SIDES) {
      const own = unpainted(card(side), ...CARD_COLOURS);
      const loose = unpainted(picture(side), ...TILE_COLOURS);
      expect(own.length, side).toBe(loose.length);
      expect(middle(xs(own)) - CARD_PLACES.picture, side).toBeCloseTo(middle(xs(loose)), 3);
      expect(middle(zs(own)), side).toBeCloseTo(middle(zs(loose)), 3);
      for (const along of [xs, ys, zs]) expect(spread(along(own)), side).toBeCloseTo(spread(along(loose)), 3);
      expect(most(xs(own)), side).toBeLessThan(0);
    }
    const dots = painted(card("happy"), C.spot);
    expect(dots.length).toBeGreaterThan(0);
    expect(middle(xs(dots))).toBeCloseTo(CARD_PLACES.spot, 2);
    expect(least(xs(dots))).toBeGreaterThan(0);
    // The dots ring round a place as big as a loose tile.
    expect(spread(xs(dots))).toBeCloseTo(spread(xs(painted(picture("sad"), C.tile))), 1);
  });

  it("settles a picture on the spot of its card, life-size, beside the card's own picture", () => {
    const target = { kind: "happy-sad", shows: ["happy"] };
    const pose = restPose("opposites", target, 0, 1);
    expect(pose.x).toBeCloseTo(CARD_PLACES.spot, 9);
    expect(pose.z).toBe(0);
    expect(pose.scale).toBe(1);
    const top = most(ys(painted(card("happy"), C.card)));
    expect(pose.y).toBeGreaterThanOrEqual(top);
    expect(pose.y).toBeLessThan(top + 0.03);
    const settled = posed(corners(picture("sad")), pose);
    const board = bounds(card("happy"));
    expect(least(xs(settled))).toBeGreaterThan(most(xs(unpainted(card("happy"), ...CARD_COLOURS))));
    expect(most(xs(settled))).toBeLessThanOrEqual(board.max.x + 1e-6);
    expect(least(zs(settled))).toBeGreaterThanOrEqual(board.min.z - 1e-6);
    expect(most(zs(settled))).toBeLessThanOrEqual(board.max.z + 1e-6);
  });

  it("gives the happy face a smile, and the sad face a frown and a tear", () => {
    /** How far the middle of the mouth lies below its corners in the picture: towards the child, +z, is down. */
    const curve = (side: string) => {
      const mouth = painted(picture(side), P.mouth);
      const reach = most(xs(mouth).map(Math.abs));
      const ends = mouth.filter((point) => Math.abs(point.x) > reach * 0.85);
      const centre = mouth.filter((point) => Math.abs(point.x) < reach * 0.15);
      return mean(zs(centre)) - mean(zs(ends));
    };
    expect(curve("happy")).toBeGreaterThan(0.04);
    expect(curve("sad")).toBeLessThan(-0.04);
    expect(painted(picture("sad"), P.tear).length).toBeGreaterThan(0);
    expect(painted(picture("happy"), P.tear)).toHaveLength(0);
  });

  it("fills the full glass with juice and leaves the empty glass empty", () => {
    expect(painted(picture("full"), P.juice).length).toBeGreaterThan(30);
    expect(painted(picture("empty"), P.juice)).toHaveLength(0);
    // The very same glass, both times.
    expect(signature(painted(picture("full"), P.glass))).toBe(signature(painted(picture("empty"), P.glass)));
  });

  it("fills the doorway with the shut door, and opens the open one inwards to show the light inside", () => {
    expect(signature(painted(picture("open"), P.frame))).toBe(signature(painted(picture("shut"), P.frame)));
    const frame = painted(picture("shut"), P.frame);
    const doorway = middle(xs(frame));
    const shut = painted(picture("shut"), P.door);
    expect(middle(xs(shut))).toBeCloseTo(doorway, 2);
    expect(spread(xs(shut))).toBeGreaterThan(spread(xs(frame)) * 0.7);
    expect(painted(picture("shut"), P.light)).toHaveLength(0);
    const open = painted(picture("open"), P.door);
    expect(most(xs(open))).toBeLessThan(doorway - 0.04);
    expect(least(xs(open))).toBeGreaterThanOrEqual(least(xs(frame)));
    const light = painted(picture("open"), P.light);
    expect(spread(xs(light))).toBeGreaterThan(spread(xs(shut)) * 0.6);
  });

  it("paints the day light and the night dark, with the sun in one and the moon in the other", () => {
    const glow = (color: string) => {
      const c = new THREE.Color(color);
      return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    };
    expect(glow(P.day)).toBeGreaterThan(0.5);
    expect(glow(P.night)).toBeLessThan(0.2);
    expect(painted(picture("day"), P.day).length).toBeGreaterThan(0);
    expect(painted(picture("day"), P.sun).length).toBeGreaterThan(0);
    expect(painted(picture("night"), P.night).length).toBeGreaterThan(0);
    expect(painted(picture("night"), P.moon).length).toBeGreaterThan(0);
    expect(painted(picture("night"), P.sun)).toHaveLength(0);
  });

  it("steams over the hot drink, and gives the cold snowman a carrot nose", () => {
    const hot = picture("hot");
    const steam = painted(hot, P.steam);
    expect(steam.length).toBeGreaterThan(0);
    // Up in the picture is away from the child: the steam rises off the top of the mug.
    expect(most(zs(steam))).toBeLessThan(least(zs(painted(hot, P.mug))) + 0.02);
    expect(painted(picture("cold"), P.snow).length).toBeGreaterThan(100);
    expect(painted(picture("cold"), P.carrot).length).toBeGreaterThan(0);
  });

  it("draws speed lines behind the fast bunny, and none behind the slow snail", () => {
    const fast = picture("fast");
    const lines = painted(fast, P.speed);
    expect(lines.length).toBeGreaterThan(0);
    expect(most(xs(lines))).toBeLessThan(least(xs(painted(fast, P.bunny))) + 0.02);
    expect(painted(picture("slow"), P.speed)).toHaveLength(0);
    expect(painted(picture("slow"), P.shell).length).toBeGreaterThan(0);
  });

  it("keeps a card and a picture light enough for five of each", () => {
    for (const side of SIDES) {
      expect(triangles(card(side)), side).toBeLessThan(2600);
      expect(triangles(picture(side)), side).toBeLessThan(1800);
    }
  });
});

describe("Toby's weather cards and things", () => {
  const CLOUDS: Record<Exclude<WeatherKind, "sunny">, string> = { rainy: W.rainCloud, snowy: W.cloud, windy: W.cloud };

  it("stands a card of its own colour for each weather at the back of its mat, tipped back to face the camera", () => {
    for (const kind of WEATHER_KINDS) {
      const sky = painted(weatherCard(kind), W.sky[kind]);
      expect(sky.length, kind).toBeGreaterThan(0);
      expect(most(zs(sky)), kind).toBeLessThan(0);
      expect(most(ys(sky)), kind).toBeGreaterThan(0.5);
      const low = sky.filter((point) => point.y < least(ys(sky)) + 0.05);
      const high = sky.filter((point) => point.y > most(ys(sky)) - 0.05);
      expect(mean(zs(high)), kind).toBeLessThan(mean(zs(low)) - 0.1);
    }
    expect(new Set(WEATHER_KINDS.map((kind) => W.sky[kind])).size).toBe(4);
  });

  it("draws the sun on the sunny card, and rain and snow falling from a cloud, and wind blowing out of one", () => {
    const sunny = weatherCard("sunny");
    expect(painted(sunny, W.sun).length).toBeGreaterThan(50);
    expect(painted(sunny, W.cloud, W.rainCloud)).toHaveLength(0);
    for (const [kind, color] of [
      ["rainy", W.drop],
      ["snowy", W.flake],
    ] as const) {
      const weather = weatherCard(kind);
      const falling = painted(weather, color);
      expect(falling.length, kind).toBeGreaterThan(20);
      expect(most(ys(falling)), kind).toBeLessThan(mean(ys(painted(weather, CLOUDS[kind]))));
    }
    const windy = weatherCard("windy");
    expect(painted(windy, W.wind).length).toBeGreaterThan(20);
    expect(mean(xs(painted(windy, W.wind)))).toBeGreaterThan(mean(xs(painted(windy, CLOUDS.windy))));
  });

  it("has a thing of its own for each of the eight things to take out", () => {
    expect(new Set(WEATHER_THING_KINDS.map((name) => signature(corners(thing(name))))).size).toBe(8);
  });

  it.each(WEATHER_THING_KINDS)("makes the %s about as big as the other things, and low enough to lie on a mat", (name) => {
    const box = bounds(thing(name));
    const across = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
    expect(across).toBeGreaterThan(0.6);
    expect(across).toBeLessThan(1.1);
    expect(box.max.y).toBeLessThan(0.7);
    expect(triangles(thing(name))).toBeLessThan(1600);
  });

  it("settles one thing in the middle in front of the card, and two side by side", () => {
    const target = { kind: "rainy" };
    const alone = restPose("weather", target, 0, 1);
    expect(alone.x).toBe(0);
    const first = restPose("weather", target, 0, 2);
    const second = restPose("weather", target, 1, 2);
    expect(first.x).toBeLessThan(0);
    expect(first.x).toBeCloseTo(-second.x, 9);
    for (const pose of [alone, first, second]) {
      expect(pose.z).toBeGreaterThan(0.1);
      expect(pose.y).toBeGreaterThanOrEqual(WEATHER_MAT.top);
      expect(pose.y).toBeLessThan(WEATHER_MAT.top + 0.03);
      expect(pose.scale).toBe(first.scale);
    }
  });

  it("keeps two settled things on the mat, apart from each other and in front of the card", () => {
    for (const kind of WEATHER_KINDS) {
      const pair = WEATHER_THING_KINDS.filter((name) => WEATHER_THINGS[name] === kind);
      const foot = most(zs(painted(weatherCard(kind), W.sky[kind])));
      const placed = pair.map((name, slot) => posed(corners(thing(name)), restPose("weather", { kind }, slot, 2)));
      for (const settled of placed) {
        expect(most(settled.map(out)), kind).toBeLessThan(WEATHER_MAT.radius);
        expect(least(zs(settled)), kind).toBeGreaterThan(foot);
      }
      expect(most(xs(placed[0])), kind).toBeLessThan(least(xs(placed[1])));
    }
  });

  it("keeps a weather card light enough for four of them", () => {
    for (const kind of WEATHER_KINDS) expect(triangles(weatherCard(kind)), kind).toBeLessThan(3000);
  });
});

describe("Fern's growing things", () => {
  const row = ["egg", "caterpillar", "chrysalis", "butterfly"] as const;
  const rowWithGapAt = (gap: number) => row.map((stage, place) => (place === gap ? SEQUENCE_GAP : stage));
  /** Everything that stands on the board near one of its places, higher than the ring that marks an open one. */
  const standingAt = (points: THREE.Vector3[], place: number) =>
    points.filter((point) => point.y > ROW_HEIGHT + 0.04 && Math.abs(point.x - sequencePlaceX(place)) < 0.29);

  it("draws a picture of its own for every stage of every life cycle", () => {
    expect(STAGES).toHaveLength(12);
    expect(new Set(STAGES.map((stage) => signature(corners(stagePicture(stage))))).size).toBe(12);
  });

  it("puts every picture on a round tile no wider than a loose shell, and keeps it on the tile", () => {
    for (const stage of STAGES) {
      const box = bounds(stagePicture(stage));
      expect(box.max.x - box.min.x, stage).toBeLessThanOrEqual(0.92);
      expect(box.max.z - box.min.z, stage).toBeLessThanOrEqual(0.92);
      expect(most(corners(stagePicture(stage)).map(out)), stage).toBeLessThanOrEqual(0.46);
      expect(triangles(stagePicture(stage)), stage).toBeLessThan(1500);
    }
  });

  it("stands each stage of a life cycle on the same ground: soil, water or a leaf", () => {
    const ground: Record<string, string> = { flower: G.soil, frog: G.water, butterfly: G.leaf };
    for (const cycle of LIFE_CYCLE_KINDS) {
      for (const stage of LIFE_CYCLES[cycle]) {
        expect(painted(stagePicture(stage), ground[cycle]).length, stage).toBeGreaterThan(0);
        for (const other of LIFE_CYCLE_KINDS.filter((c) => c !== cycle)) {
          expect(painted(stagePicture(stage), ground[other]), `${stage} on ${other} ground`).toHaveLength(0);
        }
      }
    }
  });

  it("grows the plant taller at every stage, from the seed to the flower", () => {
    const heights = LIFE_CYCLES.flower.map((stage) => bounds(stagePicture(stage)).max.y);
    for (let i = 1; i < heights.length; i++) expect(heights[i]).toBeGreaterThan(heights[i - 1] + 0.04);
  });

  it.each([0, 1, 2, 3])("stands three pictures on the board and leaves place %i open, marked with a ring of dots", (gap) => {
    const points = corners(growingRow(rowWithGapAt(gap)));
    for (let place = 0; place < SEQUENCE_PLACES; place++) {
      if (place === gap) expect(standingAt(points, place)).toHaveLength(0);
      else expect(standingAt(points, place).length).toBeGreaterThan(50);
    }
    const dots = painted(growingRow(rowWithGapAt(gap)), GAME_TOYS.gap);
    expect(dots.length).toBeGreaterThan(0);
    expect(middle(xs(dots))).toBeCloseTo(sequencePlaceX(gap), 2);
    expect(Math.abs(middle(zs(dots)))).toBeLessThan(0.01);
  });

  it("shows in each place of a row the picture of the stage that belongs there, shrunk as a loose one is when it joins", () => {
    const shows = rowWithGapAt(3);
    const points = corners(growingRow(shows));
    const pose = restPose("growing", { kind: "butterfly", shows }, 0, 1);
    row.slice(0, 3).forEach((stage, place) => {
      const here = standingAt(points, place);
      const loose = standingAt(posed(corners(stagePicture(stage)), { ...pose, x: sequencePlaceX(place) }), place);
      expect(here.length, stage).toBe(loose.length);
      for (const along of [xs, ys, zs]) {
        expect(least(along(here)), stage).toBeCloseTo(least(along(loose)), 3);
        expect(most(along(here)), stage).toBeCloseTo(most(along(loose)), 3);
      }
    });
  });

  it("settles a loose picture into the open place of its row", () => {
    for (let gap = 0; gap < SEQUENCE_PLACES; gap++) {
      const shows = rowWithGapAt(gap);
      const pose = restPose("growing", { kind: row[gap], shows }, 0, 1);
      expect(pose.x).toBeCloseTo(sequencePlaceX(gap), 9);
      expect(pose.z).toBe(0);
      expect(pose.y).toBeGreaterThanOrEqual(ROW_HEIGHT);
      expect(pose.y).toBeLessThan(ROW_HEIGHT + 0.03);
      expect(pose.scale).toBe(ROW_STAGE_SCALE);
    }
  });

  it("keeps a row on its board, and the board inside the room the mat gives it", () => {
    const shape = stageShape("growing");
    for (let gap = 0; gap < SEQUENCE_PLACES; gap++) {
      const box = bounds(growingRow(rowWithGapAt(gap)));
      expect(box.max.x - box.min.x).toBeLessThan(shape.targetWidth + 0.02);
      expect(box.max.x - box.min.x).toBeGreaterThan(shape.targetWidth - 0.2);
      expect(box.max.z - box.min.z).toBeLessThan(shape.targetDepth + 0.02);
    }
  });

  it("keeps a row light enough for four of them", () => {
    for (const cycle of LIFE_CYCLE_KINDS) {
      for (let gap = 0; gap < SEQUENCE_PLACES; gap++) {
        const shows = LIFE_CYCLES[cycle].map((stage, place) => (place === gap ? SEQUENCE_GAP : stage));
        expect(triangles(growingRow(shows)), `${cycle} open at ${gap}`).toBeLessThan(4200);
      }
    }
  });
});

describe("Sasha's clocks", () => {
  /** The corners of the writing on a piece that lie in the direction of an hour from its middle, as on a dial. */
  const inkToward = (piece: THREE.BufferGeometry, hour: string) => {
    const angle = hourAngle(hour);
    return painted(piece, GAME_TOYS.numeral).filter((point) => {
      const turn = Math.atan2(point.x, -point.z);
      const apart = Math.abs(Math.atan2(Math.sin(turn - angle), Math.cos(turn - angle)));
      return apart < THREE.MathUtils.degToRad(11) && out(point) > CLOCK_DIAL.numerals - 0.15;
    });
  };

  it("writes the twelve hours round every clock, each at its own place, 12 at the top and 6 at the bottom", () => {
    for (const hour of CLOCK_HOURS) {
      const writing = inkToward(clock("1"), hour);
      expect(writing.length, hour).toBeGreaterThan(20);
      expect(mean(writing.map(out)), hour).toBeCloseTo(CLOCK_DIAL.numerals, 1);
    }
    // Up on the dial is away from the child.
    expect(mean(zs(inkToward(clock("5"), "12")))).toBeLessThan(-0.4);
    expect(mean(zs(inkToward(clock("5"), "6")))).toBeGreaterThan(0.4);
    expect(mean(xs(inkToward(clock("5"), "3")))).toBeGreaterThan(0.4);
    expect(mean(xs(inkToward(clock("5"), "9")))).toBeLessThan(-0.4);
    // A 12 is written with two numerals, so it takes more ink than a 1.
    expect(inkToward(clock("1"), "12").length).toBeGreaterThan(inkToward(clock("1"), "1").length * 1.5);
  });

  it("points the short hand at the hour, and the long hand at 12", () => {
    for (const hour of CLOCK_HOURS) {
      const short = painted(clock(hour), K.hourHand);
      const tip = short.reduce((a, b) => (out(b) > out(a) ? b : a));
      const turn = Math.atan2(tip.x, -tip.z);
      expect(Math.abs(Math.atan2(Math.sin(turn - hourAngle(hour)), Math.cos(turn - hourAngle(hour)))), hour).toBeLessThan(0.05);
      const long = painted(clock(hour), K.minuteHand);
      const end = long.reduce((a, b) => (out(b) > out(a) ? b : a));
      expect(Math.abs(end.x), hour).toBeLessThan(0.03);
      expect(end.z, hour).toBeLessThan(0);
    }
  });

  it("makes the short hand plainly shorter than the long one, and neither reaches the numbers", () => {
    const short = most(painted(clock("4"), K.hourHand).map(out));
    const long = most(painted(clock("4"), K.minuteHand).map(out));
    expect(short).toBeLessThan(long * 0.75);
    expect(long).toBeLessThan(least(inkToward(clock("4"), "12").map(out)));
    expect(short).toBeLessThan(least(inkToward(clock("4"), "4").map(out)) - 0.05);
  });

  it("makes all the clocks alike but for the short hand", () => {
    expect(new Set(CLOCK_HOURS.map((hour) => signature(unpainted(clock(hour), K.hourHand)))).size).toBe(1);
  });

  it("writes each hour big on a round token", () => {
    for (const hour of CLOCK_HOURS) {
      const writing = painted(hourToken(hour), GAME_TOYS.numeral);
      expect(spread(zs(writing)), hour).toBeGreaterThan(0.36);
      expect(Math.abs(middle(xs(writing))), hour).toBeLessThan(0.01);
      const box = bounds(hourToken(hour));
      expect(box.max.x - box.min.x, hour).toBeGreaterThan(spread(xs(writing)) + 0.1);
    }
  });

  it("settles a token in the middle of its clock, over the pin of the hands, small enough to leave both hands showing", () => {
    for (const hour of CLOCK_HOURS) {
      const pose = restPose("clocks", { kind: hour }, 0, 1);
      expect(pose.x).toBe(0);
      expect(pose.z).toBe(0);
      const settled = posed(corners(hourToken(hour)), pose);
      const hands = painted(clock(hour), K.hourHand, K.minuteHand);
      expect(least(ys(settled)), hour).toBeGreaterThan(most(ys(hands)));
      expect(most(settled.map(out)), hour).toBeLessThan(most(painted(clock(hour), K.hourHand).map(out)) * 0.6);
      // Still big enough to read.
      expect(spread(zs(painted(hourToken(hour), GAME_TOYS.numeral))) * pose.scale, hour).toBeGreaterThan(0.14);
    }
  });

  it("keeps a clock and a token light enough for five of each", () => {
    for (const hour of CLOCK_HOURS) {
      expect(triangles(clock(hour)), hour).toBeLessThan(3200);
      expect(triangles(hourToken(hour)), hour).toBeLessThan(700);
    }
  });
});

describe("the sparkles of the jungle games", () => {
  it("sparkles in Cleo's green at a card, and in the colour of its sky at a weather card", () => {
    for (const kind of OPPOSITE_KINDS) expect(sparkleColor("opposites", kind)).toBe(C.card);
    for (const kind of WEATHER_KINDS) expect(sparkleColor("weather", kind)).toBe(W.sky[kind]);
  });

  it("sparkles in the green of the tiles at a row of growing things, and lilac at a clock", () => {
    for (const stage of STAGES) expect(sparkleColor("growing", stage)).toBe(G.tile);
    for (const hour of CLOCK_HOURS) expect(sparkleColor("clocks", hour)).toBe(K.rim);
  });
});
