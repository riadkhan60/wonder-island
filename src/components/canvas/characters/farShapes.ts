/**
 * Friends and little ones as they are drawn from further off. Close up a
 * friend is four drawings: a body, a pair of eyes and two arms, each moving by
 * itself. From where nobody could see an arm sway or an eye blink they are
 * one, and the simpler the further off they are (see `simplified`).
 */
import { useEffect, useRef, type RefObject } from "react";
import type * as THREE from "three";
import { CAMERA } from "@/game/config/player";
import { inBackground, workFor } from "../lib/background";
import { detailFor, type Sight } from "../lib/detail";
import { simplified, simplifierReady, welded } from "../lib/simplify";

/**
 * How far what is drawn may be from somebody as they are made, in metres, at
 * each level of detail, nearest first: not at all close up; then by as much as
 * a friend's arm sways at rest; then by more. A little one is a third of the
 * size, and would soon lose an eye.
 */
export const FAR_DETAIL = { friend: [0, 0.012, 0.03, 0.06], littleOne: [0, 0.008, 0.018, 0.035] } as const;
export type Cast = keyof typeof FAR_DETAIL;

/** What they are drawn with: where each corner is, how it is lit and its colour. */
const ATTRIBUTES = ["position", "normal", "color"] as const;

/** Somebody, and how their whole model is made. */
export type Somebody<Who> = readonly [who: Who, model: () => THREE.BufferGeometry];

/**
 * Makes everybody's simpler shapes, a short step at a time, and puts each
 * among the `shapes` as soon as it is made, the nearest level first; only
 * their one piece where the browser cannot make shapes `simpler`. Wait for
 * `simplifierReady` first.
 */
export function* farSteps<Who>(cast: Cast, everybody: readonly Somebody<Who>[], shapes: Map<Who, THREE.BufferGeometry[]>, simpler: boolean): Generator<void, void, void> {
  for (const [who, model] of everybody) {
    const whole = model();
    yield;
    const joined = welded(whole, ATTRIBUTES);
    const made: THREE.BufferGeometry[] = [];
    yield;
    for (const error of FAR_DETAIL[cast].slice(1)) {
      made.push(simpler ? simplified(joined, error) : joined);
      shapes.set(who, made);
      yield;
      if (!simpler) break;
    }
  }
}

/**
 * A friend blinks and sways for as long as the camera is within this many
 * metres, however little of it a small screen could show: Milo may be right
 * beside them, with the camera as far back as it stands on an upright phone.
 * Going back to one piece takes a tenth further.
 */
const FRIEND_NEAR = CAMERA.portraitDistance + 4;

/** Which level of detail to draw somebody at, from so far away, when so many simpler shapes of them are ready: 0 is the model itself. */
export function farLevel(cast: Cast, ready: number, distance: number, sight: Sight, current: number): number {
  if (cast === "friend" && distance < (current > 0 ? FRIEND_NEAR : FRIEND_NEAR * 1.1)) return 0;
  return detailFor(FAR_DETAIL[cast].slice(0, ready + 1), distance, sight, current);
}

/** How long a turn at making the shapes goes on for, in milliseconds. */
const TURN = 5;

/** Gets everybody's simpler shapes ready in the background from when they come into the scene, and lets go of them when they leave it. */
export function useFarShapes<Who>(cast: Cast, everybody: () => readonly Somebody<Who>[]): RefObject<ReadonlyMap<Who, readonly THREE.BufferGeometry[]>> {
  const ready = useRef<ReadonlyMap<Who, readonly THREE.BufferGeometry[]>>(new Map());
  const wanted = useRef(everybody);
  useEffect(() => {
    const shapes = new Map<Who, THREE.BufferGeometry[]>();
    ready.current = shapes;
    let left = false;
    let stop = () => {};
    void simplifierReady().then((simpler) => {
      if (left) return;
      const work = farSteps(cast, wanted.current(), shapes, simpler);
      stop = inBackground(() => {
        try {
          return workFor(work, TURN);
        } catch (error) {
          // Whoever has no simpler shapes is drawn as they are close up.
          console.error("Not everybody's shapes for far off could be made.", error);
          return true;
        }
      });
    });
    return () => {
      left = true;
      stop();
      ready.current = new Map();
      for (const made of shapes.values()) for (const shape of made) shape.dispose();
    };
  }, [cast]);
  return ready;
}
