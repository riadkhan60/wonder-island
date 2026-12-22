import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AudioManager, SFX_IDS, SOUND_NAMES, type AudioBrowser, type Player, type SfxId } from "./audio";
import { soundUrl } from "./soundFiles";

const round = (value: number) => Math.round(value * 1000) / 1000;

/** A player that only writes down what it is asked to do. */
function fakePlayer(log: string[], name: string): Player {
  let plays = 0;
  return {
    play(sprite) {
      log.push(sprite ? `${name} play ${sprite}` : `${name} play`);
      return ++plays;
    },
    stop() {
      log.push(`${name} stop`);
    },
    volume(volume, id) {
      log.push(id === undefined ? `${name} volume ${round(volume)}` : `${name} volume ${round(volume)} #${id}`);
    },
    rate(rate, id) {
      log.push(`${name} rate ${rate} #${id}`);
    },
    fade(from, to, ms) {
      log.push(`${name} fade ${from} to ${round(to)} in ${ms}`);
    },
  };
}

/** A sound's data in these tests is just "data:" and its name. */
const dataOf = (name: string) => `data:${name}`;

/** Stands in for the browser: files arrive when a test says so, and players only keep a log. */
function fakeBrowser({ engine = true }: { engine?: boolean } = {}) {
  const log: string[] = [];
  const reads: string[] = [];
  const made: string[] = [];
  const waiting = new Map<string, (data: string | null) => void>();
  const browser: AudioBrowser = {
    read(url) {
      reads.push(url);
      return new Promise((resolve) => waiting.set(url, resolve));
    },
    createPlayer(data) {
      made.push(data);
      return engine ? fakePlayer(log, data.slice("data:".length)) : null;
    },
    mute(muted) {
      log.push(muted ? "hush" : "unhush");
    },
  };
  /** Lets the game see what has just arrived. */
  const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
  return {
    browser,
    log,
    reads,
    made,
    async arrive(...names: string[]) {
      for (const name of names) waiting.get(soundUrl(name))?.(dataOf(name));
      await settle();
    },
    async fail(...names: string[]) {
      for (const name of names) waiting.get(soundUrl(name))?.(null);
      await settle();
    },
  };
}

const everySoundInside = Object.fromEntries(SOUND_NAMES.map((name) => [name, dataOf(name)]));

/**
 * How long an MP3 file plays, in milliseconds. Its first frame says how many samples a second the sound has and
 * carries a count of the frames that follow, each of 1,152 samples; a tag called "ID3" may stand before that
 * frame, with its own length written as four numbers of seven bits.
 */
function playingTime(file: string): number {
  const bytes = readFileSync(file);
  const start =
    bytes.toString("latin1", 0, 3) === "ID3"
      ? 10 + ((bytes.readUInt8(6) << 21) | (bytes.readUInt8(7) << 14) | (bytes.readUInt8(8) << 7) | bytes.readUInt8(9))
      : 0;
  const header = bytes.readUInt32BE(start);
  // Bits 19 and 20 of the frame's first four bytes are both set for MPEG 1 sound, which is what every file here is.
  if (((header >> 19) & 3) !== 3) throw new Error(`${file} is not MPEG 1 sound`);
  const rate = [44100, 48000, 32000][(header >> 10) & 3];
  const head = bytes.toString("latin1", start, start + 256);
  const count = Math.max(head.indexOf("Xing"), head.indexOf("Info"));
  if (rate === undefined || count < 0) throw new Error(`${file} does not say how long it is`);
  return (bytes.readUInt32BE(start + count + 8) * 1152 * 1000) / rate;
}

describe("the sounds of the game", () => {
  it("have a file each", () => {
    for (const name of SOUND_NAMES) {
      expect(existsSync(join(process.cwd(), "public", soundUrl(name))), name).toBe(true);
    }
  });

  it("keep each tune's loop, and each engine's, in the middle of its file: as much after it as before it", () => {
    // Where each looping sound is told to loop, as the players hear it.
    const loops = new Map<string, [number, number, boolean]>();
    const browser: AudioBrowser = {
      read: () => Promise.resolve(null),
      createPlayer(data, options) {
        const loop = options?.sprite?.loop;
        if (loop) loops.set(data.slice("data:".length), loop);
        return fakePlayer([], data);
      },
      mute: () => undefined,
    };
    const audio = new AudioManager(browser);
    audio.embed(everySoundInside);
    audio.prepare();
    audio.load();
    const looping = SOUND_NAMES.filter((name) => name.startsWith("music") || name.startsWith("engine"));
    expect([...loops.keys()].sort()).toEqual([...looping].sort());
    for (const [name, [leadIn, length]] of loops) {
      const after = playingTime(join(process.cwd(), "public", soundUrl(name))) - leadIn - length;
      // The file runs on after the loop for as long as its lead-in, and an MP3 adds a few hundredths of a second.
      expect(after, name).toBeGreaterThanOrEqual(leadIn);
      expect(after, name).toBeLessThan(leadIn + 100);
    }
  });
});

describe("sounds that travel inside the script", () => {
  it("are not turned into players before the page has been touched", () => {
    const { browser, made } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.embed(everySoundInside);
    audio.prepare();
    expect(made).toEqual([]);
  });

  it("become players at the first touch, without a single file being read", () => {
    const { browser, made, reads } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.embed(everySoundInside);
    audio.prepare();
    audio.load();
    expect(reads).toEqual([]);
    expect([...made].sort()).toEqual(SOUND_NAMES.map(dataOf).sort());
  });

  it("become players only once, however often the page is touched", () => {
    const { browser, made } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.embed(everySoundInside);
    audio.load();
    audio.load();
    expect(made).toHaveLength(SOUND_NAMES.length);
  });
});

describe("sounds that are read from files", () => {
  it("are each read once, from next to the page", () => {
    const { browser, reads } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.prepare();
    audio.prepare();
    audio.load();
    expect([...reads].sort()).toEqual(SOUND_NAMES.map(soundUrl).sort());
  });

  it("become players at the first touch if they have arrived by then", async () => {
    const { browser, made, arrive } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.prepare();
    await arrive("star", "tap");
    expect(made).toEqual([]);
    audio.load();
    expect([...made].sort()).toEqual([dataOf("star"), dataOf("tap")]);
  });

  it("become players as they arrive after the first touch", async () => {
    const { browser, made, arrive } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.prepare();
    audio.load();
    expect(made).toEqual([]);
    await arrive("jump");
    expect(made).toEqual([dataOf("jump")]);
  });

  it("are read at the first touch if nothing asked for them earlier", () => {
    const { browser, reads } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.load();
    expect(reads).toHaveLength(SOUND_NAMES.length);
  });
});

describe("where there can be no sound", () => {
  it("counts on sound until it knows better", () => {
    const { browser } = fakeBrowser();
    const audio = new AudioManager(browser);
    expect(audio.available).toBe(true);
    audio.prepare();
    expect(audio.available).toBe(true);
  });

  it("is silent, and says so, when not one file can be read", async () => {
    const { browser, made, log, fail } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.load();
    audio.startMusic();
    await fail(...SOUND_NAMES);
    audio.play("star");
    expect(audio.available).toBe(false);
    expect(made).toEqual([]);
    expect(log).toEqual([]);
  });

  it("still has sound when only some files could be read", async () => {
    const { browser, arrive, fail } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.load();
    await arrive("star");
    await fail(...SOUND_NAMES.filter((name) => name !== "star"));
    expect(audio.available).toBe(true);
  });

  it("is silent, and says so, where the browser has no Web Audio engine", () => {
    const { browser, made, log } = fakeBrowser({ engine: false });
    const audio = new AudioManager(browser);
    audio.embed(everySoundInside);
    audio.load();
    audio.startMusic();
    audio.play("star");
    expect(audio.available).toBe(false);
    // One try is enough to know: the other sounds are not even offered.
    expect(made).toHaveLength(1);
    expect(log).toEqual([]);
  });

  it("tells whoever listens the moment sound turns out to be missing", async () => {
    const { browser, fail } = fakeBrowser();
    const audio = new AudioManager(browser);
    const heard: boolean[] = [];
    const stop = audio.subscribe(() => heard.push(audio.available));
    audio.load();
    await fail(...SOUND_NAMES);
    expect(heard.at(-1)).toBe(false);

    const before = heard.length;
    stop();
    audio.embed(everySoundInside);
    expect(heard).toHaveLength(before);
  });
});

describe("playing", () => {
  async function ready() {
    const fake = fakeBrowser();
    const audio = new AudioManager(fake.browser);
    audio.embed(everySoundInside);
    audio.load();
    return { audio, ...fake };
  }

  it("plays an effect at its place in the mix", async () => {
    const { audio, log } = await ready();
    audio.play("star");
    // 0.9 for the star, times the sound volume of 0.8.
    expect(log).toEqual(["star play", "star volume 0.72 #1"]);
  });

  it("plays none of Builder's Town's sounds louder than the canyon's loudest", async () => {
    const { audio, log } = await ready();
    const town: SfxId[] = [
      "tailslap",
      "huff",
      "beakclap",
      "rattat",
      "oink",
      "nibble",
      "sniff",
      "scoop",
      "sandpour",
      "winch",
      "stack",
      "plank",
      "creak",
      "rumble",
      "gurgle",
      "twist",
      "fountain",
      "tock",
      "brush",
    ];
    for (const name of town) audio.play(name);
    const volumes = log.filter((line) => line.includes(" volume ")).map((line) => Number(line.split(" ")[2]));
    expect(volumes).toHaveLength(town.length);
    // The canyon's loudest effect sits at 0.75 in the mix, and the sound volume is 0.8.
    expect(Math.max(...volumes)).toBeLessThanOrEqual(0.6);
  });

  it("plays an effect softer and at another speed when asked", async () => {
    const { audio, log } = await ready();
    audio.play("step", { volume: 0.75, rate: 1.1 });
    expect(log).toEqual(["step play", "step volume 0.21 #1", "step rate 1.1 #1"]);
  });

  it("leaves out an effect whose sound has not arrived", async () => {
    const { browser, log, arrive } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.load();
    audio.play("star");
    await arrive("star");
    expect(log).toEqual([]);
    audio.play("star");
    expect(log).toEqual(["star play", "star volume 0.72 #1"]);
  });

  it("plays no effect while sounds are switched off", async () => {
    const { audio, log } = await ready();
    audio.applySettings({ music: 0.5, sound: 0.8, musicOn: true, soundOn: false });
    audio.play("star");
    expect(log).toEqual([]);
  });

  it("fades the music in from silence, on its loop", async () => {
    const { audio, log } = await ready();
    audio.startMusic();
    // 0.5 for the music volume, times its place in the mix of 0.55.
    expect(log).toEqual(["music stop", "music volume 0", "music play loop", "music fade 0 to 0.275 in 1500"]);
  });

  it("starts the music only once", async () => {
    const { audio, log } = await ready();
    audio.startMusic();
    audio.startMusic();
    expect(log.filter((line) => line === "music play loop")).toHaveLength(1);
  });

  it("starts the music when its sound arrives after it was asked for", async () => {
    const { browser, log, arrive } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.load();
    audio.startMusic();
    expect(log).toEqual([]);
    await arrive("music");
    expect(log).toEqual(["music stop", "music volume 0", "music play loop", "music fade 0 to 0.275 in 1500"]);
  });

  it("follows the music volume, and stops when music is switched off", async () => {
    const { audio, log } = await ready();
    audio.startMusic();
    log.length = 0;
    audio.applySettings({ music: 1, sound: 0.8, musicOn: true, soundOn: true });
    expect(log).toEqual(["music volume 0.55"]);
    audio.applySettings({ music: 1, sound: 0.8, musicOn: false, soundOn: true });
    expect(log).toEqual(["music volume 0.55", "music stop"]);
  });

  it("plays Builder's Town's tune on its loop", async () => {
    const { audio, log } = await ready();
    audio.setMusic("music-town");
    audio.startMusic();
    expect(log).toEqual([
      "music-town stop",
      "music-town volume 0",
      "music-town play loop",
      "music-town fade 0 to 0.275 in 1500",
    ]);
  });

  it("plays the tune of the world Milo is in", async () => {
    const { audio, log } = await ready();
    audio.setMusic("music-snow");
    expect(log).toEqual([]);
    audio.startMusic();
    expect(log).toEqual([
      "music-snow stop",
      "music-snow volume 0",
      "music-snow play loop",
      "music-snow fade 0 to 0.275 in 1500",
    ]);
  });

  it("changes the tune when Milo lands in another world", async () => {
    const { audio, log } = await ready();
    audio.startMusic();
    log.length = 0;
    audio.setMusic("music-snow");
    expect(log).toEqual([
      "music stop",
      "music-snow stop",
      "music-snow volume 0",
      "music-snow play loop",
      "music-snow fade 0 to 0.275 in 1500",
    ]);
  });

  it("leaves a tune alone that is already playing", async () => {
    const { audio, log } = await ready();
    audio.startMusic();
    log.length = 0;
    audio.setMusic("music");
    expect(log).toEqual([]);
  });

  it("plays one tune at a time, and stops the right one", async () => {
    const { audio, log } = await ready();
    audio.startMusic();
    audio.setMusic("music-snow");
    log.length = 0;
    audio.stopMusic();
    expect(log).toEqual(["music-snow stop"]);
  });

  it("starts the new world's tune when its sound arrives after the flight", async () => {
    const { browser, log, arrive } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.load();
    audio.startMusic();
    await arrive("music");
    audio.setMusic("music-snow");
    expect(log.at(-1)).toBe("music stop");
    log.length = 0;
    await arrive("music-snow");
    expect(log).toEqual([
      "music-snow stop",
      "music-snow volume 0",
      "music-snow play loop",
      "music-snow fade 0 to 0.275 in 1500",
    ]);
  });

  describe("the kart's engine", () => {
    // 0.3 for the engine's place in the mix, times the sound volume of 0.8, times how loud the kart is now.
    it("hums on its loop, at its place in the mix, as fast as the kart goes", async () => {
      const { audio, log } = await ready();
      audio.setEngine({ rate: 1.2, volume: 0.5 });
      expect(log).toEqual(["engine play loop", "engine volume 0.12 #1", "engine rate 1.2 #1"]);
    });

    it("follows the kart as it speeds up, on the same hum", async () => {
      const { audio, log } = await ready();
      audio.setEngine({ rate: 0.8, volume: 0.4 });
      log.length = 0;
      audio.setEngine({ rate: 1.6, volume: 1 });
      expect(log).toEqual(["engine volume 0.24 #1", "engine rate 1.6 #1"]);
    });

    it("chuffs as the steam engine when it is one, and one engine stops before another starts", async () => {
      const { audio, log } = await ready();
      audio.setEngine({ id: "engine-steam", rate: 1.2, volume: 0.5 });
      expect(log).toEqual(["engine-steam play loop", "engine-steam volume 0.12 #1", "engine-steam rate 1.2 #1"]);
      log.length = 0;
      audio.setEngine({ rate: 1, volume: 0.5 });
      expect(log).toEqual(["engine-steam stop", "engine play loop", "engine volume 0.12 #1", "engine rate 1 #1"]);
      log.length = 0;
      audio.setEngine(null);
      expect(log).toEqual(["engine stop"]);
    });

    it("stops when Milo hops out, and hums afresh when he hops in again", async () => {
      const { audio, log } = await ready();
      audio.setEngine({ rate: 0.8, volume: 0.4 });
      audio.setEngine(null);
      expect(log.at(-1)).toBe("engine stop");
      log.length = 0;
      audio.setEngine(null);
      expect(log).toEqual([]);
      audio.setEngine({ rate: 0.8, volume: 0.4 });
      expect(log).toEqual(["engine play loop", "engine volume 0.096 #2", "engine rate 0.8 #2"]);
    });

    it("follows the sound volume, stops while sounds are switched off, and hums again when they are back on", async () => {
      const { audio, log } = await ready();
      audio.setEngine({ rate: 1, volume: 1 });
      log.length = 0;
      audio.applySettings({ music: 0.5, sound: 0.4, musicOn: true, soundOn: true });
      expect(log).toEqual(["engine volume 0.12 #1", "engine rate 1 #1"]);
      log.length = 0;
      audio.applySettings({ music: 0.5, sound: 0.4, musicOn: true, soundOn: false });
      expect(log).toEqual(["engine stop"]);
      log.length = 0;
      audio.setEngine({ rate: 1.4, volume: 1 });
      expect(log).toEqual([]);
      audio.applySettings({ music: 0.5, sound: 0.4, musicOn: true, soundOn: true });
      expect(log).toEqual(["engine play loop", "engine volume 0.12 #2", "engine rate 1.4 #2"]);
    });

    it("starts when its sound arrives after Milo has hopped in", async () => {
      const { browser, log, arrive } = fakeBrowser();
      const audio = new AudioManager(browser);
      audio.load();
      audio.setEngine({ rate: 1, volume: 1 });
      expect(log).toEqual([]);
      await arrive("engine");
      expect(log).toEqual(["engine play loop", "engine volume 0.24 #1", "engine rate 1 #1"]);
    });

    it("is never played as a one-off effect, nor as a world's tune", () => {
      expect(SFX_IDS).not.toContain("engine");
      expect(SFX_IDS).not.toContain("engine-steam");
      expect(SOUND_NAMES).toContain("engine-steam");
      expect(SOUND_NAMES).toContain("engine");
    });
  });

  it("hushes everything while the player looks away", async () => {
    const { audio, log } = await ready();
    audio.setSuspended(true);
    audio.setSuspended(false);
    expect(log).toEqual(["hush", "unhush"]);
  });
});
