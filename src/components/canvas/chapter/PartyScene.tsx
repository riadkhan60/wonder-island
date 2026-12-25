"use client";

import { useFrame } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { partyShot, type PartyEvent, type PartyState } from "@/game/chapter/party";
import { PARTY_WORLD } from "@/game/chapter/partyPlaces";
import { softLights } from "@/game/chapter/softLights";
import { partyMood } from "@/game/chapter/words";
import { PLAYER } from "@/game/config/player";
import { clamp, smoothstep } from "@/game/core/math";
import { input, readMove } from "@/game/input/input";
import { dropAlbum, keepPicture, type PictureNumber } from "@/game/state/album";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { CameraRig, lessMotion } from "../camera/CameraRig";
import { Friends } from "../characters/Friends";
import { Player } from "../characters/Player";
import { BlobShadow } from "../effects/BlobShadow";
import { Particles } from "../effects/Particles";
import { spawnBurst } from "../effects/particleBus";
import { getBlobShadowMaterial, getGlowTexture, getHaloMaterial, propMaterial, softMaterial } from "../lib/materials";
import { SceneWorldProvider } from "../lib/sceneWorld";
import { CHEAP_SHADOW } from "../lib/shadows";
import { useQuality } from "../lib/useQuality";
import { Balloon } from "../world/Balloon";
import { Lights } from "../world/Lights";
import { Signpost } from "../world/Signpost";
import { Sky } from "../world/Sky";
import { Terrain } from "../world/Terrain";
import { Water } from "../world/Water";
import { Breeze } from "../worlds/airfield/Breeze";
import { CargoLoads } from "../worlds/airfield/CargoLoads";
import { Decor, DecorSolids } from "../worlds/airfield/Decor";
import { GroundPaint } from "../worlds/airfield/GroundPaint";
import { WorldGarden, WorldGardenGround } from "../worlds/airfield/Lagoon";
import { MiloChute } from "../worlds/airfield/MiloChute";
import { AirfieldProps } from "../worlds/airfield/Props";
import { newGlow } from "../worlds/funfair/glow";
import { breath } from "../worlds/funfair/lanterns";
import { newCarry } from "../worlds/peaks/carry";
import { ChapterReady } from "./ChapterReady";
import { chapterView, clearView } from "./chapterView";
import type { ChapterStock } from "./chapterWork";
import { CloudMeshes } from "./cloudMeshes";
import { Crowd } from "./Crowd";
import { Drawn } from "./Drawn";
import { CROWD_DETAIL } from "./families";
import { GoldenStar } from "./goldenStar";
import { GreatMesh } from "./greatMesh";
import { HostColliders } from "./HostColliders";
import { PARTY_LOOK } from "./looks";
import { MiloInPhoto } from "./miloInPhoto";
import { friendsAway } from "./partyFriends";
import { buildPartyGround } from "./partyGround";
import { PartyLights } from "./partyLights";
import { PartyShadows } from "./partyShadows";
import { PartyShown } from "./partyShown";
import { partySparkles } from "./partySparkles";
import { buildPartyThings } from "./partyThings";
import { takeGroupPhoto } from "./quinnsPhoto";

const SCENE = { world: PARTY_WORLD, look: PARTY_LOOK };
/** Before anything is drawn. */
const FIRST = -60;
/** Physics runs at a fixed 60 steps per second, as on every island. */
const PHYSICS_STEP = 1 / 60;

/** The party as it is just now. */
function partyNow(): PartyState | null {
  const { chapter } = useGameStore.getState();
  return chapter?.stage === "party" ? chapter.party : null;
}

/** Whether the child does anything at all: walks, hops, or looks about. */
const handsOn = (): boolean => readMove().magnitude > 0 || input.jumpHeld || input.cameraDragX !== 0 || input.cameraDragY !== 0 || input.cameraZoom !== 0;

/**
 * Runs the party every frame: moves the rules on with where Milo is and what
 * he does, works out where everybody is to be seen, and has him, the friends
 * and the camera where they belong while the photograph is taken.
 */
function Running({ stock }: { stock: ChapterStock }) {
  const [shown] = useState(() => ({ everybody: new PartyShown(), milo: new MiloInPhoto(), carry: newCarry() }));
  const happened = useRef<PartyEvent[]>([]);
  const hopped = useRef(false);
  useEffect(() => gameEvents.on("party-event", (event) => void happened.current.push(event)), []);
  useEffect(
    () =>
      gameEvents.on("jump", () => {
        hopped.current = true;
      }),
    [],
  );
  useEffect(
    () => () => {
      runtime.carry = null;
      runtime.shot = null;
      runtime.away = [];
      clearView();
    },
    [],
  );

  useFrame((three, rawDelta) => {
    const game = useGameStore.getState();
    const going = game.phase === "playing" && game.worldReady;
    if (going) {
      game.tickParty(runtime.time, { milo: runtime.player, hands: handsOn(), hopped: hopped.current, ready: (world) => stock.has({ kind: "family", world }) });
      hopped.current = false;
    }
    const party = partyNow();
    if (!party) return;
    const { width, height } = three.size;
    const drawn = stock.has({ kind: "family", world: PARTY_WORLD.id });
    shown.everybody.go(party, runtime.view, going ? clamp(rawDelta, 0, 0.1) : 0, lessMotion?.matches ?? false, drawn);
    for (const event of happened.current.splice(0)) for (const sparkles of partySparkles(event)) spawnBurst(sparkles);
    runtime.away = friendsAway(party.stage, drawn);
    runtime.carry = shown.milo.go(party, runtime.player.yaw, shown.carry);
    runtime.shot = partyShot(party, width / Math.max(1, height), lessMotion?.matches ?? false);
  }, FIRST);
  return null;
}

/** What has been put up for the party, its lanterns breathing softly. */
function Things() {
  const made = useMemo(() => ({ ...buildPartyThings(), lit: newGlow("party-lantern") }), []);
  useEffect(() => () => Object.values(made).forEach((piece) => piece.dispose()), [made]);
  const lanterns = useRef<THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>>(null);
  useFrame(() => {
    lanterns.current?.material.color.setScalar(breath(runtime.time, lessMotion?.matches ?? false));
  });
  return (
    <>
      <mesh name="the party's things" geometry={made.solid} material={propMaterial} castShadow receiveShadow {...CHEAP_SHADOW} />
      <mesh name="the party's lanterns" ref={lanterns} geometry={made.glow} material={made.lit} />
    </>
  );
}

/** The soft shadows of everybody and of the clouds that come down. */
function SoftShadows({ stock }: { stock: ChapterStock }) {
  const cloud = useMemo(() => softMaterial("cloud shadow", (u, v) => 1 - smoothstep(0.3, 1, Math.hypot(u, v)), { color: PARTY_LOOK.blobShadow, opacity: 0.26 }), []);
  useEffect(
    () => () => {
      cloud.map?.dispose();
      cloud.dispose();
    },
    [cloud],
  );
  useEffect(() => {
    getBlobShadowMaterial().color.set(PARTY_LOOK.blobShadow);
  }, []);
  return <Drawn make={() => new PartyShadows({ blob: getBlobShadowMaterial(), cloud })} draw={(shadows) => shadows.draw(chapterView.people, chapterView.clouds, (world) => stock.crowd.has(world))} />;
}

/** Takes Quinn's two pictures as it clicks. Comes after everybody has been drawn anew, so that they are in them as they are just then. */
function Album() {
  const clicked = useRef<PictureNumber | null>(null);
  useEffect(
    () =>
      gameEvents.on("party-event", (event) => {
        if (event.type === "click") clicked.current = event.n;
      }),
    [],
  );
  useEffect(() => dropAlbum, []);
  useFrame(({ gl, scene }) => {
    if (clicked.current === null) return;
    const picture = takeGroupPhoto(gl, scene);
    if (picture) keepPicture(clicked.current, picture);
    clicked.current = null;
  });
  return null;
}

/**
 * The party on the airfield in the evening. Everything stands where it always
 * does, but the clouds bring everybody from all the islands, there are
 * lanterns, a cake and Quinn's big camera, and the great cloud lies on the
 * runway for all of them to stand on.
 */
export function PartyScene({ stock }: { stock: ChapterStock }) {
  const paused = useGameStore((state) => state.phase === "paused");
  const { shadows } = useQuality();
  const { sky, fogRange } = PARTY_LOOK;
  return (
    <SceneWorldProvider value={SCENE}>
      <color attach="background" args={[sky.horizon]} />
      <fog attach="fog" args={[sky.fog, fogRange[0], fogRange[1]]} />
      <Lights />
      <Sky />
      <Water />
      <GroundPaint />
      <WorldGarden />
      <Decor />
      <Breeze />
      <CargoLoads />
      <MiloChute />
      <Running stock={stock} />
      <Suspense fallback={null}>
        <Physics timeStep={PHYSICS_STEP} gravity={[0, -PLAYER.gravity, 0]} paused={paused} interpolate updatePriority={-50}>
          <Terrain />
          <WorldGardenGround />
          <AirfieldProps solids={buildPartyGround} />
          <DecorSolids />
          <Signpost />
          <Balloon />
          <HostColliders />
          <Player />
          <ChapterReady stock={stock} />
        </Physics>
      </Suspense>
      <CameraRig />
      <Friends moodOf={partyMood} />
      <Things />
      <Drawn make={() => new GreatMesh()} draw={(great) => great.draw(runtime.time)} />
      <Drawn make={() => new CloudMeshes()} draw={(clouds, { camera }) => clouds.draw(chapterView, camera)} />
      <Drawn
        make={() => new PartyLights(getGlowTexture())}
        draw={(lights) => {
          const party = partyNow();
          if (party) lights.draw({ clouds: chapterView.clouds, lights: softLights(party), now: runtime.time, still: lessMotion?.matches ?? false });
        }}
      />
      <Drawn
        make={() => new GoldenStar(getHaloMaterial())}
        draw={(star, { camera }) => {
          const party = partyNow();
          if (party) star.draw(party, camera.quaternion, lessMotion?.matches ?? false);
        }}
      />
      <SoftShadows stock={stock} />
      <Particles />
      {!shadows && <BlobShadow source={runtime.view} />}
      <Crowd stock={stock} most={CROWD_DETAIL.party} />
      <Album />
    </SceneWorldProvider>
  );
}
