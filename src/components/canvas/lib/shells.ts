/**
 * The four shells of Seashell Bay as painted geometries. They lie on the sand
 * all over the beach, and Coral lays the very same ones in rows for her
 * pattern game, so each has a shape and a colour that cannot be mixed up:
 * a pink fan, an orange starfish, a round blue snail and a pointed purple cone.
 *
 * Every shell lies flat on y = 0, is about one unit across, and is made to be
 * recognised from above.
 *
 * Each shell comes in two models. The fine one is for Coral's game, where a
 * shell fills a good part of the screen. The plain one is for the sand, where
 * hundreds lie scattered and each is about as big as Milo's paw: it keeps the
 * outline and the colours and leaves out what cannot be seen at that size.
 */
import * as THREE from "three";
import type { ShellKind } from "@/game/world/beach/shells";
import { at, ball, cone, extrude, merge, paintGradient, part, rod, starShape, torus, type Vec3 } from "./geometry";
import { GAME_SHELLS } from "./palette";

/** Outline of a scallop: a fan with a wavy rim. The hinge is at the bottom. */
function fanShape(): THREE.Shape {
  const hinge = { x: 0, y: -0.4 };
  const radius = 0.72;
  const lobes = 5;
  const from = (155 * Math.PI) / 180;
  const to = (25 * Math.PI) / 180;
  const rim = (angle: number, r: number) => ({ x: hinge.x + Math.cos(angle) * r, y: hinge.y + Math.sin(angle) * r });
  const shape = new THREE.Shape();
  shape.moveTo(-0.13, hinge.y - 0.04);
  const first = rim(from, radius);
  shape.lineTo(first.x, first.y);
  for (let i = 0; i < lobes; i++) {
    const a0 = from + ((to - from) * i) / lobes;
    const a1 = from + ((to - from) * (i + 1)) / lobes;
    const bulge = rim((a0 + a1) / 2, radius * 1.16);
    const end = rim(a1, radius);
    shape.quadraticCurveTo(bulge.x, bulge.y, end.x, end.y);
  }
  shape.lineTo(0.13, hinge.y - 0.04);
  shape.closePath();
  return shape;
}

/** A scallop: a flat pink fan with ribs that spread from its hinge. */
function buildFan(fine: boolean): THREE.BufferGeometry {
  const c = GAME_SHELLS.fan;
  const flat = (geometry: THREE.BufferGeometry) => at(geometry, { r: [-Math.PI / 2, 0, 0] });
  const ribs: THREE.BufferGeometry[] = [];
  // Six thin ribs up close; on the sand, three thicker ones.
  for (const degrees of fine ? [155, 129, 103, 77, 51, 25] : [142, 90, 38]) {
    const angle = (degrees * Math.PI) / 180;
    // In the shell's own flat space: x across, y away from the hinge.
    const tip: Vec3 = [Math.cos(angle) * 0.66, -0.4 + Math.sin(angle) * 0.66, 0.085];
    ribs.push(part(flat(rod([0, -0.36, 0.085], tip, fine ? 0.028 : 0.04, fine ? 5 : 3)), c.shade, { p: [0, 0.105, 0] }));
  }
  // The plain shell is a slab without the rounded rim, as thick and as wide as the fine one.
  const slab = fine ? extrude(fanShape(), 0.1, 0.045, 5) : at(extrude(fanShape(), 0.19, 0, 2), { s: [1.05, 1.05, 1] });
  return merge([
    paintGradient(at(flat(slab), { p: [0, 0.095, 0] }), c.main, c.light),
    ...ribs,
    part(ball(0.13, fine ? 1 : 0), c.light, { p: [0, 0.1, 0.4], s: [1.5, 0.7, 0.8] }),
  ]);
}

/** A plump orange starfish with pale dots down its arms. */
function buildStarfish(fine: boolean): THREE.BufferGeometry {
  const c = GAME_SHELLS.starfish;
  const dots: THREE.BufferGeometry[] = [part(ball(0.07, fine ? 1 : 0), c.light, { p: [0, 0.2, 0], s: [1, 0.5, 1] })];
  // The dots down the arms are too small to see on the sand.
  for (let arm = 0; fine && arm < 5; arm++) {
    const angle = (arm / 5) * Math.PI * 2;
    // An arm points to -z first, which is "up" when seen from above.
    for (const [reach, size] of [
      [0.2, 0.05],
      [0.34, 0.04],
    ] as const) {
      dots.push(part(ball(size, 1), c.light, { p: [Math.sin(angle) * reach, 0.2, -Math.cos(angle) * reach], s: [1, 0.5, 1] }));
    }
  }
  return merge([
    paintGradient(at(extrude(starShape(0.52, 0.25), 0.1, 0.055, 3), { p: [0, 0.1, 0], r: [-Math.PI / 2, 0, 0] }), c.shade, c.main),
    ...dots,
  ]);
}

/** How far the snail's spiral winds from its mouth to its middle: a little more than once round. */
const SNAIL_WINDING = 7.02;

/** A round blue snail shell: a spiral of beads that winds in to the middle, like a cinnamon roll. */
function buildSnail(fine: boolean): THREE.BufferGeometry {
  const c = GAME_SHELLS.snail;
  const beads: THREE.BufferGeometry[] = [];
  // The same spiral from fewer and plainer beads on the sand.
  const count = fine ? 10 : 6;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const angle = 0.4 + t * SNAIL_WINDING;
    const reach = 0.3 * (1 - t) ** 0.85;
    const size = 0.21 - t * 0.12;
    const detail = fine ? (i < 4 ? 2 : 1) : 0;
    // The spiral climbs a little towards the middle.
    beads.push(
      paintGradient(
        at(ball(size, detail), { p: [Math.cos(angle) * reach, size * 0.82 + t * 0.07, Math.sin(angle) * reach], s: [1, 0.85, 1] }),
        i % 2 === 0 ? c.main : c.shade,
        i % 2 === 0 ? c.light : c.main,
      ),
    );
  }
  // The mouth of the shell.
  beads.push(
    part(ball(0.12, fine ? 1 : 0), c.light, { p: [Math.cos(0.4) * 0.3 + 0.13, 0.1, Math.sin(0.4) * 0.3 - 0.1], s: [1, 0.7, 1] }),
  );
  return merge(beads);
}

/** A pointed purple cone shell, lying on its side with rings winding round it. */
function buildCone(fine: boolean): THREE.BufferGeometry {
  const c = GAME_SHELLS.cone;
  const length = 1.0;
  const radius = 0.27;
  /** The shell's own width at a place along it: 0 at the open end, 1 at the tip. */
  const widthAt = (t: number) => radius * (1 - t);
  // Four thin rings up close; on the sand two thicker ones, six-sided like the cone they sit on.
  const sides = fine ? 10 : 6;
  const rings: THREE.BufferGeometry[] = [];
  for (const t of fine ? [0.14, 0.38, 0.6, 0.8] : [0.2, 0.56]) {
    const ring = fine ? torus(widthAt(t) + 0.012, 0.03, 12, 5) : at(torus(widthAt(t) + 0.012, 0.04, sides, 3), { r: [0, 0, Math.PI / 2] });
    rings.push(part(ring, c.light, { p: [0, radius * 0.86, length / 2 - t * length] }));
  }
  return merge([
    paintGradient(
      // The tip points away from the viewer.
      at(at(cone(radius, length, sides), { r: [-Math.PI / 2, 0, 0] }), { p: [0, radius * 0.86, 0] }),
      c.shade,
      c.main,
    ),
    ...rings,
    part(ball(radius * 0.8, fine ? 1 : 0), c.shade, { p: [0, radius * 0.86, length / 2 - 0.02], s: [1, 1, 0.3] }),
  ]);
}

const builders: Record<ShellKind, (fine: boolean) => THREE.BufferGeometry> = {
  fan: buildFan,
  starfish: buildStarfish,
  snail: buildSnail,
  cone: buildCone,
};
const fineShells = new Map<ShellKind, THREE.BufferGeometry>();
const plainShells = new Map<ShellKind, THREE.BufferGeometry>();

function shared(models: Map<ShellKind, THREE.BufferGeometry>, kind: ShellKind, fine: boolean): THREE.BufferGeometry {
  let geometry = models.get(kind);
  if (!geometry) {
    geometry = builders[kind](fine);
    models.set(kind, geometry);
  }
  return geometry;
}

/** The fine model of a shell, for Coral's game. Built once and shared: clone it before changing it. */
export function shellGeometry(kind: ShellKind): THREE.BufferGeometry {
  return shared(fineShells, kind, true);
}

/** The plain model of a shell, for the many that lie on the sand. Built once and shared: clone it before changing it. */
export function sandShellGeometry(kind: ShellKind): THREE.BufferGeometry {
  return shared(plainShells, kind, false);
}
