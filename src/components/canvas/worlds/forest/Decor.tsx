"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { createRng } from "@/game/core/rng";
import { WORLD } from "@/game/world/forest/config";
import {
  getScenery,
  type BushInstance,
  type FlowerInstance,
  type GrassInstance,
  type LilyPadInstance,
  type MushroomInstance,
  type ReedInstance,
  type RockInstance,
} from "@/game/world/forest/scenery";
import {
  at,
  ball,
  capsule,
  cylinder,
  dome,
  faceted,
  merge,
  normalsUp,
  paint,
  paintGradient,
  part,
  swayByHeight,
} from "../../lib/geometry";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { BUSH, FLOWER, ROCK, TOADSTOOL } from "./palette";

const STEM = "#62bf73";
const STEM_DARK = "#4fae66";

/**
 * A ring of flat, pointed petals around the origin. Each petal is two
 * triangles, drawn on both sides so it is visible from any angle.
 */
function petals(count: number, radius: number, lift: number, width = 0.5): THREE.BufferGeometry {
  const positions: number[] = [];
  const push = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  const centre = new THREE.Vector3(0, 0, 0);
  for (let k = 0; k < count; k++) {
    const angle = (k / count) * Math.PI * 2;
    const side = (Math.PI / count) * (0.6 + width * 0.6);
    const tip = new THREE.Vector3(Math.cos(angle) * radius, lift, Math.sin(angle) * radius);
    const left = new THREE.Vector3(
      Math.cos(angle - side) * radius * 0.62,
      lift * 0.55,
      Math.sin(angle - side) * radius * 0.62,
    );
    const right = new THREE.Vector3(
      Math.cos(angle + side) * radius * 0.62,
      lift * 0.55,
      Math.sin(angle + side) * radius * 0.62,
    );
    // Top side, then the underside.
    push(centre, tip, left);
    push(centre, right, tip);
    push(centre, left, tip);
    push(centre, tip, right);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function buildFlower(): THREE.BufferGeometry {
  const stem = swayByHeight(part(cylinder(0.016, 0.022, 0.42, 3, true), STEM, { p: [0, 0.21, 0] }), 0.05);
  const head = paint(normalsUp(at(petals(5, 0.17, 0.05), { p: [0, 0.42, 0], r: [0.3, 0, 0] })), "#ffffff", 1, 0.05);
  const centre = paint(
    at(new THREE.OctahedronGeometry(0.055, 0).deleteAttribute("uv"), { p: [0, 0.445, 0.012], s: [1, 0.6, 1] }),
    "#ffd84a",
    0,
    0.05,
  );
  return merge([stem, head, centre]);
}

function buildGrass(): THREE.BufferGeometry {
  const blade = (lean: number, turn: number, height: number) => {
    const geometry = new THREE.ConeGeometry(0.06, height, 3, 1, true).deleteAttribute("uv");
    at(geometry, { p: [0, height / 2, 0] });
    at(geometry, { r: [lean, turn, 0] });
    return swayByHeight(paintGradient(normalsUp(geometry), "#d2d2d2", "#ffffff", 1), 0.06);
  };
  return merge([blade(0.25, 0, 0.34), blade(0.3, 2.2, 0.28), blade(0.22, 4.3, 0.24)]);
}

function buildRock(): THREE.BufferGeometry {
  const geometry = ball(1, 1);
  const rng = createRng(WORLD.seed + 808);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const bump = 0.84 + rng() * 0.3;
    positions.setXYZ(i, positions.getX(i) * bump, positions.getY(i) * bump, positions.getZ(i) * bump);
  }
  return paintGradient(faceted(geometry), "#a9a9a9", "#ffffff", 1);
}

function buildBush(): THREE.BufferGeometry {
  const leaf = (geometry: THREE.BufferGeometry) => paintGradient(geometry, "#b5b5b5", "#ffffff", 1, 0.02);
  const berry = (x: number, y: number, z: number) =>
    paint(at(new THREE.OctahedronGeometry(0.07, 0).deleteAttribute("uv"), { p: [x, y, z] }), "#ff7d9c", 0, 0.02);
  return merge([
    leaf(at(ball(0.58, 1), { p: [0, 0.4, 0], s: [1, 0.85, 1] })),
    leaf(at(ball(0.44, 1), { p: [0.5, 0.3, 0.12] })),
    leaf(at(ball(0.4, 1), { p: [-0.46, 0.28, -0.15] })),
    berry(0.2, 0.83, 0.25),
    berry(-0.3, 0.7, 0.3),
    berry(0.62, 0.62, 0.35),
    berry(-0.1, 0.78, -0.35),
  ]);
}

function buildToadstool(): THREE.BufferGeometry {
  const dot = (x: number, y: number, z: number) =>
    paint(at(new THREE.OctahedronGeometry(0.035, 0).deleteAttribute("uv"), { p: [x, y, z], s: [1, 0.5, 1] }), "#ffffff");
  return merge([
    part(cylinder(0.055, 0.08, 0.24, 6, true), "#fff4e2", { p: [0, 0.12, 0] }),
    paintGradient(at(dome(0.22, 8, 3), { p: [0, 0.22, 0], s: [1, 0.8, 1] }), "#d9d9d9", "#ffffff", 1),
    dot(0.0, 0.4, 0.0),
    dot(0.12, 0.345, 0.07),
    dot(-0.11, 0.34, 0.09),
    dot(0.02, 0.33, -0.14),
  ]);
}

function buildLilyPad(): THREE.BufferGeometry {
  const pad = new THREE.CircleGeometry(0.5, 10, 0.3, Math.PI * 2 - 0.6).deleteAttribute("uv");
  pad.rotateX(-Math.PI / 2);
  return merge([paint(pad, "#6fd49a")]);
}

function buildLotus(): THREE.BufferGeometry {
  return merge([
    paint(at(petals(6, 0.2, 0.13, 0.7), { p: [0, 0.02, 0] }), "#ffb3d1"),
    paint(at(petals(5, 0.12, 0.14, 0.7), { p: [0, 0.03, 0], r: [0, 0.6, 0] }), "#ffd3e4"),
    paint(at(new THREE.OctahedronGeometry(0.045, 0).deleteAttribute("uv"), { p: [0, 0.07, 0] }), "#ffe066"),
  ]);
}

function buildReeds(): THREE.BufferGeometry {
  const stalk = (x: number, z: number, height: number, lean: number) => {
    const stem = part(cylinder(0.018, 0.028, height, 4, true), STEM_DARK, { p: [0, height / 2, 0] });
    const head = part(capsule(0.05, 0.18, 6, 2), "#9a6a45", { p: [0, height + 0.05, 0] });
    return [stem, head].map((geometry) => at(geometry, { p: [x, 0, z], r: [lean, 0, lean * 0.6] }));
  };
  const leaf = (x: number, z: number, height: number, lean: number, turn: number) => {
    const geometry = new THREE.ConeGeometry(0.045, height, 3, 1, true).deleteAttribute("uv");
    at(geometry, { p: [0, height / 2, 0] });
    at(geometry, { p: [x, 0, z], r: [lean, turn, 0] });
    return paint(geometry, STEM);
  };
  const parts = [
    ...stalk(0, 0, 1.15, 0.05),
    ...stalk(0.16, 0.1, 0.9, -0.1),
    ...stalk(-0.13, 0.12, 1.0, 0.12),
    leaf(0.05, -0.1, 0.8, 0.3, 0.5),
    leaf(-0.1, -0.02, 0.7, 0.34, 3.4),
  ];
  return swayByHeight(merge(parts), 0.07);
}

const flowerTints = FLOWER.map((hex) => new THREE.Color(hex));
const bushTints = BUSH.map((hex) => new THREE.Color(hex));
const toadstoolTints = TOADSTOOL.map((hex) => new THREE.Color(hex));
const grassTints = ["#86d877", "#78d070", "#a9e283", "#93dc7e"].map((hex) => new THREE.Color(hex));
const rockLight = new THREE.Color(ROCK.light);
const rockDark = new THREE.Color(ROCK.dark);

function placeFlower(flower: FlowerInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(flower.x, flower.y - 0.02, flower.z);
  object.rotation.y = flower.yaw;
  object.scale.setScalar(flower.scale * 1.15);
  color.copy(flowerTints[flower.tint % flowerTints.length]);
}

function placeGrass(tuft: GrassInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(tuft.x, tuft.y - 0.02, tuft.z);
  object.rotation.y = tuft.yaw;
  object.scale.setScalar(tuft.scale);
  color.copy(grassTints[index % grassTints.length]);
}

function placeRock(rock: RockInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(rock.x, rock.y - 0.05 * rock.scale, rock.z);
  object.rotation.y = rock.yaw;
  object.scale.set(rock.scale, rock.scale * rock.squash, rock.scale);
  color.copy(rockLight).lerp(rockDark, ((index * 53) % 11) / 11);
}

function placeBush(bush: BushInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(bush.x, bush.y - 0.08, bush.z);
  object.rotation.y = bush.yaw;
  object.scale.setScalar(bush.scale * 1.15);
  color.copy(bushTints[bush.tint % bushTints.length]);
}

function placeToadstool(mushroom: MushroomInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(mushroom.x, mushroom.y - 0.02, mushroom.z);
  object.rotation.y = mushroom.yaw;
  object.scale.setScalar(mushroom.scale * 1.5);
  color.copy(toadstoolTints[mushroom.tint % toadstoolTints.length]);
}

function placeLilyPad(pad: LilyPadInstance, object: THREE.Object3D) {
  object.position.set(pad.x, pad.y + 0.03, pad.z);
  object.rotation.y = pad.yaw;
  object.scale.setScalar(pad.scale);
}

function placeReeds(reed: ReedInstance, object: THREE.Object3D) {
  object.position.set(reed.x, Math.min(reed.y, 0) - 0.05, reed.z);
  object.rotation.y = reed.yaw;
  object.scale.setScalar(reed.scale);
}

/** Flowers, grass, rocks and everything else that makes the island feel alive. */
export function Decor() {
  const { decorDensity } = useQuality();
  const scenery = getScenery();
  const geometries = useMemo(
    () => ({
      flower: buildFlower(),
      grass: buildGrass(),
      rock: buildRock(),
      bush: buildBush(),
      toadstool: buildToadstool(),
      lilyPad: buildLilyPad(),
      lotus: buildLotus(),
      reeds: buildReeds(),
    }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  // Boulders are obstacles, so they are always drawn; pebbles thin out with quality.
  const { boulders, pebbles, lotusPads } = useMemo(
    () => ({
      boulders: scenery.rocks.filter((rock) => rock.solid),
      pebbles: scenery.rocks.filter((rock) => !rock.solid),
      lotusPads: scenery.lilyPads.filter((pad) => pad.flower),
    }),
    [scenery],
  );

  return (
    <>
      <Instanced
        geometry={geometries.flower}
        material={sceneryMaterial}
        items={scenery.flowers}
        place={placeFlower}
        density={decorDensity}
      />
      <Instanced
        geometry={geometries.grass}
        material={sceneryMaterial}
        items={scenery.grass}
        place={placeGrass}
        density={decorDensity}
      />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={boulders} place={placeRock} castShadow receiveShadow />
      <Instanced
        geometry={geometries.rock}
        material={sceneryMaterial}
        items={pebbles}
        place={placeRock}
        density={decorDensity}
      />
      <Instanced geometry={geometries.bush} material={sceneryMaterial} items={scenery.bushes} place={placeBush} castShadow />
      <Instanced
        geometry={geometries.toadstool}
        material={sceneryMaterial}
        items={scenery.mushrooms}
        place={placeToadstool}
        density={decorDensity}
      />
      <Instanced geometry={geometries.lilyPad} material={sceneryMaterial} items={scenery.lilyPads} place={placeLilyPad} />
      <Instanced geometry={geometries.lotus} material={sceneryMaterial} items={lotusPads} place={placeLilyPad} />
      <Instanced geometry={geometries.reeds} material={sceneryMaterial} items={scenery.reeds} place={placeReeds} />
    </>
  );
}
