import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { openings } from "@/test/openings";
import { insideOutPieces } from "@/test/models";
import * as softAnimals from "../world/softAnimals";
import * as beach from "./beach/models";
import * as castle from "./castle/castleModels";
import * as park from "./castle/parkModels";
import * as ponies from "./castle/ponies";
import * as canyon from "./canyon/landmarks";
import * as forest from "./forest/models";
import * as fair from "./funfair/landmarks";
import * as fairRides from "./funfair/riding";
import * as turning from "./funfair/turning";
import * as garden from "./garden/landmarks";
import * as harbourBoats from "./harbour/boats";
import * as harbour from "./harbour/landmarks";
import * as jungle from "./jungle/models";
import * as meadow from "./meadow/models";
import * as moon from "./moon/models";
import * as peaks from "./peaks/models";
import * as railway from "./railway/landmarks";
import * as reefLife from "./reef/creatures";
import * as reefSights from "./reef/landmarks";
import * as reef from "./reef/models";
import * as savanna from "./savanna/models";
import * as snow from "./snow/models";
import * as town from "./town/models";
import * as valley from "./valley/models";

/** All that makes a model without being told anything, by what it is called. Of a thing in several parts, its lights and panes are left out: they are made to be seen through. */
function modelsOf(island: string, made: Record<string, unknown>): [string, THREE.BufferGeometry][] {
  return Object.entries(made).flatMap(([name, build]): [string, THREE.BufferGeometry][] => {
    if (!name.startsWith("build") || typeof build !== "function" || build.length > 0) return [];
    const parts: THREE.BufferGeometry[] = [];
    const gather = (thing: unknown, under: string) => {
      if (!thing || typeof thing !== "object" || /glow|glass|shadow/i.test(under)) return;
      if (thing instanceof THREE.BufferGeometry) parts.push(thing);
      else for (const [key, value] of Object.entries(thing)) gather(value, key);
    };
    gather(build(), name);
    const whole = new THREE.BufferGeometry();
    whole.setAttribute("position", new THREE.Float32BufferAttribute(parts.flatMap((part) => Array.from((part.index ? part.toNonIndexed() : part).attributes.position.array)), 3));
    return parts.length === 0 ? [] : [[`${island}: ${name}`, whole]];
  });
}

const MODELS = [
  ...modelsOf("shared", softAnimals),
  ...modelsOf("forest", forest),
  ...modelsOf("snow", snow),
  ...modelsOf("beach", beach),
  ...modelsOf("meadow", meadow),
  ...modelsOf("valley", valley),
  ...modelsOf("peaks", peaks),
  ...modelsOf("savanna", savanna),
  ...modelsOf("jungle", jungle),
  ...modelsOf("moon", moon),
  ...modelsOf("reef", reef),
  ...modelsOf("reef", reefLife),
  ...modelsOf("reef", reefSights),
  ...modelsOf("canyon", canyon),
  ...modelsOf("town", town),
  ...modelsOf("railway", railway),
  ...modelsOf("harbour", harbour),
  ...modelsOf("harbour", harbourBoats),
  // A wharf boat is only ever seen put together from its lengths.
  ...modelsOf("harbour", { buildWharfBoat: () => (["stern", "middle", "bow"] as const).map((which, i) => harbourBoats.buildBoatLength(which).translate(0, 0, i)) }),
  ...modelsOf("garden", garden),
  ...modelsOf("castle", castle),
  ...modelsOf("castle", park),
  ...modelsOf("castle", ponies),
  ...modelsOf("funfair", fair),
  ...modelsOf("funfair", fairRides),
  ...modelsOf("funfair", turning),
];

/** How much of what one sees of a model, walking round it and looking a little down on it, is the far side of its own faces: a hole, for the far side of a face is not drawn. */
function holes(model: THREE.BufferGeometry): number {
  model.computeBoundingSphere();
  const { center, radius } = model.boundingSphere!;
  const [down, far, wide] = [0.42, radius * 2.6, 96];
  let most = 0;
  for (let k = 0; k < 8; k++) {
    const round = (k / 8) * Math.PI * 2 + 0.2;
    const flat = Math.cos(down) * far;
    const eye = { x: center.x + Math.sin(round) * flat, y: center.y + Math.sin(down) * far, z: center.z + Math.cos(round) * flat };
    most = Math.max(most, openings(model, { ...eye, lookX: center.x, lookY: center.y, lookZ: center.z }, 1, wide).length);
  }
  return most / (wide * wide);
}

/** What is open on a side nobody comes to, or as thin as a leaf, and why. */
const OPEN: Record<string, string> = {
  "jungle: buildFern": "fronds as thin as a leaf, bent up to the light",
  "jungle: buildFallsSheet": "a sheet of water, drawn from both sides",
  "jungle: buildCliffFace": "a coat of rock on the hill behind it",
  "jungle: buildFallsRock": "the same coat of rock, with the stones at its foot",
  "reef: buildBubble": "a disc that is always turned to the lens",
};

describe("every model of the islands is drawn from its outside", () => {
  it("has enough to look at", () => expect(MODELS.length).toBeGreaterThan(200));

  it("has no piece turned inside out, but for the linings of hollow things", () => {
    const wrong = MODELS.flatMap(([name, model]) => insideOutPieces(model).map((piece) => `${name} ${piece}`));
    expect(wrong).toEqual([]);
  });

  it("shows no holes to somebody who walks round it", () => {
    const seen = MODELS.map(([name, model]) => ({ name, share: holes(model) })).filter(({ name, share }) => share > 0.005 && !(name in OPEN));
    expect(seen.map(({ name, share }) => `${name}: ${(share * 100).toFixed(1)} %`)).toEqual([]);
  }, 120_000);
});
