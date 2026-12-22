"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { gameEvents } from "@/game/state/events";
import { runtime } from "@/game/state/runtime";
import { CLOCK_TOWER } from "@/game/world/railway/layout";
import { TURNTABLE } from "@/game/world/railway/sites";
import { BASE_HEIGHT } from "@/game/world/railway/terrain";
import { solidMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { frameStep } from "../canyon/inPlay";
import { buildHand, TOWER_SIZE } from "./landmarks";
import { ENGINES, STEAM } from "./palette";
import { buildTurntable, RAIL_TOP } from "./rails";
import { railView } from "./railView";
import { Moving, type Put } from "./Moving";
import { newSteam, stepSteam, puffSize, PUFFS } from "./steam";
import { buildAxle, buildCousin, buildEngine, buildRods, ENGINE_SIZE, rodPlace, type EngineId } from "./train";
import { ball, merge, paintGradient } from "../../lib/geometry";

const IDS = Object.keys(ENGINES) as EngineId[];
const rods = { y: 0, z: 0 };

/** One engine where it is this frame, with whoever drives it when it is not Milo. */
function OneEngine({ id }: { id: EngineId }) {
  const body = useMemo(() => {
    const engine = buildEngine(ENGINES[id]);
    return id === "milo" ? engine : merge([engine, buildCousin()]);
  }, [id]);
  useEffect(() => () => body.dispose(), [body]);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const engine = railView.engines[id];
    mesh.visible = engine.shown;
    if (!engine.shown) return;
    mesh.position.set(engine.x, RAIL_TOP, engine.z);
    mesh.rotation.set(0, engine.yaw, engine.sway, "YXZ");
  });
  return <mesh name={`the engine ${id}`} ref={ref} geometry={body} material={solidMaterial} visible={false} castShadow />;
}

/** The hands of the station clock, turned to the time it says. */
function ClockHands() {
  const hands = useMemo(() => ({ hour: buildHand("hour", TOWER_SIZE.clock.radius), minute: buildHand("minute", TOWER_SIZE.clock.radius) }), []);
  useEffect(() => () => Object.values(hands).forEach((hand) => hand.dispose()), [hands]);
  const hour = useRef<THREE.Mesh>(null);
  const minute = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const { clock } = railView;
    if (hour.current) hour.current.rotation.z = -(clock / 720) * Math.PI * 2;
    if (minute.current) minute.current.rotation.z = -((clock % 60) / 60) * Math.PI * 2;
  });
  const { y, out } = TOWER_SIZE.clock;
  return (
    <group position={[CLOCK_TOWER.x, CLOCK_TOWER.y + y, CLOCK_TOWER.z + out - 0.05]} rotation={[0, CLOCK_TOWER.yaw, 0]}>
      <mesh ref={hour} geometry={hands.hour} material={solidMaterial} />
      <mesh ref={minute} geometry={hands.minute} material={solidMaterial} />
    </group>
  );
}

/** The turntable, lying the way the engine on it points. */
function Table() {
  const geometry = useMemo(() => buildTurntable(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (ref.current) ref.current.rotation.y = railView.table;
  });
  return <mesh ref={ref} geometry={geometry} material={solidMaterial} position={[TURNTABLE.x, BASE_HEIGHT, TURNTABLE.z]} receiveShadow />;
}

/** Steam from every funnel, and a long white plume when Milo blows his whistle. */
function Steam() {
  const { decorDensity } = useQuality();
  const puff = useMemo(() => paintGradient(ball(1, 1), STEAM.shade, STEAM.light), []);
  useEffect(() => () => puff.dispose(), [puff]);
  const steam = useRef(newSteam());
  useEffect(() => {
    // Between the games, and in the two that are driven.
    const between = gameEvents.on("engine-event", (event) => {
      if (event.type === "whistle") steam.current.whistle = 0.5;
    });
    const inGame = gameEvents.on("activity-event", ({ game, event }) => {
      if ((game === "steaming" || game === "stopping") && event.type === "whistle") steam.current.whistle = 0.5;
    });
    return () => {
      between();
      inGame();
    };
  }, []);
  const fill = (put: Put, delta: number) => {
    stepSteam(steam.current, railView.engines, frameStep(delta), decorDensity);
    for (const one of steam.current.puffs) if (one.age < one.life) put(one.x, one.y, one.z, one.x + runtime.time * 0.2, puffSize(one));
  };
  return <Moving geometry={puff} most={PUFFS} fill={fill} />;
}

/** Everything that moves on the railway whether a game is on or not: the engines, their wheels and rods and steam, the turntable and the clock's hands. */
export function Engines() {
  const kit = useMemo(() => ({ axle: buildAxle(), rods: buildRods() }), []);
  useEffect(() => () => Object.values(kit).forEach((geometry) => geometry.dispose()), [kit]);
  const axles = (put: Put) => {
    for (const id of IDS) {
      const { shown, x, z, yaw, turned } = railView.engines[id];
      if (shown) for (const out of ENGINE_SIZE.axles) put(x + Math.sin(yaw) * out, RAIL_TOP + ENGINE_SIZE.wheel, z + Math.cos(yaw) * out, yaw, 1, turned);
    }
  };
  const pins = (put: Put) => {
    for (const id of IDS) {
      const { shown, x, z, yaw, turned } = railView.engines[id];
      if (!shown) continue;
      rodPlace(turned, rods);
      put(x + Math.sin(yaw) * rods.z, RAIL_TOP + rods.y, z + Math.cos(yaw) * rods.z, yaw);
    }
  };
  return (
    <>
      {IDS.map((id) => (
        <OneEngine key={id} id={id} />
      ))}
      <Moving geometry={kit.axle} most={IDS.length * 2} fill={axles} castShadow />
      <Moving geometry={kit.rods} most={IDS.length} fill={pins} />
      <Steam />
      <Table />
      <ClockHands />
    </>
  );
}
