import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deviceStorage } from "./deviceStorage";
import { PICTURE_STORAGE_KEY } from "./save";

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

beforeEach(() => deviceStorage.removeItem(PICTURE_STORAGE_KEY));
afterEach(() => deviceStorage.removeItem(PICTURE_STORAGE_KEY));

describe("how far a device that could not keep up has stepped the picture down", () => {
  it("is nothing at first, and nothing is kept of it", async () => {
    expect((await visit()).getState().drop).toBe(0);
    expect(deviceStorage.getItem(PICTURE_STORAGE_KEY)).toBeNull();
  });

  it("is as many steps at most as there are, the new look and then the levels of pictures", async () => {
    const store = await visit();
    for (const drop of [1, 2, 3, 4, 4]) {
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
