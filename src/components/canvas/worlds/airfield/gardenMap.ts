/**
 * The World Garden as Milo sees it from up in the air while World Post is
 * played: a map to read. The animals of the hedges grow and lie down on round
 * plates, their faces to the sky; a lawn can be lit up from coast to coast;
 * and each has its name on a card. Nothing here knows about React.
 */
import * as THREE from "three";
import { clamp, lerp, smoothstep } from "@/game/core/math";
import { continent, type ContinentId } from "@/game/world/airfield/continents";
import { HEDGE_ANIMALS, type HedgeAnimalSpec } from "@/game/world/airfield/layout";
import type { Point2 } from "@/game/world/types";
import { detailFor, type Sight } from "../../lib/detail";
import { disc, merge, part, turned, withoutMarks } from "../../lib/geometry";
import { flatGlyph } from "../../minigames/glyphs";
import { buildAnimal, buildFoot, farAnimalSteps, HEDGE_FAR } from "./hedges";
import { type Geo, roundedRect, slab } from "./kit";
import { PAINT, PLATE_COAT } from "./palette";
import { buildPatch } from "./skyPieces";

// ---------------------------------------------------------------------------
// The plates, and the animals on them
// ---------------------------------------------------------------------------

/** A plate: how far it reaches, how much of that the animal may fill, how high it is over the water, and how thick the animal lies on it. */
export const PLATE = { radius: 4.4, face: 3.9, top: 0.75, animal: 0.9 } as const;

const SIDES = 28;

/** A round plate with a white edge, its middle at the origin. */
export function buildPlate(): Geo {
  const { radius, top } = PLATE;
  return merge([
    part(turned([[radius, -0.2], [radius, top - 0.08], [radius - 0.08, top], [radius - 0.42, top], [radius - 0.44, top - 0.05]], SIDES), PLATE_COAT.rim),
    part(disc(radius - 0.43, SIDES), PLATE_COAT.face, { p: [0, top - 0.05, 0] }),
  ]);
}

/** How an animal lies: about which point of it, so many times as big as it stands, and pressed so flat. */
export interface Lying {
  x: number;
  y: number;
  back: number;
  big: number;
  flat: number;
}

/** How one of them fills its plate. */
export function lyingOf(figure: Geo): Lying {
  figure.computeBoundingBox();
  const { min, max } = figure.boundingBox!;
  const [x, y] = [(min.x + max.x) / 2, (min.y + max.y) / 2];
  const { position } = figure.attributes;
  let reach = 0;
  for (let i = 0; i < position.count; i++) reach = Math.max(reach, Math.hypot(position.getX(i) - x, position.getY(i) - y));
  // Its back lies a little way in the plate, so that it does not seem to float.
  return { x, y, back: min.z, big: PLATE.face / reach, flat: (PLATE.animal + SUNK) / (max.z - min.z) };
}
const SUNK = 0.1;
/** How high it hops as it lies down. */
const HOP = 0.7;

const anchor = new THREE.Vector3();
const turn = new THREE.Quaternion();
const tip = new THREE.Quaternion();
const size = new THREE.Vector3();
const middle = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);
const EAST = new THREE.Vector3(1, 0, 0);

/** Where an animal is, `share` of the way from standing on its foot to lying on its plate. */
export function poseOf({ x, y, z, yaw }: HedgeAnimalSpec, lying: Lying, share: number, out: THREE.Matrix4): THREE.Matrix4 {
  const falls = smoothstep(0, 1, clamp(share, 0, 1));
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  // It turns about the middle of its back, which goes from over its foot to the middle of its plate, with a hop, or its feet would dip into the lawn.
  const from = { x: x + sin * lying.back + cos * lying.x, y: y + lying.y, z: z + cos * lying.back - sin * lying.x };
  anchor.set(lerp(from.x, x, falls), lerp(from.y, PLATE.top - SUNK, falls) + Math.sin(falls * Math.PI) * HOP, lerp(from.z, z, falls));
  turn.setFromAxisAngle(UP, yaw * (1 - falls)).multiply(tip.setFromAxisAngle(EAST, (-Math.PI / 2) * falls));
  // How big it is follows `share` itself, that it may spring a little.
  const grown = lerp(1, lying.big, share);
  size.set(grown, grown, lerp(1, lying.flat, falls));
  return out.compose(anchor, turn, size).multiply(middle.makeTranslation(-lying.x, -lying.y, -lying.back));
}

/** Room that is kept for the simpler shapes of all seven, in triangles, so that what is there already need not be sent to the graphics chip again when they come. */
const FAR_ROOM = 7_000;

/** The seven animals and their feet, drawn in one go, each of them to be laid down by itself, and in a simpler shape the further off (see `farSteps`). */
export class AnimalBatch {
  readonly mesh: THREE.BatchedMesh;
  private readonly lying: Lying[];
  /** How far each lies as it is drawn. */
  private readonly drawn = HEDGE_ANIMALS.map(() => 0);
  /** The shape of each from close by and from further off, once that is made, and which of the two is drawn. */
  private readonly shapes: number[][];
  private readonly level = HEDGE_ANIMALS.map(() => 0);
  private readonly matrix = new THREE.Matrix4();

  constructor(material: THREE.Material) {
    const flat = (model: Geo) => (model.index ? model.toNonIndexed() : model);
    const [animals, feet] = [buildAnimal, buildFoot].map((build) => HEDGE_ANIMALS.map(({ animal }) => flat(build(animal))));
    const models = [...animals, ...feet];
    this.mesh = new THREE.BatchedMesh(models.length, models.reduce((sum, model) => sum + model.attributes.position.count, FAR_ROOM * 3), 0, material);
    this.mesh.name = "the animals clipped out of hedges";
    this.mesh.frustumCulled = false;
    this.mesh.sortObjects = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.lying = animals.map(lyingOf);
    const ids = models.map((model) => this.mesh.addGeometry(withoutMarks(model)));
    for (const id of ids) this.mesh.addInstance(id);
    this.shapes = HEDGE_ANIMALS.map((_, i) => [ids[i]]);
    for (const model of models) model.dispose();
    HEDGE_ANIMALS.forEach((spec, i) => {
      this.mesh.setMatrixAt(i, poseOf(spec, this.lying[i], 0, this.matrix));
      this.mesh.setMatrixAt(HEDGE_ANIMALS.length + i, this.matrix.makeRotationY(spec.yaw).setPosition(spec.x, spec.y, spec.z));
    });
  }

  /** Lays each of them down so far. */
  lay(shares: readonly number[]): void {
    HEDGE_ANIMALS.forEach((spec, i) => {
      if (shares[i] === this.drawn[i]) return;
      this.drawn[i] = shares[i];
      this.mesh.setMatrixAt(i, poseOf(spec, this.lying[i], shares[i], this.matrix));
    });
  }

  /** Makes their simpler shapes for further off, a short step at a time. Wait for `simplifierReady` first. */
  *farSteps(): Generator<void, void, void> {
    for (const [i, { animal }] of HEDGE_ANIMALS.entries()) {
      const far = yield* farAnimalSteps(animal);
      yield;
      this.shapes[i].push(this.mesh.addGeometry(withoutMarks(far)));
      far.dispose();
      yield;
    }
  }

  /** Draws each of them in the shape that is fine enough from where the eye is. */
  see(eye: THREE.Vector3, sight: Sight): void {
    HEDGE_ANIMALS.forEach(({ x, y, z }, i) => {
      if (this.shapes[i].length < 2) return;
      // One that has grown on its plate is out by as much more.
      const out = HEDGE_FAR * lerp(1, this.lying[i].big, this.drawn[i]);
      const level = detailFor([0, out], Math.hypot(eye.x - x, eye.y - y, eye.z - z), sight, this.level[i]);
      if (level === this.level[i]) return;
      this.level[i] = level;
      this.mesh.setGeometryIdAt(i, this.shapes[i][level]);
    });
  }

  dispose(): void {
    this.mesh.dispose();
  }
}

// ---------------------------------------------------------------------------
// The lawns, lit up
// ---------------------------------------------------------------------------

/** The line of light along a coast: half as broad as this, and so high that it lies over the flowers. */
export const COAST = { half: 0.36, y: 0.55 } as const;

/** Light over a whole lawn and all the islands that belong to it, white, to be tinted. */
export const buildFill = (id: ContinentId): Geo => merge(continent(id).lands.map((outline) => buildPatch(outline, PAINT.white))).translate(0, COAST.y - 0.03, 0);

/** And along its coasts, white as well: a straight piece at every edge and a round one at every corner. */
export function buildCoast(id: ContinentId): Geo {
  const { half, y } = COAST;
  const parts = continent(id).lands.flatMap((outline) =>
    outline.flatMap((a, i): Geo[] => {
      const b = outline[(i + 1) % outline.length];
      const long = Math.hypot(b.x - a.x, b.z - a.z);
      const [x, z] = [(-(b.z - a.z) / long) * half, ((b.x - a.x) / long) * half];
      const corners: Point2[] = [{ x: a.x + x, z: a.z + z }, { x: b.x + x, z: b.z + z }, { x: b.x - x, z: b.z - z }, { x: a.x - x, z: a.z - z }];
      return [buildPatch(corners, PAINT.white), part(disc(half, 8), PAINT.white, { p: [a.x, 0, a.z] })];
    }),
  );
  return merge(parts).translate(0, y, 0);
}

/** How strong the light is over the lawn, and along its coast. */
const GLOW = { lawn: 0.2, coast: 0.95 } as const;

/** Both in one piece, for a material that is seen through and tints it: the lawn itself is still to be seen, and its shape stands out. */
export function buildLight(id: ContinentId): Geo {
  const parts = [[buildFill(id), GLOW.lawn], [buildCoast(id), GLOW.coast]] as const;
  const strong = parts.flatMap(([part, much]) => Array.from({ length: (part.index ?? part.attributes.position).count }, () => much));
  const light = merge(parts.map(([part]) => (part.index ? part.toNonIndexed() : part)));
  light.setAttribute("color", new THREE.BufferAttribute(new Float32Array(strong.flatMap((much) => [1, 1, 1, much])), 4));
  return light;
}

// ---------------------------------------------------------------------------
// The names
// ---------------------------------------------------------------------------

/** The cards with the names: how tall and how heavy the letters are, how far one is from the next (in letters' heights, from the middle of a stroke) and one line from the next, how much card there is round them, and how high it lies. */
export const NAME = { size: 2.5, weight: 0.25, space: 0.34, line: 3.6, margin: 0.6, corner: 0.6, top: 0.8, gap: 0.4 } as const;

/** The name as it is written, a word on each line. */
export const linesOf = (id: ContinentId): string[] => continent(id).name.toUpperCase().split(" ");

/** What is written on a card, lying flat, its middle at the origin. */
const written = (id: ContinentId): Geo => {
  const lines = linesOf(id);
  return merge(lines.map((line, i) => part(flatGlyph(line, NAME.size, NAME.weight, NAME.space), PAINT.ink, { p: [0, NAME.top + 0.02, (i - (lines.length - 1) / 2) * NAME.line] })));
};

/** Half as wide and half as deep as this is the card that a piece of writing fits on. */
function cardFor(text: Geo): { x: number; z: number } {
  text.computeBoundingBox();
  const { min, max } = text.boundingBox!;
  return { x: Math.max(max.x, -min.x) + NAME.margin, z: Math.max(max.z, -min.z) + NAME.margin };
}

/** The name of a continent on its card, its middle at the origin. */
export function buildName(id: ContinentId): Geo {
  const text = written(id);
  const { x, z } = cardFor(text);
  return merge([...slab(roundedRect(x, z, NAME.corner), -0.2, NAME.top, 0, PAINT.cream), text]);
}

/** The middle of a card on the map, and half of how wide and how deep it is. */
export interface NameCard extends Point2 {
  halfX: number;
  halfZ: number;
}

/** Where the card of a continent lies: under the plate of its animal; but over it for Europe, or it would cover the north of Africa, and beside it on the narrow strip of Antarctica. That of North America lies a little to the west, clear of its neighbour. */
export function nameCard(id: ContinentId): NameCard {
  const { x, z } = HEDGE_ANIMALS.find((spec) => spec.continent === id)!;
  const text = written(id);
  const card = cardFor(text);
  text.dispose();
  const from = PLATE.radius + NAME.gap;
  const at = id === "antarctica" ? { x: x - from - card.x, z } : { x: id === "north-america" ? x - 1 : x, z: z + (id === "europe" ? -1 : 1) * (from + card.z) };
  return { ...at, halfX: card.x, halfZ: card.z };
}
