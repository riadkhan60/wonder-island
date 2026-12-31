import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PLAYER } from "@/game/config/player";
import { decibels, loud, loudest, samplesOf } from "@/test/soundMeasure";
import { AGAIN_MS, AudioManager, SAME_AGAIN_MS, SFX_IDS, SOUND_NAMES, type AudioBrowser, type MusicId, type Player, type SfxId } from "./audio";
import { soundFile, soundUrl } from "./soundFiles";

const round = (value: number) => Math.round(value * 1000) / 1000;

/** A player that only writes down what it is asked to do. What it holds is unpacked already, unless a test says when. */
function fakePlayer(log: string[], name: string, levels = new Map<string, number>(), packed?: Map<string, () => void>): Player {
  let plays = 0;
  const loaded: (() => void)[] = [];
  packed?.set(name, () => {
    packed.delete(name);
    for (const then of loaded.splice(0)) then();
  });
  function volume(): number;
  function volume(volume: number, id?: number): void;
  function volume(volume?: number, id?: number): number | void {
    if (volume === undefined) return levels.get(name)!;
    if (id === undefined) levels.set(name, volume);
    log.push(id === undefined ? `${name} volume ${round(volume)}` : `${name} volume ${round(volume)} #${id}`);
  }
  return {
    state: () => (packed?.has(name) ? "loading" : "loaded"),
    once: (_, then) => loaded.push(then),
    volume,
    play(sprite) {
      log.push(sprite ? `${name} play ${sprite}` : `${name} play`);
      return ++plays;
    },
    stop() {
      log.push(`${name} stop`);
    },
    rate(rate, id) {
      log.push(`${name} rate ${rate} #${id}`);
    },
    fade(from, to, ms) {
      levels.set(name, to);
      log.push(`${name} fade ${round(from)} to ${round(to)} in ${ms}`);
    },
    unload() {
      log.push(`${name} unload`);
    },
  };
}

/** A sound's data in these tests is just "data:" and its name. */
const dataOf = (name: string) => `data:${name}`;

/** Stands in for the browser: files arrive when a test says so, and players only keep a log. With `slow` they are unpacked when it says so, too. */
function fakeBrowser({ engine = true, slow = false }: { engine?: boolean; slow?: boolean } = {}) {
  const log: string[] = [];
  /** How loud each player is just now. */
  const levels = new Map<string, number>();
  const packed = new Map<string, () => void>();
  const reads: string[] = [];
  const made: string[] = [];
  const waiting = new Map<string, (data: string | null) => void>();
  /** Files that are not on their way yet: what they will turn out to be. */
  const later = new Map<string, string | null>();
  const browser: AudioBrowser = {
    read(url) {
      reads.push(url);
      const known = later.get(url);
      later.delete(url);
      return known === undefined ? new Promise((resolve) => waiting.set(url, resolve)) : Promise.resolve(known);
    },
    createPlayer(data) {
      made.push(data);
      return engine ? fakePlayer(log, data.slice("data:".length), levels, slow ? packed : undefined) : null;
    },
    mute(muted) {
      log.push(muted ? "hush" : "unhush");
    },
  };
  /** Lets the game see what has just arrived. */
  const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
  /** A file has come, or has turned out not to; or it will as soon as it is asked for. */
  const answer = (name: string, data: string | null) => {
    const url = soundUrl(name);
    const asked = waiting.get(url);
    if (asked) {
      waiting.delete(url);
      asked(data);
    } else later.set(url, data);
  };
  return {
    browser,
    log,
    levels,
    reads,
    waiting,
    made,
    unpack: (name: string) => packed.get(name)!(),
    async arrive(...names: string[]) {
      for (const name of names) answer(name, dataOf(name));
      await settle();
    },
    async fail(...names: string[]) {
      for (const name of names) answer(name, null);
      await settle();
    },
  };
}

const everySoundInside = Object.fromEntries(SOUND_NAMES.map((name) => [name, dataOf(name)]));

/** The worlds' tunes, and all the rest: the effects and the engines. */
const TUNES = SOUND_NAMES.filter((name) => name.startsWith("music")) as MusicId[];
const SHORT_SOUNDS = SOUND_NAMES.filter((name) => !name.startsWith("music"));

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
      expect(existsSync(join(process.cwd(), "public", soundFile(name))), name).toBe(true);
    }
  });

  it("keep each tune's loop, each engine's and each place's, in the middle of its file: as much after it as before it", () => {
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
    audio.startMusic();
    for (const tune of TUNES) audio.setMusic(tune);
    const looping = SOUND_NAMES.filter((name) => /^(music|engine|place)/.test(name));
    expect([...loops.keys()].sort()).toEqual([...looping].sort());
    for (const [name, [leadIn, length]] of loops) {
      const after = playingTime(join(process.cwd(), "public", soundFile(name))) - leadIn - length;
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
    expect([...made].sort()).toEqual(SHORT_SOUNDS.map(dataOf).sort());
    // Of the tunes, only the one of the world Milo is in, once the music starts.
    made.length = 0;
    audio.startMusic();
    expect(made).toEqual([dataOf("music")]);
    expect(reads).toEqual([]);
  });

  it("become players only once, however often the page is touched", () => {
    const { browser, made } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.embed(everySoundInside);
    audio.load();
    audio.startMusic();
    audio.load();
    audio.startMusic();
    expect(made).toHaveLength(SHORT_SOUNDS.length + 1);
  });
});

describe("sounds that are read from files", () => {
  it("are each read once, from next to the page, and of the tunes only the one of the world Milo is in", async () => {
    const { browser, reads, arrive } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.setMusic("music-snow");
    audio.prepare();
    audio.prepare();
    audio.load();
    audio.startMusic();
    await arrive(...SOUND_NAMES);
    expect([...reads].sort()).toEqual([...SHORT_SOUNDS, "music-snow"].map(soundUrl).sort());
  });

  it("become players at the first touch if they have arrived by then", async () => {
    const { browser, made, arrive } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.prepare();
    await arrive("tap", "jump");
    expect(made).toEqual([]);
    audio.load();
    expect([...made].sort()).toEqual([dataOf("jump"), dataOf("tap")]);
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

  it("are read at the first touch if nothing asked for them earlier", async () => {
    const { browser, reads, arrive } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.load();
    await arrive(...SOUND_NAMES);
    expect(reads).toHaveLength(SHORT_SOUNDS.length + 1);
  });

  // On a slow line all of them take some fifteen seconds, and what is asked for all at once arrives all at once, at the end.
  describe("come some at a time, those first that will be heard first", () => {
    const nameOf = (url: string) => SOUND_NAMES.find((name) => soundUrl(name) === url)!;

    /** Lets every file arrive, one after another as they were asked for. Gives their names in that order, and how many were on their way at most. */
    async function oneByOne({ waiting, reads, arrive }: ReturnType<typeof fakeBrowser>, until = Infinity) {
      let most = 0;
      for (let n = 0; n < until && waiting.size > 0; n++) {
        most = Math.max(most, waiting.size);
        await arrive(nameOf([...waiting.keys()][0]));
      }
      return { order: reads.map(nameOf), most };
    }

    // A slow phone that is busy building the island gets round to asking for more only now and then: the line would stand still between.
    it("the tune before any other, and some dozens together, though never all of them", async () => {
      const web = fakeBrowser();
      new AudioManager(web.browser).prepare();
      const { order, most } = await oneByOne(web);
      expect(order[0]).toBe("music");
      expect(most).toBeGreaterThan(40);
      expect(most).toBeLessThanOrEqual(48);
      expect([...order].sort()).toEqual([...SHORT_SOUNDS, "music"].sort());
    });

    // It is as big as some thirty of the others: if new ones shared the line with it all the time, it would be the last to be here.
    it("two dozen others with the tune, and then no more than two at a time until it is here", async () => {
      const web = fakeBrowser();
      new AudioManager(web.browser).prepare();
      const others = () => [...web.waiting.keys()].filter((url) => url !== soundUrl("music"));
      expect(others()).toHaveLength(24);
      while (others().length > 2) await web.arrive(nameOf(others()[0]));
      expect(web.reads).toHaveLength(1 + 24);
      for (let i = 0; i < 5; i++) {
        await web.arrive(nameOf(others()[0]));
        expect(others()).toHaveLength(2);
      }
      await web.arrive("music");
      expect(others().length).toBeGreaterThan(40);
    });

    it("and many at once where the music is switched off", () => {
      const web = fakeBrowser();
      const audio = new AudioManager(web.browser);
      audio.applySettings({ music: 0.5, sound: 0.8, musicOn: false, soundOn: true });
      audio.prepare();
      expect(web.reads).not.toContain(soundUrl("music"));
      expect(web.reads.length).toBeGreaterThan(40);
      expect(web.reads.length).toBeLessThanOrEqual(48);
    });

    // They come over the same line as what is left of the game's code, and nobody can play without that.
    it("behind the game's code, but for the tune and what somebody would be hearing now", () => {
      const asked: string[] = [];
      vi.stubGlobal("fetch", (url: string, how?: RequestInit) => {
        asked.push(`${nameOf(url)} ${how?.priority ?? "auto"}`);
        return new Promise(() => {});
      });
      try {
        const audio = new AudioManager();
        audio.prepare();
        expect(asked[0]).toBe("music auto");
        expect(asked.slice(1)).toHaveLength(24);
        for (const one of asked.slice(1)) expect(one).toMatch(/ low$/);
        audio.play("trundle");
        expect(asked.slice(25)).toEqual(["trundle auto"]);
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it("then what is heard on every island, beginning with the tap on a button, and then the island's own", async () => {
      const web = fakeBrowser();
      const audio = new AudioManager(web.browser);
      audio.setNearby(["burr", "mrrow", "windup"]);
      audio.prepare();
      const { order } = await oneByOne(web);
      expect(order[1]).toBe("tap");
      const own = order.indexOf("burr");
      expect(order.slice(own, own + 3)).toEqual(["burr", "mrrow", "windup"]);
      for (const id of ["jump", "land", "star", "step", "sand", "crunch", "rustle", "splash", "pick", "correct", "tryagain", "win", "peep", "bounce", "chime", "gem", "whoosh"] as const) expect(order.indexOf(id), id).toBeLessThan(own);
      expect(own).toBeLessThan(25);
    });

    it("and those of the next island if he flies on before they are all here", async () => {
      const web = fakeBrowser();
      const audio = new AudioManager(web.browser);
      audio.setNearby(["quack", "hoot"]);
      audio.prepare();
      await oneByOne(web, 40);
      const asked = web.reads.length;
      audio.setMusic("music-castle");
      audio.setNearby(["burble", "aroom"]);
      const { order } = await oneByOne(web);
      expect(order.slice(asked, asked + 3)).toEqual(["music-castle", "burble", "aroom"]);
      expect(new Set(order).size).toBe(order.length);
      expect(order).toHaveLength(SHORT_SOUNDS.length + 2);
    });
  });
});

describe("the tunes, which take the most room", () => {
  /** The game under way in the first world, every sound it asked for at the start there. */
  async function begun() {
    const fake = fakeBrowser();
    const audio = new AudioManager(fake.browser);
    audio.load();
    audio.startMusic();
    await fake.arrive(...SHORT_SOUNDS, "music");
    fake.reads.length = 0;
    fake.made.length = 0;
    fake.log.length = 0;
    return { audio, ...fake };
  }

  it("are read as Milo gets to their world, each only once", async () => {
    const { audio, reads, arrive } = await begun();
    audio.setMusic("music-snow");
    expect(reads).toEqual([soundUrl("music-snow")]);
    await arrive("music-snow");
    audio.setMusic("music");
    audio.setMusic("music-snow");
    expect(reads).toEqual([soundUrl("music-snow")]);
  });

  it("are held ready to play one at a time: the tune of the world he has left is let go, and made ready again when he comes back", async () => {
    const { audio, made, log, arrive } = await begun();
    audio.setMusic("music-snow");
    await arrive("music-snow");
    expect(log.filter((line) => line.endsWith("unload"))).toEqual(["music unload"]);
    expect(made).toEqual([dataOf("music-snow")]);
    audio.setMusic("music");
    expect(log.filter((line) => line.endsWith("unload"))).toEqual(["music unload", "music-snow unload"]);
    expect(made).toEqual([dataOf("music-snow"), dataOf("music")]);
    expect(log.at(-1)).toBe("music fade 0 to 0.275 in 1500");
  });

  it("are neither read nor made ready while the music is switched off, and are when it is switched on", async () => {
    const { browser, reads, made, log, arrive } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.applySettings({ music: 0.5, sound: 0.8, musicOn: false, soundOn: true });
    audio.load();
    audio.startMusic();
    audio.setMusic("music-beach");
    await arrive(...SHORT_SOUNDS);
    expect([...reads].sort()).toEqual(SHORT_SOUNDS.map(soundUrl).sort());
    expect(made).toHaveLength(SHORT_SOUNDS.length);
    audio.applySettings({ music: 0.5, sound: 0.8, musicOn: true, soundOn: true });
    expect(reads.slice(SHORT_SOUNDS.length)).toEqual([soundUrl("music-beach")]);
    await arrive("music-beach");
    expect(made.slice(SHORT_SOUNDS.length)).toEqual([dataOf("music-beach")]);
    expect(log.at(-1)).toBe("music-beach fade 0 to 0.275 in 1500");
  });

  it("are asked for once however often Milo flies to and fro before they are here", async () => {
    const { audio, reads } = await begun();
    audio.setMusic("music-snow");
    audio.setMusic("music");
    audio.setMusic("music-snow");
    expect(reads).toEqual([soundUrl("music-snow")]);
  });

  it("start again when he is back before the other world's tune was here", async () => {
    const { audio, log } = await begun();
    audio.setMusic("music-snow");
    audio.setMusic("music");
    expect(log).toEqual(["music unload", "music stop", "music volume 0", "music play loop", "music fade 0 to 0.275 in 1500"]);
  });

  it("wait for the game to ask for its sounds: which world Milo is in and how loud it is may be told first", () => {
    const { browser, reads } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.applySettings({ music: 0.5, sound: 0.8, musicOn: false, soundOn: true });
    audio.applySettings({ music: 0.5, sound: 0.8, musicOn: true, soundOn: true });
    audio.setMusic("music-castle");
    expect(reads).toEqual([]);
    audio.prepare();
    expect(reads.filter((url) => url.includes("music"))).toEqual([soundUrl("music-castle")]);
  });

  it("start at the first touch, if they were wanted before it", async () => {
    const { browser, log, arrive } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.prepare();
    await arrive(...SHORT_SOUNDS, "music");
    audio.startMusic();
    expect(log).toEqual([]);
    audio.load();
    expect(log.at(-1)).toBe("music fade 0 to 0.275 in 1500");
  });

  it("are left alone if they arrive after Milo has flown on", async () => {
    const { audio, made, log, arrive } = await begun();
    audio.setMusic("music-snow");
    audio.setMusic("music-beach");
    await arrive("music-snow");
    expect(made).toEqual([]);
    expect(log).toEqual(["music unload"]);
    await arrive("music-beach");
    expect(made).toEqual([dataOf("music-beach")]);
  });

  it("are asked for again on the next visit if they could not be read", async () => {
    const { audio, reads, log, arrive, fail } = await begun();
    audio.setMusic("music-snow");
    await fail("music-snow");
    // Turning the music up is not a visit.
    audio.applySettings({ music: 0.8, sound: 0.8, musicOn: true, soundOn: true });
    expect(reads).toHaveLength(1);
    expect(audio.available).toBe(true);
    audio.setMusic("music");
    audio.setMusic("music-snow");
    expect(reads).toHaveLength(2);
    log.length = 0;
    await arrive("music-snow");
    expect(log.at(-1)).toBe("music-snow fade 0 to 0.44 in 1500");
  });

  describe("that could not be read, with the network gone for a moment", () => {
    /** Lets the game see what has just come, or has turned out not to. */
    const seen = async (what: Promise<void>) => {
      await vi.advanceTimersByTimeAsync(0);
      await what;
    };

    afterEach(() => {
      vi.useRealTimers();
    });

    it("are asked for again every little while for as long as Milo is in their world, and start when they are here", async () => {
      const { audio, reads, log, arrive, fail } = await begun();
      vi.useFakeTimers();
      audio.setMusic("music-snow");
      for (let times = 1; times <= 3; times++) {
        await seen(fail("music-snow"));
        await vi.advanceTimersByTimeAsync(AGAIN_MS - 1);
        expect(reads).toHaveLength(times);
        await vi.advanceTimersByTimeAsync(1);
        expect(reads).toHaveLength(times + 1);
      }
      log.length = 0;
      await seen(arrive("music-snow"));
      expect(log.at(-1)).toBe("music-snow fade 0 to 0.275 in 1500");
      await vi.advanceTimersByTimeAsync(10 * AGAIN_MS);
      expect(reads).toHaveLength(4);
    });

    it("are left alone once Milo has flown on", async () => {
      const { audio, reads, arrive, fail } = await begun();
      vi.useFakeTimers();
      audio.setMusic("music-snow");
      await seen(fail("music-snow"));
      audio.setMusic("music-beach");
      await seen(arrive("music-beach"));
      await vi.advanceTimersByTimeAsync(10 * AGAIN_MS);
      expect(reads).toEqual([soundUrl("music-snow"), soundUrl("music-beach")]);
    });

    it("are waited for once at a time, however often Milo flies to and fro", async () => {
      const { audio, reads, fail } = await begun();
      vi.useFakeTimers();
      audio.setMusic("music-snow");
      await seen(fail("music-snow"));
      await vi.advanceTimersByTimeAsync(AGAIN_MS / 3);
      audio.setMusic("music");
      audio.setMusic("music-snow");
      await seen(fail("music-snow"));
      expect(reads).toHaveLength(2);
      await vi.advanceTimersByTimeAsync(AGAIN_MS - 1);
      expect(reads).toHaveLength(2);
      await vi.advanceTimersByTimeAsync(1);
      expect(reads).toHaveLength(3);
    });

    it("are not asked for while the music is switched off, and at once when it is switched on", async () => {
      const { audio, reads, fail } = await begun();
      vi.useFakeTimers();
      audio.setMusic("music-snow");
      await seen(fail("music-snow"));
      audio.applySettings({ music: 0.5, sound: 0.8, musicOn: false, soundOn: true });
      await vi.advanceTimersByTimeAsync(10 * AGAIN_MS);
      expect(reads).toHaveLength(1);
      audio.applySettings({ music: 0.5, sound: 0.8, musicOn: true, soundOn: true });
      expect(reads).toHaveLength(2);
      await seen(fail("music-snow"));
      await vi.advanceTimersByTimeAsync(AGAIN_MS);
      expect(reads).toHaveLength(3);
    });

    it("are not asked for again where no sound can be read at all", async () => {
      const { browser, reads, fail } = fakeBrowser();
      const audio = new AudioManager(browser);
      audio.load();
      audio.startMusic();
      vi.useFakeTimers();
      // The tune is the first to turn out not to come, with everything else still on its way.
      await seen(fail("music"));
      await seen(fail(...SHORT_SOUNDS));
      expect(audio.available).toBe(false);
      const asked = reads.length;
      await vi.advanceTimersByTimeAsync(10 * AGAIN_MS);
      expect(reads).toHaveLength(asked);
    });
  });
});

describe("an effect that could not be read, with the network gone for a moment", () => {
  /** All sounds are here but these, which have just turned out not to come. */
  async function without(...lost: (typeof SOUND_NAMES)[number][]) {
    const time = { now: 0 };
    const fake = fakeBrowser();
    const audio = new AudioManager(fake.browser, () => time.now);
    audio.load();
    await fake.fail(...lost);
    await fake.arrive(...SHORT_SOUNDS.filter((name) => !lost.includes(name)), "music");
    fake.reads.length = fake.log.length = 0;
    return { ...fake, audio, time };
  }

  it("is asked for again when it is wanted a while later, and heard from then on", async () => {
    const { audio, time, reads, log, arrive } = await without("jump", "star");
    time.now = AGAIN_MS;
    audio.play("jump");
    expect(reads).toEqual([soundUrl("jump")]);
    await arrive("jump");
    // It is better left out than heard late.
    expect(log).toEqual([]);
    audio.play("jump");
    expect(log[0]).toBe("jump play");
    expect(reads).toHaveLength(1);
  });

  it("is not asked for at every step while the network is gone", async () => {
    const { audio, time, reads, fail } = await without("step");
    for (let times = 1; times <= 3; times++) {
      time.now += AGAIN_MS - 1;
      audio.play("step");
      expect(reads).toHaveLength(times - 1);
      time.now += 1;
      audio.play("step");
      audio.play("step");
      expect(reads).toHaveLength(times);
      await fail("step");
    }
  });

  it("is asked for again too if it is the hum of an engine, or what is heard of a place", async () => {
    const { audio, time, reads, log, arrive } = await without("engine", "place-water");
    time.now = AGAIN_MS;
    audio.setEngine({ rate: 1, volume: 1 });
    audio.setPlace({ id: "place-water", rate: 1, volume: 1 });
    expect(reads).toEqual([soundUrl("engine"), soundUrl("place-water")]);
    await arrive("engine", "place-water");
    expect(log).toContain("engine play loop");
    expect(log).toContain("place-water play loop");
  });

  it("is left alone where no sound can be read at all", async () => {
    let now = 0;
    const { browser, reads, fail } = fakeBrowser();
    const audio = new AudioManager(browser, () => now);
    audio.load();
    await fail(...SHORT_SOUNDS, "music");
    const asked = reads.length;
    now = 10 * AGAIN_MS;
    audio.play("jump");
    expect(reads).toHaveLength(asked);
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

  it("does not give up at the first file that is missing, while others are still on their way", async () => {
    const { browser, arrive, fail } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.prepare();
    await fail("star");
    expect(audio.available).toBe(true);
    await arrive("gem");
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
    // Nor does another world's tune raise hopes while it is asked for.
    audio.setMusic("music-snow");
    expect(audio.available).toBe(false);
    await fail("music-snow");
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

  it("plays none of the airfield's sounds louder than that either, and what comes again and again softer than what comes once", async () => {
    const { audio, log } = await ready();
    const loud = (name: SfxId): number => {
      log.length = 0;
      audio.play(name);
      const line = log.find((entry) => entry.includes(" volume "));
      expect(line, name).toBeDefined();
      return Number(line!.split(" ")[2]);
    };
    const once: SfxId[] = ["chirrup", "ahonk", "ara", "clatter", "skippity", "hrumm", "snorfle", "pinwheel", "propUp", "propDown", "chute", "skylark"];
    for (const name of once) expect(loud(name), name).toBeLessThanOrEqual(0.6);
    // A loop, a ring, a puff or a call by radio may come every other second.
    for (const name of ["takeoff", "touchdown", "looping", "gust", "skyring", "skypuff", "pomp", "camera", "radio"] as SfxId[]) expect(loud(name), name).toBeLessThanOrEqual(0.53);
  });

  it("plays none of the last chapter's sounds louder than that either: a snore, a hop, everybody's feet and a light in the sky come again and again", async () => {
    const { audio, log } = await ready();
    const loud = (name: SfxId): number => {
      log.length = 0;
      audio.play(name);
      const line = log.find((entry) => entry.includes(" volume "));
      expect(line, name).toBeDefined();
      return Number(line!.split(" ")[2]);
    };
    for (const name of ["cloudyawn", "cloudup", "hooray", "theend"] as SfxId[]) expect(loud(name), name).toBeLessThanOrEqual(0.6);
    for (const name of ["snoreIn", "snoreOut", "cloudhop", "manyfeet", "softlight"] as SfxId[]) expect(loud(name), name).toBeLessThanOrEqual(0.5);
    // In the field he may call again and again, and its flowers ring all the while they run.
    for (const name of ["followcall", "aww"] as SfxId[]) expect(loud(name), name).toBeLessThanOrEqual(0.5);
    expect(loud("bluebell")).toBeLessThanOrEqual(0.4);
  });

  it("plays an effect softer and at another speed when asked", async () => {
    const { audio, log } = await ready();
    audio.play("step", { volume: 0.75, rate: 1.1 });
    expect(log).toEqual(["step play", "step volume 0.27 #1", "step rate 1.1 #1"]);
  });

  it("leaves out an effect whose sound has not arrived, and asks for it there and then, once", async () => {
    const { browser, reads, log, arrive } = fakeBrowser();
    const audio = new AudioManager(browser);
    audio.load();
    const asked = reads.length;
    expect(reads).not.toContain(soundUrl("trundle"));
    audio.play("trundle");
    expect(reads.slice(asked)).toEqual([soundUrl("trundle")]);
    audio.play("trundle");
    audio.play("star");
    expect(reads).toHaveLength(asked + 1);
    await arrive("trundle", "star");
    expect(log).toEqual([]);
    audio.play("star");
    expect(log).toEqual(["star play", "star volume 0.72 #1"]);
    await arrive(...SOUND_NAMES);
    expect(reads.filter((url) => url === soundUrl("trundle"))).toHaveLength(1);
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

  it("plays the music softer while a story is read, and as loud as before after it", async () => {
    const { audio, log } = await ready();
    audio.startMusic();
    log.length = 0;
    audio.setQuiet(true);
    audio.setQuiet(true);
    expect(log).toEqual(["music fade 0.275 to 0.11 in 600"]);
    // Whoever turns the music up or down meanwhile hears it at once.
    audio.applySettings({ music: 1, sound: 0.8, musicOn: true, soundOn: true });
    expect(log.slice(1)).toEqual(["music volume 0.22"]);
    audio.setQuiet(false);
    expect(log.slice(2)).toEqual(["music fade 0.22 to 0.55 in 600"]);
  });

  it("lets the tune step back a little while a line is said, soon, and come back slowly", async () => {
    const { audio, log } = await ready();
    audio.startMusic();
    log.length = 0;
    audio.setSaid(true);
    audio.setSaid(true);
    expect(log).toEqual(["music fade 0.275 to 0.193 in 200"]);
    audio.setSaid(false);
    expect(log.slice(1)).toEqual(["music fade 0.193 to 0.275 in 600"]);
  });

  it("does not move the tune for a line that is part of a story: it is softer than that already", async () => {
    const { audio, log } = await ready();
    audio.startMusic();
    audio.setQuiet(true);
    log.length = 0;
    audio.setSaid(true);
    audio.setSaid(false);
    expect(log).toEqual([]);
    audio.setSaid(true);
    audio.setQuiet(false);
    expect(log).toEqual(["music fade 0.11 to 0.193 in 600"]);
  });

  it("gets louder again from where it is, when the book is closed before it is soft", async () => {
    const { audio, log, levels } = await ready();
    audio.startMusic();
    audio.setQuiet(true);
    levels.set("music", 0.2);
    audio.setQuiet(false);
    expect(log[log.length - 1]).toBe("music fade 0.2 to 0.275 in 600");
  });

  it("waits for its tune to be unpacked, and begins it once, as softly as it has to be by then: the storybook may be what is touched first", () => {
    const { browser, log, unpack } = fakeBrowser({ slow: true });
    const audio = new AudioManager(browser);
    audio.embed(everySoundInside);
    audio.load();
    audio.startMusic();
    audio.setQuiet(true);
    audio.applySettings({ music: 1, sound: 0.8, musicOn: true, soundOn: true });
    expect(log).toEqual([]);
    unpack("music");
    expect(log).toEqual(["music stop", "music volume 0", "music play loop", "music fade 0 to 0.22 in 1500"]);
  });

  it("begins softly where a story is being read already, and stays off where it is switched off", async () => {
    const { audio, log } = await ready();
    audio.setQuiet(true);
    expect(log).toEqual([]);
    audio.startMusic();
    expect(log[log.length - 1]).toBe("music fade 0 to 0.11 in 1500");
    audio.applySettings({ music: 0.5, sound: 0.8, musicOn: false, soundOn: true });
    log.length = 0;
    audio.setQuiet(false);
    expect(log).toEqual([]);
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
      "music unload",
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
    expect(log.at(-1)).toBe("music unload");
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

    it("runs as everybody's feet in the field, on a longer loop than an engine's, in which no foot is known again", async () => {
      const loops: Record<string, [number, number, boolean]> = {};
      const audio = new AudioManager({
        read: () => Promise.resolve(null),
        createPlayer(data, options) {
          if (options?.sprite?.loop) loops[data.slice("data:".length)] = options.sprite.loop;
          return fakePlayer([], data);
        },
        mute: () => undefined,
      });
      audio.embed(everySoundInside);
      audio.load();
      expect(loops["engine-feet"][1]).toBeGreaterThanOrEqual(3000);
      // Whole frames of an MP3, of 1,152 sounds each, so that it joins up.
      const frames = (loops["engine-feet"][1] / 1000) * (44100 / 1152);
      expect(Math.abs(frames - Math.round(frames))).toBeLessThan(1e-6);
      for (const id of ["engine", "engine-steam", "engine-hover", "engine-ball", "engine-plane"]) expect(loops[id], id).toEqual([250, 1280, true]);
      const { audio: heard, log } = await ready();
      heard.setEngine({ id: "engine-feet", rate: 1, volume: 0.5 });
      expect(log).toEqual(["engine-feet play loop", "engine-feet volume 0.12 #1", "engine-feet rate 1 #1"]);
      expect(SFX_IDS).not.toContain("engine-feet");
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

    it("starts when its sound arrives after Milo has hopped in, and that is asked for there and then", async () => {
      const { browser, reads, log, arrive } = fakeBrowser();
      const audio = new AudioManager(browser);
      audio.load();
      expect(reads).not.toContain(soundUrl("engine"));
      audio.setEngine({ rate: 1, volume: 1 });
      expect(log).toEqual([]);
      expect(reads.at(-1)).toBe(soundUrl("engine"));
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

  describe("the places that sound", () => {
    // 0.26 for a place's part in the mix, times the sound volume of 0.8, times how near he is.
    it("swell from silence on their loop, and get louder, softer and deeper from where they are", async () => {
      const { audio, log } = await ready();
      audio.setPlace({ id: "place-water", rate: 0.8, volume: 0.5 });
      expect(log).toEqual(["place-water volume 0", "place-water play loop", "place-water rate 0.8 #1", "place-water fade 0 to 0.104 in 700"]);
      log.length = 0;
      audio.setPlace({ id: "place-water", rate: 0.8, volume: 1 });
      expect(log).toEqual(["place-water fade 0.104 to 0.208 in 700"]);
      log.length = 0;
      audio.setPlace({ id: "place-water", rate: 0.8, volume: 1 });
      expect(log).toEqual([]);
      audio.setPlace({ id: "place-water", rate: 0.9, volume: 1 });
      expect(log).toEqual(["place-water rate 0.9 #1"]);
    });

    it("fade away and only then stop, and are found again where they are if he comes back before that", async () => {
      vi.useFakeTimers();
      try {
        const { browser, log } = fakeBrowser();
        const audio = new AudioManager(browser);
        audio.embed(everySoundInside);
        audio.load();
        audio.setPlace({ id: "place-water", rate: 1, volume: 1 });
        log.length = 0;
        audio.setPlace(null);
        audio.setPlace(null);
        expect(log).toEqual(["place-water fade 0.208 to 0 in 700"]);
        vi.advanceTimersByTime(300);
        audio.setPlace({ id: "place-water", rate: 1, volume: 1 });
        vi.advanceTimersByTime(5000);
        expect(log).toEqual(["place-water fade 0.208 to 0 in 700", "place-water fade 0 to 0.208 in 700"]);
        log.length = 0;
        audio.setPlace(null);
        vi.advanceTimersByTime(699);
        expect(log).toEqual(["place-water fade 0.208 to 0 in 700"]);
        vi.advanceTimersByTime(1);
        expect(log.at(-1)).toBe("place-water stop");
        audio.setPlace({ id: "place-water", rate: 1, volume: 1 });
        expect(log.slice(2)).toEqual(["place-water volume 0", "place-water play loop", "place-water fade 0 to 0.208 in 700"]);
      } finally {
        vi.useRealTimers();
      }
    });

    it("go over into one another: one fades as the other swells", async () => {
      const { audio, log } = await ready();
      audio.setPlace({ id: "place-water", rate: 1, volume: 0.5 });
      log.length = 0;
      audio.setPlace({ id: "place-shore", rate: 1, volume: 0.5 });
      expect(log).toEqual(["place-water fade 0.104 to 0 in 700", "place-shore volume 0", "place-shore play loop", "place-shore fade 0 to 0.104 in 700"]);
    });

    it("follow the sound volume, fade away where sounds are switched off, and swell again when they are back on", async () => {
      const { audio, log } = await ready();
      audio.setPlace({ id: "place-shore", rate: 1, volume: 1 });
      log.length = 0;
      audio.applySettings({ music: 0.5, sound: 0.4, musicOn: true, soundOn: true });
      expect(log).toEqual(["place-shore fade 0.208 to 0.104 in 700"]);
      log.length = 0;
      audio.applySettings({ music: 0.5, sound: 0.4, musicOn: true, soundOn: false });
      expect(log).toEqual(["place-shore fade 0.104 to 0 in 700"]);
      log.length = 0;
      audio.applySettings({ music: 0.5, sound: 0.4, musicOn: true, soundOn: true });
      expect(log).toEqual(["place-shore fade 0 to 0.104 in 700"]);
    });

    it("begin once their sound is here and unpacked, if he stands there still", async () => {
      const { browser, reads, log, arrive, unpack } = fakeBrowser({ slow: true });
      const audio = new AudioManager(browser);
      audio.load();
      expect(reads).not.toContain(soundUrl("place-water"));
      audio.setPlace({ id: "place-water", rate: 1, volume: 1 });
      expect(reads.at(-1)).toBe(soundUrl("place-water"));
      await arrive("place-water");
      expect(log).toEqual([]);
      unpack("place-water");
      expect(log).toEqual(["place-water volume 0", "place-water play loop", "place-water fade 0 to 0.208 in 700"]);
    });

    it("are never louder than the tune, and are heard beside the engine and not in its place", async () => {
      const { audio, log } = await ready();
      audio.setEngine({ rate: 1, volume: 1 });
      log.length = 0;
      audio.setPlace({ id: "place-shore", rate: 1, volume: 1 });
      expect(log.some((line) => line.startsWith("engine"))).toBe(false);
      expect(SFX_IDS).not.toContain("place-water");
      // With both volumes as they are at first; the tunes themselves are at about 30 under full scale in the mix.
      const mix = (name: string, level: number) => loud(samplesOf(name)) + decibels(level);
      const tune = mix("music", 0.5 * 0.55);
      for (const name of ["place-water", "place-shore"]) {
        expect(mix(name, 0.26 * 0.8), name).toBeLessThan(tune - 3);
        expect(mix(name, 0.26 * 0.8), name).toBeGreaterThan(-39);
        // Something of it is left on the little speaker of a phone.
        expect(loudest(samplesOf(name), 400, true) + decibels(0.26 * 0.8), name).toBeGreaterThan(-37);
      }
    });
  });

  describe("the same effect again and again", () => {
    const played = (log: readonly string[], name: string) => log.filter((line) => line === `${name} play`).length;
    async function withClock() {
      const { browser, log } = fakeBrowser();
      const time = { now: 5000 };
      const audio = new AudioManager(browser, () => time.now);
      audio.embed(everySoundInside);
      audio.load();
      return { audio, log, time };
    }

    it("is heard three times a second at most, however often it is asked for", async () => {
      const { audio, log, time } = await withClock();
      // Two in every picture for two seconds, as when a pony leans on deep water.
      for (let frame = 0; frame < 120; frame++) {
        audio.play("splash");
        audio.play("splash");
        time.now += 1000 / 60;
      }
      expect(played(log, "splash")).toBeGreaterThanOrEqual(5);
      expect(played(log, "splash")).toBeLessThanOrEqual(6);
    });

    it("does not keep another one waiting, and comes at once after a pause", async () => {
      const { audio, log, time } = await withClock();
      audio.play("splash");
      audio.play("bonk");
      expect([played(log, "splash"), played(log, "bonk")]).toEqual([1, 1]);
      time.now += SAME_AGAIN_MS;
      audio.play("splash");
      expect(played(log, "splash")).toBe(2);
    });

    it("is heard every time where each one counts: the notes of a run, a count, a finger's tap, and feet", async () => {
      const { audio, log, time } = await withClock();
      for (const id of ["chime", "bluebell", "cloudhop", "tock", "drum", "tap", "pick", "step", "hoof", "paddle", "skittle", "coin"] as const) {
        for (let i = 0; i < 6; i++) {
          audio.play(id);
          time.now += 100;
        }
        expect(played(log, id), id).toBe(6);
      }
    });

    it("is heard every time where it keeps a time of its own, like feet in shallow water", async () => {
      const { audio, log, time } = await withClock();
      for (let i = 0; i < 6; i++) {
        audio.play("splash", { each: true });
        time.now += 250;
      }
      expect(played(log, "splash")).toBe(6);
      // And it takes nobody else's turn.
      audio.play("splash");
      expect(played(log, "splash")).toBe(7);
    });

    it("lets Milo paddle: his strokes come a little faster than three a second", async () => {
      const { audio, log, time } = await withClock();
      for (let i = 0; i < 9; i++) {
        audio.play("paddle");
        time.now += PLAYER.paddleInterval * 1000;
      }
      expect(played(log, "paddle")).toBe(9);
    });

    it("does not lose its turn to one that could not be heard", async () => {
      const { audio, log } = await withClock();
      audio.applySettings({ music: 0.5, sound: 0.8, musicOn: true, soundOn: false });
      audio.play("splash");
      audio.applySettings({ music: 0.5, sound: 0.8, musicOn: true, soundOn: true });
      audio.play("splash");
      expect(played(log, "splash")).toBe(1);
    });
  });

  it("hushes everything while the player looks away", async () => {
    const { audio, log } = await ready();
    audio.setSuspended(true);
    audio.setSuspended(false);
    expect(log).toEqual(["hush", "unhush"]);
  });
});
