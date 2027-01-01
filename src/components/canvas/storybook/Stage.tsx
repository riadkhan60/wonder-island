"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Page } from "@/game/storybook/pages";
import { takeFirstCorner } from "../lib/firstCorner";
import { lookOf } from "./looks";
import { ownPaints } from "./paints";
import { PopUp } from "./popUp";
import { CAMERA_ANGLE, cameraFor } from "./scene";

interface PictureProps {
  page: Page;
  /** Everything is simply there: for whoever wants no movement. */
  still: boolean;
  /** Without real shadows everything has a soft dark spot under it. */
  shadows: boolean;
  /** How many times somebody has said hello to whoever is in the picture. */
  hellos: number;
}

/** The longest step a picture takes at once, in seconds: after a rest, or a frame that took long, it goes on from where it was. */
const LONGEST_STEP = 0.05;

function Picture({ page, still, shadows, hellos }: PictureProps) {
  const paper = useRef<THREE.Group>(null);
  const popUp = useRef<PopUp>(null);
  const invalidate = useThree((state) => state.invalidate);
  const look = lookOf(page);
  const paints = useMemo(() => ownPaints(shadows), [shadows]);
  useEffect(() => () => paints.dispose(), [paints]);

  useEffect(() => {
    const made = new PopUp(page, { still, paints });
    paper.current?.add(made.object);
    popUp.current = made;
    invalidate();
    return () => {
      popUp.current = null;
      made.object.removeFromParent();
      made.dispose();
    };
  }, [page, still, paints, invalidate]);

  useEffect(() => {
    if (hellos === 0) return;
    popUp.current?.hop();
    invalidate();
  }, [hellos, invalidate]);

  // Once everybody stands nothing is drawn any more, until something changes.
  useFrame(({ camera, size, invalidate: again }, delta) => {
    const { y, z, lookAt } = cameraFor(size.width / size.height);
    camera.position.set(0, y, z);
    camera.lookAt(0, lookAt, 0);
    if (popUp.current?.advance(Math.min(delta, LONGEST_STEP))) again();
  });

  return (
    <>
      <hemisphereLight color={look.above} groundColor={look.below} intensity={look.soft} />
      <directionalLight position={[-5, 9, 7]} color={look.sun} intensity={look.strong} castShadow={shadows} shadow-mapSize={[1024, 1024]} shadow-normalBias={0.04} shadow-radius={4}>
        <orthographicCamera attach="shadow-camera" args={[-7, 7, 7, -7, 1, 30]} />
      </directionalLight>
      <group ref={paper} />
    </>
  );
}

interface StageProps extends PictureProps {
  /** The browser has taken the drawing surface away, as it does when it is short of memory. */
  onLost: () => void;
}

/**
 * Where the picture of a page is drawn, over the sky that the page itself is
 * painted with. It is a second, small drawing surface beside the game's own,
 * and stays while the pages are turned.
 */
export function Stage({ onLost, ...picture }: StageProps) {
  return (
    <Canvas
      aria-hidden="true"
      frameloop="demand"
      shadows="percentage"
      // Small, and drawn only while something moves: every device can have it sharp.
      dpr={[1, 2]}
      // The book grows a little as it opens; the picture has its full size from the start.
      resize={{ offsetSize: true, scroll: false }}
      gl={{ antialias: true, alpha: true, stencil: false, powerPreference: "high-performance", toneMapping: THREE.NeutralToneMapping }}
      camera={{ fov: (CAMERA_ANGLE * 180) / Math.PI, near: 1, far: 60 }}
      onCreated={({ gl }) => {
        takeFirstCorner(gl);
        gl.domElement.addEventListener("webglcontextlost", onLost, { once: true });
      }}
    >
      <Picture {...picture} />
    </Canvas>
  );
}
