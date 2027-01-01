"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { workFor } from "../lib/background";
import { useSceneWorld } from "../lib/sceneWorld";
import { allStanding, newsOfStanding } from "../lib/standing";
import { useUpgrades } from "../lib/useUpgrades";
import { afterArrival } from "./afterArrival";
import { leafUniforms, pictureTexture } from "./leafCards";
import { coatUniforms } from "./leafCoat";
import { leafCards, leafCoat } from "./leafPicture";
import { onceMade } from "./programs";
import { roomFor } from "./room";
import { grownWood, type Wood } from "./wood";

/** Milliseconds of work at a time while leaves are made. */
const TURN = 4;
/** On Medium a phone draws so many cards at the most, whatever the island has room for. */
const MOST_ON_MEDIUM = 6000;
/** Leaves come out of the crowns in so many seconds. */
const COMES_OUT = 1.2;

let painted = false;

/** Paints the pictures the leaves are cut from. They are the same on every island, so that once is enough. */
function* paintLeaves(): Generator<void, void> {
  if (painted) return;
  const cards = pictureTexture(yield* leafCards(), THREE.RGFormat, false);
  const coat = pictureTexture(yield* leafCoat(), THREE.RedFormat, true);
  leafUniforms.uLeafCards.value = cards;
  coatUniforms.uLeafCoat.value = coat;
  painted = true;
}

function* grow(strength: 1 | 2, room: number): Generator<void, Wood | null> {
  yield* paintLeaves();
  return yield* grownWood(allStanding(), strength, room);
}

/** The leaves on the trees of the island that is shown (see `wood.ts`), made in the background and grown out of the crowns when they are ready. */
function Grown({ strength, room }: { strength: 1 | 2; room: number }) {
  const invalidate = useThree((state) => state.invalidate);
  const holder = useRef<THREE.Group>(null);
  const wood = useRef<Wood | null>(null);
  const work = useRef<{ heard: number; stop: () => void } | null>(null);

  useEffect(() => {
    leafUniforms.uGrown.value = 0;
    return () => {
      work.current?.stop();
      work.current = null;
      wood.current?.dispose();
      wood.current = null;
    };
  }, [strength, room]);

  useFrame(({ gl, camera, scene }, delta) => {
    const news = newsOfStanding();
    if (work.current?.heard !== news) {
      // Trees have come or gone: their leaves are made anew, and until then the old ones stay.
      work.current?.stop();
      const steps = grow(strength, room);
      let made: Wood | null = null;
      const all = (function* () {
        made = yield* steps;
      })();
      const show = () => {
        wood.current?.dispose();
        wood.current = made;
        if (made) holder.current?.add(...made.meshes);
        invalidate();
      };
      const own = {
        heard: news,
        stop: afterArrival(
          () => workFor(all, TURN),
          () => {
            // The old ones are drawn in the same way.
            if (!made || wood.current) return show();
            const { meshes, dispose } = made;
            const forget = onceMade(gl, meshes[0], camera, scene, show);
            own.stop = () => {
              forget();
              if (wood.current !== made) dispose();
            };
          },
        ),
      };
      work.current = own;
    }
    if (!wood.current) return;
    leafUniforms.uGrown.value = Math.min(1, leafUniforms.uGrown.value + delta / COMES_OUT);
    wood.current.look(camera);
  });

  return <group name="leaves" ref={holder} />;
}

/** "Leafy trees": real leaves on every crown near Milo. Belongs behind whatever moves the camera, whose place in this very picture it has to know. */
export function Leaves() {
  const { alphaFoliage: strength } = useUpgrades();
  const { id } = useSceneWorld();
  if (!strength) return null;
  const room = roomFor(id, "leaves");
  return <Grown key={`${id} ${strength}`} strength={strength} room={strength === 1 ? Math.min(room, MOST_ON_MEDIUM) : room} />;
}
