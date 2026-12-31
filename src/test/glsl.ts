/** Works out an expression of a shader in a test: what it is made of is written the same in both languages. */
const smoothstep = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const step = (edge: number, x: number) => (x < edge ? 0 : 1);
const mix = (from: number, to: number, share: number) => from + (to - from) * share;
const clamp = (x: number, least: number, most: number) => Math.min(most, Math.max(least, x));
const length = (vector: readonly number[]) => Math.hypot(...vector);
const saturate = (value: number) => clamp(value, 0, 1);
const dot = (one: readonly number[], other: readonly number[]) => one.reduce((sum, part, i) => sum + part * other[i], 0);
const fract = (x: number) => x - Math.floor(x);
const { max, min, abs, sqrt, exp, sin, pow } = Math;
const vec = (...parts: number[]) => parts;
const KNOWN = { smoothstep, step, mix, length, dot, clamp, saturate, fract, max, min, abs, sqrt, exp, sin, pow, vec2: vec, vec3: vec };

/** What a name in a shader may stand for: a number, a vector as a list of numbers, or a vector by those of its parts that are asked for, such as `x` or `xy`. */
export type ShaderValue = number | readonly number[] | Readonly<Record<string, number | readonly number[]>>;

/** The expression as something that can be called with a value for each of the names in it, in that order. */
export function worksOut(expression: string, ...names: string[]): (...values: ShaderValue[]) => number {
  const run = new Function(...Object.keys(KNOWN), ...names, `return ${expression};`);
  return (...values) => run(...Object.values(KNOWN), ...values) as number;
}

function found(what: RegExp, shader: string, name: string): string {
  const match = what.exec(shader);
  if (!match) throw new Error(`Nothing in the shader says what ${name} is.`);
  return match[1];
}

/** What a shader works out under a name of its own, as it stands there: all that follows `float edge =`. */
export const given = (shader: string, name: string): string => found(new RegExp(`\\b(?:float|vec[234]) ${name} = ([^;]+);`), shader, name);

/** What a function of a shader returns, as it stands there. */
export const returned = (shader: string, name: string): string => found(new RegExp(`\\b${name}\\([^)]*\\) \\{[^}]*\\breturn ([^;]+);`), shader, name);
