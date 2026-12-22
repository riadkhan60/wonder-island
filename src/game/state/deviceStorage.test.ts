import { describe, expect, it } from "vitest";
import { createDeviceStorage } from "./deviceStorage";

/** A stand-in for the browser's storage whose parts can be made to fail. */
function fakeStorage(fail: { read?: boolean; write?: boolean; remove?: boolean } = {}) {
  const data = new Map<string, string>();
  const refuse = (): never => {
    throw new DOMException("The operation is insecure.", "SecurityError");
  };
  const storage = {
    getItem: (key: string) => (fail.read ? refuse() : (data.get(key) ?? null)),
    setItem: (key: string, value: string) => {
      if (fail.write) refuse();
      data.set(key, value);
    },
    removeItem: (key: string) => {
      if (fail.remove) refuse();
      data.delete(key);
    },
  } as Storage;
  return { storage, data };
}

const refusedOutright = (): Storage => {
  throw new DOMException("Access is denied for this document.", "SecurityError");
};

describe("device storage", () => {
  it("keeps saves in the browser's storage when the browser allows it", () => {
    const { storage, data } = fakeStorage();
    const device = createDeviceStorage(() => storage);

    device.setItem("wonder-island/progress", "ten stars");

    expect(data.get("wonder-island/progress")).toBe("ten stars");
    expect(device.getItem("wonder-island/progress")).toBe("ten stars");
    expect(device.keepsAfterClosing).toBe(true);
  });

  it("finds a save from an earlier visit", () => {
    const { storage, data } = fakeStorage();
    data.set("wonder-island/progress", "three stars");

    expect(createDeviceStorage(() => storage).getItem("wonder-island/progress")).toBe("three stars");
  });

  it("answers null for something that was never saved", () => {
    expect(createDeviceStorage(() => fakeStorage().storage).getItem("wonder-island/progress")).toBeNull();
  });

  it("remembers for this visit when the browser refuses storage altogether", () => {
    const device = createDeviceStorage(refusedOutright);

    expect(device.getItem("wonder-island/progress")).toBeNull();
    device.setItem("wonder-island/progress", "one star");

    expect(device.getItem("wonder-island/progress")).toBe("one star");
    expect(device.keepsAfterClosing).toBe(false);
  });

  it("remembers for this visit when the browser refuses to write", () => {
    const { storage, data } = fakeStorage({ write: true });
    const device = createDeviceStorage(() => storage);

    device.setItem("wonder-island/progress", "one star");

    expect(data.size).toBe(0);
    expect(device.getItem("wonder-island/progress")).toBe("one star");
    expect(device.keepsAfterClosing).toBe(false);
  });

  it("remembers for this visit when the browser has no storage to offer", () => {
    const device = createDeviceStorage(() => null as unknown as Storage);

    device.setItem("wonder-island/settings", "quiet");

    expect(device.getItem("wonder-island/settings")).toBe("quiet");
    expect(device.keepsAfterClosing).toBe(false);
  });

  it("answers null instead of failing when the browser refuses to read", () => {
    const device = createDeviceStorage(() => fakeStorage({ read: true }).storage);

    expect(device.getItem("wonder-island/progress")).toBeNull();
  });

  it("reads what the browser holds now, not what this page wrote earlier", () => {
    const { storage, data } = fakeStorage();
    const device = createDeviceStorage(() => storage);
    device.setItem("wonder-island/progress", "one star");

    data.set("wonder-island/progress", "two stars");

    expect(device.getItem("wonder-island/progress")).toBe("two stars");
  });

  it("forgets a save when asked, in the browser and in memory", () => {
    const { storage, data } = fakeStorage();
    const device = createDeviceStorage(() => storage);
    device.setItem("wonder-island/progress", "ten stars");

    device.removeItem("wonder-island/progress");

    expect(data.has("wonder-island/progress")).toBe(false);
    expect(device.getItem("wonder-island/progress")).toBeNull();
  });

  it("forgets without complaint when the browser refuses to remove", () => {
    const device = createDeviceStorage(() => fakeStorage({ write: true, remove: true }).storage);
    device.setItem("wonder-island/progress", "one star");

    expect(() => device.removeItem("wonder-island/progress")).not.toThrow();
    expect(device.getItem("wonder-island/progress")).toBeNull();
  });

  it("leaves nothing of its own behind after checking that the browser can save", () => {
    const { storage, data } = fakeStorage();

    createDeviceStorage(() => storage);

    expect([...data.keys()]).toEqual([]);
  });
});
