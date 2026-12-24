/** The arrow beside Buttercup in the games that are flown low over a map: when the child is to be helped and what is asked for is far off, it points there. */
import type { Point2, Point3 } from "@/game/world/types";
import { evenly } from "./coming";

export interface ShownWay extends Point3 {
  yaw: number;
  size: number;
}

/** So far beside her it is, only if the place is further away than that, and it comes and goes in so many seconds. */
const ARROW = { beside: 6.5, from: 12, comes: 0.25 } as const;

/** Moves it on by a frame. */
export function pointWay(way: ShownWay, her: Point2, to: Point2, helps: boolean, dt: number): void {
  const [east, south] = [to.x - her.x, to.z - her.z];
  const far = Math.hypot(east, south);
  way.size = evenly(way.size, helps && far > ARROW.from, ARROW.comes, dt);
  if (far > 1) way.yaw = Math.atan2(east, south);
  way.x = her.x + Math.sin(way.yaw) * ARROW.beside;
  way.z = her.z + Math.cos(way.yaw) * ARROW.beside;
}
