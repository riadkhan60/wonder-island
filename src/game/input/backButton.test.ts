import { describe, expect, it } from "vitest";
import { guardBack, type Backed } from "./backButton";

/** A browser's history, and the page before the game. */
function browser({ framed = false, state = null as unknown } = {}) {
  const page = new EventTarget();
  const entries: unknown[] = ["another page", state];
  let at = 1;
  const move = (to: number) => {
    if (to < 0 || to >= entries.length) return;
    at = to;
    page.dispatchEvent(new Event("popstate"));
  };
  const history = {
    get state() {
      return entries[at];
    },
    pushState(next: unknown) {
      entries.splice(at + 1, entries.length, next);
      at += 1;
    },
    // As in a real browser it only happens a moment later.
    back: () => void asked.push(-1),
  };
  const asked: number[] = [];
  const window = Object.assign(page, { history });
  return {
    window: Object.assign(window, { parent: framed ? ({} as unknown) : window }) as unknown as Backed,
    /** The child presses Back, or swipes from the edge of the screen. */
    back: () => move(at - 1),
    forward: () => move(at + 1),
    /** The moment in which the browser does what the page has asked of it. */
    arrive: () => {
      const steps = asked.splice(0).reduce((sum, step) => sum + step, 0);
      if (steps !== 0) move(Math.max(0, at + steps));
    },
    left: () => at === 0,
    length: () => entries.length,
  };
}

/** The game as far as Back is concerned. */
function game({ held = false } = {}) {
  let phase: "menu" | "playing" | "paused" = "menu";
  let page = false;
  const listeners = new Set<() => void>();
  const to = (next: typeof phase) => {
    phase = next;
    for (const listener of listeners) listener();
  };
  const turn = (open: boolean) => {
    page = open;
    to(phase);
  };
  return {
    to,
    phase: () => phase,
    /** The storybook, the sticker book or another page is opened or closed. */
    turn,
    page: () => page,
    /** A card is up, or the balloon is in the air: it cannot be paused now. */
    hold: (on: boolean) => void (held = on),
    listening: () => listeners.size,
    asked: {
      phase: () => phase,
      pause: () => {
        if (held || page) return false;
        to("paused");
        return true;
      },
      hasPage: () => page,
      closePage: () => turn(false),
      follow: (listener: () => void) => {
        listeners.add(listener);
        return () => void listeners.delete(listener);
      },
    },
  };
}

describe("the Back button", () => {
  it("pauses the game instead of leaving it", () => {
    const [{ window, back, left }, { to, phase, asked }] = [browser(), game()];
    guardBack(asked, window);
    to("playing");
    back();
    expect(phase()).toBe("paused");
    expect(left()).toBe(false);
  });

  it("leaves from the pause card and from the title, as anywhere else", () => {
    const paused = [browser(), game()] as const;
    guardBack(paused[1].asked, paused[0].window);
    paused[1].to("playing");
    paused[0].back();
    paused[0].back();
    expect(paused[0].left()).toBe(true);

    const titled = [browser(), game()] as const;
    guardBack(titled[1].asked, titled[0].window);
    titled[0].back();
    expect(titled[0].left(), "from the title before anything was played").toBe(true);
  });

  it("pauses every time, however often one goes on, and the history does not grow", () => {
    const [{ window, back, left, length }, { to, phase, asked }] = [browser(), game()];
    guardBack(asked, window);
    to("playing");
    for (let i = 0; i < 6; i++) {
      back();
      expect(phase()).toBe("paused");
      to("playing");
    }
    // Paused by its own button now and then as well.
    to("paused");
    to("playing");
    expect(left()).toBe(false);
    expect(length()).toBe(3);
  });

  it("stays when the game cannot be paused just now, and pauses it the next time", () => {
    const [{ window, back, left }, { to, phase, hold, asked }] = [browser(), game({ held: true })];
    guardBack(asked, window);
    to("playing");
    back();
    back();
    expect(phase()).toBe("playing");
    expect(left()).toBe(false);
    hold(false);
    back();
    expect(phase()).toBe("paused");
  });

  it("closes a book that was opened from the pause card, and leaves only from the card itself", () => {
    for (const byBack of [true, false]) {
      const [{ window, back, left }, { to, turn, page, phase, asked }] = [browser(), game()];
      guardBack(asked, window);
      to("playing");
      if (byBack) back();
      else to("paused");
      for (let i = 0; i < 3; i++) {
        turn(true);
        back();
        expect(page()).toBe(false);
        expect(phase()).toBe("paused");
        expect(left()).toBe(false);
      }
      back();
      expect(left(), `paused with Back: ${byBack}`).toBe(true);
    }
  });

  it("closes a book that was opened from the title, or in the middle of the game", () => {
    const [{ window, back, arrive, left, length }, { to, turn, page, phase, asked }] = [browser(), game()];
    guardBack(asked, window);
    turn(true);
    back();
    expect([page(), left()]).toEqual([false, false]);
    // Put away with its own button it leaves nothing behind.
    turn(true);
    turn(false);
    arrive();
    expect(left()).toBe(false);
    to("playing");
    turn(true);
    back();
    expect([page(), phase(), left()]).toEqual([false, "playing", false]);
    back();
    expect(phase()).toBe("paused");
    expect(length()).toBe(3);
    to("menu");
    back();
    expect(left()).toBe(true);
  });

  it("is itself again once the child is back at the title", () => {
    const [{ window, back, arrive, left }, { to, asked }] = [browser(), game()];
    guardBack(asked, window);
    to("playing");
    to("paused");
    to("menu");
    // The game goes on changing at the title before the browser has done it.
    to("menu");
    to("menu");
    arrive();
    expect(left(), "one step only, or the page would be left").toBe(false);
    back();
    expect(left()).toBe(true);
  });

  it("pauses as ever for a child who has hardly seen the title before going on", () => {
    const [{ window, back, arrive, left }, { to, phase, asked }] = [browser(), game()];
    guardBack(asked, window);
    to("playing");
    to("menu");
    to("playing");
    arrive();
    expect(phase()).toBe("playing");
    back();
    expect(phase()).toBe("paused");
    expect(left()).toBe(false);
  });

  it("goes on where it was after the page was loaded again in the middle of the game, and after Forward", () => {
    const [{ window, back, forward, left, length }, { to, phase, asked }] = [browser(), game()];
    const stop = guardBack(asked, window);
    to("playing");
    stop();
    const again = game();
    guardBack(again.asked, window);
    again.to("playing");
    expect(length(), "no second entry").toBe(3);
    back();
    expect(again.phase()).toBe("paused");
    forward();
    again.to("playing");
    back();
    expect(again.phase()).toBe("paused");
    expect(left()).toBe(false);
    expect(phase()).toBe("playing");
  });

  it("belongs to the page around it where the game is shown inside one", () => {
    const [{ window, length }, { to, listening, asked }] = [browser({ framed: true }), game()];
    guardBack(asked, window);
    to("playing");
    expect(length()).toBe(2);
    expect(listening()).toBe(0);
  });

  it("is let go of when the game is taken down", () => {
    const [{ window, back, left }, { to, phase, listening, asked }] = [browser(), game()];
    const stop = guardBack(asked, window);
    stop();
    to("playing");
    expect(listening()).toBe(0);
    back();
    expect(phase()).toBe("playing");
    expect(left()).toBe(true);
  });
});
