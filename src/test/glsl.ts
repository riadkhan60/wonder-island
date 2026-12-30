/** Works out an expression of a shader in a test: what it is made of is written the same in both languages. */
const smoothstep = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const mix = (from: number, to: number, share: number) => from + (to - from) * share;
const KNOWN = { smoothstep, mix, max: Math.max, min: Math.min, abs: Math.abs, sqrt: Math.sqrt };

/** The expression as something that can be called with a number for each of the names in it, in that order. */
export function worksOut(expression: string, ...names: string[]): (...numbers: number[]) => number {
  const run = new Function(...Object.keys(KNOWN), ...names, `return ${expression};`);
  return (...numbers) => run(...Object.values(KNOWN), ...numbers) as number;
}
