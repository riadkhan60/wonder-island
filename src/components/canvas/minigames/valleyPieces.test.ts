import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  DINO_KINDS,
  EGG_COLORS,
  EGG_PATTERNS,
  MIX_RECIPES,
  MOST_LEAVES,
  SHADOW_TURNED,
  stageShape,
  type MixKind,
} from "@/game/logic/minigames";
import { GAME_DINOS, GAME_EGGS, GAME_MIXES, GAME_NUMBERS, GAME_PAINTS, GAME_TOYS } from "../lib/palette";
import { TILE_HEIGHT, itemGeometry, restPose, sparkleColor, targetGeometry } from "./pieces";
import { POT_PAINT_LEVEL } from "./valleyPieces";

const EGGS = EGG_COLORS.flatMap((color) => EGG_PATTERNS.map((pattern) => `${color}-${pattern}`));
const MIXES = Object.keys(MIX_RECIPES) as MixKind[];

const triangles = (geometry: THREE.BufferGeometry) =>
  (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

/** A piece with three corners of its own for every triangle, however it was put together. */
const flat = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.toNonIndexed() : geometry);

/** The corners of a piece that were painted in one colour: three for every triangle of that colour. */
function painted(piece: THREE.BufferGeometry, color: string): THREE.Vector3[] {
  const geometry = flat(piece);
  const wanted = new THREE.Color(color);
  const colors = geometry.attributes.color;
  const positions = geometry.attributes.position;
  const found: THREE.Vector3[] = [];
  for (let i = 0; i < colors.count; i++) {
    if (
      Math.abs(colors.getX(i) - wanted.r) < 1e-4 &&
      Math.abs(colors.getY(i) - wanted.g) < 1e-4 &&
      Math.abs(colors.getZ(i) - wanted.b) < 1e-4
    ) {
      found.push(new THREE.Vector3().fromBufferAttribute(positions, i));
    }
  }
  return found;
}

/** Every corner that is not painted in one of these colours, as plain numbers. */
function unpainted(piece: THREE.BufferGeometry, colors: string[]): number[] {
  const geometry = flat(piece);
  const skip = colors.map((color) => new THREE.Color(color));
  const paint = geometry.attributes.color;
  const positions = geometry.attributes.position;
  const rest: number[] = [];
  for (let i = 0; i < paint.count; i++) {
    const own = skip.some(
      (color) =>
        Math.abs(paint.getX(i) - color.r) < 1e-4 && Math.abs(paint.getY(i) - color.g) < 1e-4 && Math.abs(paint.getZ(i) - color.b) < 1e-4,
    );
    if (!own) rest.push(positions.getX(i), positions.getY(i), positions.getZ(i), paint.getX(i), paint.getY(i), paint.getZ(i));
  }
  return rest;
}

const xs = (corners: THREE.Vector3[]) => corners.map((corner) => corner.x);
const ys = (corners: THREE.Vector3[]) => corners.map((corner) => corner.y);
const zs = (corners: THREE.Vector3[]) => corners.map((corner) => corner.z);
const spread = (values: number[]) => Math.max(...values) - Math.min(...values);
/** Where the corners lie, rounded, as one line of text: two pieces with the same line look the same. */
const signature = (corners: THREE.Vector3[]) => corners.map((corner) => `${corner.x.toFixed(3)},${corner.z.toFixed(3)}`).join(" ");

const eggTop = (kind: string) => itemGeometry("halves", { kind });
const eggBottom = (kind: string) => targetGeometry("halves", { kind });
const dino = (kind: string) => itemGeometry("shadows", { kind });
const shadow = (kind: string, turned = false) => targetGeometry("shadows", turned ? { kind, shows: [SHADOW_TURNED] } : { kind });
const branch = (had: number, eaten: number) => itemGeometry("subtracting", { kind: String(had - eaten), shows: [String(had), String(eaten)] });
const palette = (first: string, second: string) => itemGeometry("mixing", { kind: "?", shows: [first, second] });
const pot = (kind: string) => targetGeometry("mixing", { kind });

describe("Stella's eggshells", () => {
  it("has nine eggs: three colours, each with three patterns", () => {
    expect(EGGS).toHaveLength(9);
  });

  it.each(EGGS)("paints both halves of the %s egg in its colour, and marks both with its pattern", (kind) => {
    const [color] = kind.split("-") as [keyof typeof GAME_EGGS];
    const look = GAME_EGGS[color];
    for (const half of [eggTop(kind), eggBottom(kind)]) {
      expect(painted(half, look.shell).length).toBeGreaterThan(20);
      expect(painted(half, look.mark).length).toBeGreaterThan(20);
      // Nothing of another egg's colours on it.
      for (const other of EGG_COLORS) {
        if (other === color) continue;
        expect(painted(half, GAME_EGGS[other].shell)).toHaveLength(0);
        expect(painted(half, GAME_EGGS[other].mark)).toHaveLength(0);
      }
    }
  });

  it("draws spots, stripes and zigzags so that no two of them look alike", () => {
    for (const color of EGG_COLORS) {
      const marks = (half: (kind: string) => THREE.BufferGeometry) =>
        EGG_PATTERNS.map((pattern) => signature(painted(half(`${color}-${pattern}`), GAME_EGGS[color].mark)));
      expect(new Set(marks(eggTop)).size).toBe(EGG_PATTERNS.length);
      expect(new Set(marks(eggBottom)).size).toBe(EGG_PATTERNS.length);
    }
  });

  it("draws one pattern the same on every colour of egg", () => {
    for (const pattern of EGG_PATTERNS) {
      const marks = EGG_COLORS.map((color) => signature(painted(eggTop(`${color}-${pattern}`), GAME_EGGS[color].mark)));
      expect(new Set(marks).size).toBe(1);
    }
  });

  it("settles the top half into the hollow above its bottom half, so the two make one egg", () => {
    for (const kind of EGGS) {
      const [color] = kind.split("-") as [keyof typeof GAME_EGGS];
      const pose = restPose("halves", { kind }, 0, 1);
      expect(pose.scale).toBe(1);
      expect(pose.x).toBe(0);
      const top = bounds(eggTop(kind));
      const hollow = painted(eggBottom(kind), GAME_TOYS.eggHollow);
      expect(hollow.length).toBeGreaterThan(10);
      // The hollow is drawn a little bigger than the half that goes into it.
      expect(top.min.x).toBeGreaterThan(Math.min(...xs(hollow)) - 0.001);
      expect(top.max.x).toBeLessThan(Math.max(...xs(hollow)) + 0.001);
      expect(top.min.z + pose.z).toBeGreaterThan(Math.min(...zs(hollow)) - 0.001);
      expect(spread(xs(hollow)) - (top.max.x - top.min.x)).toBeLessThan(0.12);
      // At the crack the half reaches out of the hollow, down between the teeth of the bottom half.
      expect(top.max.z + pose.z).toBeGreaterThan(Math.max(...zs(hollow)));
      // It lies on the tile, not in it and not above it.
      expect(pose.y).toBeGreaterThan(TILE_HEIGHT - 0.02);
      expect(pose.y).toBeLessThan(TILE_HEIGHT + 0.06);
      // The teeth of the crack lock into each other: the top half reaches down between the teeth of the bottom half.
      const bottomShell = painted(eggBottom(kind), GAME_EGGS[color].shell);
      const overlap = top.max.z + pose.z - Math.min(...zs(bottomShell));
      expect(overlap).toBeGreaterThan(0.04);
      expect(overlap).toBeLessThan(0.3);
      // One egg, taller than it is wide.
      const height = Math.max(...zs(bottomShell)) - (top.min.z + pose.z);
      expect(height).toBeGreaterThan(spread(xs(bottomShell)) * 1.15);
    }
  });

  it("makes all the tiles alike but for the egg, so nothing but the shell gives the answer away", () => {
    const plain = (kind: string) => {
      const [color] = kind.split("-") as [keyof typeof GAME_EGGS];
      const tile = eggBottom(kind);
      const box = bounds(tile);
      return {
        // From side to side and from back to front. (How high the paint of a pattern stands is not the same for all.)
        box: [box.min.x, box.max.x, box.min.z, box.max.z, box.min.y].map((edge) => edge.toFixed(4)).join(" "),
        hollow: signature(painted(tile, GAME_TOYS.eggHollow)),
        shell: signature(painted(tile, GAME_EGGS[color].shell)),
      };
    };
    const first = plain(EGGS[0]);
    for (const kind of EGGS) {
      const tile = plain(kind);
      expect(tile.box, kind).toBe(first.box);
      expect(tile.hollow, kind).toBe(first.hollow);
      expect(tile.shell, kind).toBe(first.shell);
    }
  });

  it("keeps a half light enough for a mat of five eggs", () => {
    for (const kind of EGGS) {
      expect(triangles(eggTop(kind)), kind).toBeLessThan(1400);
      expect(triangles(eggBottom(kind)), kind).toBeLessThan(2400);
    }
  });
});

describe("Rory's dinosaurs and their shadows", () => {
  it("has five dinosaurs, every one with an outline of its own", () => {
    expect(DINO_KINDS).toHaveLength(5);
    const outlines = DINO_KINDS.map((kind) => {
      const box = bounds(dino(kind));
      return `${(box.max.x - box.min.x).toFixed(2)} x ${(box.max.z - box.min.z).toFixed(2)}`;
    });
    expect(new Set(outlines).size).toBe(DINO_KINDS.length);
  });

  it.each(DINO_KINDS)("makes the %s a flat piece no longer than 1.4, centred so it turns about its middle", (kind) => {
    const box = bounds(dino(kind));
    expect(box.max.x - box.min.x).toBeGreaterThan(1.1);
    expect(box.max.x - box.min.x).toBeLessThanOrEqual(1.4);
    expect(box.max.z - box.min.z).toBeGreaterThan(0.4);
    expect(box.max.z - box.min.z).toBeLessThan(1.15);
    expect(box.max.y).toBeLessThan(0.4);
    expect(Math.abs(box.min.x + box.max.x)).toBeLessThan(0.02);
    expect(Math.abs(box.min.z + box.max.z)).toBeLessThan(0.02);
    expect(painted(dino(kind), GAME_DINOS[kind]).length).toBeGreaterThan(20);
  });

  it.each(DINO_KINDS)("draws the shadow of the %s dark on its board, a little bigger than the dinosaur", (kind) => {
    const dark = painted(shadow(kind), GAME_TOYS.shadow);
    expect(dark.length).toBeGreaterThan(20);
    // Flat on the board.
    expect(spread(ys(dark))).toBeLessThan(0.005);
    const piece = bounds(dino(kind));
    expect(Math.min(...xs(dark))).toBeLessThan(piece.min.x);
    expect(Math.max(...xs(dark))).toBeGreaterThan(piece.max.x);
    expect(Math.min(...zs(dark))).toBeLessThan(piece.min.z);
    expect(Math.max(...zs(dark))).toBeGreaterThan(piece.max.z);
    expect(spread(xs(dark)) - (piece.max.x - piece.min.x)).toBeLessThan(0.14);
    expect(spread(zs(dark)) - (piece.max.z - piece.min.z)).toBeLessThan(0.14);
    // And all of it on the board.
    const board = bounds(shadow(kind));
    expect(Math.min(...xs(dark))).toBeGreaterThan(board.min.x + 0.01);
    expect(Math.max(...xs(dark))).toBeLessThan(board.max.x - 0.01);
    expect(Math.min(...zs(dark))).toBeGreaterThan(board.min.z + 0.01);
    expect(Math.max(...zs(dark))).toBeLessThan(board.max.z - 0.01);
  });

  it("points every dinosaur's nose to the right, with its back to the far side of the mat", () => {
    // The brontosaurus holds its head high at the front: its highest point is at the nose end.
    const corners = dino("brontosaurus").attributes.position;
    let top = new THREE.Vector3(0, 0, Infinity);
    for (let i = 0; i < corners.count; i++) {
      const corner = new THREE.Vector3().fromBufferAttribute(corners, i);
      if (corner.z < top.z) top = corner;
    }
    expect(top.x).toBeGreaterThan(0.3);
    // The T-rex stands tall on two legs: it is the dinosaur that is tallest for its length.
    const tallness = (kind: string) => {
      const box = bounds(dino(kind));
      return (box.max.z - box.min.z) / (box.max.x - box.min.x);
    };
    for (const kind of DINO_KINDS) {
      if (kind !== "trex" && kind !== "brontosaurus") expect(tallness("trex")).toBeGreaterThan(tallness(kind));
    }
    // The ankylosaurus is the lowest of them all.
    for (const kind of DINO_KINDS) {
      if (kind !== "ankylosaurus") expect(tallness("ankylosaurus")).toBeLessThan(tallness(kind));
    }
  });

  it("turns a shadow to face the other way in the last round: the mirror image of the first", () => {
    for (const kind of DINO_KINDS) {
      const straight = painted(shadow(kind), GAME_TOYS.shadow);
      const turned = painted(shadow(kind, true), GAME_TOYS.shadow);
      expect(turned.length).toBe(straight.length);
      // The same corners, each as far to the left as it was to the right. (Which triangles join them may differ.)
      const places = (corners: THREE.Vector3[], side: number) =>
        [...new Set(corners.map((corner) => `${(corner.x * side).toFixed(4)},${corner.z.toFixed(4)}`.replace(/-0\.0000/g, "0.0000")))].sort();
      expect(places(turned, -1)).toEqual(places(straight, 1));
      // Not the same shape again: a dinosaur has a head end and a tail end.
      expect(signature(turned)).not.toBe(signature(straight));
    }
  });

  it("turns a dinosaur over to lie on a shadow that faces the other way", () => {
    for (const kind of DINO_KINDS) {
      expect(restPose("shadows", { kind }, 0, 1).turnedOver).toBe(false);
      expect(restPose("shadows", { kind, shows: [SHADOW_TURNED] }, 0, 1).turnedOver).toBe(true);
      const pose = restPose("shadows", { kind }, 0, 1);
      expect(pose.x).toBe(0);
      expect(pose.z).toBe(0);
      expect(pose.scale).toBe(1);
    }
    // No other game turns its pieces over.
    expect(restPose("colors", { kind: "red" }, 0, 1).turnedOver).toBe(false);
    expect(restPose("sizes", { kind: "big" }, 0, 1).turnedOver).toBe(false);
  });

  it("gives a dinosaur an eye on both of its sides, so it still has one when it is turned over", () => {
    for (const kind of DINO_KINDS) {
      const piece = dino(kind);
      const eyes = painted(piece, "#3b2a33");
      const top = eyes.filter((corner) => corner.y > bounds(piece).max.y * 0.5);
      const under = eyes.filter((corner) => corner.y < bounds(piece).max.y * 0.5);
      expect(top.length).toBeGreaterThan(0);
      expect(under.length).toBe(top.length);
    }
  });

  it("keeps a dinosaur and its board light enough for five of each", () => {
    for (const kind of DINO_KINDS) {
      expect(triangles(dino(kind)), kind).toBeLessThan(2600);
      expect(triangles(shadow(kind)), kind).toBeLessThan(1600);
    }
  });
});

describe("Benny's branches", () => {
  /** Every branch the game can ask for: up to five leaves, of which he ate some and at most four are left. */
  const BRANCHES: [number, number][] = [];
  for (let had = 1; had <= MOST_LEAVES; had++) {
    for (let eaten = 1; eaten <= 3; eaten++) {
      if (had - eaten >= 0 && had - eaten <= 4) BRANCHES.push([had, eaten]);
    }
  }
  const leaves = (had: number, eaten: number) => painted(branch(had, eaten), GAME_TOYS.branchLeaf);
  const stubs = (had: number, eaten: number) => painted(branch(had, eaten), GAME_TOYS.branchStub);

  it("grows a whole green leaf for every leaf that is left, and leaves a bare stalk for every one Benny ate", () => {
    const oneLeaf = leaves(2, 1).length;
    const oneStub = stubs(2, 1).length;
    expect(oneLeaf).toBeGreaterThan(10);
    expect(oneStub).toBeGreaterThan(3);
    for (const [had, eaten] of BRANCHES) {
      expect(leaves(had, eaten).length, `${had} - ${eaten}`).toBe((had - eaten) * oneLeaf);
      expect(stubs(had, eaten).length, `${had} - ${eaten}`).toBe(eaten * oneStub);
    }
  });

  it("makes a leaf much bigger than a bare stalk, so what is left is easy to count", () => {
    const leaf = leaves(2, 1);
    const stub = stubs(2, 1);
    expect(spread(zs(leaf))).toBeGreaterThan(spread(zs(stub)) * 2);
    expect(spread(xs(leaf))).toBeGreaterThan(0.15);
  });

  it("has Benny eat from the tip: the leaves that are left grow at the thick end", () => {
    for (const [had, eaten] of BRANCHES) {
      if (had === eaten) continue;
      expect(Math.max(...xs(leaves(had, eaten))), `${had} - ${eaten}`).toBeLessThan(Math.min(...xs(stubs(had, eaten))) + 0.12);
    }
  });

  it("spreads the leaves apart, so each can be counted by itself", () => {
    const five = leaves(5, 1);
    // Four leaves, each in a place of its own along the branch.
    const places = new Set(five.map((corner) => Math.round(corner.x * 4)));
    expect(places.size).toBeGreaterThanOrEqual(4);
    expect(spread(xs(five))).toBeGreaterThan(0.7);
  });

  it("keeps every branch as long as the mat allows, and all of them equally long", () => {
    const shape = stageShape("subtracting");
    const first = bounds(branch(3, 1));
    for (const [had, eaten] of BRANCHES) {
      const box = bounds(branch(had, eaten));
      expect(box.max.x - box.min.x).toBeLessThanOrEqual(1.7);
      expect(box.max.x - box.min.x).toBeLessThan(shape.itemSpacing);
      expect(box.max.x - box.min.x).toBeCloseTo(first.max.x - first.min.x, 5);
      expect(triangles(branch(had, eaten))).toBeLessThan(1500);
    }
  });

  it("writes the numbers from zero to four on the tiles, zero included", () => {
    for (const n of ["0", "1", "2", "3", "4"]) {
      const tile = targetGeometry("subtracting", { kind: n });
      expect(painted(tile, GAME_TOYS.numeral).length, n).toBeGreaterThan(0);
      expect(GAME_NUMBERS[n], n).toBeDefined();
    }
    const zero = signature(painted(targetGeometry("subtracting", { kind: "0" }), GAME_TOYS.numeral));
    const three = signature(painted(targetGeometry("subtracting", { kind: "3" }), GAME_TOYS.numeral));
    expect(zero).not.toBe(three);
  });

  it("shrinks a branch to fit the spot on its number tile", () => {
    const pose = restPose("subtracting", { kind: "2" }, 0, 1);
    expect(pose.x).toBeGreaterThan(0.3);
    expect(pose.y).toBeGreaterThan(TILE_HEIGHT);
    const box = bounds(branch(5, 2));
    expect((box.max.x - box.min.x) * pose.scale).toBeLessThan(0.7);
  });
});

describe("Annie's palettes and paint pots", () => {
  it.each(MIXES)("puts the two paints that make %s side by side on a palette, the first one on the left", (kind) => {
    const [first, second] = MIX_RECIPES[kind];
    for (const [left, right] of [
      [first, second],
      [second, first],
    ] as const) {
      const piece = palette(left, right);
      const leftBlob = painted(piece, GAME_PAINTS[left]);
      const rightBlob = painted(piece, GAME_PAINTS[right]);
      expect(leftBlob.length).toBeGreaterThan(20);
      expect(rightBlob.length).toBe(leftBlob.length);
      expect(Math.max(...xs(leftBlob))).toBeLessThan(0);
      expect(Math.min(...xs(rightBlob))).toBeGreaterThan(0);
      // Two big dabs: easy to tell apart, and neither bigger than the other.
      expect(spread(xs(leftBlob))).toBeGreaterThan(0.28);
      expect(spread(xs(leftBlob))).toBeCloseTo(spread(xs(rightBlob)), 5);
    }
  });

  it("makes all the palettes alike but for the paint on them", () => {
    const wood = (piece: THREE.BufferGeometry) => ({
      box: bounds(piece).clone(),
      top: signature(painted(piece, GAME_TOYS.palette)),
      hole: signature(painted(piece, GAME_TOYS.paletteHole)),
    });
    const first = wood(palette("red", "yellow"));
    expect(first.top.length).toBeGreaterThan(0);
    expect(first.hole.length).toBeGreaterThan(0);
    for (const kind of MIXES) {
      const [a, b] = MIX_RECIPES[kind];
      const own = wood(palette(a, b));
      // A mark on the paint (see colourMarks.ts) may stand up a hair higher.
      expect(own.box.min.distanceTo(first.box.min) + own.box.max.distanceTo(first.box.max), kind).toBeLessThan(0.02);
      expect(own.top, kind).toBe(first.top);
      expect(own.hole, kind).toBe(first.hole);
    }
  });

  it.each(MIXES)("fills a pot to the brim with %s paint, in plain sight from above", (kind) => {
    const paint = painted(pot(kind), GAME_MIXES[kind]);
    expect(paint.length).toBeGreaterThan(20);
    const box = bounds(pot(kind));
    expect(Math.max(...ys(paint))).toBeGreaterThan(box.max.y * 0.7);
    // The paint fills most of the mouth of the pot.
    expect(spread(xs(paint))).toBeGreaterThan((box.max.x - box.min.x) * 0.6);
  });

  it("makes all the pots alike but for the paint in them and the picture that lies on it", () => {
    /** Without what lies on the paint, inside the pot's mouth. */
    const bare = (kind: MixKind) => {
      const rest = unpainted(pot(kind), [GAME_MIXES[kind]]);
      const kept: number[] = [];
      for (let i = 0; i < rest.length; i += 6) if (rest[i + 1] < POT_PAINT_LEVEL - 1e-4 || Math.hypot(rest[i], rest[i + 2]) > 0.45) kept.push(...rest.slice(i, i + 6));
      return kept;
    };
    const first = bare("orange");
    expect(first.length).toBeGreaterThan(600);
    for (const kind of MIXES) expect(bare(kind), kind).toEqual(first);
  });

  it("gives the five mixed colours and the four paints nine colours that are all different", () => {
    const all = [...Object.values(GAME_PAINTS), ...Object.values(GAME_MIXES)];
    expect(new Set(all).size).toBe(9);
  });

  it("lays a palette, made smaller, on top of the paint in its pot", () => {
    const pose = restPose("mixing", { kind: "green" }, 0, 1);
    // The paint in the pot, without the drops that run down its side.
    const mouth = painted(pot("green"), GAME_MIXES.green).filter((corner) => Math.abs(corner.y - POT_PAINT_LEVEL) < 1e-6);
    expect(mouth.length).toBeGreaterThan(20);
    const box = bounds(palette("yellow", "blue"));
    expect(pose.y).toBeGreaterThan(Math.max(...ys(mouth)) - 0.02);
    expect(pose.y).toBeLessThan(bounds(pot("green")).max.y + 0.1);
    expect((box.max.x - box.min.x) * pose.scale).toBeLessThan(spread(xs(mouth)));
    expect(pose.scale).toBeGreaterThan(0.4);
  });

  it("keeps palettes and pots light enough for five of each", () => {
    for (const kind of MIXES) {
      const [a, b] = MIX_RECIPES[kind];
      expect(triangles(palette(a, b)), kind).toBeLessThan(1400);
      expect(triangles(pot(kind)), kind).toBeLessThan(1400);
    }
  });
});

describe("the sparkles of the Dino Valley games", () => {
  it("sparkles in the colour of the egg, the dinosaur, the number or the paint that was matched", () => {
    expect(sparkleColor("halves", "blue-stripes")).toBe(GAME_EGGS.blue.shell);
    expect(sparkleColor("halves", "yellow-spots")).toBe(GAME_EGGS.yellow.shell);
    expect(sparkleColor("shadows", "trex")).toBe(GAME_DINOS.trex);
    expect(sparkleColor("subtracting", "0")).toBe(GAME_NUMBERS["0"]);
    expect(sparkleColor("subtracting", "4")).toBe(GAME_NUMBERS["4"]);
    expect(sparkleColor("mixing", "purple")).toBe(GAME_MIXES.purple);
    expect(sparkleColor("mixing", "sky")).toBe(GAME_MIXES.sky);
  });
});
