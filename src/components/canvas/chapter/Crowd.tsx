"use client";

import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import { runtime } from "@/game/state/runtime";
import { lessMotion } from "../camera/CameraRig";
import { CROWD_TOLERANCE, sightScale } from "../lib/detail";
import { useQuality } from "../lib/useQuality";
import { chapterView } from "./chapterView";
import type { ChapterStock } from "./chapterWork";

/** Everybody of the last chapter, wherever they are in this picture, in `most` triangles altogether. Comes last in its scene, so that it goes by where the camera is now. */
export function Crowd({ stock, most }: { stock: ChapterStock; most: number }) {
  const { tier } = useQuality();
  useFrame((three) => {
    const camera = three.camera as THREE.PerspectiveCamera;
    camera.updateMatrixWorld();
    stock.crowd.draw(chapterView.people, {
      camera,
      sight: { scale: sightScale(three.gl.domElement.height, camera.fov), tolerance: CROWD_TOLERANCE[tier] },
      most,
      now: runtime.time,
      calm: lessMotion?.matches ?? false,
    });
  });
  // It goes on to the party with everybody in it: whoever made it lets go of it.
  return <primitive object={stock.crowd.group} dispose={null} />;
}
