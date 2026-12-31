import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dimBehind, leaveSoftly } from "./leaving";

describe("the dimmed game behind a card", () => {
  /** All that the page has to be able to do for it. */
  const marks = new Set<string>();

  beforeEach(() => {
    marks.clear();
    vi.stubGlobal("document", {
      documentElement: { toggleAttribute: (name: string, on: boolean) => (on ? marks.add(name) : marks.delete(name)) },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("is dimmed as long as a card is up", () => {
    const gone = dimBehind();
    expect(marks.has("data-dimmed")).toBe(true);
    gone();
    expect(marks.has("data-dimmed")).toBe(false);
  });

  it("does not brighten up between two cards that follow one another", () => {
    const first = dimBehind();
    const second = dimBehind();
    first();
    expect(marks.has("data-dimmed"), "the second card is still up").toBe(true);
    second();
    expect(marks.has("data-dimmed")).toBe(false);
  });
});

/** As much of an element as a card that goes has to do with. */
class Thing {
  className = "";
  inert = false;
  scrollTop = 0;
  gone = false;
  readonly marks = new Map<string, string>();
  readonly behind: Thing[] = [];
  private hear: (event: { target: Thing }) => void = () => {};

  constructor(
    readonly kind: string,
    readonly childNodes: Thing[] = [],
  ) {}

  setAttribute = (name: string, value: string) => void this.marks.set(name, value);
  removeAttribute = (name: string) => void this.marks.delete(name);
  append = (...more: Thing[]) => void this.childNodes.push(...more);
  after = (other: Thing) => void this.behind.push(other);
  remove = () => void (this.gone = true);
  addEventListener = (_: string, heard: (event: { target: Thing }) => void) => void (this.hear = heard);
  /** An animation of `target` has ended, which everything round it hears of as well. */
  ended = (target: Thing) => this.hear({ target });
  getElementsByTagName = (): Thing[] => this.childNodes.flatMap((child) => [child, ...child.getElementsByTagName()]);
  querySelectorAll = (what: string) => this.getElementsByTagName().filter((thing) => (what.startsWith("[") ? thing.marks.has(what.slice(1, -1)) : what.startsWith(".") ? thing.className === what.slice(1) : thing.kind === what));
  querySelector = (what: string) => this.querySelectorAll(what)[0] ?? null;
  cloneNode = (): Thing => {
    const copy = new Thing(this.kind, this.childNodes.map((child) => child.cloneNode()));
    copy.className = this.className;
    for (const [name, value] of this.marks) copy.marks.set(name, value);
    return copy;
  };
}

describe("a card that goes", () => {
  /** A card with a heading that has a name, and a body that can be rolled. */
  const card = (...more: Thing[]) => {
    const [heading, body] = [new Thing("h2"), new Thing("div", more)];
    heading.setAttribute("id", "card-title");
    body.className = "sheet__body";
    const dialog = new Thing("dialog", [heading, body]);
    dialog.className = "sheet sheet--wide";
    return { dialog, heading, body };
  };
  const leave = (dialog: Thing) => leaveSoftly(dialog as unknown as HTMLDialogElement);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("document", { createElement: (kind: string) => new Thing(kind) });
    vi.stubGlobal("window", { setTimeout: (then: () => void, time: number) => setTimeout(then, time) });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("leaves a copy to shrink and fade, which nothing can press, nobody hears of, and which shares no name with it", () => {
    const { dialog, heading } = card(new Thing("button"));
    leave(dialog);
    const [copy] = dialog.behind;
    expect(copy.className).toBe("sheet sheet--wide sheet--leaving");
    expect(copy.getElementsByTagName().map(({ kind }) => kind)).toEqual(["h2", "div", "button"]);
    expect(copy.inert).toBe(true);
    expect(copy.marks.get("aria-hidden")).toBe("true");
    expect(copy.querySelector("[id]")).toBeNull();
    expect(heading.marks.get("id"), "the card itself keeps its name").toBe("card-title");
  });

  it("does not have its copy reach for the keyboard, which the button marked on the card would do as it is put into the page", () => {
    const ready = new Thing("button");
    ready.setAttribute("autofocus", "");
    const { dialog } = card(new Thing("button"), ready);
    leave(dialog);
    expect(dialog.behind[0].getElementsByTagName().filter(({ kind }) => kind === "button")).toHaveLength(2);
    expect(dialog.behind[0].querySelector("[autofocus]")).toBeNull();
    expect(ready.marks.has("autofocus"), "the card itself keeps its mark").toBe(true);
  });

  it("goes from where it was rolled to", () => {
    const { dialog, body } = card();
    body.scrollTop = 140;
    leave(dialog);
    expect(dialog.behind[0].querySelector(".sheet__body")!.scrollTop).toBe(140);
  });

  it("is gone once it has faded, and not when something on it has come to rest", () => {
    const { dialog } = card(new Thing("svg"));
    leave(dialog);
    const [copy] = dialog.behind;
    copy.ended(copy.querySelector("svg")!);
    expect(copy.gone).toBe(false);
    copy.ended(copy);
    expect(copy.gone).toBe(true);
  });

  it("is gone soon even where nothing moves", () => {
    const { dialog } = card();
    leave(dialog);
    vi.advanceTimersByTime(1000);
    expect(dialog.behind[0].gone).toBe(true);
  });

  it("goes at once if it is a heavy one, or has a picture on it that a copy would not show", () => {
    for (const { dialog } of [card(...Array.from({ length: 800 }, () => new Thing("span"))), card(new Thing("canvas"))]) {
      leave(dialog);
      expect(dialog.behind).toEqual([]);
    }
  });
});
