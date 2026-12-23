/**
 * Words no child is to meet on a stone, a banner or a book, for the tests of
 * the castle's games of words. They are kept scrambled (every letter moved
 * thirteen places along the alphabet), so that nobody reads them here.
 */
const unscrambled = (text: string): ReadonlySet<string> =>
  new Set(text.split(" ").map((word) => [...word].map((c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97)).join("")));

/** Rude words, and words that hurt somebody. */
export const RUDE = unscrambled(
  "abo avt cbbc cbbs cevpx chffl cvf cvff fchax fcvp frk funt fuvg fyhg fynt ghed gjng gvg int jbc jbt jnax juber lvq " +
  "nahf nefr nff obbo oerfg ohgg ohz ovgpu pbba pbpx pbx pehag penc phag phz pubat puhag puhat puvat puvax pyhag pyvg qbx " +
  "qlxr qvpx qvx sevt shp shpx shx snc sneg snt tbbx ubf ubzb wnc xvxr",
);

/** Words that are only unkind, sad or frightening, or rude on one side of the ocean. */
export const UNKIND = unscrambled(
  "ahg ahqr ant avc cbb cbz cevt chf cho cnc crr ebo ehz fabg fabt fbq fche fcrq fghq fgno fgq fhk fnq fphz fubg fuvz fva " +
  "fvpx fyho fyhz fync fyvg fznpx gehzc genc genzc gjvg guht htyl jne jrr jrrc juvc jvar jvzc lbo mvg nyr obt obzo oen " +
  "onq orre oybbq oyrq pbk pehq pnq pntr pryy puhzc pvt qbcr qbex qeht qhq qhzo qnsg qnza qrnq qvr qvrq qvz sbby sehzc " +
  "serrx shff shk sng snvy svo svtug sybt tber tbq tebt tha tnt tva tvg uha uheg unat ungr unt uryy uvf uvg uvi vyy wno " +
  "wnvy wrj wvm xvyy yfq yneq yrf yrm yvr zbeba zbna znq",
);

/** The words of either list that `stones` read as, all of them together or with any one missed out. */
export function unkindIn(stones: readonly string[]): string[] {
  const read = [stones.join(""), ...stones.map((_, i) => stones.filter((_, j) => j !== i).join(""))];
  return read.filter((word) => RUDE.has(word) || UNKIND.has(word));
}

/** Every way of taking one from each of `rows`. */
export function everyWay(rows: readonly (readonly string[])[]): string[][] {
  return rows.reduce<string[][]>((ways, row) => ways.flatMap((way) => row.map((one) => [...way, one])), [[]]);
}
