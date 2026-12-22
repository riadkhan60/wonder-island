/**
 * The music box: a chunky toy box on little gold feet with its lid propped
 * open, a crank on its right-hand side and a star that spins on top. Built
 * facing +z, the way it faces Milo when he comes to play it; the crank turns
 * about its own x axis and the star about its own y axis, so each is a model
 * of its own.
 */
import * as THREE from "three";
import type { WorldId } from "@/game/world/types";
import { at, ball, box, cylinder, extrude, merge, paint, paintGradient, part, rod, softBox, starShape } from "../lib/geometry";
import { MUSIC_BOX_COLOURS, MUSIC_GOLD } from "../lib/palette";

const GOLD = MUSIC_GOLD.light;
const GOLD_DARK = MUSIC_GOLD.dark;
/** The inside of the box, and of its lid: deep, so the mirror and the drum shine against it. */
const INSIDE = "#5b2a5e";
const MIRROR = "#bfe8ff";

/** The box is built at about the size of a real toy and shown this much bigger in the world, so a child spots it from afar. */
export const MUSIC_BOX_SCALE = 1.35;

/** The box itself, in its own space: how wide, deep and tall it is, and where its moving parts sit. */
export const MUSIC_BOX_SIZE = {
  halfWidth: 0.45,
  halfDepth: 0.3,
  /** The top of the box, where the lid is hinged and the star's pole stands. */
  height: 0.56,
  /** Where the crank's axle meets the box: it turns about the x axis through here. */
  crank: [0.47, 0.33, 0.02] as const,
  /** The middle of the star, which spins about the y axis through here. */
  star: [0, 0.98, 0.04] as const,
} as const;

export interface MusicBoxModels {
  body: THREE.BufferGeometry;
  crank: THREE.BufferGeometry;
  star: THREE.BufferGeometry;
}

/** How far the lid stands open, from shut: a little past upright. */
const LID_OPEN = (100 * Math.PI) / 180;

function buildBody([bottom, top]: readonly [string, string]): THREE.BufferGeometry {
  const { halfWidth: w, halfDepth: d, height: h } = MUSIC_BOX_SIZE;
  const feet = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => part(ball(0.07, 1), GOLD_DARK, { p: [sx * (w - 0.08), 0.07, sz * (d - 0.07)] })));
  const shell = paintGradient(at(softBox(w * 2, h - 0.08, d * 2, 0.07), { p: [0, 0.08 + (h - 0.08) / 2, 0] }), bottom, top);
  // A gold band round its middle, and a gold rim round the open top.
  const band = part(softBox(w * 2 + 0.03, 0.06, d * 2 + 0.03, 0.025, 1), GOLD, { p: [0, 0.27, 0] });
  const rim = part(softBox(w * 2 + 0.02, 0.04, d * 2 + 0.02, 0.02, 1), GOLD, { p: [0, h - 0.01, 0] });
  // Looking in from above: the dark inside, and the gold drum with its pins that play the tune.
  const inside = part(box(w * 2 - 0.1, 0.02, d * 2 - 0.1), INSIDE, { p: [0, h + 0.005, 0] });
  const drum = part(cylinder(0.075, 0.075, w * 2 - 0.22, 10), GOLD, { p: [0, h + 0.03, -0.06], r: [0, 0, Math.PI / 2] });
  const pins = Array.from({ length: 7 }, (_, i) =>
    part(ball(0.022, 0), GOLD_DARK, { p: [-0.27 + i * 0.09, h + 0.03 + Math.sin(i * 2.3) * 0.06, -0.06 + Math.cos(i * 2.3) * 0.06] }),
  );
  // A big star on the front, where Milo sees it as he comes.
  const badge = part(extrude(starShape(0.13, 0.065), 0.03, 0.015, 1), GOLD, { p: [0, 0.4, d + 0.01] });
  // The lid, propped open behind: gold outside, a mirror inside facing Milo.
  const lid = merge([
    paintGradient(at(softBox(w * 2, 0.06, d * 2, 0.03, 1), { p: [0, 0.03, d] }), bottom, top),
    part(softBox(w * 2 + 0.02, 0.02, 0.04, 0.01, 1), GOLD, { p: [0, 0.03, d * 2] }),
    part(box(w * 2 - 0.14, 0.012, d * 2 - 0.12), MIRROR, { p: [0, -0.004, d] }),
  ]);
  // Hinged at the back of the top: shut it lies along +z; open it stands up and leans back a little.
  at(lid, { r: [-LID_OPEN, 0, 0] });
  at(lid, { p: [0, h, -d] });
  // The pole the star spins on.
  const pole = part(rod([0, h, 0.04], [0, MUSIC_BOX_SIZE.star[1] - 0.1, 0.04], 0.025, 6), GOLD_DARK);
  return merge([...feet, shell, band, rim, inside, drum, ...pins, badge, lid, pole]);
}

/** The crank, with its axle along +x out of the box's side, an arm, and a round knob to hold. */
function buildCrank(): THREE.BufferGeometry {
  return merge([
    part(cylinder(0.045, 0.045, 0.1, 8), GOLD_DARK, { p: [0.05, 0, 0], r: [0, 0, Math.PI / 2] }),
    part(rod([0.09, 0, 0], [0.09, 0.15, 0], 0.03, 6), GOLD),
    part(rod([0.09, 0.15, 0], [0.19, 0.15, 0], 0.025, 6), GOLD),
    part(ball(0.05, 1), "#ffffff", { p: [0.21, 0.15, 0] }),
  ]);
}

/** The star on top, standing upright and facing Milo. */
function buildStar(): THREE.BufferGeometry {
  return merge([paint(extrude(starShape(0.17, 0.085), 0.05, 0.03, 1), "#fff07a"), part(ball(0.035, 1), GOLD_DARK, { p: [0, -0.16, 0] })]);
}

/**
 * A flat musical note that floats up out of the box: a round head tipped a
 * little, a stem, and a flag. Centred on its middle, so it can turn to face
 * the camera; tinted by whoever draws it.
 */
export function buildNote(): THREE.BufferGeometry {
  const head = new THREE.Shape().absellipse(0, 0, 0.13, 0.095, 0, Math.PI * 2, false, 0.35);
  const stem = new THREE.Shape([
    new THREE.Vector2(0.085, 0.02),
    new THREE.Vector2(0.125, 0.02),
    new THREE.Vector2(0.125, 0.47),
    new THREE.Vector2(0.085, 0.47),
  ]);
  const flag = new THREE.Shape();
  flag.moveTo(0.105, 0.47);
  flag.quadraticCurveTo(0.17, 0.4, 0.25, 0.37);
  flag.quadraticCurveTo(0.3, 0.3, 0.24, 0.2);
  flag.quadraticCurveTo(0.24, 0.3, 0.125, 0.33);
  flag.closePath();
  const note = new THREE.ShapeGeometry([head, stem, flag], 5);
  note.center();
  return note;
}

export function buildMusicBox(world: WorldId): MusicBoxModels {
  return { body: buildBody(MUSIC_BOX_COLOURS[world]), crank: buildCrank(), star: buildStar() };
}
