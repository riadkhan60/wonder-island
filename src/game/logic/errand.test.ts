/** Milo walks by himself to what a child has touched. */
import { describe, expect, it } from "vitest";
import { ERRAND, errandStep, setOut, type Errand } from "./errand";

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
