"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { expDamp } from "@/game/core/math";
import { FLIGHT_COURSE } from "@/game/logic/activities";
import { flightCue, upcomingSite, type FlightState } from "@/game/logic/eagleFlight";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { SKY_SITES } from "@/game/world/peaks/courses";
import { spawnBurst } from "../../effects/particleBus";
import { getGlowTexture, solidMaterial } from "../../lib/materials";
import { placePoint } from "./rides";
import { buildSkyPlace, placeColours, placeFrame, placeShown, wantedPoint } from "./skyPlaceShapes";

/** How long a place takes to grow into the sky as a flight starts. */
const GROW_SECONDS = 0.6;

/**
 * The glow that marks the way Skye would like to go at the next place, once
 * she has asked: how wide it is, its colour, how bright for a lot of help
 * and for a little, how quickly it comes and goes, and how fast it pulses.
 * As wide as a hoop, so its edge still shows round Skye when she is just in
 * front of a low place.
 */
const CUE = { size: 4.6, colour: "#ffe066", bright: 0.9, faint: 0.4, settle: 5, pulse: 4 } as const;

/** Grows from nothing to full size, swelling a touch past it and settling back. */
function grown(t: number): number {
  if (t >= 1) return 1;
  const u = Math.max(0, t) - 1;
  return 1 + 2.2 * u * u * u + 1.2 * u * u;
}

/** The flight on just now, if Milo is flying with Skye. */
function flightNow(): FlightState | null {
  const activity = useGameStore.getState().activity;
  return activity?.game.id === "flying" ? activity.game.state : null;
}

/**
 * The places round Skye's loop: the hoops, rainbows and clouds of the round
 * she is flying, which grow into the sky as she takes off and pop into
 * sparkles as she flies through each the way she asked (the rest pop as she
 * heads home), with a soft glow in the way she would like to go at the next.
 */
export function SkyPlaces() {
  const frames = useMemo(() => SKY_SITES.map((_, i) => placeFrame(i)), []);
  const geometries = useMemo(() => SKY_SITES.map((_, i) => buildSkyPlace(i)), []);
  const glowGeometry = useMemo(() => new THREE.PlaneGeometry(CUE.size, CUE.size), []);
  const glowMaterial = useMemo(() => {
    const material = new THREE.MeshBasicMaterial({
      map: getGlowTexture(),
      color: CUE.colour,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    material.name = "sky-cue";
    return material;
  }, []);
  useEffect(
    () => () => {
      geometries.forEach((geometry) => geometry.dispose());
      glowGeometry.dispose();
      glowMaterial.dispose();
    },
    [geometries, glowGeometry, glowMaterial],
  );

  const places = useRef<(THREE.Group | null)[]>([]);
  const glow = useRef<THREE.Mesh>(null);
  const held = useRef({
    shown: SKY_SITES.map(() => false),
    /** When each place started growing in. */
    since: SKY_SITES.map(() => 0),
    /** The place the glow is at, and how bright it is. */
    cueAt: -1,
    cue: 0,
    point: { x: 0, y: 0, z: 0 },
  });

  useFrame((state, rawDelta) => {
    const h = held.current;
    const flight = flightNow();
    const now = runtime.time;
    const dt = useGameStore.getState().phase === "playing" ? Math.min(rawDelta, 0.1) : 0;

    // --- The places: in as a flight starts, popping as she goes through each. ---
    for (let i = 0; i < SKY_SITES.length; i++) {
      const place = places.current[i];
      if (!place) continue;
      const shown = flight !== null && placeShown(flight, i);
      if (shown && !h.shown[i]) h.since[i] = now;
      if (!shown && h.shown[i] && flight) {
        // Through the hoop she chose, or the whole place as she heads home.
        const through = !flight.pending[i] && SKY_SITES[i].kind === "hoops";
        const at = placePoint(frames[i], through ? wantedPoint(i, flight.wants[i]) : [0, 0, 0], h.point);
        spawnBurst({ ...at, count: 20, colors: placeColours(i), speed: 4, lift: 1.2, gravity: 2.5, life: 1.2, size: 0.32 });
      }
      h.shown[i] = shown;
      place.visible = shown;
      if (shown) place.scale.setScalar(grown((now - h.since[i]) / GROW_SECONDS));
    }

    // --- The glow in the way she would like to go, once she has asked. ---
    const mark = glow.current;
    if (!mark) return;
    const next = flight ? upcomingSite(flight, FLIGHT_COURSE) : null;
    const asked = flight !== null && next !== null && flight.calledPass >= next.pass && placeShown(flight, next.index);
    const level = asked ? flightCue(flight.round, flight.misses[next.index]) : 0;
    const bright = level === 2 ? CUE.bright : level === 1 ? CUE.faint : 0;
    const target = asked && next.index === h.cueAt ? bright : 0;
    h.cue = expDamp(h.cue, target, CUE.settle, dt);
    // Moved on to the next place only once it has faded away from the last.
    if (asked && next.index !== h.cueAt && h.cue < 0.02) {
      h.cueAt = next.index;
      placePoint(frames[next.index], wantedPoint(next.index, flight.wants[next.index]), mark.position);
    }
    const pulse = Math.sin(now * CUE.pulse);
    (mark.material as THREE.MeshBasicMaterial).opacity = h.cue * (0.8 + 0.2 * pulse);
    mark.visible = h.cue > 0.01;
    mark.scale.setScalar(1 + 0.06 * pulse);
    mark.quaternion.copy(state.camera.quaternion);
  });

  return (
    <>
      {SKY_SITES.map((site, i) => {
        const { x, y, z, pitch, yaw, roll } = frames[i];
        return (
          <group
            key={site.id}
            ref={(group) => {
              places.current[i] = group;
            }}
            position={[x, y, z]}
            rotation={[pitch, yaw, roll, "YXZ"]}
            visible={false}
          >
            <mesh geometry={geometries[i]} material={solidMaterial} />
          </group>
        );
      })}
      <mesh ref={glow} geometry={glowGeometry} material={glowMaterial} visible={false} renderOrder={2} />
    </>
  );
}
