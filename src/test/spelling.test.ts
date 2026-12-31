import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * Everything a child or a grown-up reads or hears is spelled the American way:
 * a child who learns to read here meets one spelling only. The words of the
 * game stand in its source, so every piece of text there is looked at: what is
 * in quotes and what is between tags, not names of things and not comments.
 */

const SRC = join(__dirname, "..");
/** Islands keep the names they have. */
const NAMES = /\bPuffin Harbour\b/g;

const BRITISH = new RegExp(
  "\\b(" +
    [
      "\\w*colour\\w*", "favourit\\w*", "neighbour\\w*", "harbour\\w*", "honour\\w*", "flavour\\w*", "humour\\w*", "rumour\\w*", "labour\\w*", "parlour\\w*", "splendour", "odour\\w*", "armour\\w*", "vapour\\w*",
      "tyres?", "greys?", "grey\\w*", "kerbs?", "mould\\w*", "plough\\w*", "pyjamas", "storeys?", "cheques?", "chequer\\w*", "practis\\w*", "licence", "defence", "programmes?", "aeroplanes?", "aluminium", "sceptical",
      "\\w*(?:metre|litre|centre|theatre|fibre|lustre|sombre)s?", "centred",
      "travell\\w*", "marvell\\w*", "jewell\\w*", "cancell\\w*", "levell\\w*", "labell\\w*", "modell\\w*", "signall\\w*", "counsell\\w*", "woollen", "fulfil", "skilful\\w*",
      "(?:recogn|organ|real|apolog|tid|memor|summar|special|energ|ideal|categor|item|minim|maxim|synchron|symbol|final|harmon|visual|character)is(?:e|es|ed|ing|ation)", "analys(?:e|es|ed|ing)",
      "anti-?clockwise", "car parks?", "lorry", "lorries", "ladybirds?", "rowing boats?", "zebra crossings?", "level crossings?", "goods (?:yards?|trains?|wagons?)", "sweets", "crisps", "trousers", "wellies", "wellingtons?", "spanners?", "torch(?:es)?", "rubbish", "rucksacks?", "maths", "mum", "mummy", "autumn", "whilst", "amongst", "learnt", "dreamt", "spelt", "burnt",
      "half-way", "half way", "fortnight", "queue\\w*",
    ].join("|") +
    ")\\b",
  "gi",
);

const files = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return entry.name === "test" ? [] : files(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });

/** Words to be read: with a space in it or a capital at its start. Ids, file names, class names and paint have neither. */
const isText = (text: string) => /[A-Za-z]/.test(text) && (/^[^#\n]*[A-Za-z][^\n]* [^\n]*$/.test(text.trim()) || /^[A-Z][a-z]/.test(text.trim()));

interface Text { text: string; where: string }

function textsOf(path: string): Text[] {
  const file = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true, path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found: Text[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isTypeNode(node)) return;
    const className = ts.isJsxAttribute(node) && node.name.getText() === "className";
    if (className) return;
    if (ts.isStringLiteralLike(node) || ts.isJsxText(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      if (isText(node.text)) found.push({ text: node.text.trim(), where: `${relative(SRC, path)}:${file.getLineAndCharacterOfPosition(node.getStart()).line + 1}` });
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

describe("the words of the game", () => {
  const texts = files(SRC).flatMap(textsOf);

  it("are found where they stand", () => {
    expect(texts.length).toBeGreaterThan(4000);
    for (const known of ["Pebble", "Puffin Harbour"]) expect(texts.some(({ text }) => text.includes(known)), known).toBe(true);
  });

  it("are spelled the American way", () => {
    const british = texts.flatMap(({ text, where }) => (text.replace(NAMES, "").match(BRITISH) ?? []).map((word) => `${where} ${word}: ${text.slice(0, 110)}`));
    expect(british.join("\n")).toBe("");
  });

  it("would show a British word", () => {
    for (const word of ["colourful", "tyres", "travelling", "chequered", "practise", "recognising", "anticlockwise", "car park", "ladybird", "grey", "favourite", "neighbours", "rowing boat", "half way", "harbour"]) expect(`A ${word} one`.match(BRITISH), word).not.toBeNull();
    for (const word of ["colorful", "tires", "traveling", "checkered", "practice", "recognizing", "counterclockwise", "parking lot", "ladybug", "gray", "favorite", "neighbors", "rowboat", "halfway", "harbor"]) expect(`A ${word} one`.match(BRITISH), word).toBeNull();
  });
});

describe("the friends' own words", () => {
  const sentences = files(join(SRC, "game", "logic"))
    .filter((path) => /(dialogs|narration|Words)\.ts$/.test(path))
    .flatMap(textsOf)
    // A story's list of words is not said in one breath: a sentence has an end.
    .flatMap(({ text, where }) => (text.match(/[^.!?]+[.!?]+/g) ?? []).map((part) => ({ part: part.trim(), where })));

  it("say one thing in one breath: no sentence is longer than fourteen words", () => {
    expect(sentences.length).toBeGreaterThan(1000);
    expect(sentences.filter(({ part }) => part.split(" ").length > 14).map(({ part, where }) => `${where} ${part}`)).toEqual([]);
  });

  it("name a button as it is written on it, never in capitals", () => {
    const loud = sentences.filter(({ part }) => /\b[A-Z]{2,}\b/.test(part.replace(/\bABC\b/g, "")));
    expect(loud.map(({ part, where }) => `${where} ${part}`)).toEqual([]);
  });
});
