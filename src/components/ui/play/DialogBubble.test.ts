import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { npcDialog } from "@/game/logic/dialogs";
import { createProgress } from "@/game/logic/progression";
import { DialogBubble } from "./DialogBubble";

const shown = vi.hoisted(() => ({ reads: true, state: {} as object }));
vi.mock("../hooks/useTouchMode", () => ({ useTouchMode: () => true }));
vi.mock("../hooks/useCanSpeak", () => ({ useReadAloud: () => shown.reads }));
vi.mock("@/game/state/gameStore", () => ({ useGameStore: (pick: (state: object) => unknown) => pick(shown.state) }));

const buttons = () => [...renderToStaticMarkup(createElement(DialogBubble)).matchAll(/<button([^>]*)>(.*?)<\/button>/g)].map(([, tag, inside]) => ({ tag, inside, words: inside.replace(/<[^>]*>/g, "") }));

beforeEach(() => {
  shown.reads = true;
  shown.state = { dialog: { script: npcDialog("olive", createProgress()), index: 0 }, advanceDialog: () => {} };
});

describe("what a friend says", () => {
  it("can be heard again with a round button before the big one", () => {
    const [again, next] = buttons();
    expect(again.tag).toContain('aria-label="Read it to me"');
    expect(again.tag).toContain("btn--round");
    expect(next.words).toBe("Next");
  });

  it("shows on the last button what comes next, before the word, as every other big green button does", () => {
    const script = npcDialog("mimi", createProgress());
    shown.state = { dialog: { script, index: script.lines.length - 1 }, advanceDialog: () => {} };
    const [, last] = buttons();
    expect(last.words).toBe(script.actionLabel);
    expect(last.inside).toMatch(new RegExp(`^<svg.*</svg>${script.actionLabel}`));
  });

  it("has only the big button where nothing is read aloud", () => {
    shown.reads = false;
    expect(buttons().map(({ words }) => words)).toEqual(["Next"]);
  });
});
