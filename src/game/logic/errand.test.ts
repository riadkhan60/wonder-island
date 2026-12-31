/** Milo walks by himself to what a child has touched. */
import { describe, expect, it } from "vitest";
import { ALL_WORLDS } from "@/game/world/worlds";
import { ERRAND, errandStep, missedBy, setOut, tellsHint, whatComes, type Errand, type Missed } from "./errand";

interface Post {
  x: number;
  z: number;
  radius: number;
}

/** Walks him as the game does, round posts that he slides along. */
function walk(errand: Errand, from: { x: number; z: number }, posts: readonly Post[] = [], seconds = 40) {
  const milo = { ...from };
  const dt = 1 / 60;
  let time = 0;
  let ran = false;
  while (errand.state === "going" && time < seconds) {
    const { x, z, run } = errandStep(errand, milo, dt);
    ran ||= run;
    const speed = (run ? 6.4 : 3.6) * dt;
    milo.x += x * speed;
    milo.z += z * speed;
    for (const post of posts) {
      const [dx, dz] = [milo.x - post.x, milo.z - post.z];
      const far = Math.hypot(dx, dz);
      const least = post.radius + 0.38;
      if (far < least) {
        milo.x = post.x + (dx / far) * least;
        milo.z = post.z + (dz / far) * least;
      }
    }
    time += dt;
  }
  return { milo, time, ran, far: Math.hypot(milo.x - errand.x, milo.z - errand.z) };
}

describe("an errand", () => {
  it("takes Milo to where he is sent, and is over there", () => {
    const errand = setOut({ kind: "friend", id: "olive", x: 6, z: 8 });
    const { far } = walk(errand, { x: 0, z: 0 });
    expect(errand.state).toBe("there");
    // He stops in front of a friend, near enough to talk, and not in their face.
    expect(far).toBeLessThan(3);
    expect(far).toBeGreaterThan(1.8);
  });

  it("goes right up to a star", () => {
    const errand = setOut({ kind: "star", id: "s", x: 6, z: 8 });
    expect(walk(errand, { x: 0, z: 0 }).far).toBeLessThan(0.7);
  });

  it("runs where it is far, and walks the last of the way", () => {
    const far = setOut({ kind: "star", id: "s", x: 0, z: 20 });
    expect(errandStep(far, { x: 0, z: 0 }, 1 / 60).run).toBe(true);
    expect(errandStep(far, { x: 0, z: 18 }, 1 / 60).run).toBe(false);
  });

  it("finds its way round a tree and round a hut that stand right in the way", () => {
    for (const radius of [0.5, 1.5, 2.6]) {
      const errand = setOut({ kind: "star", id: "s", x: 0, z: 14 });
      const { time } = walk(errand, { x: 0, z: 0 }, [{ x: 0, z: 6, radius }]);
      expect(errand.state, `${radius}`).toBe("there");
      expect(time).toBeLessThan(15);
    }
  });

  it("tries the other side where a long fence is in the way on the first", () => {
    for (const side of [1, -1]) {
      const errand = setOut({ kind: "star", id: "s", x: 0, z: 14 });
      const fence = Array.from({ length: 24 }, (_, i) => ({ x: side * (i * 0.6 - 0.6), z: 6, radius: 0.5 }));
      walk(errand, { x: 0, z: 0 }, fence);
      expect(errand.state, `${side}`).toBe("there");
    }
  });

  it("is given up quietly where there is no way, before it gets silly", () => {
    const errand = setOut({ kind: "star", id: "s", x: 0, z: 14 });
    // A star on top of something broad: he comes no nearer than its foot.
    const { time } = walk(errand, { x: 0, z: 0 }, [{ x: 0, z: 14, radius: 5 }]);
    expect(errand.state).toBe("given-up");
    expect(time).toBeLessThan(ERRAND.longest);
  });

  it("does not run about under something high up: he looks at it from both sides, and that is all", () => {
    const errand = setOut({ kind: "star", id: "s", x: 0, z: 14 });
    const { time, far } = walk(errand, { x: 0, z: 0 }, [{ x: 0, z: 14, radius: 1.6 }]);
    expect(errand.state).toBe("given-up");
    expect(far).toBeLessThan(ERRAND.under);
    expect(time).toBeLessThan(7);
  });

  it("never lasts longer than a child would wait", () => {
    const errand = setOut({ kind: "star", id: "s", x: 0, z: 500 });
    walk(errand, { x: 0, z: 0 }, [], 200);
    expect(errand.state).toBe("given-up");
  });
});

describe("what comes at the end of an errand", () => {
  const arrived = (kind: Errand["kind"], id: string, state: Errand["state"] = "there"): Errand => ({ ...setOut({ kind, id, x: 0, z: 0 }), state });
  const nobody = { nearbyNpc: null, nearBalloon: false, action: null } as const;

  it("is the talk with the friend he was sent to, and the card of the balloon", () => {
    expect(whatComes(arrived("friend", "olive"), { ...nobody, nearbyNpc: "olive", action: "talk" }, 0)).toBe("begin");
    expect(whatComes(arrived("balloon", "balloon"), { ...nobody, nearBalloon: true, action: "balloon" }, 0)).toBe("begin");
  });

  it("is waited for only as long as it is not known who is beside him", () => {
    for (const errand of [arrived("friend", "olive"), arrived("balloon", "balloon")]) {
      expect(whatComes(errand, nobody, 0), errand.kind).toBe("wait");
      expect(whatComes(errand, nobody, 60), errand.kind).toBe("over");
      expect(whatComes({ ...errand, state: "given-up" }, nobody, 0), errand.kind).toBe("over");
    }
  });

  it("is nothing with somebody else, where the button is for something else, or at a star, which notices him by itself", () => {
    expect(whatComes(arrived("friend", "olive"), { ...nobody, nearbyNpc: "dottie", action: "talk" }, 0)).toBe("over");
    expect(whatComes(arrived("balloon", "balloon"), { ...nobody, nearbyNpc: "olive", nearBalloon: true, action: "talk" }, 0)).toBe("over");
    expect(whatComes(arrived("star", "s"), { ...nobody, nearBalloon: true, action: "balloon" }, 0)).toBe("over");
  });

  it("finds him near enough to the balloon on every island", () => {
    for (const { id, balloon } of ALL_WORLDS) expect(balloon.radius, id).toBeGreaterThan(ERRAND.near.balloon + 0.4);
  });
});

describe("a star he was sent to and does not get", () => {
  const under = { x: 3, z: 14, grounded: true };
  const free = { has: false, busy: false };
  const missed = () => missedBy({ kind: "star", id: "s" }, under)!;
  /** What comes, and after how many seconds. */
  const wait = (star: Missed, at: typeof under, now: typeof free, most = 10) => {
    for (let time = 0; time < most; time += 0.1) {
      const comes = tellsHint(star, at, now, 0.1);
      if (comes !== "wait") return { comes, time };
    }
    return { comes: "wait", time: most };
  };

  it("has its hint told once he has stood under it for a moment", () => {
    const { comes, time } = wait(missed(), under, free);
    expect(comes).toBe("tell");
    expect(time).toBeGreaterThan(1);
    expect(time).toBeLessThan(3);
  });

  it("is not told about while he is in the air: he may be on his way up to it from something bouncy", () => {
    const star = missed();
    expect(wait(star, { ...under, grounded: false }, free).comes).toBe("wait");
    expect(tellsHint(star, { ...under, grounded: false }, { ...free, has: true }, 0.1)).toBe("over");
  });

  it("is let be when he has got it, when the child has gone on, or when something else has begun", () => {
    expect(wait(missed(), under, { ...free, has: true })).toEqual({ comes: "over", time: 0 });
    expect(wait(missed(), under, { ...free, busy: true })).toEqual({ comes: "over", time: 0 });
    expect(wait(missed(), { ...under, x: under.x + 2 }, free)).toEqual({ comes: "over", time: 0 });
    // A small step aside is not going on.
    expect(wait(missed(), { ...under, x: under.x + 0.5 }, free).comes).toBe("tell");
  });

  it("is never a friend, a little one or the balloon", () => {
    for (const kind of ["friend", "little", "balloon", "milo"] as const) expect(missedBy({ kind, id: "x" }, under), kind).toBeNull();
  });

  it("has a hint on every island", () => {
    for (const { id, stars } of ALL_WORLDS) for (const star of stars) expect(star.hint.length, `${id} ${star.id}`).toBeGreaterThan(10);
  });
});
