"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { litPuff, SKY_FIELD, type SkyDrawingState, type SkyFigureId, type SkyPuff } from "@/game/logic/skyDrawing";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { WORLD } from "@/game/world/airfield/config";
import { lessMotion } from "../../camera/CameraRig";
import { getBlobGeometry } from "../../effects/BlobShadow";
import { spawnBurst } from "../../effects/particleBus";
import { BLOB_SHADOW_LIFT, getBlobShadowMaterial, propMaterial, signMaterial } from "../../lib/materials";
import { CONFETTI, frameStep, gameOn, GOLD, haloPulse, newHaloMaterial } from "../canyon/inPlay";
import { airfieldView } from "./airfieldView";
import { LOW_SIZE } from "./lowShots";
import { PAINT } from "./palette";
import { bobOf, type Dash, PAPER, pictureOf, PictureShown, PUFFS_AT } from "./skyPicture";
import { buildBadge, buildDab, buildDash, buildPatch, buildPuff, buildPuffRing } from "./skyPieces";
import { penSmoke, smokeMaterial, Trail } from "./trail";

/** Half as wide as this are the lines: the white edge of the outline, the outline in the colour of the pen, and what is drawn upon the patches. */
const LINES = { edge: 0.95, pen: 0.5, inner: 0.32 } as const;
/** How high each of them lies over the paper, and the patches, those that lie upon others a step higher; and the badges. */
const LAYERS = { edge: 0, patch: 0.12, step: 0.1, pen: 0.55, badge: 0.7 } as const;
/** As many straight pieces as there ever are to draw at once, and a dab at both ends of each. */
const MOST = 48;

/** How big the soft light is behind the puff that comes next, and how far under it. */
const LIGHT = { size: 15, behind: 1.4 } as const;
/** How big the soft shadow is that a puff throws on the sea. */
const SHADE = 3.6;
/** When the picture is finished, sparkles go up from its corners, one after another so long apart. */
const CHEER = { apart: 0.2, each: 12 } as const;

const matrix = new THREE.Matrix4();
const place = new THREE.Vector3();
const turn = new THREE.Quaternion();
const size = new THREE.Vector3();
const colour = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

/** The game while it is on. */
const drawing = (s: ReturnType<typeof useGameStore.getState>): SkyDrawingState | null => (s.activity?.game.id === "drawing" ? s.activity.game.state : null);
/** Where something of the picture is in the world, seen from the south just where she flies. */
const over = (at: { x: number; z: number }, { y, north }: { y: number; north: number }) => ({ x: SKY_FIELD.x + at.x, y, z: SKY_FIELD.z + at.z - north });

/** What of Sky Drawing is there while a picture is drawn. */
function Sky({ puffs, figure, turned }: { puffs: readonly SkyPuff[]; figure: SkyFigureId; turned: boolean }) {
  const picture = useMemo(() => pictureOf(figure, turned), [figure, turned]);
  const models = useMemo(() => ({ ring: buildPuffRing(), dash: buildDash(), dab: buildDab(), light: newHaloMaterial(), smoke: smokeMaterial() }), []);
  const numbers = useMemo(() => ({ puffs: puffs.map(({ n }) => buildPuff(n)), badges: puffs.filter(({ step }) => step !== null).map(({ n }) => buildBadge(n, picture.pen)) }), [puffs, picture]);
  const patches = useMemo(
    () =>
      picture.patches.map(({ points, colour, over }) => {
        // Each grows out of its own middle.
        const middle = { x: points.reduce((sum, p) => sum + p.x, 0) / points.length, z: points.reduce((sum, p) => sum + p.z, 0) / points.length };
        return { middle, y: LAYERS.patch + over * LAYERS.step, model: buildPatch(points.map(({ x, z }) => ({ x: x - middle.x, z: z - middle.z })), colour) };
      }),
    [picture],
  );
  const trail = useMemo(() => new Trail(penSmoke(picture.pen, LOW_SIZE)), [picture]);
  const held = useRef({ shown: new PictureShown(), finished: 0, cheers: 0 });

  const hung = useRef<(THREE.Mesh | null)[]>([]);
  const badges = useRef<(THREE.Mesh | null)[]>([]);
  const filled = useRef<(THREE.Mesh | null)[]>([]);
  const paper = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Sprite>(null);
  const shades = useRef<THREE.InstancedMesh>(null);
  const dashes = useRef<THREE.InstancedMesh>(null);
  const dabs = useRef<THREE.InstancedMesh>(null);
  const smoke = useRef<THREE.Mesh>(null);

  useEffect(() => () => Object.values(models).forEach((model) => model.dispose()), [models]);
  useEffect(() => () => [...numbers.puffs, ...numbers.badges].forEach((model) => model.dispose()), [numbers]);
  useEffect(() => () => patches.forEach(({ model }) => model.dispose()), [patches]);
  useEffect(() => () => trail.geometry.dispose(), [trail]);

  // A puff bursts as she flies through it.
  useEffect(
    () =>
      gameEvents.on("activity-event", ({ game, event }) => {
        if (game !== "drawing" || event.type !== "puff") return;
        const puff = puffs.find(({ n }) => n === event.n);
        if (!puff) return;
        const { x, y, z } = over({ x: puff.x - SKY_FIELD.x, z: puff.z - SKY_FIELD.z }, PUFFS_AT);
        spawnBurst({ x, y: y + 2, z, count: 14, colors: ["#ffffff", "#e3f1ff"], speed: 7, lift: 1.2, gravity: 3, life: 0.7, size: 1.5 });
        spawnBurst({ x, y: y + 2.5, z, count: 14, colors: GOLD, speed: 9, lift: 2, gravity: 4, life: 0.9, size: 0.95 });
      }),
    [puffs],
  );

  useFrame((_, rawDelta) => {
    const state = gameOn("drawing");
    if (!state || state.puffs !== puffs) return;
    const h = held.current;
    const { shown } = h;
    const calm = lessMotion?.matches ?? false;
    shown.show(state, frameStep(rawDelta), calm);

    // --- The numbers, and the light round the one that comes next. ---
    let shadows = 0;
    puffs.forEach(({ x, z }, i) => {
      const [mesh, puff] = [hung.current[i], shown.puffs[i]];
      if (!mesh) return;
      mesh.visible = puff.size > 0;
      if (!mesh.visible) return;
      mesh.rotation.set(PUFFS_AT.leans, puff.tilt, 0);
      mesh.scale.setScalar(puff.size);
      shades.current?.setMatrixAt(shadows++, matrix.compose(place.set(x, WORLD.seaLevel + BLOB_SHADOW_LIFT, z), turn.identity(), size.set(SHADE * puff.size, 1, SHADE * 0.8 * puff.size)));
    });
    if (shades.current) {
      shades.current.count = shadows;
      shades.current.instanceMatrix.needsUpdate = true;
    }
    const lit = litPuff(state);
    if (ring.current) ring.current.visible = lit !== null;
    if (halo.current) halo.current.visible = lit !== null;
    if (lit && ring.current && halo.current) {
      const { x, y, z } = over({ x: lit.x - SKY_FIELD.x, z: lit.z - SKY_FIELD.z }, PUFFS_AT);
      const pulse = haloPulse(calm ? 0 : runtime.time);
      ring.current.position.set(x, y, z);
      ring.current.scale.setScalar(1 + (pulse.size - 1) * 0.6);
      halo.current.position.set(x, y - LIGHT.behind, z);
      halo.current.scale.setScalar(LIGHT.size * pulse.size);
      halo.current.material.opacity = pulse.bright;
    }

    // --- Her smoke, and the lines that take its place. ---
    const [her] = airfieldView.planes;
    trail.lay(her && state.phase === "play" ? her.place : null, runtime.time);
    if (smoke.current) smoke.current.visible = trail.draw(runtime.time);
    let [straight, round] = [0, 0];
    const draw = (lines: readonly Dash[], half: number, y: number, hex: string) => {
      colour.set(hex);
      for (const { ax, az, bx, bz } of lines) {
        const long = Math.hypot(bx - ax, bz - az);
        dashes.current?.setMatrixAt(straight, matrix.compose(place.set(ax, y, az), turn.setFromAxisAngle(UP, Math.atan2(bx - ax, bz - az)), size.set(half, 1, long)));
        dashes.current?.setColorAt(straight++, colour);
        for (const [x, z] of [[ax, az], [bx, bz]]) {
          dabs.current?.setMatrixAt(round, matrix.compose(place.set(x, y, z), turn.identity(), size.set(half, 1, half)));
          dabs.current?.setColorAt(round++, colour);
        }
      }
    };
    const outline = shown.outline();
    draw(outline, LINES.edge, LAYERS.edge, PAINT.white);
    draw(outline, LINES.pen, LAYERS.pen, picture.pen);
    draw(shown.inner(), LINES.inner, LAYERS.pen, picture.pen);
    for (const [mesh, count] of [[dashes.current, straight], [dabs.current, round]] as const) {
      if (!mesh) continue;
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    // --- The badges and the patches; and the picture comes alive. ---
    shown.badges.forEach((big, i) => {
      const mesh = badges.current[i];
      if (!mesh) return;
      mesh.visible = big > 0;
      mesh.scale.setScalar(big);
    });
    shown.patches.forEach((big, i) => {
      const mesh = filled.current[i];
      if (!mesh) return;
      mesh.visible = big > 0;
      mesh.scale.set(big, 1, big);
    });
    const { x, z, yaw } = bobOf(figure, runtime.time, shown.alive);
    const middle = over({ x, z }, PAPER);
    paper.current?.position.set(middle.x, middle.y, middle.z);
    paper.current?.rotation.set(0, yaw, 0);
    if (!shown.ready) h.finished = h.cheers = 0;
    else {
      h.finished ||= runtime.time;
      const { corners } = picture;
      while (h.cheers < corners.length && runtime.time >= h.finished + h.cheers * CHEER.apart) {
        // Every other corner first, and then those between them.
        const at = over(corners[(h.cheers * 2 + (h.cheers * 2 >= corners.length && corners.length % 2 === 0 ? 1 : 0)) % corners.length], PAPER);
        spawnBurst({ ...at, y: at.y + 1, count: CHEER.each, colors: CONFETTI, speed: 8, lift: 3, gravity: 4, life: 1.1, size: 0.9 });
        h.cheers++;
      }
    }
  });

  return (
    <>
      <instancedMesh name="the shadows of the puffs on the sea" ref={shades} args={[getBlobGeometry(), getBlobShadowMaterial(), puffs.length]} renderOrder={2} frustumCulled={false} />
      {puffs.map((puff, i) => {
        const { x, y, z } = over({ x: puff.x - SKY_FIELD.x, z: puff.z - SKY_FIELD.z }, PUFFS_AT);
        return <mesh key={puff.n} name={`the puff with the number ${puff.n}`} ref={(mesh) => void (hung.current[i] = mesh)} position={[x, y, z]} geometry={numbers.puffs[i]} material={propMaterial} />;
      })}
      <mesh name="the ring round the next number" ref={ring} rotation={[PUFFS_AT.leans, 0, 0]} geometry={models.ring} material={signMaterial} visible={false} />
      <sprite ref={halo} material={models.light} renderOrder={3} visible={false} />
      <mesh name="her smoke" ref={smoke} geometry={trail.geometry} material={models.smoke} frustumCulled={false} visible={false} renderOrder={3} />
      <group ref={paper} name="the picture">
        <instancedMesh name="the lines" ref={dashes} args={[models.dash, signMaterial, MOST]} frustumCulled={false} />
        <instancedMesh name="the ends of the lines" ref={dabs} args={[models.dab, signMaterial, MOST * 2]} frustumCulled={false} />
        {patches.map(({ middle, y, model }, i) => (
          <mesh key={i} name={`patch ${i + 1}`} ref={(mesh) => void (filled.current[i] = mesh)} position={[middle.x, y, middle.z]} geometry={model} material={signMaterial} visible={false} />
        ))}
        {picture.corners.map(({ x, z }, i) => (
          <mesh key={i} name={`the badge of number ${i + 1}`} ref={(mesh) => void (badges.current[i] = mesh)} position={[x, LAYERS.badge, z]} geometry={numbers.badges[i]} material={signMaterial} visible={false} />
        ))}
      </group>
    </>
  );
}

/** Sky Drawing, over the sea in the south: the numbers on their puffs of cloud, and the picture that is drawn through them. It is there only while the game is on. */
export function SkyDrawer() {
  const puffs = useGameStore((s) => drawing(s)?.puffs ?? null);
  const figure = useGameStore((s) => drawing(s)?.figure ?? null);
  const turned = useGameStore((s) => drawing(s)?.turned ?? false);
  return puffs && figure && <Sky puffs={puffs} figure={figure} turned={turned} />;
}
