import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { OnTheChip, PictureOnTheChip } from "@/test/chip";
import { sendPart, sendRow, wholeAfterLoss } from "./sendPart";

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

describe("sending a row of a picture", () => {
  /** A picture of six rows, each of ten numbers, and a page to draw it on. */
  const start = () => {
    const picture = new THREE.DataTexture(new Uint32Array(60), 5, 6, THREE.RGIntegerFormat, THREE.UnsignedIntType);
    const canvas = new EventTarget();
    const gl = { domElement: canvas as HTMLCanvasElement };
    const numbers = picture.image.data as unknown as Uint32Array;
    /** Writes one row of it. */
    const write = (row: number, what: number) => {
      numbers.fill(what, row * 10, row * 10 + 10);
      sendRow(picture, row * 10, 10);
    };
    return { picture, canvas, gl, numbers, write, chip: new PictureOnTheChip(picture) };
  };

  it("hands on the rows that were written and nothing else, however many there are", () => {
    const { write, chip, numbers } = start();
    write(1, 7);
    write(4, 8);
    expect(chip.draw()).toBe(20);
    expect(chip.numbers).toEqual([...numbers]);
    expect(chip.draw()).toBe(0);
    write(0, 9);
    expect(chip.draw()).toBe(10);
  });

  it("hands on all of it once more when a phone has taken the graphics away and given them back, also what was written meanwhile and before the next picture", () => {
    const { picture, gl, canvas, write, chip, numbers } = start();
    const stop = wholeAfterLoss(gl, picture);
    for (let row = 0; row < 6; row++) write(row, row + 1);
    chip.draw();
    write(2, 20);
    chip.lose(canvas);
    write(3, 30);
    expect(chip.draw()).toBe(60);
    expect(chip.numbers).toEqual([...numbers]);
    // From then on it is sent in parts again.
    write(5, 50);
    expect(chip.draw()).toBe(10);
    expect(chip.numbers).toEqual([...numbers]);
    // Taken away twice before anything is drawn.
    chip.lose(canvas);
    write(0, 11);
    chip.lose(canvas);
    write(1, 12);
    expect(chip.draw()).toBe(60);
    expect(chip.numbers).toEqual([...numbers]);

    stop();
    const { version } = picture;
    canvas.dispatchEvent(new Event("webglcontextrestored"));
    expect(picture.version).toBe(version);
  });
});
