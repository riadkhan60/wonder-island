import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deviceStorage } from "./deviceStorage";
import { PICTURE_STORAGE_KEY } from "./save";

/** What the game can tell of a computer that looks good for High, of a phone, which begins on Medium, and of one that begins on Low. */
const DEVICES = { computer: [12, 16, false], phone: [8, 8, true], "small phone": [4, 2, true] } as const;
function on(device: keyof typeof DEVICES) {
  const [hardwareConcurrency, deviceMemory, touch] = DEVICES[device];
  vi.stubGlobal("navigator", { hardwareConcurrency, deviceMemory });
  vi.stubGlobal("window", { matchMedia: () => ({ matches: touch }) });
}
/** What the family has chosen before the page is loaded. */
const choose = async (newLook: boolean) => void (await import("./settingsStore")).useSettingsStore.getState().update({ graphics: { newLook, off: [] } });

/** The page is loaded: whatever only this visit knew is gone. */
async function visit() {
  vi.resetModules();
  const { usePictureStore } = await import("./pictureStore");
  return usePictureStore;
}
/** So many more visits in which all goes well. How far the picture is stepped down in each. */
async function visits(howMany: number) {
  const drops: number[] = [];
  for (let i = 0; i < howMany; i++) drops.push((await visit()).getState().drop);
  return drops;
}

beforeEach(() => {
  on("computer");
  deviceStorage.removeItem(PICTURE_STORAGE_KEY);
});
afterEach(async () => {
  await choose(true);
  deviceStorage.removeItem(PICTURE_STORAGE_KEY);
  vi.unstubAllGlobals();
});

describe("how far a device that could not keep up has stepped the picture down", () => {
  it("is nothing at first, and nothing is kept of it", async () => {
    expect((await visit()).getState().drop).toBe(0);
    expect(deviceStorage.getItem(PICTURE_STORAGE_KEY)).toBeNull();
  });

  it.each([
    ["computer", true, [1, 2, 3, 4, 4]], ["computer", false, [1, 2, 2]],
    ["phone", true, [1, 2, 2]], ["phone", false, [1, 1]],
    ["small phone", true, [0, 0]], ["small phone", false, [0]],
  ] as const)("is as many steps at most as there are for this device, the new look and then the levels of pictures: a %s with the new look %s", async (device, newLook, drops) => {
    on(device);
    await choose(newLook);
    const store = await visit();
    for (const drop of drops) {
      store.getState().stepDown();
      expect(store.getState().drop).toBe(drop);
    }
  });

  it("is two steps at once where one would never do", async () => {
    const store = await visit();
    store.getState().stepDown(2);
    expect(store.getState().drop).toBe(2);
    store.getState().stepDown(2);
    store.getState().stepDown(2);
    expect(store.getState().drop).toBe(4);
    expect((await visit()).getState().drop).toBe(4);
  });

  // More of them would have to be gone back one by one, with ten visits for each.
  it("is no more of them than lead anywhere, however bad the visit was, so that the picture is as good again after as many visits as ever", async () => {
    on("phone");
    await choose(false);
    (await visit()).getState().stepDown(2);
    expect(await visits(4)).toEqual([1, 1, 1, 0]);
    deviceStorage.removeItem(PICTURE_STORAGE_KEY);
    await choose(true);
    const store = await visit();
    store.getState().stepDown();
    store.getState().stepDown(2);
    expect(await visits(4)).toEqual([2, 2, 2, 1]);
  });

  it("is where the game had found the device's level before there was a new look, as that has put steps in front", async () => {
    const before = (drop: number) => deviceStorage.setItem(PICTURE_STORAGE_KEY, JSON.stringify({ drop, visits: 0, tries: 0 }));
    for (const [device, drop, now] of [["phone", 1, 2], ["computer", 1, 3], ["computer", 2, 4], ["phone", 0, 0], ["computer", 0, 0], ["small phone", 0, 0]] as const) {
      on(device);
      before(drop);
      expect(await visits(4), `${device}, ${drop}`).toEqual(now ? [now, now, now, now - 1] : [0, 0, 0, 0]);
      // Somebody who has switched the new look off has the steps of before.
      await choose(false);
      before(drop);
      expect((await visit()).getState().drop, `${device}, ${drop}, as it was`).toBe(drop);
      await choose(true);
    }
  });

  it("is remembered on the next visit, so that the picture does not jerk and then change before the child's eyes every time", async () => {
    (await visit()).getState().stepDown();
    expect((await visit()).getState().drop).toBe(1);
    (await visit()).getState().stepDown();
    expect((await visit()).getState().drop).toBe(2);
  });

  // It may have been hot that day, or busy with something else.
  it("is tried one step higher after three visits, and after ten if that was too much", async () => {
    (await visit()).getState().stepDown();
    expect(await visits(3)).toEqual([1, 1, 1]);
    const again = await visit();
    expect(again.getState().drop).toBe(0);
    again.getState().stepDown();
    expect(await visits(11)).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0]);
  });

  it("stays a step higher once that went well, and goes up another later", async () => {
    const store = await visit();
    store.getState().stepDown();
    store.getState().stepDown();
    expect(await visits(4)).toEqual([2, 2, 2, 1]);
    expect(await visits(11)).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0]);
    expect(await visits(20)).toEqual(Array(20).fill(0));
  });

  it("is forgotten when somebody chooses a picture quality, or lets the game choose anew", async () => {
    const store = await visit();
    const { useSettingsStore } = await import("./settingsStore");
    store.getState().stepDown();
    useSettingsStore.getState().update({ music: 0.2 });
    expect(store.getState().drop).toBe(1);
    useSettingsStore.getState().update({ quality: "medium" });
    expect(store.getState().drop).toBe(0);
    expect((await visit()).getState().drop).toBe(0);
    (await import("./settingsStore")).useSettingsStore.getState().update({ quality: "auto" });
  });

  it("is forgotten when the new look is switched on or off, or a part of it: the device has something else to carry then", async () => {
    const store = await visit();
    const { useSettingsStore } = await import("./settingsStore");
    for (const graphics of [{ newLook: false, off: [] }, { newLook: true, off: [] }, { newLook: true, off: ["volumetricFog" as const] }]) {
      store.getState().stepDown();
      useSettingsStore.getState().update({ sound: 0.4 });
      expect(store.getState().drop).toBe(1);
      useSettingsStore.getState().update({ graphics });
      expect(store.getState().drop, JSON.stringify(graphics)).toBe(0);
    }
    // The same setting once more is no new choice.
    store.getState().stepDown();
    useSettingsStore.getState().update({ graphics: { newLook: true, off: ["volumetricFog"] } });
    expect(store.getState().drop).toBe(1);
  });

  it("is nothing where what was kept makes no sense", async () => {
    for (const nonsense of ["", "null", "[]", "{", '{"drop":"two"}', '{"drop":-1,"visits":0,"tries":0}', '{"drop":7,"visits":1e9,"tries":-4}', '{"drop":1.5}']) {
      deviceStorage.setItem(PICTURE_STORAGE_KEY, nonsense);
      expect([0, 1, 2, 3, 4], nonsense).toContain((await visit()).getState().drop);
    }
    for (const nonsense of ["{", "[]", '{"drop":"two"}', '{"drop":1.5}']) {
      deviceStorage.setItem(PICTURE_STORAGE_KEY, nonsense);
      expect((await visit()).getState().drop, nonsense).toBe(0);
    }
  });
});
