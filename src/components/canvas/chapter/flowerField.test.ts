/** All the flowers of Friendship Field from picture to picture: what the ground is told of them, and the little ones round Milo. */
import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { Meadow } from "@/game/chapter/flowers";
import { FIELD_START } from "@/game/chapter/fieldPlaces";
import { PictureOnTheChip } from "@/test/chip";
import { carpetMaterial, carpetUniforms, flowersInCarpet, groundMaterial } from "./fieldFlowers";
import { FlowerField } from "./flowerField";
import { fieldUniforms } from "./flowerSheets";

let flowers: FlowerField | null = null;
afterEach(() => {
  flowers?.dispose();
  flowers = null;
});

/** A field in which some of the flowers are open. */
function trodden(): Meadow {
  const meadow = new Meadow();
  for (let x = -20; x <= 20; x += 2) meadow.tread(x, 0);
  meadow.go(5);
  return meadow;
}
const NOW = { nth: 0, milo: { x: 3, z: -4 }, yaw: 0, camera: { x: 3, y: 12, z: -20 }, now: 10 };
const carpet = () => flowers!.group.children[0] as THREE.Mesh<THREE.InstancedBufferGeometry>;
const openAt = (cell: number) => (fieldUniforms.uBloom.value as THREE.DataTexture).image.data![cell];

describe("the flowers of Friendship Field from picture to picture", () => {
  it("are all there in the first one, as they were left", () => {
    const meadow = trodden();
    flowers = new FlowerField(meadow, 0, "medium");
    const cell = meadow.cellAt(0, 0);
    expect(openAt(cell)).toBe(255);
    expect(openAt(meadow.cellAt(0, 40))).toBe(0);
    expect(fieldUniforms.uPicture.value).not.toBeNull();
    expect(carpetUniforms.uHeights.value).not.toBeNull();
    expect(fieldUniforms.uRainbow.value).toBe(0);
  });

  it("open as somebody comes, and as time goes on; and not while the game rests", () => {
    const meadow = trodden();
    flowers = new FlowerField(meadow, 0, "medium");
    flowers.draw({ ...NOW, meadow });
    const cell = meadow.cellAt(0, 40);
    meadow.tread(0, 40);
    meadow.go(0.2);
    flowers.draw({ ...NOW, meadow, now: 10.2 });
    expect(openAt(cell)).toBeGreaterThan(50);
    // Another picture begins: the flowers close, but only while time goes on.
    flowers.draw({ ...NOW, meadow, nth: 1, now: 10.2 });
    flowers.draw({ ...NOW, meadow, nth: 1, now: 10.2 });
    const closing = openAt(meadow.cellAt(0, 0));
    expect(closing).toBe(255);
    for (let i = 1; i <= 12; i++) flowers.draw({ ...NOW, meadow, nth: 1, now: 10.2 + i / 10 });
    expect(openAt(meadow.cellAt(0, 0))).toBe(0);
  });

  it("are in the colours of their picture again when a phone has taken the graphics away while it was being painted", () => {
    const meadow = trodden();
    const canvas = new EventTarget();
    flowers = new FlowerField(meadow, 0, "medium", { domElement: canvas as HTMLCanvasElement });
    const picture = fieldUniforms.uPicture.value as THREE.DataTexture;
    const chip = new PictureOnTheChip(picture);
    flowers.draw({ ...NOW, meadow });
    chip.draw();
    let sent = 0;
    for (let i = 1; i <= 30; i++) {
      flowers.draw({ ...NOW, meadow, nth: 1, now: 10 + i / 10 });
      // In the middle of the work the chip forgets all it had.
      if (sent > 0 && chip.numbers.length > 0 && i < 12) chip.lose(canvas);
      else sent += chip.draw();
    }
    expect(Buffer.compare(Buffer.from(chip.numbers), Buffer.from(picture.image.data as Uint8Array))).toBe(0);
    flowers.dispose();
    flowers = null;
    const { version } = picture;
    canvas.dispatchEvent(new Event("webglcontextrestored"));
    expect(picture.version).toBe(version);
  });

  it("have the rainbow round them as soon as all of them are open", () => {
    const meadow = trodden();
    flowers = new FlowerField(meadow, 0, "medium");
    meadow.wave({ x: 0, z: 0 }, 200);
    meadow.go(5);
    let before = 0;
    for (let i = 0; i < 40; i++) {
      flowers.draw({ ...NOW, meadow, now: 10 + i / 10 });
      expect(fieldUniforms.uRainbow.value).toBeGreaterThanOrEqual(before);
      before = fieldUniforms.uRainbow.value;
    }
    expect(before).toBe(1);
  });

  it("stand round Milo as little ones, more of them ahead than behind, as many as the graphics setting has", () => {
    const meadow = trodden();
    for (const tier of ["low", "medium", "high"] as const) {
      flowers?.dispose();
      flowers = new FlowerField(meadow, 0, tier);
      expect(carpet().geometry.instanceCount).toBe(flowersInCarpet(tier));
    }
    expect(carpet().material).toBe(carpetMaterial);
    // Where they stand is only known on the graphics card.
    expect(carpet().frustumCulled).toBe(false);
    expect(carpet().receiveShadow).toBe(true);
    expect(carpet().castShadow).toBe(false);
    for (const yaw of [0, 1.2, Math.PI, -2]) {
      flowers!.draw({ ...NOW, meadow, yaw });
      expect(carpetUniforms.uMilo.value.toArray()).toEqual([3, -4]);
      const [dx, dz] = [carpetUniforms.uMiddle.value.x - 3, carpetUniforms.uMiddle.value.y + 4];
      expect(dx * Math.sin(yaw) + dz * Math.cos(yaw)).toBeGreaterThan(2);
    }
  });

  it("are not drawn one by one from high above, where none of them could be made out", () => {
    const meadow = trodden();
    flowers = new FlowerField(meadow, 0, "high");
    const shown = (y: number) => {
      flowers!.draw({ ...NOW, meadow, camera: { x: 0, y, z: 0 } });
      return carpet().visible;
    };
    expect([shown(6), shown(20), shown(60), shown(250)]).toEqual([true, true, false, false]);
  });

  it("are gone with the field: nothing of theirs is kept, and a ground without them is bare", () => {
    const gone: string[] = [];
    flowers = new FlowerField(trodden(), 0, "low");
    carpet().geometry.addEventListener("dispose", () => gone.push("the little ones"));
    for (const [name, texture] of [["how far open", fieldUniforms.uBloom.value], ["picture", fieldUniforms.uPicture.value], ["heights", carpetUniforms.uHeights.value]] as const) texture!.addEventListener("dispose", () => gone.push(name));
    for (const shared of [carpetMaterial, groundMaterial]) shared.addEventListener("dispose", () => gone.push("a material that is used again"));
    flowers.dispose();
    flowers = null;
    expect(gone.sort()).toEqual(["heights", "how far open", "picture", "the little ones"]);
    expect([fieldUniforms.uBloom.value, fieldUniforms.uPicture.value, carpetUniforms.uHeights.value]).toEqual([null, null, null]);
    expect(fieldUniforms.uRainbow.value).toBe(0);
  });

  it("are the new field's where one is made before the last is let go of", () => {
    const [first, second] = [new FlowerField(trodden(), 0, "low"), new FlowerField(trodden(), 1, "low")];
    const picture = fieldUniforms.uPicture.value;
    first.dispose();
    expect(fieldUniforms.uPicture.value).toBe(picture);
    flowers = second;
  });
});

describe("where he starts", () => {
  it("is in the middle of them", () => {
    expect(new Meadow().cellAt(FIELD_START.x, FIELD_START.z)).toBeGreaterThan(0);
  });
});
