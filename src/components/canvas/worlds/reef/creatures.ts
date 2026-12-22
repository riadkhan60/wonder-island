/**
 * The sea life of Sparkle Reef: little fish for the shoals, the rays that
 * glide round the edge of the reef, the whale far out in the blue, the
 * bubbles and the shafts of sunlight. Every creature faces along +z, the way
 * it swims, so turning it to its heading points it the right way.
 */
import * as THREE from "three";
import { SUN } from "@/game/world/light";
import { FISH_LENGTH } from "@/game/world/reef/life";
import { at, ball, disc, merge, paint, paintFaces, part, sheet, topAt, turned, twoSided, type Triangle, type Vec3 } from "../../lib/geometry";
import { BUBBLE, FISH_PARTS, RAY, SUNBEAM, WHALE_SKIN } from "./palette";

/**
 * Paints a thin two-sided part in two colours: the faces turned up in one
 * colour, those turned down in the other, like a ray's dark back and white
 * belly.
 */
function paintSides(geometry: THREE.BufferGeometry, top: string, bottom: string): THREE.BufferGeometry {
  paint(geometry, top);
  const normals = geometry.attributes.normal;
  const colors = geometry.attributes.color;
  const under = new THREE.Color(bottom);
  for (let i = 0; i < normals.count; i++) if (normals.getY(i) < 0) colors.setXYZ(i, under.r, under.g, under.b);
  return geometry;
}

/** A body turned round a line along z, from its tail (first) to its nose (last), as [how wide, how far along] points. */
function body(outline: readonly (readonly [number, number])[], sides: number, scaleX: number, scaleY: number): THREE.BufferGeometry {
  // Scaled before it is turned: the lathe's upright is the length, and its depth becomes the height.
  return at(turned(outline, sides), { r: [Math.PI / 2, 0, 0], s: [scaleX, 1, scaleY] });
}

// ---------------------------------------------------------------------------
// The little fish of the shoals
// ---------------------------------------------------------------------------

/**
 * A little fish, nose along +z, FISH_LENGTH long: a plump body that is taller
 * than it is wide, a forked tail, a fin on its back and one on each side.
 * The body and fins take the shoal's colour; the belly keeps most of its own
 * pale colour, and the eyes are dark with a spot of shine.
 */
export function buildFish(): THREE.BufferGeometry {
  const half = FISH_LENGTH / 2;
  const trunk = body(
    [
      [0, -0.16],
      [0.03, -0.14],
      [0.07, -0.06],
      [0.1, 0.04],
      [0.09, 0.12],
      [0.055, 0.17],
      [0.022, 0.215],
      [0, half - 0.01],
    ],
    8,
    0.75,
    1.25,
  );
  // The shoal's colour all over, except underneath, which stays pale.
  const positions = trunk.attributes.position;
  const colors = new Float32Array(positions.count * 3);
  const traits = new Float32Array(positions.count * 2);
  const belly = new THREE.Color(FISH_PARTS.belly);
  for (let i = 0; i < positions.count; i++) {
    const under = positions.getY(i) < -0.05;
    (under ? belly : new THREE.Color("#ffffff")).toArray(colors, i * 3);
    traits[i * 2] = under ? 0.3 : 1;
  }
  trunk.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  trunk.setAttribute("traits", new THREE.BufferAttribute(traits, 2));

  // A forked tail, as tall as the body.
  const root: Vec3 = [0, 0, -0.13];
  const tail: Triangle[] = [
    [[0, 0.035, -0.12], [0, 0.13, -half], root],
    [root, [0, 0.13, -half], [0, 0, -0.2]],
    [root, [0, 0, -0.2], [0, -0.13, -half]],
    [[0, -0.035, -0.12], root, [0, -0.13, -half]],
  ];
  const dorsal: Triangle = [
    [0, 0.12, 0.05],
    [0, 0.19, -0.05],
    [0, 0.085, -0.07],
  ];
  const sides: Triangle[] = [-1, 1].map((side) => [
    [side * 0.06, -0.03, 0.07],
    [side * 0.11, -0.07, -0.02],
    [side * 0.055, -0.05, -0.02],
  ]);
  // The fins are a shade deeper than the body.
  const fins = paint(twoSided([...tail, dorsal, ...sides], "each"), "#e2e2e2", 1);

  const eyes = [-1, 1].flatMap((side) => {
    const facing: Vec3 = [0, 0, -side * (Math.PI / 2)];
    return [
      part(disc(0.03, 6), FISH_PARTS.eye, { p: [side * 0.066, 0.025, 0.14], r: facing }),
      part(disc(0.011, 4), FISH_PARTS.shine, { p: [side * 0.068, 0.037, 0.152], r: facing }),
    ];
  });
  return merge([trunk, fins, ...eyes]);
}

// ---------------------------------------------------------------------------
// The rays
// ---------------------------------------------------------------------------

/**
 * Half of a ray one unit across, from the middle line (x = 0) out to the tip
 * of its right wing, nose along +z, with half of its long thin tail. Drawn
 * twice, the second time mirrored, the two halves make a whole ray whose
 * wings can beat. Dark blue on its back with pale spots, white underneath.
 */
export function buildRayHalf(): THREE.BufferGeometry {
  // From the middle line out to the tip, each row from the front edge to the back.
  const rows: Vec3[][] = [
    [
      [0, 0.03, 0.34],
      [0, 0.06, 0.16],
      [0, 0.06, -0.1],
      [0, 0.035, -0.3],
    ],
    [
      [0.1, 0.025, 0.31],
      [0.1, 0.05, 0.14],
      [0.1, 0.05, -0.09],
      [0.1, 0.03, -0.27],
    ],
    [
      [0.22, 0.015, 0.22],
      [0.22, 0.03, 0.08],
      [0.22, 0.03, -0.07],
      [0.22, 0.02, -0.19],
    ],
    [
      [0.36, 0.01, 0.1],
      [0.36, 0.018, 0.02],
      [0.36, 0.018, -0.05],
      [0.36, 0.012, -0.11],
    ],
    [
      [0.5, 0.014, -0.02],
      [0.5, 0.014, -0.035],
      [0.5, 0.014, -0.05],
      [0.5, 0.014, -0.065],
    ],
  ];
  const wing = sheet(rows, "each");
  const tail = twoSided(
    [
      [
        [0, 0.035, -0.28],
        [0.02, 0.025, -0.3],
        [0, 0.012, -0.88],
      ],
    ],
    "each",
  );
  const spots = (
    [
      [0.15, 0.05],
      [0.29, -0.02],
      [0.12, -0.13],
    ] as const
  ).map(([x, z]) => part(disc(0.035, 6), RAY.spot, { p: [x, (topAt(wing, x, z) ?? 0.03) + 0.004, z] }));
  return merge([paintSides(wing, RAY.back, RAY.belly), paintSides(tail, RAY.back, RAY.belly), ...spots]);
}

// ---------------------------------------------------------------------------
// The whale
// ---------------------------------------------------------------------------

/**
 * A whale one unit long, nose along +z: a long round body, blue-grey above
 * and pale below with grooves down its throat, flukes spread flat at its
 * tail, a small fin on its back, long flippers and a little eye on each side.
 */
export function buildWhale(): THREE.BufferGeometry {
  const sides = 10;
  const trunk = paintFaces(
    body(
      [
        [0, -0.44],
        [0.025, -0.42],
        [0.05, -0.34],
        [0.09, -0.22],
        [0.125, -0.06],
        [0.135, 0.1],
        [0.125, 0.25],
        [0.1, 0.37],
        [0.06, 0.46],
        [0, 0.5],
      ],
      sides,
      1,
      0.85,
    ),
    (middle) => {
      if (middle.y > -0.025) return WHALE_SKIN.back;
      if (middle.z > 0.1 && middle.y < -0.06) {
        // Every other side of the throat is a groove.
        const round = Math.atan2(middle.x, -middle.y);
        return Math.floor((round / (2 * Math.PI)) * sides + 0.5 + sides) % 2 === 0 ? WHALE_SKIN.groove : WHALE_SKIN.belly;
      }
      return WHALE_SKIN.belly;
    },
  );
  const root: Vec3 = [0, 0, -0.4];
  const notch: Vec3 = [0, 0, -0.46];
  const flukes: Triangle[] = [-1, 1].flatMap((side): Triangle[] => {
    const tip: Vec3 = [side * 0.17, 0.01, -0.5];
    const inner: Vec3 = [side * 0.05, 0, -0.48];
    return [
      [root, tip, inner],
      [root, inner, notch],
    ];
  });
  const flippers: Triangle[] = [-1, 1].map((side) => [
    [side * 0.11, -0.06, 0.2],
    [side * 0.3, -0.12, 0.08],
    [side * 0.12, -0.07, 0.1],
  ]);
  const fin = twoSided(
    [
      [
        [0, 0.09, -0.14],
        [0, 0.135, -0.25],
        [0, 0.065, -0.27],
      ],
    ],
    "each",
  );
  const eyes = [-1, 1].map((side) => part(ball(0.012, 0), WHALE_SKIN.eye, { p: [side * 0.103, -0.03, 0.33] }));
  return merge([trunk, paintSides(twoSided([...flukes, ...flippers], "each"), WHALE_SKIN.back, WHALE_SKIN.belly), paint(fin, WHALE_SKIN.back), ...eyes]);
}

// ---------------------------------------------------------------------------
// Bubbles and sunlight, drawn see-through
// ---------------------------------------------------------------------------

/** A flat geometry from triangles whose corners each have a colour and how opaque it is. */
function glow(corners: { at: Vec3; colour: string; alpha: number }[][]): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const colour = new THREE.Color();
  for (const triangle of corners) {
    for (const corner of triangle) {
      positions.push(...corner.at);
      colour.set(corner.colour);
      colors.push(colour.r, colour.g, colour.b, corner.alpha);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * A bubble, drawn as a disc one unit across from its middle that is turned to
 * face the camera: a bright rim round a faint middle, and a spot of shine up
 * on its left.
 */
export function buildBubble(): THREE.BufferGeometry {
  const segments = 10;
  const rings = [
    { radius: 0, alpha: 0.08, colour: BUBBLE.fill },
    { radius: 0.7, alpha: 0.18, colour: BUBBLE.fill },
    { radius: 0.86, alpha: 0.85, colour: BUBBLE.rim },
    { radius: 1, alpha: 0.9, colour: BUBBLE.rim },
  ];
  const point = (ring: (typeof rings)[number], k: number) => {
    const angle = (k / segments) * Math.PI * 2;
    return { at: [Math.cos(angle) * ring.radius, Math.sin(angle) * ring.radius, 0] as Vec3, colour: ring.colour, alpha: ring.alpha };
  };
  const triangles: { at: Vec3; colour: string; alpha: number }[][] = [];
  for (let k = 0; k < segments; k++) {
    triangles.push([point(rings[0], k), point(rings[1], k), point(rings[1], k + 1)]);
    for (let r = 1; r < rings.length - 1; r++) {
      const [a, b, c, d] = [point(rings[r], k), point(rings[r + 1], k), point(rings[r + 1], k + 1), point(rings[r], k + 1)];
      triangles.push([a, b, c], [a, c, d]);
    }
  }
  // The shine: a little round spot, just in front of the rest.
  const shine = { x: -0.38, y: 0.42, radius: 0.16 };
  for (let k = 0; k < 6; k++) {
    const corner = (j: number): { at: Vec3; colour: string; alpha: number } => {
      const angle = (j / 6) * Math.PI * 2;
      return { at: [shine.x + Math.cos(angle) * shine.radius, shine.y + Math.sin(angle) * shine.radius, 0.005], colour: BUBBLE.shine, alpha: 0.95 };
    };
    triangles.push([{ at: [shine.x, shine.y, 0.005], colour: BUBBLE.shine, alpha: 0.95 }, corner(k), corner(k + 1)]);
  }
  return glow(triangles);
}

/**
 * A shaft of sunlight slanting down through the water onto the sand: three
 * soft planes crossed along its middle line, so it is never seen edge on. It
 * stands on the sand at its foot, `width` wide there, leans towards the sun,
 * and widens as it rises `height` up towards the surface. It glows brightest
 * a little above the sand and fades away at its edges, at its foot and
 * towards the surface.
 */
export function buildSunbeam(height: number, width: number): THREE.BufferGeometry {
  const lean = { x: SUN.x / SUN.y, z: SUN.z / SUN.y };
  const rows = [
    { share: 0, glow: 0 },
    { share: 0.12, glow: 0.9 },
    { share: 0.55, glow: 1 },
    { share: 1, glow: 0.45 },
  ];
  const BRIGHTEST = 0.22;
  /** How bright the light is across a plane, from its middle line out to its edge: broad and soft, not a thin line. */
  const across = (out: number) => (out === 0 ? 1 : out < 1 ? 0.75 : 0);
  const corner = (turn: number, out: number, row: (typeof rows)[number]) => {
    const y = row.share * height;
    const half = (width / 2) * (1 + 0.6 * row.share);
    return {
      at: [lean.x * y + out * half * Math.cos(turn), y, lean.z * y + out * half * Math.sin(turn)] as Vec3,
      colour: SUNBEAM,
      alpha: BRIGHTEST * row.glow * across(Math.abs(out)),
    };
  };
  const triangles: { at: Vec3; colour: string; alpha: number }[][] = [];
  for (const turn of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
    for (let r = 0; r < rows.length - 1; r++) {
      // Each half from its edge in to the middle line, the same way round, so the two halves are alike.
      for (const [from, to] of [
        [-1, -0.5],
        [-0.5, 0],
        [1, 0.5],
        [0.5, 0],
      ]) {
        const [a, b, c, d] = [corner(turn, from, rows[r]), corner(turn, to, rows[r]), corner(turn, to, rows[r + 1]), corner(turn, from, rows[r + 1])];
        triangles.push([a, b, c], [a, c, d]);
      }
    }
  }
  return glow(triangles);
}
