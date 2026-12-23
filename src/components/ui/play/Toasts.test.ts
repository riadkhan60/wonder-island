import { describe, expect, it } from "vitest";
import { JOB_KINDS } from "@/game/world/types";
import { noteLead } from "./Toasts";

describe("what a screen reader says before the count on a note", () => {
  it("names what is counted for stars, gems and music box tunes", () => {
    expect(noteLead("star")).toBe("Stars: ");
    expect(noteLead("gem")).toBe("Hidden gems: ");
    expect(noteLead("music")).toBe("Music box tunes: ");
  });

  it("names what every helping job counts, each in words of its own", () => {
    const leads = JOB_KINDS.map((kind) => noteLead(kind));
    for (const lead of leads) expect(lead).toMatch(/^[A-Z][a-z ]+: $/);
    expect(new Set(leads).size).toBe(JOB_KINDS.length);
    expect(noteLead("raise")).toBe("Flags raised: ");
    expect(noteLead("paint")).toBe("Doors painted: ");
    expect(noteLead("pump")).toBe("Animals pumped up: ");
  });

  it("adds nothing before the name of a little one who was found", () => {
    expect(noteLead("beaverkit")).toBe("");
    expect(noteLead("duckling")).toBe("");
  });
});
