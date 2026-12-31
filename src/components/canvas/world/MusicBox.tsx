"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useCallback, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { viewAngle } from "@/game/config/player";
import { TUNE_ROUNDS } from "@/game/logic/tunes";
import { staysInPicture, tuneShot, tuneYaw } from "@/game/logic/tuneShot";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { nearMusicBox } from "@/game/world/music";
import { spawnBurst } from "../effects/particleBus";
import { propMaterial } from "../lib/materials";
import { GEM_RAINBOW } from "../lib/palette";
import { useSceneWorld } from "../lib/sceneWorld";
import { inUsualLetters } from "../lib/usualLetters";
import { useQuality } from "../lib/useQuality";
import { MUSIC_BOX_SCALE, MUSIC_BOX_SIZE, buildMusicBox, buildNote } from "./musicBoxModel";

/** Notes that can float over the box at once. */
const NOTE_POOL = 10;
/** Seconds a note floats before it is gone, and how high it rises in that time. */
const NOTE_LIFE = 1.7;
const NOTE_RISE = 1.5;
/** Where notes come out of the box: just over its open top. */
const NOTE_START = MUSIC_BOX_SIZE.height * MUSIC_BOX_SCALE + 0.25;
/** While the box waits to be played, a note floats up this often; once its tunes are all copied, more lazily. */
const CALL_EVERY = 1.4;
const CALL_EVERY_DONE = 4.2;
/** Notes are only sent up from a box this close to the camera's target, where they can be seen. */
const CALL_RANGE = 40;
/** Seconds the box takes to hop when it plays a note. */
const HOP_SECONDS = 0.3;
/** How fast the star on top turns, in turns of a circle each second: waiting, playing, and cheering. */
const STAR_SPIN = { waiting: 0.14, playing: 0.5, cheering: 1.6 } as const;
/** How fast the crank turns while the box plays. */
const CRANK_SPIN = 1.1;

interface FloatingNote {
  /** Game time it came out of the box; -Infinity for a note not in use. */
  born: number;
  x: number;
  z: number;
  /** How far it drifts on the ground while it rises: towards its stone, for a note of the tune. */
  dx: number;
  dz: number;
  size: number;
  colour: string;
  /** Which way it sways as it rises. */
  sway: number;
}

const dummy = new THREE.Object3D();
const tint = new THREE.Color();
const TURN = Math.PI * 2;

/** Pops up quickly, floats, then shrinks away at the end of its life. */
function noteScale(k: number): number {
  if (k <= 0 || k >= 1) return 0;
  const grow = Math.min(1, k / 0.15);
  const shrink = Math.min(1, (1 - k) / 0.25);
  return Math.sin((grow * Math.PI) / 2) * shrink;
}

/**
 * The world's music box: a toy box with its lid open, a crank that turns while
 * it plays and a star that spins on top. Notes float up out of it now and then
 * to say "come and play me"; when it plays a tune, it hops on every note and a
 * note in the colour of that stone rises from it. It also notices when Milo is
 * close enough to play it, and moves the tune along. While a tune is going, the
 * picture shows all of its stones, so that none lights up unseen.
 */
export function MusicBox() {
  const world = useSceneWorld();
  const { music } = world;
  const { sparkles } = useQuality();
  const size = useThree((state) => state.size);
  const whole = useRef<THREE.Group>(null);
  const crank = useRef<THREE.Group>(null);
  const star = useRef<THREE.Group>(null);
  const notes = useRef<THREE.InstancedMesh>(null);

  const models = useMemo(() => buildMusicBox(world.id), [world.id]);
  const noteGeometry = useMemo(() => buildNote(), []);
  const noteMaterial = useMemo(() => {
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false, toneMapped: false });
    material.name = "music-note";
    return material;
  }, []);
  useEffect(
    () => () => {
      models.body.dispose();
      models.crank.dispose();
      models.star.dispose();
      noteGeometry.dispose();
      noteMaterial.dispose();
    },
    [models, noteGeometry, noteMaterial],
  );

  const pool = useRef<FloatingNote[]>(
    Array.from({ length: NOTE_POOL }, () => ({ born: -Infinity, x: 0, z: 0, dx: 0, dz: 0, size: 1, colour: "#ffffff", sway: 1 })),
  );
  const cursor = useRef(0);
  const callAt = useRef(0);
  const hopAt = useRef(-Infinity);
  const lastTime = useRef(runtime.time);
  const crankTurn = useRef(0);
  const starTurn = useRef(0);

  /** The picture while a tune is going, and the tunes it was turned for. */
  const looks = useRef({
    on: false,
    seed: NaN,
    shot: { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 1, leaves: 0 },
    asks: { yaw: 0, fov: 1, aspect: 1, width: 1, box: music, stones: world.chimes, milo: runtime.view },
  });

  /** Sends a note up out of the box. */
  const sendNote = useCallback(
    (colour: string, size: number, towards?: { x: number; z: number }) => {
      const note = pool.current[cursor.current];
      cursor.current = (cursor.current + 1) % NOTE_POOL;
      // A little to one side of the middle or the other, as if from the drum.
      const side = (Math.random() - 0.5) * 0.6;
      note.born = runtime.time;
      note.x = music.x + Math.cos(music.yaw) * side;
      note.z = music.z - Math.sin(music.yaw) * side;
      note.dx = towards ? (towards.x - music.x) * 0.3 : 0;
      note.dz = towards ? (towards.z - music.z) * 0.3 : 0;
      note.size = size;
      note.colour = colour;
      note.sway = Math.random() < 0.5 ? -1 : 1;
    },
    [music],
  );

  useEffect(() => {
    const unsubscribe = [
      gameEvents.on("tune-start", () => {
        hopAt.current = runtime.time;
      }),
      gameEvents.on("tune-note", ({ id, note }) => {
        hopAt.current = runtime.time;
        const stone = world.chimes.find((chime) => chime.id === id);
        sendNote(GEM_RAINBOW[note % GEM_RAINBOW.length], 1.35, stone);
      }),
      gameEvents.on("tune-copied", () => {
        hopAt.current = runtime.time;
        spawnBurst({
          x: music.x,
          y: music.y + NOTE_START,
          z: music.z,
          count: 30,
          colors: [...GEM_RAINBOW, "#ffffff"],
          speed: 3.8,
          lift: 3.4,
          life: 1.3,
          size: 0.28,
        });
        for (let i = 0; i < 3; i++) sendNote(GEM_RAINBOW[(i * 3) % GEM_RAINBOW.length], 1.1);
      }),
    ];
    return () => unsubscribe.forEach((off) => off());
  }, [world, music, sendNote]);

  // Nothing may still be "near" once this world has been left behind.
  useEffect(
    () => () => {
      useGameStore.getState().setNearMusic(false);
      if (runtime.shot === looks.current.shot) runtime.shot = null;
    },
    [],
  );

  useFrame((state) => {
    const game = useGameStore.getState();
    const t = runtime.time;
    const p = runtime.player;

    // --- Can Milo play the box from where he is? And the tune moves along. ---
    game.setNearMusic(game.phase !== "menu" && nearMusicBox(p, music, game.tune ? world.chimes : null));
    if (game.phase === "playing" && game.tune) game.tickTune(t, Math.hypot(p.x - music.x, p.z - music.z));
    const tune = useGameStore.getState().tune;

    // --- As long as a tune is going the picture shows all of the stones, unless Milo walks away from them. ---
    const l = looks.current;
    l.on = tune !== null && game.phase !== "menu" && staysInPicture(l.on, Math.hypot(p.x - music.x, p.z - music.z));
    if (l.on) {
      const { asks, shot } = l;
      // It keeps looking the way it looked at first: a picture that turned with every tune would mix up left and right.
      if (l.seed !== tune!.seed) {
        l.seed = tune!.seed;
        asks.yaw = shot.leaves = tuneYaw(music, world.chimes, p);
      }
      asks.aspect = size.width / Math.max(1, size.height);
      asks.width = inUsualLetters(size).width;
      asks.fov = THREE.MathUtils.degToRad(viewAngle(asks.aspect));
      tuneShot(asks, shot);
      runtime.shot = shot;
    } else if (runtime.shot === l.shot) {
      runtime.shot = null;
    }

    // --- The crank turns while the box plays, the star spins, and the box hops on every note. ---
    const step = Math.max(0, Math.min(0.1, t - lastTime.current));
    lastTime.current = t;
    if (tune?.phase === "listen") crankTurn.current += step * CRANK_SPIN * TURN;
    const spin = tune?.phase === "cheer" ? STAR_SPIN.cheering : tune ? STAR_SPIN.playing : STAR_SPIN.waiting;
    starTurn.current += step * spin * TURN;
    if (crank.current) crank.current.rotation.x = -crankTurn.current;
    if (star.current) {
      star.current.rotation.y = starTurn.current;
      star.current.position.y = MUSIC_BOX_SIZE.star[1] + (tune?.phase === "cheer" ? Math.abs(Math.sin(t * 7)) * 0.14 : Math.sin(t * 1.6) * 0.025);
    }
    if (whole.current) {
      const k = (t - hopAt.current) / HOP_SECONDS;
      const hop = k >= 0 && k < 1 ? Math.sin(Math.PI * k) : 0;
      whole.current.scale.set(1 - hop * 0.05, 1 + hop * 0.12, 1 - hop * 0.05);
    }

    // --- Now and then a note floats up to call Milo over, while no tune is going. ---
    if (!tune && sparkles && t > callAt.current) {
      const done = useProgressStore.getState().progress[world.id].tunes >= TUNE_ROUNDS;
      callAt.current = t + (done ? CALL_EVERY_DONE : CALL_EVERY);
      const seen = Math.hypot(music.x - runtime.view.x, music.z - runtime.view.z) < CALL_RANGE;
      if (seen && game.phase === "playing") sendNote(GEM_RAINBOW[Math.floor(Math.random() * GEM_RAINBOW.length)], 0.9);
    }

    // --- Draw the notes ---
    const mesh = notes.current;
    if (!mesh) return;
    dummy.quaternion.copy(state.camera.quaternion);
    for (let i = 0; i < NOTE_POOL; i++) {
      const note = pool.current[i];
      const k = (t - note.born) / NOTE_LIFE;
      const size = noteScale(k) * note.size;
      dummy.position.set(
        note.x + note.dx * k + Math.cos(music.yaw) * Math.sin(k * 5) * 0.18 * note.sway,
        music.y + NOTE_START + NOTE_RISE * k,
        note.z + note.dz * k - Math.sin(music.yaw) * Math.sin(k * 5) * 0.18 * note.sway,
      );
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, tint.set(note.colour));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <>
      <group position={[music.x, music.y, music.z]} rotation={[0, music.yaw, 0]} scale={MUSIC_BOX_SCALE}>
        <group ref={whole}>
          <mesh geometry={models.body} material={propMaterial} castShadow receiveShadow />
          <group ref={crank} position={MUSIC_BOX_SIZE.crank}>
            <mesh geometry={models.crank} material={propMaterial} castShadow />
          </group>
          <group ref={star} position={MUSIC_BOX_SIZE.star}>
            <mesh geometry={models.star} material={propMaterial} castShadow />
          </group>
        </group>
      </group>
      <instancedMesh ref={notes} args={[noteGeometry, noteMaterial, NOTE_POOL]} frustumCulled={false} renderOrder={4} />
    </>
  );
}

/** What Milo bumps into at the music box: the box itself. Its lid stands back out of his way, and he may hop up on top. */
export function MusicBoxCollider() {
  const { music } = useSceneWorld();
  const scale = MUSIC_BOX_SCALE;
  const height = MUSIC_BOX_SIZE.height * scale;
  // A little way into the ground too, for a box on a gentle slope.
  const half = (height + 0.1) / 2;
  return (
    <RigidBody type="fixed" colliders={false} position={[music.x, music.y, music.z]} rotation={[0, music.yaw, 0]}>
      <CuboidCollider
        args={[MUSIC_BOX_SIZE.halfWidth * scale + 0.02, half, MUSIC_BOX_SIZE.halfDepth * scale + 0.02]}
        position={[0, height - half, 0]}
      />
    </RigidBody>
  );
}
