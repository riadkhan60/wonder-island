/**
 * "Painted surfaces": the strokes of a brush on what is built, as the pages
 * of a picture book are painted. Boards have their grain, walls their stones
 * and roofs their tiles, all in light and dark strokes over the colour the
 * thing always had. On High the strokes stand out a little in the sun, and
 * rock and crowns are painted as well, from three sides.
 *
 * Where on which picture a corner is stands beside what it is made of (see
 * `strokesOn.ts`); the pictures lie one on another in one texture (see
 * `strokePictures.ts`). Both are made by `Strokes.tsx` when they are wanted.
 */
import * as THREE from "three";
import type { Patch, Shader } from "../lib/look";
import { DOTS } from "./brush";
import { after, isMade, withMarks } from "./marks";
import { paintedPicture, pictureOf, PICTURES, type PictureName } from "./strokePictures";
import { FIRM_STEPS, OWN_STEPS, PICTURE_ROOM, TO_A_PICTURE } from "./strokesOn";

export const strokeUniforms = {
  /** The pictures, one on another, once they are painted. */
  uStrokes: { value: null as THREE.DataArrayTexture | null },
  /** How far the strokes have come out, from 0 to 1. */
  uStrokesOut: { value: 0 },
};

/** How much lighter or darker the lightest and the darkest stroke are than what lies between, as a share of the colour. */
export const DEEP = 0.62;
/** The same picture of large soft clouds lies over all the others, so many times larger, and so much weaker: then nobody sees the others go on again and again. */
export const WASH = 0.33;
const LARGER = 6;
/** On rock and crowns, which are read from their place alone, they go on again after so many metres. */
const CLOUDS = 15;
/** How much one board may be lighter or darker than the next as a whole. */
export const OWN = 0.06;
/** Dark strokes are a little warmer and light ones a little cooler, as a painter mixes them: how much of a tone goes to red, green and blue. */
const [RED, GREEN, BLUE] = [0.9, 1, 1.12];

const real = (value: number) => value.toFixed(4);

/** Strokes stand out from what they are painted on by so much, in metres; and lean no further than this, as a slope. */
const RELIEF = 0.011;
const STEEPEST = 0.35;

/** What is painted from three sides: on which picture, and how firmly. */
const FROM_THREE_SIDES: readonly { made: string; picture: PictureName; firm: number }[] = [
  { made: isMade("rock"), picture: "rock", firm: 0.75 },
  { made: isMade("moss"), picture: "dabs", firm: 0.6 },
  { made: isMade("crown", "needle"), picture: "dabs", firm: 0.55 },
];

/** Lightens and darkens the colour by the strokes read as `stroke` and `wash`, both from -0.5 to 0.5. */
const TINTED = /* glsl */ `float strokeTone = ( ( stroke + wash * ${real(WASH)} ) * ${real(DEEP)} + vStroke.z * ${real(OWN)} ) * vStroke.y * uStrokesOut;
      diffuseColor.rgb *= 1.0 + strokeTone * vec3( ${real(RED)}, ${real(GREEN)}, ${real(BLUE)} );`;

/** Reads the pictures where the thing they are painted on says. Large soft clouds lie over the strokes, but not on Medium, where reading them costs as much as the strokes themselves. */
const laid = (clouds: boolean) => /* glsl */ `float stroke = texture( uStrokes, vec3( vStrokeAt, vStroke.x ) ).r - 0.5;
      float wash = ${clouds ? `texture( uStrokes, vec3( vStrokeAt / ${real(LARGER)} + vStroke.z * 3.7, 0.0 ) ).r - 0.5` : "0.0"};`;

function paintThem(shader: Shader, strength: 1 | 2): void {
  const { vertexShader } = shader;
  withMarks(shader);
  const thorough = strength === 2;
  // The varyings a corner hands on; those of its place only where something is read from three sides.
  const own = `flat varying vec3 vStroke;\nvarying vec2 vStrokeAt;${thorough ? "\nvarying vec3 vStrokeFrom;\nvarying vec3 vStrokeWay;" : ""}`;
  after(shader, "vertexShader", "#include <common>", own);
  after(
    shader,
    "vertexShader",
    "#include <fog_vertex>",
    `vStroke = vec3( mod( made.w, ${PICTURE_ROOM}.0 ), mod( floor( made.w / ${PICTURE_ROOM}.0 ), ${FIRM_STEPS + 1}.0 ) / ${FIRM_STEPS}.0, floor( made.w / ${PICTURE_ROOM * (FIRM_STEPS + 1)}.0 ) / ${(OWN_STEPS / 2).toFixed(1)} - 1.0 );
    vStrokeAt = made.yz / ${TO_A_PICTURE}.0;${
      thorough
        ? `
    #ifdef USE_INSTANCING
      // As large on a small rock as on a big one, and at another place on each.
      vStrokeFrom = position * vec3( length( instanceMatrix[ 0 ].xyz ), length( instanceMatrix[ 1 ].xyz ), length( instanceMatrix[ 2 ].xyz ) ) + instanceMatrix[ 3 ].xyz * 0.37;
    #else
      vStrokeFrom = position;
    #endif
    vStrokeWay = normal;`
        : ""
    }`,
  );
  after(shader, "fragmentShader", "#include <common>", `${own}\nuniform sampler2DArray uStrokes;\nuniform float uStrokesOut;`);
  const leafy = shader.fragmentShader.includes("bool leafy");
  after(
    shader,
    "fragmentShader",
    "#include <color_fragment>",
    `${thorough ? "float strokeHeight = 0.0;\n    " : ""}if ( uStrokesOut > 0.0 && vStroke.y > 0.0 ) {
      ${laid(thorough)}
      ${TINTED}${thorough ? "\n      strokeHeight = stroke * vStroke.y;" : ""}
    }${thorough ? fromThreeSides(leafy) : ""}`,
  );
  if (thorough) after(shader, "fragmentShader", "#include <normal_fragment_maps>", STANDS_OUT);
  if (vertexShader === shader.vertexShader) throw new Error("This shader has no place for strokes.");
}

/** The strokes on what grew: read along each of the three axes, and mixed by how much it looks that way. Crowns have none where another upgrade has painted leaves on them. */
function fromThreeSides(leafy: boolean): string {
  const all = FROM_THREE_SIDES.filter(({ made }) => !(leafy && made === isMade("crown", "needle")));
  const choose = (pick: (one: (typeof all)[number]) => string, otherwise: string) => all.reduceRight((rest, one) => `${one.made} ? ${pick(one)} : ${rest}`, otherwise);
  return /* glsl */ ` else if ( uStrokesOut > 0.0 ) {
      // Which picture, how firm, and how many of it there are to a metre.
      vec3 grown = ${choose(({ picture, firm }) => `vec3( ${PICTURES.indexOf(picture)}.0, ${real(firm)}, ${real(1 / pictureOf(picture).wide)} )`, "vec3( 0.0 )")};
      if ( grown.y > 0.0 ) {
        vec3 share = vStrokeWay * vStrokeWay;
        share *= share;
        share /= share.x + share.y + share.z;
        vec3 spot = vStrokeFrom * grown.z;
        float stroke = texture( uStrokes, vec3( spot.zy + 0.37, grown.x ) ).r * share.x + texture( uStrokes, vec3( spot.xz, grown.x ) ).r * share.y + texture( uStrokes, vec3( spot.xy + 0.71, grown.x ) ).r * share.z - 0.5;
        // The clouds are so large and soft that nobody sees them drawn out where they are read aslant.
        float wash = texture( uStrokes, vec3( vStrokeFrom.x + vStrokeFrom.z * 0.61, vStrokeFrom.y + vStrokeFrom.z * 0.37, 0.0 ) * ${real(1 / CLOUDS)} ).r - 0.5;
        float grownTone = ( stroke + wash * ${real(WASH)} ) * grown.y * ${real(DEEP)} * uStrokesOut;
        diffuseColor.rgb *= 1.0 + grownTone * vec3( ${real(RED)}, ${real(GREEN)}, ${real(BLUE)} );
        strokeHeight = stroke * grown.y;
      }
    }`;
}

/** Bends the way a surface looks by how its strokes rise and fall there. */
const STANDS_OUT = /* glsl */ `if ( strokeHeight != 0.0 ) {
      vec3 toRight = dFdx( - vViewPosition );
      vec3 toTop = dFdy( - vViewPosition );
      vec3 one = cross( toTop, normal );
      vec3 other = cross( normal, toRight );
      float across = dot( toRight, one );
      vec3 slope = ( dFdx( strokeHeight ) * one + dFdy( strokeHeight ) * other ) * ${real(RELIEF)} * uStrokesOut / ( abs( across ) < 1e-9 ? 1.0 : across );
      normal = normalize( normal - slope * min( 1.0, ${real(STEEPEST)} / max( length( slope ), 1e-6 ) ) );
    }`;

export const strokes: Patch = {
  upgrade: "scannedTextures",
  kinds: ["prop", "scenery"],
  uniforms: strokeUniforms,
  apply: paintThem,
};

/** Paints all the pictures and lays them one on another in a texture. */
export function* strokePictures(): Generator<void, THREE.DataArrayTexture> {
  const data = new Uint8Array(DOTS * DOTS * PICTURES.length);
  for (const [i, name] of PICTURES.entries()) data.set(yield* paintedPicture(name), i * DOTS * DOTS);
  const texture = new THREE.DataArrayTexture(data, DOTS, DOTS, PICTURES.length);
  texture.name = "strokes";
  texture.format = THREE.RedFormat;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
