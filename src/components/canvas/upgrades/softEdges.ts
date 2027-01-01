/**
 * Where round a spot the picture of the shadows is asked, so that an edge of
 * shade is soft and as even as if it had been painted. The places are the same
 * for every spot: three takes five of them and turns them about from pixel to
 * pixel, which looks woven from near by and swims over the ground as the
 * camera moves. Each set was found by trying many until an edge went evenly
 * from light to shade whichever way it ran.
 *
 * They lie in a circle that reaches one unit from the spot. A few of a set
 * taken from its beginning lie all round as well.
 */
export type Places = readonly (readonly [x: number, y: number])[];

/** So few that they cost little, for an edge that is seen on leaves only. */
export const FEW: Places = [
  [-0.736, 0.272], [0.763, 0.208], [0.466, -0.64], [0.001, 0.794], [-0.483, -0.632],
];

/** For the fine edge at the foot of a thing: the first four say whether there is one. */
export const CLOSE: Places = [
  [-0.867, 0.354], [-0.131, -0.856], [0.88, -0.357], [0.13, 0.856],
  [-0.368, 0.724], [-0.615, -0.165], [0.361, -0.734], [0.62, 0.169], [-0.093, 0.192], [-0.71, -0.611], [0.099, -0.201], [0.706, 0.618],
];

/** For the wide edge of what stands high up: the first eight say whether there is one, the first sixteen do for one that is not so wide, and all of them for the widest. */
export const WIDE: Places = [
  [-0.78, -0.36], [-0.34, 0.772], [0.441, 0.671], [0.244, -0.777], [0.569, -0.548], [-0.321, -0.792], [-0.787, 0.365], [0.754, 0.324],
  [0.731, -0.12], [0.249, 0.101], [-0.401, 0.15], [-0.162, -0.406], [0.192, -0.186], [0.141, 0.464], [-0.168, 0.456], [-0.459, -0.203],
  [0.564, 0.081], [-0.856, -0.046], [0.432, -0.272], [-0.535, 0.464], [0.027, -0.349], [0.95, -0.242], [-0.053, -0.763], [0.223, -0.525],
  [-0.12, 0.11], [-0.054, 0.802], [-0.502, -0.561], [-0.186, -0.122], [0.459, 0.362], [0.221, 0.781], [0.084, 0.262], [-0.6, 0.08],
];

/**
 * One look at the picture of the shadows, which the shader knows as
 * `shadowMap`. On Windows a browser has its shaders made by Direct3D. That
 * lets no plain look stay behind a question that some dots answer otherwise
 * than their neighbours: it does away with the question, and every dot pays
 * for everything that may be asked. There the look says itself how large the
 * picture is to be read, of which there is one size only, and it may stay
 * where it is. Elsewhere the plain one may be the quicker one.
 */
export const sunLook = (at: string): string =>
  typeof navigator !== "undefined" && navigator.userAgent.includes("Windows") ? `textureGrad( shadowMap, ${at}, vec2( 0.0 ), vec2( 0.0 ) )` : `texture( shadowMap, ${at} )`;

/**
 * For a phone four looks have to do. The picture shows an edge as a flight of
 * steps, each as large as one of its dots, and a few places that are the same
 * for every spot let the steps show through as teeth and bands. So these four
 * lie where the spot has them between its dots: the graphics chip mixes the
 * answers of the four dots round a place by how near they are, and with a
 * weight for each look every dot counts by how much of it lies under a square
 * round the spot that is three dots wide. A straight edge comes out straight
 * then, whichever way it runs.
 *
 * Each way two looks cover the square, `before` the spot and `past` it, both
 * in dots, and `low` and `high` say how much they count. `at` is the spot.
 */
export const SQUARE = /* glsl */ `vec2 among = fract( at.xy * shadowMapSize - 0.5 );
	vec2 low = 2.0 - among;
	vec2 high = 1.0 + among;
	vec2 before = 1.0 / low - 1.0 - among;
	vec2 past = among / high + 1.0 - among;`;

/** How far one of the four lies from the spot at most, in dots. */
export const SQUARE_REACHES = Math.SQRT2;

/** How sunny a spot is by these four, for a shader that has worked out where they lie. `right` and `up` lead as far as a dot is wide. */
export const asksSquare = (from: string, right: string, up: string): string => {
  const look = (x: string, y: string) => sunLook(`${from} + ${x}.x * ${right} + ${y}.y * ${up}`);
  const row = (y: string) => `( low.x * ${look("before", y)} + high.x * ${look("past", y)} )`;
  return `( low.y * ${row("before")} + high.y * ${row("past")} ) / 9.0`;
};

/**
 * The question, in a shader: how many of these places are in the sun. All
 * three names stand for a place on the picture and a depth in it: `from` is the
 * spot itself, and `right` and `up` lead from it to the rim of the circle that
 * the places lie in. What is less deep than a place is in the way of the sun.
 */
export const asks = (places: Places, from: string, right: string, up: string): string =>
  places
    .map((place) => place.map((part) => part.toFixed(3)))
    .map(([x, y]) => sunLook(`${from} + ${x} * ${right} + ${y} * ${up}`))
    .join(" + ");
