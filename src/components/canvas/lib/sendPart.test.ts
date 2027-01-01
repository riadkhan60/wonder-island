import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { OnTheChip } from "@/test/chip";
import { sendPart } from "./sendPart";

describe("sending a part of a list", () => {
  const list = () => new THREE.BufferAttribute(new Float32Array(30), 3);

  it("hands on that part and nothing else", () => {
    const places = list();
    const chip = new OnTheChip(places);
    places.array.fill(1);
    sendPart(places, 6, 9);
    expect(chip.draw()).toBe(9);
    expect(chip.numbers).toEqual([...Array(6).fill(0), ...Array(9).fill(1), ...Array(15).fill(0)]);
    expect(chip.draw()).toBe(0);
  });

  it("is one stretch with what is still waiting from before, where a picture was left out", () => {
    const places = list();
    const chip = new OnTheChip(places);
    places.array.fill(1);
    sendPart(places, 12, 3);
    sendPart(places, 3, 6);
    expect(places.updateRanges).toEqual([{ start: 3, count: 12 }]);
    expect(chip.draw()).toBe(12);
    sendPart(places, 24, 3);
    expect(places.updateRanges).toEqual([{ start: 24, count: 3 }]);
  });
});
