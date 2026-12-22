import { describe, expect, it } from "vitest";
import { frameStage, stageReach, type StageFrame, type StageFrameInput } from "./stageShot";

const DEG = Math.PI / 180;

const LANDSCAPE: StageFrameInput = {
  pitch: 0.9,
  fov: 50 * DEG,
  aspect: 16 / 9,
  width: 6,
  backZ: -3.5,
  backHeight: 2.3,
  frontZ: 2.4,
  topInset: 0.18,
  bottomInset: 0.12,
  minDistance: 5,
};

const PORTRAIT: StageFrameInput = { ...LANDSCAPE, pitch: 1.05, fov: 66 * DEG, aspect: 390 / 844, topInset: 0.25 };

/** Where a point lands on screen, worked out from the camera position rather than from the solver's own algebra. */
function project(frame: StageFrame, input: StageFrameInput, point: { y: number; z: number }) {
  const sin = Math.sin(input.pitch);
  const cos = Math.cos(input.pitch);
  const fromCameraY = point.y - sin * frame.distance;
  const fromCameraZ = point.z - (frame.lookZ + cos * frame.distance);
  const depth = fromCameraY * -sin + fromCameraZ * -cos;
  const up = fromCameraY * cos + fromCameraZ * -sin;
  const halfHeight = depth * Math.tan(input.fov / 2);
  return {
    /** 0 at the top of the screen, 1 at the bottom. */
    fromTop: (1 - up / halfHeight) / 2,
    /** Half the width of floor the screen shows at this depth. */
    halfWidth: halfHeight * input.aspect,
  };
}

const friendsHead = (input: StageFrameInput) => ({ y: input.backHeight, z: input.backZ });
const frontRow = (input: StageFrameInput) => ({ y: 0, z: input.frontZ });

describe("frameStage", () => {
  it("puts the friend's head just under the name plate", () => {
    const frame = frameStage(LANDSCAPE);
    expect(project(frame, LANDSCAPE, friendsHead(LANDSCAPE)).fromTop).toBeCloseTo(LANDSCAPE.topInset, 6);
  });

  it("puts the front row just above the words along the bottom", () => {
    const frame = frameStage(LANDSCAPE);
    expect(project(frame, LANDSCAPE, frontRow(LANDSCAPE)).fromTop).toBeCloseTo(1 - LANDSCAPE.bottomInset, 6);
  });

  it("shows the whole width of the mat", () => {
    for (const input of [LANDSCAPE, PORTRAIT]) {
      const frame = frameStage(input);
      expect(project(frame, input, frontRow(input)).halfWidth).toBeGreaterThanOrEqual(input.width / 2 - 1e-6);
    }
  });

  it("stands back on a tall screen until the mat fits, keeping the friend under the name plate", () => {
    const frame = frameStage(PORTRAIT);
    expect(project(frame, PORTRAIT, frontRow(PORTRAIT)).halfWidth).toBeCloseTo(PORTRAIT.width / 2, 6);
    expect(project(frame, PORTRAIT, friendsHead(PORTRAIT)).fromTop).toBeCloseTo(PORTRAIT.topInset, 6);
    // The spare room ends up at the bottom, where thumbs and the Next button are.
    expect(project(frame, PORTRAIT, frontRow(PORTRAIT)).fromTop).toBeLessThan(1 - PORTRAIT.bottomInset);
  });

  it("moves further away when the interface covers more of the screen", () => {
    const roomy = frameStage({ ...LANDSCAPE, topInset: 0.05, bottomInset: 0.05 });
    const crowded = frameStage({ ...LANDSCAPE, topInset: 0.25, bottomInset: 0.2 });
    expect(crowded.distance).toBeGreaterThan(roomy.distance);
  });

  it("never comes closer than the given distance, and still keeps the friend under the name plate", () => {
    const input = { ...LANDSCAPE, width: 1, backZ: -0.8, backHeight: 0.6, frontZ: 0.5, minDistance: 7 };
    const frame = frameStage(input);
    expect(frame.distance).toBe(7);
    expect(project(frame, input, friendsHead(input)).fromTop).toBeCloseTo(input.topInset, 6);
    expect(project(frame, input, frontRow(input)).fromTop).toBeLessThan(1 - input.bottomInset);
  });

  it("copes with an interface that claims nearly the whole screen", () => {
    const frame = frameStage({ ...LANDSCAPE, topInset: 0.7, bottomInset: 0.6 });
    expect(Number.isFinite(frame.distance)).toBe(true);
    expect(Number.isFinite(frame.lookZ)).toBe(true);
    expect(frame.distance).toBeGreaterThan(0);
  });
});

describe("stageReach", () => {
  it("is nothing for the place the camera looks at", () => {
    const frame = frameStage(LANDSCAPE);
    expect(stageReach(frame, LANDSCAPE, [{ x: 0, z: frame.lookZ }])).toBeCloseTo(0, 9);
  });

  it("says how far from the middle of the screen the furthest piece appears, in screen heights", () => {
    const frame = frameStage(LANDSCAPE);
    // The front row sits just above the words at the bottom: that far below the middle.
    expect(stageReach(frame, LANDSCAPE, [{ x: 0, z: LANDSCAPE.frontZ }])).toBeCloseTo(0.5 - LANDSCAPE.bottomInset, 6);
    // Of several places, the furthest one counts.
    const places = [
      { x: 0, z: frame.lookZ },
      { x: 0, z: LANDSCAPE.frontZ },
      { x: 0, z: 0 },
    ];
    expect(stageReach(frame, LANDSCAPE, places)).toBeCloseTo(0.5 - LANDSCAPE.bottomInset, 6);
  });

  it("counts the way to the side as well", () => {
    // On a tall screen the front edge of the mat just fits: its corners are at the edges of the screen.
    const frame = frameStage(PORTRAIT);
    const down = project(frame, PORTRAIT, frontRow(PORTRAIT)).fromTop - 0.5;
    const corner = stageReach(frame, PORTRAIT, [{ x: PORTRAIT.width / 2, z: PORTRAIT.frontZ }]);
    expect(corner).toBeCloseTo(Math.hypot(PORTRAIT.aspect / 2, down), 6);
    // Left or right makes no difference.
    expect(stageReach(frame, PORTRAIT, [{ x: -PORTRAIT.width / 2, z: PORTRAIT.frontZ }])).toBeCloseTo(corner, 9);
  });

  it("reaches further for the room a piece takes up around its middle", () => {
    const frame = frameStage(LANDSCAPE);
    const bare = stageReach(frame, LANDSCAPE, [{ x: 0, z: LANDSCAPE.frontZ }]);
    const withRoom = stageReach(frame, LANDSCAPE, [{ x: 0, z: LANDSCAPE.frontZ }], 0.75);
    // As much further as something 0.75 wide looks from that far away.
    const halfHeight = project(frame, LANDSCAPE, frontRow(LANDSCAPE)).halfWidth / LANDSCAPE.aspect;
    expect(withRoom - bare).toBeCloseTo(0.75 / (2 * halfHeight), 6);
  });

  it("is nothing with nothing on the mat", () => {
    expect(stageReach(frameStage(LANDSCAPE), LANDSCAPE, [])).toBe(0);
  });
});
