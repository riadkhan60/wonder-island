"use client";

import { useFrame, type RootState } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import type * as THREE from "three";

/** Something that draws a part of the scene by itself, all in one group, and has to be let go of. */
interface Drawing {
  readonly group: THREE.Group;
  dispose: () => void;
}

/**
 * Makes a drawing as the scene comes up, has it drawn anew for every picture,
 * and lets go of it as the scene is left. `make` is only asked once each time
 * the scene comes up.
 */
export function Drawn<T extends Drawing>({ make, draw }: { make: () => T; draw: (drawing: T, three: RootState) => void }) {
  const holder = useRef<THREE.Group>(null);
  const drawing = useRef<T | null>(null);
  const maker = useRef(make);
  useEffect(() => {
    const made = maker.current();
    drawing.current = made;
    holder.current?.add(made.group);
    return () => {
      made.group.removeFromParent();
      made.dispose();
      drawing.current = null;
    };
  }, []);
  useFrame((three) => {
    if (drawing.current) draw(drawing.current, three);
  });
  return <group ref={holder} />;
}
