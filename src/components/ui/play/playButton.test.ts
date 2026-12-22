import { describe, expect, it } from "vitest";
import { jobAction, musicAction } from "@/game/logic/narration";
import { JOB_KINDS } from "@/game/world/types";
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
    expect(playButton("kart-in", { boat: true })).toEqual({ icon: "boatIn", tone: "sun", label: "Hop in the boat" });
    expect(playButton("kart-out", { boat: true })).toEqual({ icon: "boatOut", tone: "sun", label: "Hop out of the boat" });
  });
});
