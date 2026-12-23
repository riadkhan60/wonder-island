/**
 * The words of Storybook Castle: those spelled on the moat's stones, those
 * that rhyme on the banners, those on the library's books, those that join
 * behind the shutters, and the little stories of the tapestry.
 *
 * They are short and common, and each has one plain picture of its own
 * (`castle/pictures.ts`). None is spelled differently on the other side of
 * the ocean, or called something else there. What may stand on the other
 * stones and pennants is chosen for each word one by one: whichever of them
 * a child takes, and whichever is missed out, no unkind word comes of it, nor
 * another name for what the picture shows. The tests try every way there is.
 */

/** A word cut into the three stones it is spelled with, and what may be on the other stones beside each. */
export interface SpelledWord {
  parts: readonly [string, string, string];
  others: readonly [readonly string[], readonly string[], readonly string[]];
}

const list = (text: string): string[] => (text === "" ? [] : text.split(" "));

function spelled(parts: string, first: string, middle: string, last: string): SpelledWord {
  const [a, b, c] = list(parts);
  return { parts: [a, b, c], others: [list(first), list(middle), list(last)] };
}

/** A word that only wants its middle: the stones before it and after it are its own. */
const between = (parts: string, middle: string): SpelledWord => spelled(parts, "", middle, "");

/** By the round: three letters; two that go together at the start; the middle missing. */
export const SPELLED: readonly [readonly SpelledWord[], readonly SpelledWord[], readonly SpelledWord[]] = [
  [
    spelled("c a t", "b d m r v y", "e i u", "b n p x r s"),
    spelled("h a t", "b c d g j l m n r s t v y z", "e o", "m n r"),
    spelled("b a t", "j m n v y", "e i o", "m n x r s"),
    spelled("h e n", "b d f j l m n p r t v y z", "a i o", "x r"),
    spelled("p i g", "d j l m r t v y z", "e o u", "n p x r"),
    spelled("f o x", "b d h j l m n p r t y z", "a e i", "n r"),
    spelled("d o g", "c m r s t y z", "a e u", "n p t r s"),
    spelled("b e d", "c f j m n r t v w z", "i o u", "n r s"),
    spelled("s u n", "b d m r t v y z", "a e", "b p t r s"),
    spelled("b o x", "m r t v y z", "a e u", "n p t r s"),
    spelled("v a n", "b d l m r t y z", "e u", "b p t x r"),
    spelled("j u g", "d r t v y z", "e i o", "n p x r s"),
    spelled("w e b", "b d h l m p t z", "a i o", "n x"),
    spelled("n e t", "b d j l p r v y", "a i o", "n x r"),
    spelled("p e n", "d f h j l m n r t v y z", "a i o", "x r"),
    spelled("h u t", "c d f g j l m p r s t v y z", "e o", "g p r"),
    spelled("r u g", "d j l m p t v y z", "e i o", "n p x r"),
    spelled("l o g", "c d m r s t y z", "a e u", "n p t r"),
    spelled("p a n", "d f h j l m n r t v y z", "e i o", "x r"),
    spelled("f a n", "b d h j l m n p r t y z", "e i o", "x r"),
    spelled("c u p", "b d g h l m r t v y z", "a e i", "x r"),
    spelled("b u s", "c f j m n r t v w z", "e i o", "d n r"),
  ],
  [
    spelled("st a r", "dr fr pl sw ch cr tr gl sn fl gr", "e i u", "m t n"),
    spelled("fr o g", "st pl sw ch cr tr gl cl", "a e u", "r m t n"),
    spelled("dr u m", "st fr pl sw ch cr tr gl sn fl gr", "a e i", "r t"),
    spelled("pl u m", "st dr fr sw ch cr tr gl sn fl gr", "a e i", "r t"),
    spelled("sh e d", "dr fr pl sw ch gl sn fl gr cl", "a o u", "r m p n"),
    spelled("br u sh", "st sh dr fr pl sl sw cr tr gl sn sp fl gr cl", "e i o", "ss ng"),
    spelled("dr e ss", "st sh fr pl sl sw cr tr gl sn sp fl gr cl", "i o u", "sh ng st"),
    spelled("sw i ng", "st sh dr fr pl sl cr gl sn sp fl gr cl", "a e o", "sh nt st mp"),
    spelled("pl a nt", "st sh dr fr sl sw cr gl sn sp fl gr cl", "e i o", "sh ng st mp"),
  ],
  [
    between("m oo n", "ai ee"),
    between("sp oo n", "oa ai ee"),
    between("b oa t", "oo ai ee"),
    between("g oa t", "oo ai ee"),
    between("c oa t", "oo ai ee"),
    between("s oa p", "oo ai ee"),
    between("r ai n", "oo oa ee"),
    between("tr ai n", "oo oa ee"),
    between("sn ai l", "oo oa ee"),
    between("n ai l", "oo oa ee"),
    between("sh ee p", "oo oa ai"),
    between("wh ee l", "oo oa ai"),
  ],
];

/** Words that rhyme: they end alike, in sound and in letters. */
export interface RhymeFamily {
  end: string;
  words: readonly string[];
  /** First letters that make no word at all with this ending; none for a family whose words do not change by one letter. */
  odd: readonly string[];
  /** The verse Percy makes of them, in two lines. */
  verse: readonly [string, string];
}

const family = (end: string, words: string, odd: string, first: string, second: string): RhymeFamily => ({ end, words: list(words), odd: list(odd), verse: [first, second] });

export const FAMILIES: readonly RhymeFamily[] = [
  family("at", "cat hat bat rat", "d j y z", "A rat and a bat sat down for a chat,", "and home they both rode on the back of the cat."),
  family("an", "van pan fan", "h l y z", "Off went the van with a pot and a pan,", "and home it was blown with the help of a fan."),
  family("ug", "rug jug mug bug", "n s y z", "A bug in a mug gave a jug a big hug,", "and all of them slept on the edge of the rug."),
  family("og", "dog log cog frog", "r s v z", "Round went the cog and down rolled the log,", "and up jumped the frog on the back of the dog."),
  family("ing", "ring king wing swing", "h n v y", "The king had a swing, and he started to sing,", "for a bird on the wing had brought him his ring."),
  family("ake", "cake lake rake snake", "d g v z", "A snake by the lake was asleep near a rake,", "and dreamed of a slice of a very big cake."),
  family("oat", "boat goat coat", "d f h l", "A goat in a coat went to sea in a boat,", "and a scarf made of wool was wound round its throat."),
  family("ar", "star car jar", "", "A star in a jar went along in a car,", "and lit up the road, be it near, be it far."),
  family("ail", "snail nail sail", "", "A snail found a nail, and a leaf for a sail,", "and crossed the wide brook with a wave of its tail."),
  family("ell", "bell well shell", "", "A shell by the well heard the sound of the bell,", "and what it was thinking, a shell cannot tell."),
  family("oon", "moon spoon balloon", "", "The moon had a spoon and a big red balloon,", "and said to the stars: we are having tea soon."),
];

/** Percy's two lines for a family, by its ending. */
export const verseLines = (end: string): readonly string[] => FAMILIES.find((f) => f.end === end)!.verse;
export const verseOf = (end: string): string => verseLines(end).join(" ");

/** The family a word rhymes in, or null for one that has none here. */
export const familyOf = (word: string): RhymeFamily | null => FAMILIES.find((f) => f.words.includes(word)) ?? null;

/** Whether two words rhyme; a word does not rhyme with itself. */
export function rhymes(a: string, b: string): boolean {
  const home = familyOf(a);
  return a !== b && home !== null && home.words.includes(b);
}

/** The words on the library's books: most letters of the alphabet, and several words each for b, p and s. */
export const TITLES: readonly string[] = list(
  "apple bat bed boat brush bug cake cat cog cup dog drum egg fan fox frog goat hat hen hut jug king lake log moon mug nail net owl " +
    "pan pen pig plum queen rat ring rug sail sheep snail spoon star sun swing tree umbrella van web wheel wing zebra",
);

/** Two words that join to make one; their halves are painted on the shutters of the castle's windows. */
export interface Joined {
  left: string;
  right: string;
  whole: string;
}

const joined = (left: string, right: string): Joined => ({ left, right, whole: left + right });

/** In the order of the shutters (`SHUTTERS` in the castle's layout). */
export const JOINED: readonly Joined[] = [joined("rain", "bow"), joined("sun", "flower"), joined("star", "fish"), joined("snow", "man"), joined("cup", "cake"), joined("butter", "fly")];

/** Every word that has a picture of its own. */
export const WORDS: readonly string[] = [
  ...new Set([...SPELLED.flat().map((s) => s.parts.join("")), ...FAMILIES.flatMap((f) => f.words), ...TITLES, ...JOINED.map((j) => j.whole)]),
];

/** A little story in five pictures, each with its sentence. */
export interface Story {
  id: string;
  title: string;
  /** What happens, one sentence a picture; the word that says when goes before it. */
  lines: readonly string[];
  /** The pictures that tell it in three and in four, counting from 0. */
  short: readonly number[];
  middle: readonly number[];
}

export type StoryLength = 3 | 4 | 5;

/** The words that say when, by how many pictures the story is told in. */
export const TELLING_WORDS: Readonly<Record<StoryLength, readonly string[]>> = {
  3: ["First", "Then", "At last"],
  4: ["First", "Then", "After that", "At last"],
  5: ["First", "Then", "Next", "After that", "At last"],
};

/** Walter's stories. Each can be told in one order only: everything in a picture comes of the one before. */
export const STORIES: readonly Story[] = [
  {
    id: "hat",
    title: "Pig and the Hat",
    lines: ["Pig had a big new hat.", "the wind blew it into the pond.", "a duck sat down in it.", "there were three eggs in the hat.", "three little ducks said hello to Pig."],
    short: [0, 2, 4],
    middle: [0, 1, 2, 4],
  },
  {
    id: "seed",
    title: "The Seed",
    lines: ["Hen put a seed in a pot.", "she gave it a drink.", "a green shoot came up.", "it grew as tall as Hen.", "a big yellow flower opened."],
    short: [0, 2, 4],
    middle: [0, 1, 2, 4],
  },
  {
    id: "cake",
    title: "The Plum Cake",
    lines: ["Fox put three eggs in a bowl.", "he mixed and mixed with a spoon.", "the cake went into the oven.", "it came out, and he put plums on top.", "they all had a slice."],
    short: [0, 2, 4],
    middle: [0, 1, 2, 4],
  },
  {
    id: "kite",
    title: "The Red Kite",
    lines: ["Goat made a red kite.", "the wind took it up and up.", "it got stuck in a tree.", "Owl flew up and got it down.", "Goat and Owl flew it together."],
    short: [0, 2, 4],
    middle: [0, 2, 3, 4],
  },
  {
    id: "bath",
    title: "Muddy Dog",
    lines: ["Dog dug a hole in the mud.", "he ran home with muddy feet.", "he had a warm bath.", "he shook, and we all got wet.", "he had a nap in the sun."],
    short: [0, 2, 4],
    middle: [0, 2, 3, 4],
  },
  {
    id: "apple",
    title: "One Red Apple",
    lines: ["Goat saw an apple in a tree.", "Fox got up on Goat.", "Hen got up on Fox.", "the apple came down.", "they each had a bit of it."],
    short: [0, 2, 4],
    middle: [0, 1, 2, 4],
  },
];

/** Which of a story's five pictures tell it in `count`, in their order. */
export const storyPictures = (story: Story, count: StoryLength): readonly number[] => (count === 3 ? story.short : count === 4 ? story.middle : [0, 1, 2, 3, 4]);

/**
 * The sentences of a story told in `count` pictures, each with the word that
 * says when. A comma follows it, but for "Then": "After that Hen got up" could
 * be read as that hen.
 */
export const storyLines = (story: Story, count: StoryLength): string[] =>
  storyPictures(story, count).map((at, i) => {
    const when = TELLING_WORDS[count][i];
    return `${when}${when === "Then" ? "" : ","} ${story.lines[at]}`;
  });
