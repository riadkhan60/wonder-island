"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { squareLook } from "@/game/logic/captainsCompass";
import { REGATTA_COURSES } from "@/game/logic/harbourSite";
import { nextBuoy, type RegattaState } from "@/game/logic/regatta";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { CHART } from "@/game/world/harbour/sites";
import { propMaterial, sceneryMaterial } from "../../lib/materials";
import { NOT_IN_WATER } from "../../upgrades/mirrored/things";
import type { Place } from "../peaks/rides";
import { BOAT_COLOURS, boatPlace, buildBoat, buildGull, buildWake, wakeShare } from "./boats";
import { BUOY_NUMBER, buildBuoy, buildBuoyNumber, buildChartLines, buildChartSign, buildPointer, chartSigns } from "./gamePieces";
import { harbourView } from "./harbourView";

const BOATS = 4;
const BUOYS = Math.max(...REGATTA_COURSES.map((course) => course.buoys.length));

const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const euler = new THREE.Euler(0, 0, 0, "YXZ");
const scale = new THREE.Vector3(1, 1, 1);
const tint = new THREE.Color();
const place: Place = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };

function onWater(at: Place): THREE.Matrix4 {
  return matrix.compose(position.set(at.x, at.y, at.z), quaternion.setFromEuler(euler.set(at.pitch, at.yaw, at.roll, "YXZ")), scale.set(1, 1, 1));
}

/** Milo's boat, and in the regatta his friends' boats with a gull at each wheel; and the white water behind every one that is under way. */
function Boats() {
  const boat = useMemo(() => buildBoat(), []);
  const gull = useMemo(() => buildGull(), []);
  const wake = useMemo(() => buildWake(), []);
  const foam = useMemo(() => {
    const material = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.5, depthWrite: false });
    material.name = "wake";
    return material;
  }, []);
  useEffect(
    () => () => {
      for (const thing of [boat, gull, wake, foam]) thing.dispose();
    },
    [boat, gull, wake, foam],
  );
  const boats = useRef<THREE.InstancedMesh>(null);
  const gulls = useRef<THREE.InstancedMesh>(null);
  const wakes = useRef<THREE.InstancedMesh>(null);

  useFrame(() => {
    const [hulls, birds, trails] = [boats.current, gulls.current, wakes.current];
    if (!hulls || !birds || !trails) return;
    const played = useGameStore.getState().activity?.game;
    const rivals = played?.id === "sailing" ? played.state.rivals : [];
    let count = 0;
    let trailing = 0;
    const draw = (at: Place, speed: number, colour: string) => {
      hulls.setMatrixAt(count, onWater(at));
      hulls.setColorAt(count, tint.set(colour));
      count++;
      const share = wakeShare(speed);
      if (share > 0) {
        matrix.compose(position.set(at.x, 0.05, at.z), quaternion.setFromEuler(euler.set(0, at.yaw, 0)), scale.set(0.8 + share * 0.2, 1, share));
        trails.setMatrixAt(trailing++, matrix);
      }
    };
    if (harbourView.shown) draw(harbourView.place, harbourView.speed, BOAT_COLOURS.bobbin);
    rivals.forEach((rival, i) => {
      boatPlace(rival.boat, runtime.time, place);
      draw(place, rival.boat.speed, BOAT_COLOURS[rival.id]);
      birds.setMatrixAt(i, onWater(place));
      birds.setColorAt(i, tint.set(BOAT_COLOURS[rival.id]));
    });
    hulls.count = count;
    birds.count = rivals.length;
    trails.count = trailing;
    for (const mesh of [hulls, birds, trails]) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <>
      <instancedMesh name="the boats" ref={boats} args={[boat, sceneryMaterial, BOATS]} frustumCulled={false} castShadow receiveShadow />
      <instancedMesh name="the gulls" ref={gulls} args={[gull, sceneryMaterial, BOATS]} frustumCulled={false} castShadow />
      <instancedMesh name="the wakes" ref={wakes} args={[wake, foam, BOATS]} frustumCulled={false} renderOrder={3} />
    </>
  );
}

/** The regatta's buoys, each with its number turned to the camera, and an arrow over the one that is next. */
function Buoys() {
  const buoy = useMemo(() => buildBuoy(), []);
  const numbers = useMemo(() => Array.from({ length: BUOYS }, (_, i) => buildBuoyNumber(i + 1)), []);
  const pointer = useMemo(() => buildPointer(), []);
  useEffect(
    () => () => {
      for (const geometry of [buoy, pointer, ...numbers]) geometry.dispose();
    },
    [buoy, pointer, numbers],
  );
  const group = useRef<THREE.Group>(null);
  const floats = useRef<THREE.InstancedMesh>(null);
  const signs = useRef<(THREE.Mesh | null)[]>([]);
  const arrow = useRef<THREE.Mesh>(null);

  useFrame(({ camera }) => {
    const played = useGameStore.getState().activity?.game;
    const race: RegattaState | null = played?.id === "sailing" ? played.state : null;
    if (!group.current || !floats.current || !arrow.current) return;
    group.current.visible = race !== null;
    if (!race) return;
    const { buoys } = REGATTA_COURSES[race.round - 1];
    const next = race.phase === "race" || race.phase === "ready" ? nextBuoy(race, race.milo) : -1;
    buoys.forEach((at, i) => {
      const bob = Math.sin(runtime.time * 1.7 + i * 1.3) * 0.06;
      matrix.compose(position.set(at.x, bob, at.z), quaternion.setFromEuler(euler.set(bob * 0.8, 0, bob)), scale.set(1, 1, 1));
      floats.current!.setMatrixAt(i, matrix);
      const sign = signs.current[i];
      if (sign) {
        sign.position.set(at.x, BUOY_NUMBER + bob, at.z);
        sign.rotation.y = Math.atan2(camera.position.x - at.x, camera.position.z - at.z);
        // The next one is bigger, so it is found from far off.
        const near = i === next ? 1.45 : 1;
        sign.position.y += (near - 1) * 0.6;
        sign.scale.setScalar(near);
      }
    });
    signs.current.forEach((sign, i) => {
      if (sign) sign.visible = i < buoys.length;
    });
    floats.current.count = buoys.length;
    floats.current.instanceMatrix.needsUpdate = true;
    arrow.current.visible = next >= 0;
    if (next >= 0) {
      const at = buoys[next];
      arrow.current.position.set(at.x, 3.2 + Math.sin(runtime.time * 3) * 0.18, at.z);
      arrow.current.rotation.y = Math.atan2(camera.position.x - at.x, camera.position.z - at.z);
      arrow.current.scale.setScalar(1.7);
    }
  });

  return (
    <group ref={group} visible={false}>
      <instancedMesh name="the buoys" ref={floats} args={[buoy, sceneryMaterial, BUOYS]} frustumCulled={false} castShadow />
      {numbers.map((geometry, i) => (
        <mesh key={i} name={`buoy ${i + 1}'s number`} ref={(mesh) => void (signs.current[i] = mesh)} geometry={geometry} material={propMaterial} />
      ))}
      <mesh name="the arrow over the next buoy" ref={arrow} geometry={pointer} material={propMaterial} userData={NOT_IN_WATER} />
    </group>
  );
}

const SQUARES = CHART.columns.flatMap((_, col) => CHART.rows.map((__, row) => ({ col, row })));
const LOOK_COLOURS = { glow: "#ffd23f", tried: "#c8d6da", done: "#7ee08a" } as const;

/** Sylvie's chart on the water: its lines, the letters and numbers round it, and a tint on the squares already found, tried, or lit to help. */
function ChartOnTheWater() {
  const lines = useMemo(() => buildChartLines(), []);
  const signs = useMemo(() => chartSigns(), []);
  const boards = useMemo(() => new Map([..."ABCD1234"].map((text) => [text, buildChartSign(text)])), []);
  const square = useMemo(() => new THREE.PlaneGeometry(CHART.size - 0.5, CHART.size - 0.5).rotateX(-Math.PI / 2), []);
  const glaze = useMemo(() => {
    const material = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.34, depthWrite: false });
    material.name = "chart-square";
    return material;
  }, []);
  useEffect(
    () => () => {
      lines.dispose();
      square.dispose();
      glaze.dispose();
      for (const board of boards.values()) board.dispose();
    },
    [lines, square, glaze, boards],
  );
  const group = useRef<THREE.Group>(null);
  const squares = useRef<THREE.InstancedMesh>(null);
  const turning = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({ camera }) => {
    const played = useGameStore.getState().activity?.game;
    const sail = played?.id === "charting" ? played.state : null;
    if (!group.current || !squares.current) return;
    group.current.visible = sail !== null;
    if (!sail) return;
    for (const [i, sign] of signs.entries()) {
      const mesh = turning.current[i];
      if (mesh) mesh.rotation.y = Math.atan2(camera.position.x - sign.x, camera.position.z - sign.z);
    }
    let count = 0;
    for (const s of SQUARES) {
      const look = squareLook(sail, s);
      if (look === "plain") continue;
      matrix.makeTranslation(CHART.columns[s.col], 0.04, CHART.rows[s.row]);
      squares.current.setMatrixAt(count, matrix);
      tint.set(LOOK_COLOURS[look]);
      if (look === "glow") tint.multiplyScalar(0.85 + Math.sin(runtime.time * 3) * 0.15);
      squares.current.setColorAt(count++, tint);
    }
    squares.current.count = count;
    squares.current.visible = count > 0;
    squares.current.instanceMatrix.needsUpdate = true;
    if (squares.current.instanceColor) squares.current.instanceColor.needsUpdate = true;
  });

  return (
    <group ref={group} visible={false}>
      <mesh name="the lines of the chart" geometry={lines} material={propMaterial} />
      <instancedMesh name="the squares of the chart" ref={squares} args={[square, glaze, SQUARES.length]} frustumCulled={false} renderOrder={2} />
      {signs.map((sign, i) => (
        <mesh key={`${sign.text}-${i}`} ref={(mesh) => void (turning.current[i] = mesh)} geometry={boards.get(sign.text)} material={propMaterial} position={[sign.x, 1.1, sign.z]} />
      ))}
    </group>
  );
}

/** Everything that is on the water: the boats, the regatta's buoys and Sylvie's chart. */
export function BoatPieces() {
  return (
    <>
      <Boats />
      <Buoys />
      <ChartOnTheWater />
    </>
  );
}
