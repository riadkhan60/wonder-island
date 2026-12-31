/** How Sparkle Reef looks: the water over it, its light, the deep all round and the paint on its sand. */
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import { once } from "@/game/core/once";
import { fbm2D } from "@/game/core/noise";
import { waysTo } from "@/game/world/curves";
import { WORLD } from "@/game/world/reef/config";
import { ANCHOR, ARCH_PILLARS, BRAIN_CORALS, CHEST, DEN, GANGPLANK, GIANT_ANEMONES, HELMET, HOME, NPCS, SHIP, STEPS, VENTS } from "@/game/world/reef/layout";
import { CORAL_SIZE, getScenery } from "@/game/world/reef/scenery";
import { KELP_FOREST, PATHS, RIDGE } from "@/game/world/reef/sites";
import { ridgeLift } from "@/game/world/reef/terrain";
import { dress } from "../../lib/look";
import { sharedUniforms } from "../../lib/materials";
import { addLayers, borderOf } from "../../world/groundMaterial";
import { inLayers, tread } from "../layers";
import type { ShadeSpot, WorldLook } from "../types";
import { GARDEN_SAND, GROUND, LIGHT, SKY, WATER } from "./palette";

const sand = new THREE.Color(GROUND.sand);
const sandLight = new THREE.Color(GROUND.sandLight);
const sandDeep = new THREE.Color(GROUND.sandDeep);
const trail = new THREE.Color(GROUND.trail);
const shadeColour = new THREE.Color(GROUND.shade);
const kelpFloor = new THREE.Color(GROUND.kelpFloor);
const ridge = new THREE.Color(GROUND.ridge);
const ridgeTop = new THREE.Color(GROUND.ridgeTop);
const shelf = new THREE.Color(GROUND.shelf);
const shallows = new THREE.Color(GROUND.shallows);
const seaBed = new THREE.Color(GROUND.seaBed);

/** The paths, and a little way from them to everybody who stands beside one. */
const WAYS = [...PATHS, ...waysTo(PATHS, NPCS)];

/** How far the coloured sand of a little garden reaches, in metres, and how much of its colour it takes on. */
const GARDEN = { reach: 3.6, colour: 0.6 } as const;
const gardens = once(() => getScenery().gardens.map(({ x, z, tint }) => ({ x, z, color: new THREE.Color(GARDEN_SAND[tint]) })));

/** The sand of a garden is coloured, with a ragged edge: the garden is one place, and not a few things on a bare floor. */
function plantGardens(color: THREE.Color, x: number, z: number, height: number): void {
  if (height < 0.6) return;
  for (const garden of gardens()) {
    const dx = x - garden.x;
    const dz = z - garden.z;
    if (Math.abs(dx) > GARDEN.reach + 1 || Math.abs(dz) > GARDEN.reach + 1) continue;
    const far = Math.hypot(dx, dz) + (fbm2D(x * 0.5, z * 0.5, WORLD.seed + 13, 2) - 0.5) * 2.4;
    color.lerp(garden.color, smoothstep(GARDEN.reach, GARDEN.reach * 0.35, far) * GARDEN.colour);
  }
}

const paintGround = inLayers((color, { x, z, height: h, steepness, shade }, layers) => {
  // Pale sand: lighter where the current has washed it clean, a shade deeper in the hollows.
  const wide = fbm2D(x * 0.05 + 7, z * 0.05 - 3, WORLD.seed + 9, 2);
  color.copy(sand).lerp(sandDeep, smoothstep(0.52, 0.72, wide) * 0.8);
  color.lerp(sandLight, smoothstep(0.48, 0.28, wide) * 0.85);

  // Slopes are a shade deeper, which gives the mounds their shape.
  color.lerp(sandDeep, smoothstep(0.02, 0.14, steepness) * 0.7);

  // The floor of the kelp forest is green with moss, with a ragged edge.
  const fromForest = Math.hypot(x - KELP_FOREST.x, z - KELP_FOREST.z) + (wide - 0.5) * 2.5;
  color.lerp(kelpFloor, smoothstep(KELP_FOREST.radius + 2.2, KELP_FOREST.radius - 1.6, fromForest) * 0.92);

  plantGardens(color, x, z, h);

  // The coral ridge is old lilac coral, paler along its top.
  const lift = ridgeLift(x, z) / RIDGE.height;
  color.lerp(ridge, smoothstep(0.04, 0.4, lift) * 0.92);
  color.lerp(ridgeTop, smoothstep(0.72, 0.98, lift) * 0.9);

  // Soft shade round the foot of whatever stands on the sand.
  color.lerp(shadeColour, Math.min(1, shade * 2));

  // Trails of pink coral sand.
  tread(layers, trail, WAYS, x, z);

  // Where the sand slopes down into the deep it turns blue, then as blue as the water over it.
  for (const layer of [color, layers.under]) {
    layer.lerp(shelf, smoothstep(0.95, 0.3, h) * 0.9);
    layer.lerp(shallows, smoothstep(0.35, -0.3, h));
    layer.lerp(seaBed, smoothstep(-0.45, -1.5, h));
  }
});

/** Soft shade round the foot of the corals, the big rocks, the sunken ship and every landmark that stands on the sand. */
function shadeSpots(): ShadeSpot[] {
  const { corals, rocks } = getScenery();
  const spots: ShadeSpot[] = [
    ...corals.map((coral) => ({ x: coral.x, z: coral.z, radius: CORAL_SIZE[coral.kind].reach * coral.scale * 1.8 })),
    ...rocks.filter((rock) => rock.solid).map((rock) => ({ x: rock.x, z: rock.z, radius: rock.scale * 2.1 })),
    ...STEPS.map((step) => ({ x: step.x, z: step.z, radius: step.radius * 1.7 })),
    ...VENTS.map((vent) => ({ x: vent.x, z: vent.z, radius: vent.capRadius * 1.6 })),
    ...BRAIN_CORALS.map((coral) => ({ x: coral.x, z: coral.z, radius: coral.radius * 2.2 })),
    ...ARCH_PILLARS.map((pillar) => ({ x: pillar.x, z: pillar.z, radius: pillar.radius * 2.4 })),
    ...GIANT_ANEMONES.map((anemone) => ({ x: anemone.x, z: anemone.z, radius: anemone.radius * 2.4 })),
    ...[DEN, ANCHOR, CHEST, HELMET].map((thing) => ({ x: thing.x, z: thing.z, radius: thing.radius * 1.8 })),
    { x: HOME.x, z: HOME.z, radius: HOME.radius * 1.7 },
  ];
  // The ship throws one long shade, from the tip of its bow to its stern, and its gangplank a narrow one.
  for (let along = SHIP.bow; along <= SHIP.sternTo; along += 1.5) {
    spots.push({ x: SHIP.x + along * SHIP.dirX, z: SHIP.z + along * SHIP.dirZ, radius: SHIP.halfBeam * (along < SHIP.deckFrom ? 1.5 : 2.1) });
  }
  for (const along of [-0.3, 0, 0.3]) {
    spots.push({ x: GANGPLANK.x + GANGPLANK.dirX * GANGPLANK.length * along, z: GANGPLANK.z + GANGPLANK.dirZ * GANGPLANK.length * along, radius: GANGPLANK.width * 1.2 });
  }
  return spots;
}

/**
 * The sand of the sea bed. It is the shared floor, painted the same way, plus
 * the net of light that sunshine throws on the bottom of clear water: bright,
 * wobbly lines that drift and never keep still.
 */
const soil = { value: new THREE.Vector3(0.12, 0, 0.24) };
const border = { value: borderOf(GROUND.pathBorder) };
const sandMaterial = dress(new THREE.MeshLambertMaterial({ vertexColors: true }), "ground", "reef-sand", (shader) => {
  shader.uniforms.uTime = sharedUniforms.uTime;
  shader.uniforms.uSway = sharedUniforms.uSway;
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
      varying vec2 vSandAt;`,
    )
    .replace(
      "#include <begin_vertex>",
      /* glsl */ `#include <begin_vertex>
      vSandAt = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
      uniform float uTime;
      uniform float uSway;
      varying vec2 vSandAt;`,
    )
    .replace(
      "#include <color_fragment>",
      /* glsl */ `#include <color_fragment>
      {
        // Three slow waves that bend one another. Light gathers along the lines where they cancel out.
        vec2 at = vSandAt * 0.5;
        float time = uTime * uSway;
        float first = sin( at.x * 1.7 + sin( at.y * 1.3 + time * 0.55 ) * 1.5 + time * 0.4 );
        float second = sin( at.y * 1.9 + sin( at.x * 1.1 - time * 0.45 ) * 1.5 - time * 0.35 );
        float third = sin( ( at.x + at.y ) * 1.2 + sin( ( at.x - at.y ) * 0.9 + time * 0.6 ) * 1.3 + time * 0.25 );
        float lines = 1.0 - abs( first + second + third ) / 3.0;
        float net = lines * lines;
        net *= net;
        net *= net;
        // A touch darker between the lines, brighter on them: the sand keeps its own colour.
        diffuseColor.rgb *= 0.9 + net * 0.36;
      }`,
    );
  // The paint in its two layers goes in where the shared colour stood, before the light falls on it.
  addLayers(shader, soil, border);
});
sandMaterial.name = "reef-sand";

export const REEF_LOOK: WorldLook = {
  sky: SKY,
  // Water is not air: what is far away fades into the blue long before it would on land.
  fogRange: [14, 170],
  light: {
    sun: LIGHT.sun,
    sunStrength: 2.3,
    skyBounce: LIGHT.skyBounce,
    groundBounce: LIGHT.groundBounce,
    bounceStrength: 2,
  },
  water: { ...WATER, below: true },
  // No clouds down here.
  cloud: null,
  blobShadow: "#4f7896",
  shadeSpots,
  paintGround,
  pathBorder: GROUND.pathBorder,
  groundMaterial: sandMaterial,
};
