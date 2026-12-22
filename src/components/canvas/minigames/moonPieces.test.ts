import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  ARROW_WAYS,
  CAPITAL_KINDS,
  FRAME_STARS,
  MOON_PHASES,
  SEQUENCE_GAP,
  SEQUENCE_PLACES,
  SMALL_LETTERS,
  TEEN_NUMBERS,
  WAY_STEPS,
  phaseLook,
  sequencePlaceX,
  stageShape,
  type CapitalKind,
  type PhaseKind,
  type WayKind,
} from "@/game/logic/minigames";
import { GAME_MOON, GAME_TOYS } from "../lib/palette";
import { ARROW_SPOT, MOON_DISC, PHASE_REST, STAR_CARD, STAR_FRAME } from "./moonPieces";
import { shade } from "./pieceKit";
import { ROW_HEIGHT, TILE_HEIGHT, itemGeometry, restPose, sparkleColor, targetGeometry, type RestPose } from "./pieces";

const P = GAME_MOON.phases;
const A = GAME_MOON.arrows;
const N = GAME_MOON.teens;
const L = GAME_MOON.letters;
const INK = GAME_TOYS.numeral;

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

/** The middle of every triangle among these corners, which come three to a triangle: a long straight stroke has no corners along it, but it has these. */
function centres(points: THREE.Vector3[]): THREE.Vector3[] {
  const found: THREE.Vector3[] = [];
  for (let i = 0; i + 2 < points.length; i += 3) {
    found.push(new THREE.Vector3().add(points[i]).add(points[i + 1]).add(points[i + 2]).divideScalar(3));
  }
  return found;
}

const xs = (points: THREE.Vector3[]) => points.map((point) => point.x);
const ys = (points: THREE.Vector3[]) => points.map((point) => point.y);
const zs = (points: THREE.Vector3[]) => points.map((point) => point.z);
const least = (values: number[]) => values.reduce((a, b) => Math.min(a, b), Infinity);
const most = (values: number[]) => values.reduce((a, b) => Math.max(a, b), -Infinity);
const spread = (values: number[]) => most(values) - least(values);
const middle = (values: number[]) => (least(values) + most(values)) / 2;
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
/** A number of thousandths, with no minus sign on a nought. */
const thousandths = (value: number) => Math.round(value * 1000) + 0;
/** Where the corners lie, rounded, as one line of text: two pieces with the same line look the same. */
const signature = (points: THREE.Vector3[]) => points.map((point) => `${point.x.toFixed(3)},${point.y.toFixed(3)},${point.z.toFixed(3)}`).join(" ");
/** How far a corner is from the upright line through the middle of a piece. */
const out = (point: THREE.Vector3) => Math.hypot(point.x, point.z);
/** How far apart two directions are, in radians. */
const turnBetween = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Where the corners of a piece end up once it has settled with this pose. */
const posed = (points: THREE.Vector3[], pose: RestPose) =>
  points.map((point) => point.clone().multiplyScalar(pose.scale).add(new THREE.Vector3(pose.x, pose.y, pose.z)));

// ---------------------------------------------------------------------------
// The pieces of each game
// ---------------------------------------------------------------------------

const moon = (kind: PhaseKind) => itemGeometry("phases", { kind });
const moonRow = (shows: readonly string[]) => targetGeometry("phases", { kind: "?", shows });
const wayCard = (kind: WayKind) => targetGeometry("arrows", { kind });
const arrow = (kind: WayKind) => itemGeometry("arrows", { kind });
const starCard = (kind: string) => itemGeometry("teens", { kind, shows: [String(FRAME_STARS), String(Number(kind) - FRAME_STARS)] });
const numberTile = (kind: string) => targetGeometry("teens", { kind });
const capitalCard = (kind: CapitalKind) => targetGeometry("lowercase", { kind });
const smallLetter = (kind: CapitalKind) => itemGeometry("lowercase", { kind, shows: [SMALL_LETTERS[kind]] });

describe("Luna's moons", () => {
  const R = MOON_DISC;
  const light = (kind: PhaseKind) => painted(moon(kind), P.lit);

  it("leaves the new moon dark", () => {
    expect(light("new")).toHaveLength(0);
  });

  it.each(MOON_PHASES.filter((kind) => kind !== "new"))("lights the %s moon as far across as its shape says, from the side it says", (kind) => {
    const { lit, side } = phaseLook(kind);
    // Seen as if every moon were lit from the right.
    const flip = side === "right" ? 1 : -1;
    const across = light(kind).map((point) => point.x * flip);
    expect(most(across)).toBeGreaterThan(R - 0.015);
    expect(most(across)).toBeLessThan(R + 0.005);
    // The edge of the light crosses the middle of the moon a quarter, half or three quarters of the way over.
    const waist = light(kind)
      .filter((point) => Math.abs(point.z) < 0.02)
      .map((point) => point.x * flip);
    expect(Math.abs(least(waist) - (1 - 2 * lit) * R)).toBeLessThan(0.015);
  });

  it("shows the whole round moon under the light, dark where it is not lit", () => {
    for (const kind of MOON_PHASES) {
      const body = painted(moon(kind), P.dark);
      expect(Math.abs(spread(xs(body)) - 2 * R), kind).toBeLessThan(0.01);
      expect(Math.abs(spread(zs(body)) - 2 * R), kind).toBeLessThan(0.01);
      expect(Math.abs(middle(xs(body))), kind).toBeLessThan(0.005);
      if (kind !== "new") expect(most(ys(light(kind))), kind).toBeGreaterThan(most(ys(body)) + 0.004);
    }
  });

  it("mirrors a shrinking moon and the growing one that is lit as much", () => {
    const places = (points: THREE.Vector3[], flip: 1 | -1) =>
      new Set(points.map((point) => `${thousandths(point.x * flip)},${thousandths(point.y)},${thousandths(point.z)}`));
    const pairs: [PhaseKind, PhaseKind][] = [
      ["waxing-crescent", "waning-crescent"],
      ["first-quarter", "last-quarter"],
      ["waxing-gibbous", "waning-gibbous"],
    ];
    for (const [growing, shrinking] of pairs) {
      expect(light(growing).length, growing).toBeGreaterThan(0);
      expect(places(light(shrinking), -1), shrinking).toEqual(places(light(growing), 1));
    }
  });

  it("keeps the craters where they are while the light moves across, each one all light or all dark", () => {
    const places = (kind: PhaseKind) =>
      new Set(painted(moon(kind), P.litCrater, P.darkCrater).map((point) => `${thousandths(point.x)},${thousandths(point.z)}`));
    expect(places("full").size).toBeGreaterThan(20);
    for (const kind of MOON_PHASES) {
      expect(places(kind), kind).toEqual(places("full"));
      const { lit, side } = phaseLook(kind);
      const flip = side === "right" ? 1 : -1;
      const inLight = (point: THREE.Vector3) => point.x * flip > (1 - 2 * lit) * Math.sqrt(Math.max(0, R * R - point.z * point.z));
      for (const point of painted(moon(kind), P.litCrater)) expect(inLight(point), kind).toBe(true);
      for (const point of painted(moon(kind), P.darkCrater)) expect(inLight(point), kind).toBe(false);
    }
    // In shadow on both sides of the moon, and in the light on both sides.
    expect(spread(xs(painted(moon("new"), P.darkCrater)))).toBeGreaterThan(R);
    expect(spread(xs(painted(moon("full"), P.litCrater)))).toBeGreaterThan(R);
  });

  it("puts every moon on a round tile no wider than a loose shell, and makes the eight moons all different", () => {
    for (const kind of MOON_PHASES) {
      const box = bounds(moon(kind));
      expect(box.max.x - box.min.x, kind).toBeLessThanOrEqual(0.92);
      expect(box.max.x - box.min.x, kind).toBeGreaterThan(0.8);
      expect(most(corners(moon(kind)).map(out)), kind).toBeLessThanOrEqual(0.46);
      expect(box.max.y, kind).toBeLessThan(0.14);
      expect(triangles(moon(kind)), kind).toBeLessThan(900);
    }
    expect(new Set(MOON_PHASES.map((kind) => signature(corners(moon(kind))))).size).toBe(MOON_PHASES.length);
  });

  it("sparkles in moonlight when a moon joins its row", () => {
    expect(sparkleColor("phases", "full")).toBe(P.lit);
  });
});

describe("Luna's rows of moons", () => {
  const row: PhaseKind[] = ["waxing-crescent", "first-quarter", "waxing-gibbous", "full"];
  const rowWithGapAt = (gap: number) => row.map((kind, place) => (place === gap ? SEQUENCE_GAP : kind));
  /** Everything that stands on the board near one of its places, clear of the dots that mark an open one. */
  const standingAt = (points: THREE.Vector3[], place: number) =>
    points.filter((point) => point.y > ROW_HEIGHT + 0.03 && Math.abs(point.x - sequencePlaceX(place)) < 0.29);

  it.each([0, 1, 2, 3])("stands three moons on the board and leaves place %i open, marked with a ring of dots", (gap) => {
    const points = corners(moonRow(rowWithGapAt(gap)));
    for (let place = 0; place < SEQUENCE_PLACES; place++) {
      if (place === gap) expect(standingAt(points, place)).toHaveLength(0);
      else expect(standingAt(points, place).length).toBeGreaterThan(50);
    }
    const dots = painted(moonRow(rowWithGapAt(gap)), GAME_TOYS.gap);
    expect(dots.length).toBeGreaterThan(0);
    expect(middle(xs(dots))).toBeCloseTo(sequencePlaceX(gap), 2);
    expect(Math.abs(middle(zs(dots)))).toBeLessThan(0.01);
  });

  it("shows in each place of a row the moon that belongs there, shrunk as a loose one is when it joins", () => {
    const shows = rowWithGapAt(3);
    const points = corners(moonRow(shows));
    const pose = restPose("phases", { kind: "full", shows }, 0, 1);
    row.slice(0, 3).forEach((kind, place) => {
      const here = standingAt(points, place);
      const loose = standingAt(posed(corners(moon(kind)), { ...pose, x: sequencePlaceX(place) }), place);
      expect(here.length, kind).toBe(loose.length);
      for (const along of [xs, ys, zs]) {
        expect(least(along(here)), kind).toBeCloseTo(least(along(loose)), 3);
        expect(most(along(here)), kind).toBeCloseTo(most(along(loose)), 3);
      }
      // Lit as much as the loose moon, and on the same side.
      const lightHere = painted(moonRow(shows), P.lit).filter((point) => Math.abs(point.x - sequencePlaceX(place)) < 0.29);
      const lightLoose = painted(moon(kind), P.lit);
      expect(spread(xs(lightHere)), kind).toBeCloseTo(spread(xs(lightLoose)) * pose.scale, 3);
      expect(most(xs(lightHere)) - sequencePlaceX(place), kind).toBeCloseTo(most(xs(lightLoose)) * pose.scale, 3);
    });
  });

  it("settles a loose moon into the open place of its row", () => {
    for (let gap = 0; gap < SEQUENCE_PLACES; gap++) {
      const shows = rowWithGapAt(gap);
      const pose = restPose("phases", { kind: row[gap], shows }, 0, 1);
      expect(pose.x).toBeCloseTo(sequencePlaceX(gap), 9);
      expect(pose.z).toBe(0);
      expect(pose.y).toBeGreaterThanOrEqual(ROW_HEIGHT);
      expect(pose.y).toBeLessThan(ROW_HEIGHT + 0.03);
      expect(pose.scale).toBe(PHASE_REST.scale);
      expect(pose.noseDown || pose.turnedOver).toBe(false);
    }
  });

  it("keeps a row on its board, and the board inside the room the mat gives it", () => {
    const shape = stageShape("phases");
    for (let gap = 0; gap < SEQUENCE_PLACES; gap++) {
      const box = bounds(moonRow(rowWithGapAt(gap)));
      expect(box.max.x - box.min.x).toBeLessThan(shape.targetWidth + 0.02);
      expect(box.max.x - box.min.x).toBeGreaterThan(shape.targetWidth - 0.2);
      expect(box.max.z - box.min.z).toBeLessThan(shape.targetDepth + 0.02);
    }
  });

  it("lays its rows on boards of their own colour, and keeps a row light enough for four of them", () => {
    const board = moonRow(rowWithGapAt(1));
    expect(painted(board, P.board).length).toBeGreaterThan(0);
    for (let start = 0; start < MOON_PHASES.length; start++) {
      for (let gap = 0; gap < SEQUENCE_PLACES; gap++) {
        const shows = Array.from({ length: SEQUENCE_PLACES }, (_, place) =>
          place === gap ? SEQUENCE_GAP : MOON_PHASES[(start + place) % MOON_PHASES.length],
        );
        expect(triangles(moonRow(shows)), `from ${start}, open at ${gap}`).toBeLessThan(3400);
      }
    }
  });
});

describe("Cosmo's cards", () => {
  const centre = (points: THREE.Vector3[]) => new THREE.Vector3(middle(xs(points)), middle(ys(points)), middle(zs(points)));
  const buggy = (kind: WayKind) => painted(wayCard(kind), A.buggy, A.wheel, A.dome, A.lamp);
  const flag = (kind: WayKind) => painted(wayCard(kind), A.flag, A.pole);

  it.each(ARROW_WAYS)("puts the flag where the buggy has to drive %s to reach it", (kind) => {
    const step = WAY_STEPS[kind];
    const from = centre(buggy(kind));
    const to = centre(flag(kind));
    // x is to the right. Up the card is away from the child, to -z.
    const moved: [number, number][] = [
      [to.x - from.x, step.x],
      [from.z - to.z, step.y],
    ];
    for (const [far, way] of moved) {
      if (way === 0) expect(Math.abs(far)).toBeLessThan(0.05);
      else expect(far * way).toBeGreaterThan(0.7);
    }
  });

  it("keeps the middle of every card free for an arrow, marked with a ring of dots", () => {
    for (const kind of ARROW_WAYS) {
      const dots = painted(wayCard(kind), GAME_TOYS.gap);
      expect(dots.length, kind).toBeGreaterThan(0);
      expect(Math.abs(middle(xs(dots))), kind).toBeLessThan(0.01);
      expect(Math.abs(middle(zs(dots))), kind).toBeLessThan(0.01);
      expect(least(dots.map(out)), kind).toBeGreaterThan(ARROW_SPOT - 0.04);
      expect(most(dots.map(out)), kind).toBeLessThan(ARROW_SPOT + 0.04);
      for (const point of [...buggy(kind), ...flag(kind)]) expect(out(point), kind).toBeGreaterThan(ARROW_SPOT + 0.02);
    }
  });

  it("draws the same buggy and the same flag on every card, and the same ground under them", () => {
    const size = (points: THREE.Vector3[]) => [points.length, ...[xs, ys, zs].map((along) => thousandths(spread(along(points))))];
    for (const kind of ARROW_WAYS) {
      expect(buggy(kind).length, kind).toBeGreaterThan(100);
      expect(size(buggy(kind)), kind).toEqual(size(buggy("left")));
      expect(size(flag(kind)), kind).toEqual(size(flag("left")));
      expect(signature(unpainted(wayCard(kind), A.buggy, A.wheel, A.dome, A.lamp, A.flag, A.pole)), kind).toBe(
        signature(unpainted(wayCard("left"), A.buggy, A.wheel, A.dome, A.lamp, A.flag, A.pole)),
      );
    }
    // A buggy that looks the same from every side does not give its way away.
    const one = buggy("up");
    expect(spread(xs(one))).toBeCloseTo(spread(zs(one)), 3);
  });

  it("keeps the buggy and the flag on the ground of the card, and the card inside the room the mat gives it", () => {
    const shape = stageShape("arrows");
    for (const kind of ARROW_WAYS) {
      const box = bounds(wayCard(kind));
      expect(box.max.x - box.min.x, kind).toBeLessThan(shape.targetWidth + 0.02);
      expect(box.max.z - box.min.z, kind).toBeLessThan(shape.targetDepth + 0.02);
      expect(box.max.x - box.min.x, kind).toBeGreaterThan(1.4);
      const ground = painted(wayCard(kind), A.ground);
      for (const point of [...buggy(kind), ...flag(kind)]) {
        expect(Math.abs(point.x), kind).toBeLessThan(most(xs(ground)));
        expect(Math.abs(point.z), kind).toBeLessThan(most(zs(ground)));
        expect(point.y, kind).toBeGreaterThan(most(ys(ground)) - 0.002);
      }
      expect(triangles(wayCard(kind)), kind).toBeLessThan(2000);
    }
  });

  it("sparkles in the colour of the cards", () => {
    expect(sparkleColor("arrows", "left")).toBe(A.card);
    expect(painted(wayCard("left"), A.card).length).toBeGreaterThan(0);
  });
});

describe("Cosmo's arrows", () => {
  const head = (kind: WayKind) => painted(arrow(kind), A.arrow);
  /** The way a point lies from the middle of a token, clockwise from up the card. */
  const turnOf = (point: THREE.Vector3) => Math.atan2(point.x, -point.z);

  it.each(ARROW_WAYS)("points the arrow that is called %s that way", (kind) => {
    const step = WAY_STEPS[kind];
    const wanted = Math.atan2(step.x, step.y);
    const tip = head(kind).reduce((a, b) => (out(b) > out(a) ? b : a));
    expect(turnBetween(turnOf(tip), wanted)).toBeLessThan(0.05);
    // An arrow has a head: it is widest near its tip, and narrow at its tail.
    const along = (point: THREE.Vector3) => point.x * Math.sin(wanted) - point.z * Math.cos(wanted);
    const aside = (point: THREE.Vector3) => Math.abs(point.x * Math.cos(wanted) + point.z * Math.sin(wanted));
    const front = head(kind).filter((point) => along(point) > 0);
    const back = head(kind).filter((point) => along(point) < -0.05);
    expect(most(front.map(aside))).toBeGreaterThan(most(back.map(aside)) * 2);
    expect(most(head(kind).map(along)) - least(head(kind).map(along))).toBeGreaterThan(0.5);
  });

  it("makes the eight arrows the same arrow, turned, on tokens that are alike", () => {
    const token = signature(unpainted(arrow("left"), A.arrow));
    for (const kind of ARROW_WAYS) {
      expect(signature(unpainted(arrow(kind), A.arrow)), kind).toBe(token);
      expect(head(kind).length, kind).toBe(head("up").length);
      expect(most(head(kind).map(out)), kind).toBeCloseTo(most(head("up").map(out)), 4);
      expect(least(ys(head(kind))), kind).toBeCloseTo(least(ys(head("up"))), 5);
    }
    expect(new Set(ARROW_WAYS.map((kind) => signature(head(kind)))).size).toBe(ARROW_WAYS.length);
  });

  it("draws the arrow big on a round token, and on top of it", () => {
    for (const kind of ARROW_WAYS) {
      const body = unpainted(arrow(kind), A.arrow);
      const box = bounds(arrow(kind));
      expect(box.max.x - box.min.x, kind).toBeGreaterThan(0.7);
      expect(box.max.x - box.min.x, kind).toBeLessThan(0.95);
      expect(most(head(kind).map(out)), kind).toBeLessThan(most(body.map(out)) - 0.05);
      expect(most(ys(head(kind))), kind).toBeGreaterThan(most(ys(body)));
      expect(triangles(arrow(kind)), kind).toBeLessThan(600);
    }
  });

  it("settles an arrow inside the ring of its card, between the buggy and the flag", () => {
    for (const kind of ARROW_WAYS) {
      const pose = restPose("arrows", { kind }, 0, 1);
      expect(pose.x).toBe(0);
      expect(pose.z).toBe(0);
      expect(pose.noseDown || pose.turnedOver).toBe(false);
      const settled = posed(corners(arrow(kind)), pose);
      expect(most(settled.map(out)), kind).toBeLessThanOrEqual(ARROW_SPOT + 0.005);
      expect(most(settled.map(out)), kind).toBeGreaterThan(0.2);
      // It lies on the ground of the card, not in it.
      const ground = most(ys(painted(wayCard(kind), A.ground)));
      expect(least(ys(settled)), kind).toBeGreaterThan(ground);
      expect(least(ys(settled)), kind).toBeLessThan(ground + 0.03);
    }
  });
});

describe("Nova's cards of stars", () => {
  /** How far from the child each of the four rows of a card is: two rows to a frame. */
  const ROWS = STAR_FRAME.frames.flatMap((z) => [z - STAR_FRAME.cell / 2, z + STAR_FRAME.cell / 2]);
  /** The places on a card that have a star, each as its column and row, counted from the left and from the far side. */
  const starsOf = (kind: string) => {
    const seen = new Set<string>();
    for (const point of painted(starCard(kind), N.star)) {
      const column = Math.round(point.x / STAR_FRAME.cell + (STAR_FRAME.columns - 1) / 2);
      const row = ROWS.reduce((best, z, i) => (Math.abs(point.z - z) < Math.abs(point.z - ROWS[best]) ? i : best), 0);
      seen.add(`${column},${row}`);
    }
    return [...seen].sort();
  };

  it("has two frames of five by two on every card, one behind the other", () => {
    expect(STAR_FRAME.columns * STAR_FRAME.rows).toBe(FRAME_STARS);
    expect(ROWS).toHaveLength(4);
    for (const kind of TEEN_NUMBERS) {
      const frames = painted(starCard(kind), N.frame);
      const far = frames.filter((point) => point.z < 0);
      const near = frames.filter((point) => point.z > 0);
      expect(far.length, kind).toBeGreaterThan(0);
      expect(near.length, kind).toBe(far.length);
      // Apart, so that the ten can be told from the rest at a glance.
      expect(least(zs(near)) - most(zs(far)), kind).toBeGreaterThan(0.04);
      // Wide enough for five stars side by side, and deep enough for two rows.
      expect(spread(xs(far)), kind).toBeGreaterThan(STAR_FRAME.cell * STAR_FRAME.columns - 0.01);
      expect(spread(zs(far)), kind).toBeGreaterThan(STAR_FRAME.cell * STAR_FRAME.rows - 0.01);
    }
  });

  it.each(TEEN_NUMBERS)("shows %s as a full frame of ten, and the rest in the frame in front of it", (kind) => {
    const more = Number(kind) - FRAME_STARS;
    const stars = starsOf(kind);
    const full = Array.from({ length: FRAME_STARS }, (_, i) => `${i % STAR_FRAME.columns},${Math.floor(i / STAR_FRAME.columns)}`);
    // The second frame fills up from the left, its far row first.
    const rest = Array.from({ length: more }, (_, i) => `${i % STAR_FRAME.columns},${2 + Math.floor(i / STAR_FRAME.columns)}`);
    expect(stars).toEqual([...full, ...rest].sort());
  });

  it("keeps every star inside its frame, clear of the lines and of its neighbours", () => {
    const card = starCard("20");
    const stars = painted(card, N.star);
    const frames = painted(card, N.frame);
    for (const point of stars) {
      const frame = frames.filter((corner) => Math.sign(corner.z) === Math.sign(point.z));
      expect(Math.abs(point.x)).toBeLessThan(most(xs(frame)));
      expect(point.z).toBeGreaterThan(least(zs(frame)));
      expect(point.z).toBeLessThan(most(zs(frame)));
      // No further from the middle of its place than a star may reach.
      const column = Math.round(point.x / STAR_FRAME.cell + (STAR_FRAME.columns - 1) / 2);
      expect(Math.abs(point.x - (column - (STAR_FRAME.columns - 1) / 2) * STAR_FRAME.cell)).toBeLessThan(STAR_FRAME.cell / 2 - 0.015);
      expect(least(ROWS.map((z) => Math.abs(point.z - z)))).toBeLessThan(STAR_FRAME.cell / 2 - 0.015);
    }
    // Stars big enough to count: most of a place across.
    const first = stars.filter((point) => point.x < -1.5 * STAR_FRAME.cell && point.z < STAR_FRAME.frames[0]);
    expect(spread(xs(first))).toBeGreaterThan(STAR_FRAME.cell * 0.65);
    expect(most(ys(stars))).toBeGreaterThan(most(ys(frames)));
  });

  it("makes every card as big as the room the mat keeps for it, and all of them alike but for the stars", () => {
    const shape = stageShape("teens");
    const plain = signature(unpainted(starCard("11"), N.star));
    for (const kind of TEEN_NUMBERS) {
      const box = bounds(starCard(kind));
      expect(box.max.x - box.min.x, kind).toBeCloseTo(STAR_CARD.width, 2);
      expect(box.max.z - box.min.z, kind).toBeCloseTo(STAR_CARD.depth, 2);
      expect(shape.itemSpacing - (box.max.x - box.min.x), kind).toBeGreaterThan(0.15);
      expect(shape.itemRowSpacing - (box.max.z - box.min.z), kind).toBeGreaterThan(0.15);
      expect(box.max.y, kind).toBeLessThan(0.14);
      expect(signature(unpainted(starCard(kind), N.star)), kind).toBe(plain);
      expect(triangles(starCard(kind)), kind).toBeLessThan(1600);
    }
  });

  it("sparkles like the stars", () => {
    expect(sparkleColor("teens", "14")).toBe(N.star);
  });
});

describe("Nova's number tiles", () => {
  const written = (kind: string) => painted(numberTile(kind), INK);

  it("writes each number from 11 to 20 big across the far half of its tile", () => {
    for (const kind of TEEN_NUMBERS) {
      const number = written(kind);
      expect(number.length, kind).toBeGreaterThan(0);
      expect(most(zs(number)), kind).toBeLessThan(-0.08);
      expect(least(zs(number)), kind).toBeGreaterThan(-0.7);
      expect(spread(zs(number)), kind).toBeGreaterThan(0.45);
      expect(Math.abs(middle(xs(number))), kind).toBeLessThan(0.02);
      expect(most(xs(number)), kind).toBeLessThan(0.6);
      // Flat on the tile, and on top of it.
      expect(spread(ys(number)), kind).toBeLessThan(0.005);
      expect(least(ys(number)), kind).toBeGreaterThan(TILE_HEIGHT);
    }
    expect(new Set(TEEN_NUMBERS.map((kind) => signature(written(kind)))).size).toBe(TEEN_NUMBERS.length);
  });

  it("writes two numerals side by side, the ten first", () => {
    /** The ink at the very left of a number, or at its very right. */
    const edge = (kind: string, side: "left" | "right") => {
      const ink = written(kind);
      return ink.filter((point) => (side === "left" ? point.x < least(xs(ink)) + 0.02 : point.x > most(xs(ink)) - 0.02));
    };
    // Every number up to 19 begins with a 1: furthest left is the little flag at its top.
    for (const kind of TEEN_NUMBERS.filter((n) => n !== "20")) {
      expect(most(zs(edge(kind, "left"))), kind).toBeLessThan(middle(zs(written(kind))) - 0.03);
    }
    // 20 begins with the foot of its 2, and ends in the round side of its 0, halfway up.
    expect(most(zs(edge("20", "left")))).toBeGreaterThan(middle(zs(written("20"))) + 0.15);
    expect(Math.abs(middle(zs(edge("20", "right"))) - middle(zs(written("20"))))).toBeLessThan(0.05);
    // 20 is the widest of them, and 11 the narrowest.
    for (const kind of TEEN_NUMBERS.filter((n) => n !== "20")) expect(spread(xs(written(kind))), kind).toBeLessThan(spread(xs(written("20"))));
    for (const kind of TEEN_NUMBERS.filter((n) => n !== "11")) expect(spread(xs(written(kind))), kind).toBeGreaterThan(spread(xs(written("11"))));
  });

  it("makes all the tiles alike but for the number, each with a pale place in front for a card", () => {
    const plain = signature(unpainted(numberTile("11"), INK));
    for (const kind of TEEN_NUMBERS) expect(signature(unpainted(numberTile(kind), INK)), kind).toBe(plain);
    const place = painted(numberTile("15"), shade(N.tile, 0.6));
    expect(place.length).toBeGreaterThan(0);
    expect(least(zs(place))).toBeGreaterThan(most(zs(written("15"))));
    expect(Math.abs(middle(xs(place)))).toBeLessThan(0.01);
    const box = bounds(numberTile("15"));
    const shape = stageShape("teens");
    expect(box.max.x - box.min.x).toBeLessThan(shape.targetWidth + 0.02);
    expect(box.max.z - box.min.z).toBeLessThan(shape.targetDepth + 0.02);
  });

  it("shrinks a card of stars to lie on the place in front of its number", () => {
    for (const kind of TEEN_NUMBERS) {
      const pose = restPose("teens", { kind }, 0, 1);
      expect(pose.noseDown || pose.turnedOver).toBe(false);
      expect(pose.scale, kind).toBeGreaterThanOrEqual(0.45);
      const card = posed(corners(starCard(kind)), pose);
      const place = painted(numberTile(kind), shade(N.tile, 0.6));
      // On the pale place, and clear of the number.
      expect(least(xs(card)), kind).toBeGreaterThanOrEqual(least(xs(place)) - 0.001);
      expect(most(xs(card)), kind).toBeLessThanOrEqual(most(xs(place)) + 0.001);
      expect(least(zs(card)), kind).toBeGreaterThanOrEqual(least(zs(place)) - 0.001);
      expect(most(zs(card)), kind).toBeLessThanOrEqual(most(zs(place)) + 0.001);
      expect(least(zs(card)), kind).toBeGreaterThan(most(zs(written(kind))) + 0.02);
      expect(least(ys(card)), kind).toBeGreaterThan(most(ys(place)));
      expect(least(ys(card)), kind).toBeLessThan(most(ys(place)) + 0.03);
    }
  });

  it("keeps a tile light enough for five of them", () => {
    for (const kind of TEEN_NUMBERS) expect(triangles(numberTile(kind)), kind).toBeLessThan(1300);
  });
});

describe("Dusty's big and small letters", () => {
  const big = (kind: CapitalKind) => painted(capitalCard(kind), INK);
  const small = (kind: CapitalKind) => painted(smallLetter(kind), INK);
  const line = (kind: CapitalKind) => painted(smallLetter(kind), L.line);
  /** The side of a letter nearest the child, where it stands, and the far side, where it ends. */
  const foot = (kind: CapitalKind) => most(zs(small(kind)));
  const top = (kind: CapitalKind) => least(zs(small(kind)));

  it("writes ten capitals and ten small letters, every one different", () => {
    expect(CAPITAL_KINDS).toHaveLength(10);
    for (const kind of CAPITAL_KINDS) {
      expect(big(kind).length, kind).toBeGreaterThan(0);
      expect(small(kind).length, kind).toBeGreaterThan(0);
      // The capital is the big one of the two.
      expect(spread(zs(big(kind))), kind).toBeGreaterThan(spread(zs(small(kind))) * 1.3);
    }
    expect(new Set(CAPITAL_KINDS.map((kind) => signature(big(kind)))).size).toBe(CAPITAL_KINDS.length);
    expect(new Set(CAPITAL_KINDS.map((kind) => signature(small(kind)))).size).toBe(CAPITAL_KINDS.length);
  });

  it("stands every small letter on the same line, the tall ones reaching up and the g hanging below", () => {
    const ground = middle(zs(line("A")));
    for (const kind of CAPITAL_KINDS) {
      expect(line(kind).length, kind).toBeGreaterThan(0);
      expect(middle(zs(line(kind))), kind).toBeCloseTo(ground, 5);
      // The line runs under the letter, further to both sides than the letter does.
      expect(least(xs(line(kind))), kind).toBeLessThan(least(xs(small(kind))));
      expect(most(xs(line(kind))), kind).toBeGreaterThan(most(xs(small(kind))));
    }
    const low: CapitalKind[] = ["A", "E", "M", "N", "R"];
    const tall: CapitalKind[] = ["B", "D", "H", "T"];
    for (const kind of [...low, ...tall]) {
      expect(foot(kind), kind).toBeLessThan(ground + 0.01);
      expect(foot(kind), kind).toBeGreaterThan(ground - 0.06);
    }
    // The low letters are as tall as one another, and the tall ones plainly taller.
    for (const kind of [...low, "G" as const]) expect(top(kind), kind).toBeCloseTo(top("A"), 2);
    for (const kind of tall) expect(top(kind), kind).toBeLessThan(top("A") - 0.1);
    expect(foot("G")).toBeGreaterThan(ground + 0.1);
  });

  it("turns the bowl of the small b to the right of its stick, and that of the small d to the left", () => {
    const stick = (kind: CapitalKind) => middle(xs(small(kind).filter((point) => point.z < top(kind) + 0.08)));
    const bowl = (kind: CapitalKind) => middle(xs(small(kind).filter((point) => point.z > 0)));
    expect(stick("B")).toBeLessThan(bowl("B") - 0.08);
    expect(stick("D")).toBeGreaterThan(bowl("D") + 0.08);
    // One is the other in a mirror: as wide, as tall, with as much ink.
    expect(spread(xs(small("B")))).toBeCloseTo(spread(xs(small("D"))), 3);
    expect(top("B")).toBeCloseTo(top("D"), 3);
    expect(small("B").length).toBe(small("D").length);
  });

  it("writes the small letters the right way round for a child at the front of the mat", () => {
    // h and n: the stick is on the left, and the arch ends in a second foot on the right.
    for (const kind of ["H", "N"] as const) {
      const feet = small(kind).filter((point) => point.z > foot(kind) - 0.05);
      expect(spread(xs(feet)), kind).toBeGreaterThan(0.2);
    }
    const high = small("H").filter((point) => point.z < top("N") - 0.03);
    expect(most(xs(high))).toBeLessThan(middle(xs(small("H"))));
    // m has three feet, and is the widest of the small letters.
    for (const kind of CAPITAL_KINDS.filter((k) => k !== "M")) expect(spread(xs(small(kind))), kind).toBeLessThan(spread(xs(small("M"))));
    // r: one foot, on the left, and an arm that reaches out to the right at the top.
    const r = small("R");
    const rFeet = r.filter((point) => point.z > foot("R") - 0.05);
    expect(most(xs(rFeet))).toBeLessThan(middle(xs(r)));
    expect(most(xs(r.filter((point) => point.z < top("R") + 0.08)))).toBeGreaterThan(most(xs(rFeet)) + 0.12);
    // t: a bar across, well above the foot, wider than the stick.
    const t = small("T");
    const crossing = t.filter((point) => Math.abs(point.z - top("A")) < 0.06);
    expect(spread(xs(crossing))).toBeGreaterThan(0.2);
    // e: closed at the top by its bar, and open on the right below it: down there the stroke ends short of the right side.
    const e = small("E");
    const below = e.filter((point) => point.z > middle(zs(e)) + 0.07);
    expect(most(xs(below))).toBeLessThan(most(xs(e)) - 0.04);
    expect(least(xs(below))).toBeLessThan(least(xs(e)) + 0.06);
    const above = e.filter((point) => point.z < middle(zs(e)) - 0.07);
    expect(most(xs(above))).toBeGreaterThan(most(xs(e)) - 0.04);
    // a and g: a bowl with a stick down its right side.
    for (const kind of ["A", "G"] as const) {
      const right = small(kind).filter((point) => point.x > most(xs(small(kind))) - 0.03);
      expect(spread(zs(right)), kind).toBeGreaterThan(0.25);
    }
  });

  it("writes the new capitals the right way up and the right way round", () => {
    const far = (points: THREE.Vector3[]) => points.filter((point) => point.z < -0.3);
    const near = (points: THREE.Vector3[]) => points.filter((point) => point.z > 0.3);
    // T: a bar across the top, and a single foot.
    const t = big("T");
    expect(spread(xs(far(t)))).toBeGreaterThan(0.35);
    expect(spread(xs(near(t)))).toBeLessThan(0.2);
    // D: straight down the left, and a bowl that is widest at the waist.
    const d = big("D");
    const waist = d.filter((point) => Math.abs(point.z) < 0.1);
    expect(most(xs(waist))).toBeGreaterThan(most(xs(d.filter((point) => point.z < -0.42))) + 0.05);
    expect(least(xs(near(d)))).toBeCloseTo(least(xs(far(d))), 2);
    expect(least(xs(waist))).toBeGreaterThan(least(xs(far(d))) + 0.2);
    // G: open on the right above its bar, and closed below it.
    const g = big("G");
    const right = (from: number, to: number) => g.filter((point) => point.z > from && point.z < to && point.x > middle(xs(g)) + 0.05);
    expect(right(-0.25, -0.1)).toHaveLength(0);
    expect(right(0, 0.2).length).toBeGreaterThan(0);
    // N: between its two sticks, a slope from the top left to the bottom right.
    const n = big("N");
    const between = (points: THREE.Vector3[]) => points.filter((point) => point.x > least(xs(n)) + 0.14 && point.x < most(xs(n)) - 0.14);
    const slope = between(centres(n));
    expect(mean(xs(slope.filter((point) => point.z > -0.25 && point.z < -0.05)))).toBeLessThan(middle(xs(n)) - 0.03);
    expect(mean(xs(slope.filter((point) => point.z > 0.05 && point.z < 0.25)))).toBeGreaterThan(middle(xs(n)) + 0.03);
    // R: a bowl at the top, and two feet: the stick and the leg.
    const r = big("R");
    expect(most(xs(far(r)))).toBeGreaterThan(least(xs(r)) + 0.35);
    expect(spread(xs(near(r)))).toBeGreaterThan(0.3);
  });

  it("makes all the cards alike but for the letter, and all the tokens too", () => {
    const card = signature(unpainted(capitalCard("A"), INK));
    const token = signature(unpainted(smallLetter("A"), INK));
    for (const kind of CAPITAL_KINDS) {
      expect(signature(unpainted(capitalCard(kind), INK)), kind).toBe(card);
      expect(signature(unpainted(smallLetter(kind), INK)), kind).toBe(token);
    }
    expect(painted(capitalCard("A"), L.card).length).toBeGreaterThan(0);
    expect(painted(smallLetter("A"), L.token).length).toBeGreaterThan(0);
    expect(sparkleColor("lowercase", "A")).toBe(L.card);
  });

  it("writes each small letter on a round token, inside its pale face", () => {
    for (const kind of CAPITAL_KINDS) {
      const face = painted(smallLetter(kind), L.face);
      const reach = most(face.map(out));
      for (const point of [...small(kind), ...line(kind)]) expect(out(point), kind).toBeLessThan(reach);
      expect(spread(ys(small(kind))), kind).toBeLessThan(0.005);
      expect(least(ys(small(kind))), kind).toBeGreaterThan(most(ys(face)));
      const box = bounds(smallLetter(kind));
      expect(box.max.x - box.min.x, kind).toBeGreaterThan(0.85);
      expect(box.max.x - box.min.x, kind).toBeLessThan(1.05);
      expect(triangles(smallLetter(kind)), kind).toBeLessThan(700);
    }
  });

  it("shrinks a small letter to fit the spot on its card, clear of the capital", () => {
    for (const kind of CAPITAL_KINDS) {
      const pose = restPose("lowercase", { kind }, 0, 1);
      expect(pose.x).toBeGreaterThan(0.3);
      expect(pose.x).toBeLessThan(0.45);
      expect(pose.y).toBeGreaterThan(TILE_HEIGHT);
      expect(pose.y).toBeLessThan(TILE_HEIGHT + 0.06);
      const token = posed(corners(smallLetter(kind)), pose);
      expect(most(xs(token)), kind).toBeLessThan(0.7);
      expect(least(xs(token)), kind).toBeGreaterThan(most(xs(big(kind))) - 0.06);
      expect(spread(xs(token)), kind).toBeGreaterThan(0.5);
    }
  });

  it("keeps a card light enough for five of them", () => {
    for (const kind of CAPITAL_KINDS) expect(triangles(capitalCard(kind)), kind).toBeLessThan(3600);
  });
});
