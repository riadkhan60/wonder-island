/** Pictures cut out of paper, with a white edge, as if a child had cut round them: the castle's word pictures, standing up in a page. */
import * as THREE from "three";
import type { Thing } from "@/game/storybook/things";
import type { Layer } from "@/game/world/castle/drawing";
import { pictureOf } from "@/game/world/castle/pictures";
import { merge } from "../lib/geometry";
import { LIFT, layered } from "../worlds/castle/pictureModel";

/** How far round a picture the paper goes on, on a page a hundred wide, and in how many directions it is laid out. */
const EDGE = { wide: 3.2, sides: 10 } as const;

const box = new THREE.Box3();
const onPage = (x: number, y: number) => [x / 100, -y / 100] as const;

export function buildCutOut({ name, high, up }: Pick<Thing, "name" | "high" | "up">): THREE.BufferGeometry {
  const { layers } = pictureOf(name);
  const paper = Array.from({ length: EDGE.sides }, (_, i) => (i / EDGE.sides) * Math.PI * 2).flatMap((angle) => {
    const [dx, dy] = [Math.cos(angle) * EDGE.wide, Math.sin(angle) * EDGE.wide];
    return layers.map(({ points }): Layer => ({ colour: "#ffffff", points: points.map((value, i) => value + (i % 2 ? dy : dx)) }));
  });
  // White on white may lie in one plane; the picture itself lies on it, shape on shape.
  const geometry = merge([layered(paper, onPage, 0), layered(layers, onPage, LIFT).translate(0, 0, LIFT)]);
  box.setFromBufferAttribute(geometry.attributes.position as THREE.BufferAttribute);
  const size = high / (box.max.y - box.min.y);
  return geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, 0).scale(size, size, size).translate(0, up, 0);
}
