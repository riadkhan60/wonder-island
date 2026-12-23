import { describe, expect, it } from "vitest";
import { SHUTTERS } from "@/game/world/castle/layout";
import { RUDE, UNKIND, everyWay, unkindIn } from "@/test/kindWords";
import { FAMILIES, JOINED, SPELLED, STORIES, TELLING_WORDS, TITLES, WORDS, familyOf, rhymes, storyLines, storyPictures } from "./storyWords";

const spelled = SPELLED.flat();
const wordOf = (parts: readonly string[]) => parts.join("");

/** Words spelled one way in Britain and another in America, or called something else there, or with two common spellings. */
const TWO_WAYS = "colour color grey gray tyre tire pyjamas pajamas plough plow moustache mustache doughnut donut sled sledge mum mom biscuit cookie centre center yoghurt yogurt axe ax jail gaol tap faucet nappy diaper".split(" ");
/** Other names a child may well have for what the picture shows; none of them may be there to be spelled. */
const OTHER_NAMES: Readonly<Record<string, string>> = {
  hat: "cap lid", pig: "hog sow", van: "car bus cab", bus: "van car", jug: "pot mug cup", cup: "mug pot", hut: "den hat", pen: "nib", bat: "rat", box: "bin", cat: "kit", dog: "pup",
  web: "net", net: "web bag", star: "sun", rug: "mat", pan: "pot", shed: "hut", brush: "comb", drum: "tom", plum: "fig", swing: "seat", boat: "ship", goat: "ram", coat: "mac", sheep: "lamb ram", nail: "pin", rain: "wet", train: "tram",
};
/** Words that would frighten a child, or tell of somebody hurt, lost or punished. */
const FRIGHTENING = "afraid alone angry bad bite blood burn burnt burned cried cross cry dark dead fight fire frightened ghost gun hit horrid hurt kill lonely lost monster naughty poor prison punish punished sad scared scream shout sick sink steal stole storm sword trap ugly wicked witch wrong".split(" ");

describe("the castle's words", () => {
  it("are short, in small letters, each of them once and none spelled two ways", () => {
    expect(WORDS.length).toBeGreaterThan(60);
    expect(new Set(WORDS).size).toBe(WORDS.length);
    for (const word of WORDS) {
      expect(word, word).toMatch(/^[a-z]{3,9}$/);
      expect(TWO_WAYS, word).not.toContain(word);
      expect(RUDE.has(word) || UNKIND.has(word), word).toBe(false);
    }
    // Only words made of two that join are as long as nine letters.
    const joined = JOINED.map((j) => j.whole);
    for (const word of WORDS) if (!joined.includes(word)) expect(word.length, word).toBeLessThanOrEqual(8);
  });

  it("hold every word that is spelled, rhymed, shelved or joined, for each has its picture", () => {
    for (const s of spelled) expect(WORDS).toContain(wordOf(s.parts));
    for (const f of FAMILIES) for (const word of f.words) expect(WORDS).toContain(word);
    for (const title of TITLES) expect(WORDS).toContain(title);
    for (const j of JOINED) expect(WORDS).toContain(j.whole);
  });
});

describe("the words spelled on the stones", () => {
  it("are three letters, then two that go together at the start, then two in the middle", () => {
    const [first, second, third] = SPELLED;
    expect([first.length, second.length, third.length].every((count) => count >= 9)).toBe(true);
    for (const s of first) expect(s.parts.map((p) => p.length)).toEqual([1, 1, 1]);
    for (const s of second) {
      expect(s.parts[0], wordOf(s.parts)).toMatch(/^[bcdfghjklmnprstvwz]{2}$/);
      expect(s.parts[1]).toMatch(/^[aeiou]$/);
      expect([4, 5]).toContain(wordOf(s.parts).length);
    }
    expect(second.some((s) => wordOf(s.parts).length === 5)).toBe(true);
    for (const s of third) expect(["oo", "oa", "ai", "ee"]).toContain(s.parts[1]);
    // No word comes twice.
    expect(new Set(spelled.map((s) => wordOf(s.parts))).size).toBe(spelled.length);
  });

  it("offer at least two other stones wherever there is something to choose, never the right one again", () => {
    SPELLED.forEach((words, i) => {
      for (const s of words) {
        s.others.forEach((row, at) => {
          const name = `${wordOf(s.parts)}, stone ${at + 1}`;
          if (i === 2 && at !== 1) expect(row, name).toEqual([]);
          else expect(row.length, name).toBeGreaterThanOrEqual(2);
          expect(new Set([s.parts[at], ...row]).size, name).toBe(row.length + 1);
          for (const other of row) expect(other, name).toMatch(i === 2 ? /^(oo|oa|ai|ee)$/ : at === 1 ? /^[aeiou]$/ : i === 1 && at === 0 ? /^[a-z]{2}$/ : /^[a-z]{1,2}$/);
        });
      }
    });
  });

  it("never offer a stone that looks or sounds too like the right one", () => {
    const alike = ["bd", "bp", "pq", "ck", "cs", "gj", "mn", "vw", "fv", "iy"];
    for (const s of spelled) s.others.forEach((row, at) => {
      for (const other of row) expect(alike.some((two) => two === other + s.parts[at] || two === s.parts[at] + other), `${wordOf(s.parts)}: ${other}`).toBe(false);
    });
  });

  it("make no rude or unkind word, whichever stones are stepped on and whichever one is missed out", () => {
    for (const s of spelled) {
      const rows = s.parts.map((part, at) => [part, ...s.others[at]]);
      for (const way of everyWay(rows)) expect(unkindIn(way), `a way across for ${wordOf(s.parts)}`).toEqual([]);
    }
  });

  it("have no other name for the picture among the ways across", () => {
    for (const s of spelled) {
      const names = (OTHER_NAMES[wordOf(s.parts)] ?? "").split(" ").filter(Boolean);
      const ways = everyWay(s.parts.map((part, at) => [part, ...s.others[at]])).map(wordOf);
      for (const name of names) expect(ways, `${name} for ${wordOf(s.parts)}`).not.toContain(name);
    }
  });
});

describe("the words that rhyme", () => {
  it("come in families that end alike, each of three words or more", () => {
    expect(FAMILIES.length).toBeGreaterThanOrEqual(10);
    expect(new Set(FAMILIES.map((f) => f.end)).size).toBe(FAMILIES.length);
    for (const f of FAMILIES) {
      expect(f.words.length, f.end).toBeGreaterThanOrEqual(3);
      for (const word of f.words) expect(word.endsWith(f.end) && word.length > f.end.length, word).toBe(true);
    }
  });

  it("rhyme inside their family and with nothing outside it", () => {
    for (const a of FAMILIES) for (const b of FAMILIES) for (const x of a.words) for (const y of b.words) {
      if (x !== y) expect(rhymes(x, y), `${x} and ${y}`).toBe(a === b);
    }
    expect(rhymes("cat", "cat")).toBe(false);
    expect(rhymes("cat", "egg")).toBe(false);
    for (const f of FAMILIES) for (const word of f.words) expect(familyOf(word)).toBe(f);
    expect(familyOf("egg")).toBeNull();
  });

  it("have a verse each, of two lines that rhyme, with the family in it", () => {
    for (const f of FAMILIES) {
      const lines = f.verse.map((line) => line.toLowerCase().split(/[^a-z]+/).filter(Boolean));
      for (const [i, line] of f.verse.entries()) {
        expect(line.length, line).toBeLessThanOrEqual(56);
        expect(lines[i][lines[i].length - 1].endsWith(f.end), line).toBe(true);
        for (const word of lines[i]) {
          expect(FRIGHTENING, line).not.toContain(word);
          expect(RUDE.has(word), line).toBe(false);
        }
      }
      expect(lines[0][lines[0].length - 1]).not.toBe(lines[1][lines[1].length - 1]);
      expect(f.words.filter((word) => lines.flat().includes(word)).length, f.verse.join(" ")).toBeGreaterThanOrEqual(3);
    }
  });

  /** Every common word there is with that ending and one letter before it. */
  const REAL: Readonly<Record<string, string>> = {
    at: "bat cat fat hat mat pat rat sat vat tat gat", an: "ban can fan man nan pan ran tan van wan dan jan ian", ug: "bug dug hug jug lug mug pug rug tug fug",
    og: "bog cog dog fog hog jog log nog tog gog", ing: "ding king ping ring sing wing zing ting ling bing ming", ake: "bake cake fake hake jake lake make rake sake take wake",
    oat: "boat coat goat moat",
  };

  it("change to another by the first letter: every offer is a word with a picture, or no word at all", () => {
    const changing = FAMILIES.filter((f) => f.odd.length > 0);
    expect(changing.length).toBeGreaterThanOrEqual(6);
    for (const f of changing) {
      const short = f.words.filter((word) => word.length === f.end.length + 1);
      expect(short.length, f.end).toBeGreaterThanOrEqual(3);
      expect(f.odd.length, f.end).toBeGreaterThanOrEqual(2);
      const real = REAL[f.end].split(" ");
      for (const word of short) expect(real).toContain(word);
      for (const letter of f.odd) {
        const made = letter + f.end;
        expect(real, made).not.toContain(made);
        expect(RUDE.has(made) || UNKIND.has(made), made).toBe(false);
      }
    }
  });
});

describe("the words on the books", () => {
  it("begin with most letters of the alphabet, and some with the same one", () => {
    const first = new Set(TITLES.map((t) => t[0]));
    expect(first.size).toBeGreaterThanOrEqual(20);
    // For the last round: three letters or more with four words each that part at the second letter.
    const parted = [...first].filter((letter) => new Set(TITLES.filter((t) => t[0] === letter).map((t) => t[1])).size >= 4);
    expect(parted.length).toBeGreaterThanOrEqual(3);
  });
});

describe("the words that join", () => {
  it("are those behind the shutters, and make one word together", () => {
    expect(JOINED.map(({ left, right }) => ({ left, right }))).toEqual(SHUTTERS.map((s) => s.word));
    for (const j of JOINED) expect(j.whole).toBe(j.left + j.right);
  });
});

describe("the stories", () => {
  it("are six, of five pictures each, told in three, in four or in five", () => {
    expect(STORIES).toHaveLength(6);
    expect(new Set(STORIES.map((s) => s.id)).size).toBe(6);
    for (const story of STORIES) {
      expect(story.lines).toHaveLength(5);
      for (const count of [3, 4, 5] as const) {
        const at = storyPictures(story, count);
        expect(at).toHaveLength(count);
        // In the order they happen, from the first picture to the last.
        expect([...at].sort((a, b) => a - b)).toEqual([...at]);
        expect(at[0]).toBe(0);
        expect(at[count - 1]).toBe(4);
        expect(new Set(at).size).toBe(count);
      }
    }
  });

  it("are told with first, then, next, after that and at last", () => {
    expect(TELLING_WORDS[3]).toEqual(["First", "Then", "At last"]);
    expect(TELLING_WORDS[4]).toEqual(["First", "Then", "After that", "At last"]);
    expect(TELLING_WORDS[5]).toEqual(["First", "Then", "Next", "After that", "At last"]);
    for (const story of STORIES) for (const count of [3, 4, 5] as const) {
      const lines = storyLines(story, count);
      expect(lines).toHaveLength(count);
      lines.forEach((line, i) => {
        // A comma after each but "Then", so that nobody reads "that hen" in "After that, Hen got up on Fox."
        expect(line.startsWith(`${TELLING_WORDS[count][i]}${TELLING_WORDS[count][i] === "Then" ? "" : ","} `), line).toBe(true);
        expect(line.endsWith("."), line).toBe(true);
        expect(line.length, line).toBeLessThan(60);
        // One sentence, in short words.
        expect(line.slice(0, -1), line).not.toMatch(/[.!?]/);
        for (const word of line.toLowerCase().split(/[^a-z]+/).filter(Boolean)) {
          expect(word.length, word).toBeLessThanOrEqual(8);
          expect(FRIGHTENING, line).not.toContain(word);
          expect(TWO_WAYS, line).not.toContain(word);
          expect(RUDE.has(word), line).toBe(false);
        }
      });
      expect(new Set(lines).size).toBe(count);
    }
  });

  it("eat nothing that hatches in another of them", () => {
    const eggs = STORIES.filter(({ lines }) => lines.some((line) => /egg/i.test(line)));
    expect(eggs.map(({ id }) => id)).toEqual(["hat"]);
    expect(eggs[0].lines.join(" ")).toMatch(/little ducks/);
  });

  it("have a name each, and begin with somebody", () => {
    for (const story of STORIES) {
      expect(story.title.length).toBeLessThanOrEqual(24);
      expect(story.lines[0], story.title).toMatch(/^[A-Z]/);
      for (const line of story.lines) expect(line.length).toBeGreaterThan(8);
    }
    expect(new Set(STORIES.map((s) => s.title)).size).toBe(6);
  });
});
