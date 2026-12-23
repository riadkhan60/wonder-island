/**
 * The cogs of Cogwheel City, great and small: the gears over the rooftops,
 * the ones on Gordon's board, and the brass one over the door of the Gear
 * Works. Each is modelled standing up, facing south (+z), with its middle at
 * nothing and a tooth pointing right, as `logic/gears.ts` counts them.
 */
import * as THREE from "three";
import { GEAR_TOOTH, gearRadius } from "@/game/logic/gears";
import { cylinder, extrude, merge, paint, paintFaces, part } from "../../lib/geometry";

/** How thick a cog of the great kind is, from front to back. */
export const COG_THICK = 0.26;

/** How far a cog reaches from its middle: to the bottom of a gap, and to the tip of a tooth. A gap is a little deeper than a tooth is long, and a tooth a little narrower than a gap, so that two cogs never scrape. */
export function cogReach(teeth: number, tooth: number): { root: number; tip: number } {
  const radius = gearRadius(teeth, tooth);
  return { root: radius - tooth * GEAR_TOOTH.gap, tip: radius + tooth * GEAR_TOOTH.tip };
}

/** The outline of a cog, against the way a clock goes, from the foot of the tooth that points right. */
export function cogOutline(teeth: number, tooth: number): THREE.Vector2[] {
  const { root, tip } = cogReach(teeth, tooth);
  // A quarter of the way from one tooth to the next.
  const quarter = Math.PI / (2 * teeth);
  return Array.from({ length: teeth }, (_, k) => (k * Math.PI * 2) / teeth).flatMap((angle) =>
    ([[-1.35, root], [-0.5, tip], [0.5, tip], [1.35, root]] as const).map(([quarters, reach]) => new THREE.Vector2(Math.cos(angle + quarters * quarter) * reach, Math.sin(angle + quarters * quarter) * reach)),
  );
}

export interface CogLook {
  face: string;
  /** The edge all round, and the sides of the holes. */
  side: string;
  hub: string;
  /** One tooth in another colour, to follow with the eyes as it goes round. */
  mark?: string;
  /** How many spokes it has. With none it is a whole plate. */
  spokes: number;
  thick?: number;
}

/** The holes between the spokes of a cog, each a piece of a ring. */
function holes(teeth: number, tooth: number, spokes: number): THREE.Path[] {
  const { root } = cogReach(teeth, tooth);
  const [inner, outer] = [root * 0.34, root - Math.max(root * 0.14, tooth * 1.1)];
  // A spoke is as wide at its rim as at its hub.
  const half = root * 0.085;
  return Array.from({ length: spokes }, (_, k) => {
    const [from, to] = [(k * Math.PI * 2) / spokes, ((k + 1) * Math.PI * 2) / spokes];
    const arc = (radius: number, steps: number) => {
      const spare = Math.asin(half / radius);
      return Array.from({ length: steps + 1 }, (_, i) => from + spare + ((to - from - 2 * spare) * i) / steps).map((angle) => new THREE.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius));
    };
    return new THREE.Path([...arc(outer, 5), ...arc(inner, 2).reverse()]);
  });
}

/** One cog. `tooth` is how much of its radius goes to each of its teeth. */
export function buildCog(teeth: number, tooth: number, look: CogLook): THREE.BufferGeometry {
  const thick = look.thick ?? COG_THICK;
  const { root } = cogReach(teeth, tooth);
  const shape = new THREE.Shape(cogOutline(teeth, tooth));
  shape.holes = holes(teeth, tooth, look.spokes);
  const flat = thick / 2 - 1e-4;
  const mark = look.mark;
  const marked = (p: THREE.Vector3) => p.x > root * 1.01 && Math.abs(Math.atan2(p.y, p.x)) < Math.PI / teeth;
  const hub = root * (look.spokes > 0 ? 0.24 : 0.36);
  return merge([
    paintFaces(extrude(shape, thick, 0), (p) => (mark && marked(p) ? mark : Math.abs(p.z) > flat ? look.face : look.side)),
    paint(cylinder(hub, hub, thick * 1.7, 12).rotateX(Math.PI / 2), look.hub),
    part(cylinder(hub * 0.42, hub * 0.42, thick * 2.1, 6), look.side, { r: [Math.PI / 2, 0, 0] }),
  ]);
}
