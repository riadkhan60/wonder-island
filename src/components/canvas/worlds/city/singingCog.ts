/**
 * A singing cog of Cogwheel City, for Milo to hop on: a copper cog lying flat
 * in the paving, sunk to its top, with ten broad teeth and a brass hub. Its
 * top is painted white and takes the colour of its note.
 */
import * as THREE from "three";
import { cylinder, disc, extrude, merge, paint, paintFaces, part } from "../../lib/geometry";
import { frontOf, withoutBack, type Geo } from "./kit";
import { BRASS, COPPER } from "./palette";

/** How many teeth it has, how far it reaches in the gaps and at the teeth, how high its top lies, and how wide its hub is. */
export const SINGING_COG = { teeth: 10, root: 0.8, tip: 1.03, top: 0.03, hub: 0.24 } as const;

/** The outline of it, against the way a clock goes, `inside` that far in from the edge. */
function outline(inside: number): THREE.Shape {
  const { teeth, root, tip } = SINGING_COG;
  const quarter = Math.PI / (2 * teeth);
  const points = Array.from({ length: teeth }, (_, k) => (k * Math.PI * 2) / teeth).flatMap((angle) =>
    ([[-1.3, root], [-0.75, tip], [0.75, tip], [1.3, root]] as const).map(([quarters, reach]) => {
      const turn = angle + quarters * quarter * (1 - inside * (reach === tip ? 1.1 : -0.6));
      return new THREE.Vector2(Math.cos(turn) * (reach - inside), Math.sin(turn) * (reach - inside));
    }),
  );
  return new THREE.Shape(points);
}

export function buildSingingCog(): Geo {
  const { top, hub } = SINGING_COG;
  const thick = 0.3;
  // Modelled standing up, and laid on its back with its face to the sky.
  const laid = (geometry: Geo, high: number) => geometry.rotateX(-Math.PI / 2).translate(0, high, 0);
  return merge([
    // The copper, down into the paving, its edge showing as a rim round the colour.
    paintFaces(laid(withoutBack(extrude(outline(0), thick, 0)), top - 0.012 - thick / 2), (p) => (p.y > top - 0.013 ? COPPER.light : COPPER.dark)),
    paint(laid(frontOf(extrude(outline(0.055), 0.03, 0)), top - 0.015), "#ffffff", 1),
    part(cylinder(hub, hub + 0.02, 0.03, 12, true), BRASS.mid, { p: [0, top + 0.004, 0] }),
    part(disc(hub, 12), BRASS.light, { p: [0, top + 0.019, 0] }),
    part(disc(hub * 0.42, 6), COPPER.deep, { p: [0, top + 0.024, 0] }),
  ]);
}
