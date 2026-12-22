/**
 * The camera's slow flight around the island behind the title screen.
 * Pure numbers, so it can be checked without a renderer.
 */

interface Point {
  x: number;
  y: number;
  z: number;
}

export interface MenuShot {
  position: Point;
  look: Point;
}

/** The meadow where Milo waits in Rainbow Forest, which the title screen is about unless told otherwise. */
export const MENU_FOCUS: Readonly<Point> = { x: -1, y: 2.4, z: 13 };

const START_ANGLE = 0.55;
/** Radians per second: one lazy lap in about three and a half minutes. */
const TURN_SPEED = 0.03;
const HEIGHT = 15;
const LANDSCAPE_RADIUS = 40;
const PORTRAIT_RADIUS = 50;
/** How far to the side the camera looks on wide screens, leaving the left of the picture for the title. */
const LANDSCAPE_SIDE_STEP = 10;

export function createMenuShot(): MenuShot {
  return { position: { x: 0, y: 0, z: 0 }, look: { x: 0, y: 0, z: 0 } };
}

/**
 * Fills in where the camera stands and what it looks at.
 * `aspect` is width / height; `still` stops the flight for players who prefer less motion;
 * `focus` is the spot the flight circles, which each world chooses for itself,
 * and `height` how high it flies: a world with a mountain asks for more.
 */
export function menuShot(
  out: MenuShot,
  time: number,
  aspect: number,
  still: boolean,
  focus: Readonly<Point> = MENU_FOCUS,
  height: number = HEIGHT,
): MenuShot {
  const landscape = aspect >= 1;
  const angle = START_ANGLE + (still ? 0 : time * TURN_SPEED);
  const radius = landscape ? LANDSCAPE_RADIUS : PORTRAIT_RADIUS;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);

  out.position.x = focus.x + sin * radius;
  out.position.y = height;
  out.position.z = focus.z + cos * radius;

  // The camera's right-hand side is (cos, 0, -sin). Looking to the left of the meadow moves it right on screen.
  const sideStep = landscape ? LANDSCAPE_SIDE_STEP : 0;
  out.look.x = focus.x - cos * sideStep;
  out.look.y = focus.y;
  out.look.z = focus.z + sin * sideStep;
  return out;
}
