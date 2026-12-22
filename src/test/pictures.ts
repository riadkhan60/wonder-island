/**
 * Pictures of models, drawn without a screen, for tests that ask how a model
 * looks: a tiny renderer that looks at a model from far off along a
 * direction, with no perspective, lit from above and a little in front, as
 * the game's own light is. Each pixel shows the average of what is drawn
 * across it, as the eye sees anything small: a speck a tenth of a pixel
 * across tints its pixel a tenth of the way to its colour.
 */
import * as THREE from "three";
import { seen, type Colour } from "./colours";

/** Where a picture is taken from and what of the view it covers, in pixels `pixel` metres across. */
export interface Frame {
  /** Across the picture, up it, and towards the camera. */
  right: THREE.Vector3;
  up: THREE.Vector3;
  toward: THREE.Vector3;
  pixel: number;
  /** Where the picture's bottom-left corner is, across and up the view. */
  left: number;
  bottom: number;
  width: number;
  height: number;
}

/** A picture, row by row from the bottom. */
export interface Picture {
  frame: Frame;
  /** What each pixel shows: what is drawn there, with the background in the share of it left bare. */
  pixels: THREE.Color[];
  /** How much of each pixel something is drawn in, from nothing to all of it. */
  cover: Float32Array;
}

/** Looking at a model from far off along `from`, the direction from it to the camera, framed round it with a pixel to spare. */
export function frameAround(geometry: THREE.BufferGeometry, from: THREE.Vector3, pixel: number): Frame {
  const toward = from.clone().normalize();
  const right = new THREE.Vector3(0, 1, 0).cross(toward);
  if (right.lengthSq() < 1e-8) right.set(1, 0, 0);
  right.normalize();
  const up = toward.clone().cross(right).normalize();
  const positions = geometry.attributes.position;
  const corner = new THREE.Vector3();
  let [left, bottom, far, top] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.count; i++) {
    corner.fromBufferAttribute(positions, i);
    left = Math.min(left, corner.dot(right));
    far = Math.max(far, corner.dot(right));
    bottom = Math.min(bottom, corner.dot(up));
    top = Math.max(top, corner.dot(up));
  }
  left -= pixel;
  bottom -= pixel;
  return { right, up, toward, pixel, left, bottom, width: Math.ceil((far - left) / pixel) + 1, height: Math.ceil((top - bottom) / pixel) + 1 };
}

const LIGHT = new THREE.Vector3(0.3, 1, 0.5).normalize();

/**
 * A model drawn in a frame against a background: each pixel looked at in
 * `samples` by `samples` places, each place given the colour of the nearest
 * triangle there, lit by how squarely it faces the light, and the pixel the
 * average of its places.
 */
export function picture(geometry: THREE.BufferGeometry, frame: Frame, background: Colour, samples = 4): Picture {
  const { right, up, toward, pixel, left, bottom, width, height } = frame;
  const fine = pixel / samples;
  const [wide, high] = [width * samples, height * samples];
  const positions = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  const colors = geometry.attributes.color;
  const index = geometry.index;
  const count = index ? index.count : positions.count;
  const depth = new Float32Array(wide * high).fill(-Infinity);
  const seen = new Float32Array(wide * high * 3);
  // Each corner of the triangle being drawn: where it falls among the places looked at, each place on a whole
  // number, how near it is, which way it faces and its colour.
  const [x, y, z] = [new Float64Array(3), new Float64Array(3), new Float64Array(3)];
  const [facing, paint] = [new Float64Array(9), new Float64Array(9)];
  for (let first = 0; first + 2 < count; first += 3) {
    for (let k = 0; k < 3; k++) {
      const corner = index ? index.getX(first + k) : first + k;
      const [px, py, pz] = [positions.getX(corner), positions.getY(corner), positions.getZ(corner)];
      x[k] = (px * right.x + py * right.y + pz * right.z - left) / fine - 0.5;
      y[k] = (px * up.x + py * up.y + pz * up.z - bottom) / fine - 0.5;
      z[k] = px * toward.x + py * toward.y + pz * toward.z;
      for (let c = 0; c < 3; c++) {
        facing[k * 3 + c] = normals.getComponent(corner, c);
        paint[k * 3 + c] = colors.getComponent(corner, c);
      }
    }
    const area = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]);
    if (Math.abs(area) < 1e-12) continue;
    const [fromX, toX] = [Math.max(0, Math.ceil(Math.min(x[0], x[1], x[2]))), Math.min(wide - 1, Math.floor(Math.max(x[0], x[1], x[2])))];
    const [fromY, toY] = [Math.max(0, Math.ceil(Math.min(y[0], y[1], y[2]))), Math.min(high - 1, Math.floor(Math.max(y[0], y[1], y[2])))];
    for (let row = fromY; row <= toY; row++) {
      for (let column = fromX; column <= toX; column++) {
        // How much of each corner there is at this place; all three at least nothing inside the triangle.
        const a = ((x[1] - column) * (y[2] - row) - (x[2] - column) * (y[1] - row)) / area;
        const b = ((x[2] - column) * (y[0] - row) - (x[0] - column) * (y[2] - row)) / area;
        const c = 1 - a - b;
        if (a < 0 || b < 0 || c < 0) continue;
        const near = a * z[0] + b * z[1] + c * z[2];
        const at = row * wide + column;
        if (near <= depth[at]) continue;
        depth[at] = near;
        const nx = a * facing[0] + b * facing[3] + c * facing[6];
        const ny = a * facing[1] + b * facing[4] + c * facing[7];
        const nz = a * facing[2] + b * facing[5] + c * facing[8];
        const towardLight = (nx * LIGHT.x + ny * LIGHT.y + nz * LIGHT.z) / (Math.hypot(nx, ny, nz) || 1);
        const light = 0.45 + 0.55 * Math.max(0, towardLight);
        for (let channel = 0; channel < 3; channel++) {
          seen[at * 3 + channel] = (a * paint[channel] + b * paint[3 + channel] + c * paint[6 + channel]) * light;
        }
      }
    }
  }
  const bare = new THREE.Color(background);
  const pixels: THREE.Color[] = [];
  const cover = new Float32Array(width * height);
  const share = 1 / (samples * samples);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const mixed = new THREE.Color(0, 0, 0);
      for (let dy = 0; dy < samples; dy++) {
        for (let dx = 0; dx < samples; dx++) {
          const at = (row * samples + dy) * wide + column * samples + dx;
          const drawn = depth[at] > -Infinity;
          if (drawn) cover[row * width + column] += share;
          mixed.r += (drawn ? seen[at * 3] : bare.r) * share;
          mixed.g += (drawn ? seen[at * 3 + 1] : bare.g) * share;
          mixed.b += (drawn ? seen[at * 3 + 2] : bare.b) * share;
        }
      }
      pixels.push(mixed);
    }
  }
  return { frame, pixels, cover };
}

/** Each pixel of a picture as the eye weighs its colour (see `seen`), three numbers to a pixel. */
function asSeen(picture: Picture): Float64Array {
  const weighed = new Float64Array(picture.pixels.length * 3);
  picture.pixels.forEach((colour, i) => weighed.set(seen(colour), i * 3));
  return weighed;
}

/** Whether the pixel at `at` of one picture shows in another within a pixel of (column, row), in a colour no one would call different (see `apart`). */
function shows(one: Float64Array, at: number, other: Float64Array, frame: Frame, column: number, row: number, unlike: number): boolean {
  for (let r = Math.max(0, row - 1); r <= Math.min(frame.height - 1, row + 1); r++) {
    for (let c = Math.max(0, column - 1); c <= Math.min(frame.width - 1, column + 1); c++) {
      const there = (r * frame.width + c) * 3;
      if (Math.hypot(one[at * 3] - other[there], one[at * 3 + 1] - other[there + 1], one[at * 3 + 2] - other[there + 2]) < unlike) return true;
    }
  }
  return false;
}

/**
 * How much two pictures in the same frame differ: the share of the pixels
 * either draws something in that the other does not show within a pixel of
 * the same place, in a colour no one would call the same (see `apart`).
 */
export function difference(a: Picture, b: Picture, unlike = 0.1): number {
  const { frame } = a;
  const [one, other] = [asSeen(a), asSeen(b)];
  let drawn = 0;
  let differ = 0;
  for (let row = 0; row < frame.height; row++) {
    for (let column = 0; column < frame.width; column++) {
      const at = row * frame.width + column;
      if (a.cover[at] === 0 && b.cover[at] === 0) continue;
      drawn++;
      if (!shows(one, at, other, frame, column, row, unlike) || !shows(other, at, one, frame, column, row, unlike)) differ++;
    }
  }
  return drawn ? differ / drawn : 0;
}
