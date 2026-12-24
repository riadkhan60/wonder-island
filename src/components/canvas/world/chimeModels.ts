/**
 * The singing toys Milo hops on to play a tune: flat stones in most worlds,
 * little drums sunk in the ground in Sunny Savanna, hollow logs lying on the
 * grass in Jungle Falls, flat crystals set in the dust of the Stardust Moon,
 * scallop shells laid in the sand of Sparkle Reef, steel barrels sunk to
 * their lids in the sand of Turbo Canyon, the ends of concrete pipes stood
 * upright in the grass of Builder's Town, old wooden sleepers laid in the
 * grass of Whistle Junction, velvet cushions in Storybook Castle, paper
 * lanterns sunk in the grass of Lantern Fair, and propellers on Skylark
 * Airfield. Each is about one unit wide; its top is painted white and takes
 * the colour of its note.
 */
import * as THREE from "three";
import type { ChimeSpec, WorldDef } from "@/game/world/types";
import { at, ball, box, cylinder, disc, dome, faceted, merge, paint, paintFaces, paintGradient, part, rod, starShape, torus, turned, twoSided, type Triangle, type Vec3 } from "../lib/geometry";
import { buildSingingPropeller } from "../worlds/airfield/singingPropeller";
import { buildSingingCog } from "../worlds/city/singingCog";
import { CONCRETE } from "../worlds/town/palette";

/** A flat round stone: a pale rim, and a top that takes the stone's own colour. */
function buildStone(): THREE.BufferGeometry {
  return merge([
    paint(cylinder(1, 1.04, 0.3, 14).translate(0, -0.15, 0), "#e9dfd0"),
    paint(cylinder(0.84, 0.9, 0.03, 14).translate(0, 0.012, 0), "#ffffff", 1),
  ]);
}

/** A little drum sunk in the ground: a wooden shell with pegs round it, a rim, and a skin that takes the drum's own colour. */
function buildLittleDrum(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    paintGradient(cylinder(0.98, 1.0, 0.3, 16).translate(0, -0.15, 0), "#7c4629", "#a9653d"),
    paint(cylinder(0.86, 0.86, 0.03, 16).translate(0, 0.018, 0), "#ffffff", 1),
    part(torus(0.9, 0.045, 20, 4), "#6a422b", { p: [0, 0.008, 0], r: [-Math.PI / 2, 0, 0] }),
  ];
  for (let i = 0; i < 6; i++) {
    const angle = ((i + 0.5) / 6) * Math.PI * 2;
    parts.push(part(ball(0.07, 0), "#fff1d2", { p: [Math.cos(angle) * 0.97, -0.005, Math.sin(angle) * 0.97] }));
  }
  return merge(parts);
}

/**
 * A singing log's shape: half its length, the half-width and half-height of
 * its round sides, and how far below its flat top the middle of the log lies.
 * It is drawn with its top `top` above the ground (LOG_TOP), so the widest
 * part of its round sides is just below the grass.
 */
const LOG = { half: 0.82, wide: 0.5, tall: 0.4, middle: 0.3 } as const;
/** Where the flat top cuts the round sides: the angle up from level, at the middle of the log. */
const LOG_CUT = Math.asin(LOG.middle / LOG.tall);
/** Half the width of the flat top. */
const LOG_TOP_HALF = LOG.wide * Math.cos(LOG_CUT);
const BARK = ["#6b4a33", "#7d583c"] as const;

/** One end of the log, facing +x: the wood's end grain, a round slice with its top cut off, and its rings. */
function logEnd(scale: number, out: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  if (scale === 1) {
    // The whole end, below the cut.
    shape.absellipse(0, -LOG.middle, LOG.wide, LOG.tall, Math.PI - LOG_CUT, Math.PI * 2 + LOG_CUT, false, 0);
    shape.closePath();
  } else {
    shape.absellipse(0, -LOG.middle, LOG.wide * scale, LOG.tall * scale, 0, Math.PI * 2, false, 0);
  }
  const end = new THREE.ShapeGeometry(shape, 10).deleteAttribute("uv");
  return at(end, { p: [LOG.half + out, 0, 0], r: [0, Math.PI / 2, 0] });
}

/**
 * A hollow log lying on the grass (its length along x), its top split flat:
 * the flat top is painted white to take its note's colour, with the dark
 * slot of a slit drum along it. Rough bark curves down its sides to the
 * ground, and both ends show the rings of the wood. Its cut face is at 0.
 */
function buildSingingLog(): THREE.BufferGeometry {
  // The round sides: a tube along x with the top sliced off, in strips of bark.
  const bark = new THREE.CylinderGeometry(1, 1, LOG.half * 2, 11, 1, true, -LOG_CUT, Math.PI + LOG_CUT * 2).deleteAttribute("uv");
  at(bark, { r: [0, 0, -Math.PI / 2] });
  at(bark, { p: [0, -LOG.middle, 0], s: [1, LOG.tall, LOG.wide] });
  const strips = paintFaces(faceted(bark), (middle) => {
    const around = Math.atan2(middle.y + LOG.middle, middle.z) + Math.PI * 2;
    return BARK[Math.floor(around / ((Math.PI + LOG_CUT * 2) / 11)) % 2];
  });
  const parts: THREE.BufferGeometry[] = [
    strips,
    // The cut face of the wood, and the top that takes the colour of the note.
    part(box(LOG.half * 2, 0.03, LOG_TOP_HALF * 2), "#e2bd8a", { p: [0, -0.015, 0] }),
    paint(box(LOG.half * 2 - 0.16, 0.01, LOG_TOP_HALF * 2 - 0.12).translate(0, 0.001, 0), "#ffffff", 1),
    // The long, round-ended slot of a slit drum, dark with the hollow inside.
    part(box(0.84, 0.008, 0.1), "#4a2f1f", { p: [0, 0.008, 0] }),
    part(cylinder(0.05, 0.05, 0.008, 10), "#4a2f1f", { p: [0.42, 0.008, 0] }),
    part(cylinder(0.05, 0.05, 0.008, 10), "#4a2f1f", { p: [-0.42, 0.008, 0] }),
    // A little moss on its shoulders.
    part(ball(0.1, 0), "#6aaa52", { p: [0.42, -0.12, 0.44], s: [1.5, 0.5, 0.7] }),
    part(ball(0.08, 0), "#86c35e", { p: [-0.5, -0.17, -0.47], s: [1.3, 0.5, 0.6] }),
  ];
  // Both ends: the one at +x, and the same turned round to -x.
  for (const turn of [0, Math.PI]) {
    parts.push(paint(at(logEnd(1, 0), { r: [0, turn, 0] }), "#e9c58f"));
    parts.push(paint(at(logEnd(0.66, 0.004), { r: [0, turn, 0] }), "#c99a63"));
    parts.push(paint(at(logEnd(0.36, 0.008), { r: [0, turn, 0] }), "#ddb27a"));
  }
  return merge(parts);
}

/** The box Milo stands on when he climbs onto a singing log: as high as its top and as long as it, a little narrower than its round sides. */
export function singingLogBox(chime: ChimeSpec): { halfLength: number; halfWidth: number; top: number } {
  return {
    halfLength: LOG.half * chime.radius * (chime.stretch ?? 1),
    halfWidth: ((LOG_TOP_HALF + LOG.wide) / 2) * chime.radius,
    top: chime.top ?? 0,
  };
}

/** How far the top of a singing crystal stands above the rock that holds it, and how wide its top and its foot are. */
const JEWEL = { height: 0.055, top: 0.6, foot: 0.9 } as const;

/**
 * A flat crystal set in the dust, cut like a jewel: a six-sided top and six
 * slanted sides, every other one a shade deeper, the way a cut stone catches
 * the light. All of it takes the colour of its note. A six-sided block of
 * moon rock holds it, and a white glint lies across its top.
 */
function buildFlatCrystal(): THREE.BufferGeometry {
  const sides = paintFaces(faceted(cylinder(JEWEL.top, JEWEL.foot, JEWEL.height, 6, true).translate(0, JEWEL.height / 2, 0)), (middle) => {
    const facet = Math.round((Math.atan2(middle.z, middle.x) / Math.PI) * 3 + 6) % 2;
    return facet ? "#f4f4f4" : "#cdcdcd";
  });
  // The sides show the colour of the note as fully as the top does.
  const traits = sides.attributes.traits;
  for (let i = 0; i < traits.count; i++) traits.setX(i, 1);
  const glint = new THREE.Shape();
  glint.moveTo(-0.34, 0.1);
  glint.lineTo(-0.06, 0.34);
  glint.lineTo(0.06, 0.3);
  glint.lineTo(-0.3, -0.02);
  glint.closePath();
  return merge([
    paintGradient(faceted(cylinder(1, 1.05, 0.3, 6).translate(0, -0.146, 0)), "#8f94c0", "#d5d8ee"),
    sides,
    paint(cylinder(JEWEL.top, JEWEL.top, 0.002, 6).translate(0, JEWEL.height, 0), "#ffffff", 1),
    paint(new THREE.ShapeGeometry(glint).deleteAttribute("uv").rotateX(-Math.PI / 2).translate(0, JEWEL.height + 0.004, 0), "#ffffff"),
  ]);
}

/**
 * A singing shell, seen from above with its hinge at the back (-z) and its
 * fan opening to the front: how many lobes its wavy edge has and how deep the
 * dips between them are, where the fan starts either side of the hinge, and
 * the two little wings a scallop has beside its hinge.
 */
const SCALLOP = {
  lobes: 7,
  /** Each lobe's edge is drawn in this many straight steps. */
  steps: 4,
  /** In the dips between two lobes, the edge comes in to this share of the way out. */
  dip: 0.9,
  /** Round the middle of the shell, the wavy edge starts and ends this far (an angle) from straight back. */
  from: 0.6,
  /** The top that takes the note's colour: how much smaller it is than the pale shell under it, how thick, and where its stripes meet. */
  inset: 0.9,
  top: 0.03,
  hinge: -0.7,
  wings: { half: 0.26, front: -0.8, back: -0.98 },
} as const;

/** A point on a shell, seen from above: how far to the side, how far to the front. */
type Across = readonly [x: number, z: number];

/** The wavy edge of a scallop that reaches `reach` from its middle: from one side of the hinge, round the front, to the other. */
function scallopEdge(reach: number): Across[] {
  const count = SCALLOP.lobes * SCALLOP.steps;
  const edge: Across[] = [];
  for (let i = 0; i <= count; i++) {
    const around = SCALLOP.from + ((Math.PI * 2 - SCALLOP.from * 2) * i) / count;
    // 0 in the dip where two lobes meet, 1 at the middle of a lobe.
    const lobe = (1 - Math.cos(((i % SCALLOP.steps) / SCALLOP.steps) * Math.PI * 2)) / 2;
    const out = reach * (SCALLOP.dip + (1 - SCALLOP.dip) * lobe);
    edge.push([Math.sin(around) * out, -Math.cos(around) * out]);
  }
  return edge;
}

/** A flat, level face drawn on its upper side: a fan of triangles from `middle` out to an edge that runs round it the way `scallopEdge` does. */
function levelFan(middle: Across, edge: readonly Across[], y: number): THREE.BufferGeometry {
  const positions: number[] = [];
  for (let i = 0; i + 1 < edge.length; i++) {
    positions.push(middle[0], y, middle[1], edge[i + 1][0], y, edge[i + 1][1], edge[i][0], y, edge[i][1]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** A wall straight down from an edge at `top` to `bottom`, drawn on its outer side. */
function wallBelow(edge: readonly Across[], top: number, bottom: number): THREE.BufferGeometry {
  const positions: number[] = [];
  for (let i = 0; i + 1 < edge.length; i++) {
    const [px, pz] = edge[i];
    const [qx, qz] = edge[i + 1];
    positions.push(px, top, pz, qx, top, qz, qx, bottom, qz, px, top, pz, qx, bottom, qz, px, bottom, pz);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A scallop shell laid flat in the sand, its hinge at the back and its fan
 * spread to the front. The pale shell goes down into the sand; on it lies a
 * flat top in seven stripes that run from the hinge out to the seven lobes of
 * its wavy edge, in two shades that both take the colour of its note. A plain
 * round knob covers the hinge, where the stripes meet.
 */
function buildScallop(): THREE.BufferGeometry {
  const { wings } = SCALLOP;
  const edge = scallopEdge(1);
  // The pale shell's whole outline: the wavy edge, and round the two wings behind it.
  const outline: Across[] = [...edge, [-wings.half, wings.front], [-wings.half, wings.back], [wings.half, wings.back], [wings.half, wings.front], edge[0]];
  const hinge: Across = [0, SCALLOP.hinge];
  const topEdge = scallopEdge(SCALLOP.inset);
  const parts: THREE.BufferGeometry[] = [
    paint(levelFan([0, 0], outline, 0), "#fbeedd"),
    paintGradient(wallBelow(outline, 0, -0.3), "#d9c2a5", "#fbeedd"),
    // The edge of the coloured top, a shade deeper so the top stands out from the pale shell.
    paint(wallBelow([hinge, ...topEdge, hinge], SCALLOP.top, 0), "#c6c6c6", 1),
    part(dome(0.13, 8, 2), "#fff8ee", { p: [0, 0, SCALLOP.hinge - 0.04], s: [1.25, 0.4, 0.9] }),
  ];
  for (let lobe = 0; lobe < SCALLOP.lobes; lobe++) {
    const stripe = topEdge.slice(lobe * SCALLOP.steps, (lobe + 1) * SCALLOP.steps + 1);
    parts.push(paint(levelFan(hinge, stripe, SCALLOP.top), lobe % 2 === 0 ? "#ffffff" : "#d9d9d9", 1));
  }
  return merge(parts);
}

/**
 * A steel barrel's lid: how wide it is, how high its top lies, the two rings
 * pressed into it (the middle of each, and half its width), the rolled rim
 * round its edge, and the bung in it, between the two rings.
 */
const BARREL = {
  lid: 0.94,
  top: 0.022,
  rings: [0.34, 0.64],
  ring: 0.04,
  rim: { radius: 0.95, tube: 0.045, height: 0.014 },
  bung: { out: 0.49, round: -0.6, radius: 0.09, top: 0.045 },
} as const;

/**
 * A steel barrel sunk in the sand to its lid, the way old oil drums are dug
 * in beside a race track. Its lid takes the colour of its note; two rings
 * are pressed into it, a shade deeper, as on every steel barrel. A rolled rim
 * of bright steel runs round its edge, and a dark bung sits to one side.
 */
function buildSunkBarrel(): THREE.BufferGeometry {
  const { rim, bung } = BARREL;
  const parts: THREE.BufferGeometry[] = [
    paintGradient(cylinder(0.955, 0.955, 0.3, 16).translate(0, -0.15, 0), "#4d5266", "#7b8194"),
    // The lid: its edge is tucked under the rim.
    paint(cylinder(BARREL.lid, BARREL.lid, 0.016, 16).translate(0, BARREL.top - 0.008, 0), "#ffffff", 1),
    part(torus(rim.radius, rim.tube, 20, 5), "#cfd6e6", { p: [0, rim.height, 0], r: [-Math.PI / 2, 0, 0] }),
    part(cylinder(bung.radius, bung.radius, 0.03, 8), "#4d5266", { p: [Math.cos(bung.round) * bung.out, bung.top - 0.015, Math.sin(bung.round) * bung.out] }),
  ];
  // The pressed rings lie flat on the lid, just clear of it.
  for (const middle of BARREL.rings) {
    parts.push(paint(turned([[middle + BARREL.ring, BARREL.top + 0.006], [middle - BARREL.ring, BARREL.top + 0.006]], 16), "#d9d9d9", 1));
  }
  return merge(parts);
}

/**
 * The end of a concrete pipe stood upright in the ground: the outside and the
 * inside of its wall, how far its top stands proud of the grass, how wide the
 * dark joint round the lid inside it is, and how high the lid's top lies.
 */
const PIPE_TOP = { outer: 1.0, inner: 0.8, proud: 0.04, joint: 0.025, lid: 0.006 } as const;

/**
 * The end of a concrete pipe stood upright in the grass, sunk to its top, the
 * way builders leave spare pipes standing. A thick ring of concrete stands
 * just proud of the grass all round; inside it, a white lid lies level with
 * the ground and takes the colour of its note, set in a dark joint so it
 * looks set down into the pipe.
 */
function buildPipeTop(): THREE.BufferGeometry {
  const { outer, inner, proud, joint, lid } = PIPE_TOP;
  return merge([
    // The outside of the pipe, down into the ground, darker the deeper it goes.
    paintGradient(cylinder(outer, outer, 0.3, 16, true).translate(0, -0.15, 0), "#7d776d", CONCRETE.dark),
    // Its top: up the outside of the wall, across the ring, and down the inside to the lid.
    paint(turned([[outer, 0], [outer, proud], [inner, proud], [inner, lid - 0.02]], 16), CONCRETE.light),
    paint(turned([[inner, lid - 0.003], [inner - joint, lid - 0.003]], 16), "#4a463f"),
    paint(cylinder(inner - joint, inner - joint, 0.02, 16).translate(0, lid - 0.01, 0), "#ffffff", 1),
  ]);
}

/** An old railway sleeper laid in the grass, its length along z: half its size, how far its painted top lies in from its edges, and where the iron chairs that held the rails sit. */
const SLEEPER = { halfLength: 0.98, halfWidth: 0.4, inset: 0.07, chair: 0.68 } as const;

/**
 * An old railway sleeper: a squared beam of dark wood sunk in the grass, its
 * top painted white to take the colour of its note, with an iron chair near
 * each end where a rail once lay, held by two bolts.
 */
function buildSleeper(): THREE.BufferGeometry {
  const { halfLength, halfWidth, inset, chair } = SLEEPER;
  const parts: THREE.BufferGeometry[] = [
    paintGradient(box(halfWidth * 2, 0.3, halfLength * 2).translate(0, -0.15, 0), "#5a3d2a", "#8a6243"),
    paint(box((halfWidth - inset) * 2, 0.02, (halfLength - inset) * 2).translate(0, 0.005, 0), "#ffffff", 1),
  ];
  for (const end of [-1, 1]) {
    parts.push(part(box(0.42, 0.016, 0.2), "#4d5563", { p: [0, 0.023, end * chair] }));
    for (const side of [-1, 1]) {
      parts.push(part(box(0.06, 0.022, 0.2), "#5f6878", { p: [side * 0.09, 0.039, end * chair] }));
      parts.push(part(cylinder(0.035, 0.035, 0.02, 6), "#a3abb8", { p: [side * 0.165, 0.037, end * chair] }));
    }
  }
  return merge(parts);
}

/** A singing glass float: how wide the glass is, how high its middle rises, and the ring of rope it sits in. */
const FLOAT = { glass: 0.86, rise: 0.055, ring: 0.92, rope: 0.085 } as const;

/**
 * A fisherman's glass float sunk in the grass in a ring of old rope: a low
 * round of glass that takes the colour of its note, with a paler glint to one
 * side, and the rope twisted light and dark round it.
 */
function buildGlassFloat(): THREE.BufferGeometry {
  const strands = 18;
  return merge([
    paintGradient(cylinder(0.96, 0.9, 0.3, 18, true).translate(0, -0.15, 0), "#7d6a45", "#b99b66"),
    paint(at(dome(1, 20, 4), { s: [FLOAT.glass, FLOAT.rise, FLOAT.glass] }), "#ffffff", 1),
    // The glint: a curved streak of light across the glass.
    paint(at(torus(0.52, 0.05, 8, 4, 1.1), { p: [0, 0.028, 0], r: [-Math.PI / 2, 0, 0.5], s: [1, 1, 0.35] }), "#e4e4e4", 1),
    ...Array.from({ length: strands }, (_, i) => {
      const angle = (i / strands) * Math.PI * 2;
      return part(ball(1, 0), i % 2 ? "#d8c49a" : "#b99b66", { p: [Math.cos(angle) * FLOAT.ring, 0, Math.sin(angle) * FLOAT.ring], r: [0, -angle + 0.35, 0], s: [FLOAT.rope, 0.06, 0.2] });
    }),
  ]);
}

/**
 * A little toadstool grown just out of the grass, its cap flat enough to step
 * onto. The cap takes the colour of its note, with round spots that stay
 * white whatever the note, as on a real toadstool; round it runs a cream
 * frill, and a stout stalk goes down into the ground.
 */
function buildToadstool(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    // The cap: up from under its edge, and flat across the top.
    paint(turned([[0.8, -0.1], [0.96, -0.02], [0.93, 0.02], [0, 0.03]], 18), "#ffffff", 1),
    part(torus(0.97, 0.045, 20, 5), "#fff3df", { p: [0, -0.02, 0], r: [-Math.PI / 2, 0, 0] }),
    paintGradient(cylinder(0.62, 0.7, 0.3, 12, true).translate(0, -0.18, 0), "#d9c6a4", "#fff3df"),
  ];
  for (const [x, z, r] of [[0.06, 0.05, 0.2], [0.55, 0.36, 0.15], [-0.1, 0.63, 0.13], [-0.6, 0.18, 0.16], [-0.36, -0.52, 0.13], [0.2, -0.6, 0.16], [0.66, -0.2, 0.11]] as const) {
    parts.push(part(disc(r, 10), "#fffaf0", { p: [x, 0.036, z] }));
  }
  return merge(parts);
}

/**
 * A plump round cushion lying in the grass, of velvet that takes the colour of
 * its note: drawn in at a gold button in the middle, with gold cord round its
 * edge and a tassel at each of its four sides.
 */
function buildCushion(): THREE.BufferGeometry {
  const gold = "#edbd45";
  const parts: THREE.BufferGeometry[] = [
    paint(turned([[0.6, -0.27], [0.86, -0.2], [0.94, -0.09], [0.93, -0.02]], 20), "#c4c4c4", 1),
    paint(turned([[0.93, -0.02], [0.82, 0.02], [0.62, 0.042], [0.4, 0.042], [0.16, 0.022]], 20), "#ffffff", 1),
    // The velvet is darker where it is drawn in, and along the eight creases that run out from there.
    paint(turned([[0.16, 0.022], [0.07, 0.004], [0, 0.003]], 20), "#c9c9c9", 1),
    part(torus(0.945, 0.032, 22, 5), gold, { p: [0, -0.055, 0], r: [-Math.PI / 2, 0, 0] }),
    part(ball(0.085, 1), gold, { p: [0, 0.03, 0], s: [1, 0.36, 1] }),
  ];
  const creases: Triangle[] = Array.from({ length: 8 }, (_, i) => {
    const angle = ((i + 0.5) / 8) * Math.PI * 2;
    const at = (r: number, side: number, y: number): Vec3 => [Math.cos(angle) * r - Math.sin(angle) * side, y, Math.sin(angle) * r + Math.cos(angle) * side];
    return [at(0.12, -0.03, 0.046), at(0.12, 0.03, 0.046), at(0.84, 0, 0.046)];
  });
  parts.push(paint(twoSided(creases), "#c9c9c9", 1));
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const [x, z] = [Math.cos(angle), Math.sin(angle)];
    parts.push(part(ball(0.045, 0), gold, { p: [x * 0.985, -0.03, z * 0.985] }));
    parts.push(paint(rod([x * 0.99, -0.03, z * 0.99], [x * 1.07, -0.06, z * 1.07], 0.028, 5), "#c9972f"));
  }
  return merge(parts);
}

/**
 * A paper lantern sunk in the grass up to its top, flat enough to step onto:
 * rings of paper, lighter and darker by turns, that all take the colour of
 * its note, a gold rim with little knobs round them, and in the middle a
 * star that stays cream.
 */
function buildLanternTop(): THREE.BufferGeometry {
  const rings: [number, number][] = [[0.9, -0.02], [0.76, 0.022], [0.62, 0.031], [0.48, 0.036], [0.34, 0.04], [0, 0.042]];
  const paper = rings.slice(1).map((inner, i) => paint(turned([rings[i], inner], 20), i % 2 ? "#ffffff" : "#d4d4d4", 1));
  return merge([
    ...paper,
    paintGradient(cylinder(0.93, 0.8, 0.3, 16, true).translate(0, -0.15, 0), "#8d5b2c", "#d9a03c"),
    part(torus(0.93, 0.05, 24, 5), "#f2b53a", { p: [0, 0, 0], r: [-Math.PI / 2, 0, 0] }),
    ...Array.from({ length: 8 }, (_, i) => part(ball(0.055, 0), "#ffd76a", { p: [Math.cos((i / 8) * Math.PI * 2) * 0.96, 0.012, Math.sin((i / 8) * Math.PI * 2) * 0.96] })),
    paint(new THREE.ShapeGeometry(starShape(0.24, 0.12)).deleteAttribute("uv").rotateX(-Math.PI / 2).translate(0, 0.049, 0), "#fff6dc"),
  ]);
}

/** One of a world's singing toys. */
export function buildChime(word: WorldDef["chimeWord"]): THREE.BufferGeometry {
  if (word === "drums") return buildLittleDrum();
  if (word === "logs") return buildSingingLog();
  if (word === "crystals") return buildFlatCrystal();
  if (word === "shells") return buildScallop();
  if (word === "barrels") return buildSunkBarrel();
  if (word === "pipes") return buildPipeTop();
  if (word === "sleepers") return buildSleeper();
  if (word === "floats") return buildGlassFloat();
  if (word === "toadstools") return buildToadstool();
  if (word === "cogs") return buildSingingCog();
  if (word === "cushions") return buildCushion();
  if (word === "lanterns") return buildLanternTop();
  if (word === "propellers") return buildSingingPropeller();
  return buildStone();
}
