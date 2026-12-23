import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { jobAction, musicAction } from "@/game/logic/narration";
import { rideLine } from "@/game/logic/rideLines";
import { vehicleIn } from "@/game/logic/vehicles";
import { JOB_KINDS } from "@/game/world/types";
import { Icon } from "../kit/Icon";
import { playButton } from "./playButton";

describe("the action button", () => {
  it("is not there with nothing to do", () => {
    expect(playButton(null, {})).toBeNull();
  });

  it("talks to the friend close by, called by their first name", () => {
    expect(playButton("talk", { friend: "Juno" })).toEqual({ icon: "talk", tone: "teal", label: "Talk to Juno" });
    // A friend who is not one of this world's has no name to give the button.
    expect(playButton("talk", {})).toBeNull();
  });

  it("does the helping job beside Milo, with a picture of its own and its own words for each kind", () => {
    expect(playButton("job", { job: "raise" })).toEqual({ icon: "flag", tone: "coral", label: jobAction("raise") });
    expect(playButton("job", { job: "water" })).toEqual({ icon: "can", tone: "sky", label: jobAction("water") });
    const icons = JOB_KINDS.map((kind) => playButton("job", { job: kind })?.icon);
    expect(new Set(icons).size).toBe(JOB_KINDS.length);
    for (const kind of JOB_KINDS) expect(playButton("job", { job: kind })?.label).toBe(jobAction(kind));
    expect(playButton("job", {})).toBeNull();
  });

  it("gives every job kind an icon of its own", () => {
    expect(JOB_KINDS).toHaveLength(16);
    const icons = JOB_KINDS.map((kind) => playButton("job", { job: kind })?.icon);
    // A kind with no button of its own would have no icon at all, which is not an icon of its own.
    for (const icon of icons) expect(typeof icon).toBe("string");
    expect(new Set(icons).size).toBe(16);
    // The town's doors are painted with a brush, on a button the red of a pot of paint.
    expect(playButton("job", { job: "paint" })).toEqual({ icon: "brush", tone: "coral", label: "Paint the door" });
  });

  it("plays the music box, and the tune being copied again, but is not there while the box plays or cheers", () => {
    expect(playButton("music", {})).toEqual({ icon: "music", tone: "lilac", label: musicAction(false) });
    expect(playButton("music", { tune: "copy" })).toEqual({ icon: "music", tone: "lilac", label: musicAction(true) });
    expect(playButton("music", { tune: "listen" })).toBeNull();
    expect(playButton("music", { tune: "cheer" })).toBeNull();
  });

  it("rides the cable car up from the bottom station and down from the top", () => {
    expect(playButton("cable", { cable: "bottom" })).toEqual({ icon: "cable", tone: "coral", label: "Ride the cable car up" });
    expect(playButton("cable", { cable: "top" })).toEqual({ icon: "cable", tone: "coral", label: "Ride the cable car down" });
    expect(playButton("cable", {})).toBeNull();
  });

  it("climbs into the balloon", () => {
    expect(playButton("balloon", {})).toEqual({ icon: "balloon", tone: "sun", label: "Balloon ride" });
  });

  it("hops Milo into his kart and out of it again, its arrow pointing the way he goes", () => {
    expect(playButton("kart-in", {})).toEqual({ icon: "kartIn", tone: "sun", label: "Hop in the kart" });
    expect(playButton("kart-out", {})).toEqual({ icon: "kartOut", tone: "sun", label: "Hop out of the kart" });
  });

  it("says boat, with a picture of one, where what he drives is a boat", () => {
    const boat = { vehicle: vehicleIn("harbour")?.kind };
    expect(playButton("kart-in", boat)).toEqual({ icon: "boatIn", tone: "sun", label: "Hop in the boat" });
    expect(playButton("kart-out", boat)).toEqual({ icon: "boatOut", tone: "sun", label: "Hop out of the boat" });
  });

  it("says racer, with a picture of one, in Cogwheel City", () => {
    const racer = { vehicle: vehicleIn("city")?.kind };
    expect(playButton("kart-in", racer)).toEqual({ icon: "racerIn", tone: "sun", label: "Hop in the racer" });
    expect(playButton("kart-out", racer)).toEqual({ icon: "racerOut", tone: "sun", label: "Hop out of the racer" });
  });

  it("rides the letter tube up and down in Cogwheel City, where there is no cable car", () => {
    const ride = rideLine("city").kind;
    expect(playButton("cable", { cable: "bottom", ride })).toEqual({ icon: "tube", tone: "teal", label: "Ride the letter tube up" });
    expect(playButton("cable", { cable: "top", ride })).toEqual({ icon: "tube", tone: "teal", label: "Ride the letter tube down" });
    expect(playButton("cable", { cable: "bottom", ride: rideLine("peaks").kind })?.label).toBe("Ride the cable car up");
    expect(playButton("cable", { ride })).toBeNull();
  });

  it("says digger in Builder's Town and kart in Turbo Canyon", () => {
    const town = { vehicle: vehicleIn("town")?.kind };
    const canyon = { vehicle: vehicleIn("canyon")?.kind };
    expect(playButton("kart-in", town)).toEqual({ icon: "diggerIn", tone: "sun", label: "Hop in the digger" });
    expect(playButton("kart-out", town)).toEqual({ icon: "diggerOut", tone: "sun", label: "Hop out of the digger" });
    expect(playButton("kart-in", canyon)).toEqual({ icon: "kartIn", tone: "sun", label: "Hop in the kart" });
    expect(playButton("kart-out", canyon)).toEqual({ icon: "kartOut", tone: "sun", label: "Hop out of the kart" });
  });

  it("has a picture drawn for every button it can show", () => {
    const buttons = [
      playButton("talk", { friend: "Bea" }),
      ...JOB_KINDS.map((kind) => playButton("job", { job: kind })),
      playButton("music", {}),
      playButton("cable", { cable: "bottom" }),
      playButton("cable", { cable: "bottom", ride: "tube" }),
      playButton("balloon", {}),
      ...(["kart", "digger", "engine", "boat", "hover"] as const).flatMap((vehicle) => [playButton("kart-in", { vehicle }), playButton("kart-out", { vehicle })]),
    ];
    for (const button of buttons) {
      if (!button) throw new Error("a button that should be there is not");
      // A picture that was never drawn comes out as an empty frame: a blank button on a touch screen.
      const drawn = renderToStaticMarkup(createElement(Icon, { name: button.icon }));
      expect(drawn, button.label).toMatch(/<(path|circle|rect|ellipse|g)\b/);
    }
  });
});
