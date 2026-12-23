import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { jobAction } from "@/game/logic/narration";
import { vehicleIn } from "@/game/logic/vehicles";
import { Icon } from "../kit/Icon";
import { keyHints, padKind } from "./actionPad";
import { controlsNow, playButton } from "./playButton";

const drawn = (name: Parameters<typeof Icon>[0]["name"]) => renderToStaticMarkup(createElement(Icon, { name }));

describe("the castle's action button", () => {
  it("asks for a ride on Domino by her name, and to hop down again, with a picture of a pony", () => {
    const pony = { vehicle: vehicleIn("castle")?.kind };
    expect(pony.vehicle).toBe("pony");
    expect(playButton("kart-in", pony)).toEqual({ icon: "ponyIn", tone: "sun", label: "Ride Domino" });
    expect(playButton("kart-out", pony)).toEqual({ icon: "ponyOut", tone: "sun", label: "Hop down" });
  });

  it("opens the shutters", () => {
    expect(playButton("job", { job: "open" })).toEqual({ icon: "shutters", tone: "lilac", label: jobAction("open") });
  });

  it("rides Esme's bubble, and asks to come down sooner", () => {
    expect(playButton("bubble-in", {})).toEqual({ icon: "bubble", tone: "lilac", label: "Ride the bubble" });
    expect(playButton("bubble-down", {})).toEqual({ icon: "bubbleDown", tone: "lilac", label: "Down, please" });
  });

  it("leaves only the button to come down on the screen up in the bubble, and nothing once there is no hoop on the way", () => {
    expect(controlsNow(true, "bubble-down")).toBe("button");
    expect(controlsNow(true, null)).toBe("none");
    expect(controlsNow(false, null)).toBe("all");
    expect(controlsNow(false, "bubble-in")).toBe("all");
  });

  it("draws a picture of its own for each", () => {
    const pictures = (["ponyIn", "ponyOut", "shutters", "bubble", "bubbleDown", "kartIn", "boatIn"] as const).map(drawn);
    expect(new Set(pictures).size).toBe(pictures.length);
    for (const picture of pictures) expect(picture).toContain("<path");
  });
});

describe("what the castle's games are played with", () => {
  it("rides with a wheel, Go, Whoa and Jump, and has the games of words on buttons of their own", () => {
    expect((["galloping", "reading"] as const).map(padKind)).toEqual(["pony", "pony"]);
    expect((["spelling", "rhyming", "telling", "shelving"] as const).map(padKind)).toEqual(["castle", "castle", "castle", "castle"]);
  });

  it("names every key that does something, on the card shown with a keyboard", () => {
    expect(keyHints("galloping")).toEqual([
      { keys: ["↑"], what: "Go, Domino!" },
      { keys: ["↓"], what: "Whoa" },
      { keys: ["←", "→"], what: "Steer" },
      { keys: ["Space"], what: "Jump" },
    ]);
    expect(keyHints("reading")).toEqual(keyHints("galloping"));
    expect(keyHints("spelling")).toEqual([
      { keys: ["←", "↑", "↓", "→"], what: "Pick a stone" },
      { keys: ["Space"], what: "Hop" },
    ]);
    expect(keyHints("rhyming")).toEqual([
      { keys: ["←", "→"], what: "Pick a banner" },
      { keys: ["Space"], what: "Hang it up" },
    ]);
    expect(keyHints("telling")).toEqual([
      { keys: ["←", "→"], what: "Pick a picture" },
      { keys: ["Space"], what: "Hang it up" },
    ]);
    expect(keyHints("shelving")).toEqual([
      { keys: ["←", "→"], what: "Pick a book" },
      { keys: ["Space"], what: "Put it on the shelf" },
    ]);
  });
});
