"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { bindCameraPointer } from "@/game/input/pointer";

/** Lets the player drag on the 3D view to look around, and pinch or scroll to zoom. */
export function CameraControls() {
  const element = useThree((state) => state.gl.domElement);
  useEffect(() => bindCameraPointer(element), [element]);
  return null;
}
