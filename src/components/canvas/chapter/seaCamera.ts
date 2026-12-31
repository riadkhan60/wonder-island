/**
 * The camera on the flight over the sea. Behind Buttercup as she flies: near
 * her about an island, and further back and higher up out on the open sea, so
 * that the first clouds of the parade behind her are in the picture. When a
 * cloud wakes up it looks over her shoulder at its face; when everybody of an
 * island is together it goes over to a place in front of them, and shows their
 * faces; when everybody of all the islands is with her it looks back once at
 * the whole parade; and round the great cloud it stands further out than she flies.
 *
 * Where the way it looks changes only a little it glides from one to the
 * other, and where it would have to swing round it cuts. It never whips round,
 * and does not go round a loop with her.
 */
import { angleDelta, clamp, dampAngle, expDamp, lerp, smoothstep } from "@/game/core/math";
import { viewAngle } from "@/game/config/player";
import { PLANE, type Plane } from "@/game/logic/plane";
import type { ShotRuntime } from "@/game/state/runtime";
import { GUEST_WORLDS, type GuestWorld } from "@/game/chapter/cast";
import type { CloudPlace } from "@/game/chapter/parade";
import type { SeaState, Show } from "@/game/chapter/rescue";
import { HOME_ISLET, HOME_LID, ISLETS, LANDMARKS, LID, isletOf, wayTo } from "@/game/chapter/sea";

/** Behind her: how far back and up, how far ahead of her it looks, and how far over her; `more` of that where the screen is upright. */
const NEAR = { back: 6.4, up: 3.3, ahead: 10, lookUp: 1, more: { back: 2.8, up: 1.2 } } as const;
const OPEN = { back: 27, up: 11.5, ahead: 12, lookUp: 0, more: { back: 15, up: 8 } } as const;
/** It begins to draw back so far from every island where there is still something to do, and is right back so much further off; with one cloud behind her only a little, and all the way with so many. */
const DRAWS_BACK = { from: 60, to: 88, clouds: 5, soon: 1.5 } as const;
/** How soon it follows her round a turn. */
const FOLLOWS = 4;
/** What it does for a loop, so that she never leaves the picture: how much higher it looks, and how much further back and higher it stands. Both have gone out by this share of the loop, stay till another, and are home again at a third. */
const LOOPING = { out: 0.42, look: { up: 8, stays: 0.52, home: 0.86 }, stand: { back: 7.5, up: 0.9, stays: 0.7, home: 1 } } as const;
/** How far it looks up or down with her as she climbs or sinks. */
const CLIMBING = 0.3;
/** How far it keeps from what stands on an island, how near to her it comes for that and how much higher for every metre, and how soon it goes back again. */
const KEEPS = { off: 1.2, nearest: 2.6, rise: 0.35, soon: 3 } as const;
/** A cloud wakes up. While it yawns: so much further out than she is, so high, and so far behind her round the ring, looking so high; and then it draws back to see it come down to the shore, looking so much of the way towards where it is just now. */
const YAWNS = { out: 9, high: 14, looks: 6.5, at: 0.2, behind: 0.08, more: { out: 9, high: 3, behind: -0.02 } } as const;
const COMES = { out: 13, high: 17, looks: 5, at: 0.75, behind: 0.17, more: { out: 15, high: 6, behind: -0.06 } } as const;
/** From when on it draws back, and how long it takes. */
const DRAWS_OUT = { from: 1.1, over: 2.2 } as const;
/** Everybody together: so far ahead of her and the new cloud, but so far that at least so many metres to either side are in the picture; so far round to the outer side, and so high for every metre. It looks at a place between the two of them, never further from her than this, and a little lower than the cloud's deck, where its face is. */
const TOGETHER = { ahead: 18, wide: 11.4, side: 0.2, up: 0.33, looks: 0.55, beside: 6.4, under: 1 } as const;
/**
 * The whole parade: from in front of her, on the far side of them all, or, on
 * an upright screen, along the row they make; as near as lets everybody into
 * the picture, but no nearer than this, so high over her and so much higher
 * for every metre. So much of the picture they take to either side and from
 * the top to the foot, and their middle is so far under that of the screen,
 * for the plate is at the top; over it on an upright screen, where there is
 * room, and the buttons come up beside them. Half a cloud is so wide, and with all who sit on
 * it so high. It goes along with her, and finds what it looks at so gently.
 */
const PARADE = { nearest: 15, furthest: 220, up: 7, higher: 0.16, across: 0.84, deep: 0.62, under: 0.16, over: 0.12, half: 7, tall: 4.5, gentle: 1.6 } as const;
/** Round the great cloud: further out than she is, and higher. */
const GREAT = { out: 17, up: 7, behind: 0.2, high: 8, more: { out: 20, up: 12, behind: -0.08 } } as const;
/** She flies straight in to it as it opens its eyes, with the camera behind her: it looks so high over the sea at the face, and then lower, for the airfield before it. */
const OPENS = { back: 12, up: 3.3, face: 9, field: { high: 4, from: 3.6, to: 5 }, more: { back: 6, up: 2 } } as const;
/** It glides if the way it looks changes by no more than this, and takes so long. */
const GLIDE = { most: 0.7, time: 1.2 } as const;

type Mode = "behind" | "waking" | "together" | "parade" | "great" | "opens";
/** She has been put into another picture then, and the camera goes over to her. */
const ELSEWHERE: readonly Mode[] = ["waking", "together", "opens"];

function modeOf({ show, phase }: SeaState): Mode {
  if (show) return show.kind === "joining" ? "together" : show.kind;
  return phase === "flying" ? "behind" : phase === "round" ? "great" : "opens";
}

/** A picture, by what it looks at, from which way, and from how far. */
interface View {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  far: number;
}
const newView = (): View => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, far: 1 });

/** The picture from one place to another. */
function lookFrom(out: View, eyeX: number, eyeY: number, eyeZ: number, x: number, y: number, z: number): void {
  const [dx, dy, dz] = [x - eyeX, y - eyeY, z - eyeZ];
  const flat = Math.hypot(dx, dz);
  [out.x, out.y, out.z] = [x, y, z];
  out.yaw = Math.atan2(dx, dz);
  out.pitch = Math.atan2(dy, flat);
  out.far = Math.hypot(flat, dy);
}

/** What stands on the islands: the camera does not go into it. */
const POSTS = ISLETS.map(({ world, x, z }) => {
  const mark = LANDMARKS[world as GuestWorld];
  return { x: x + mark.x, z: z + mark.z, reach: mark.radius + KEEPS.off, top: mark.top + 1 };
});

/** Over what is higher than the sea there: the clouds asleep on their islands, and what sticks out of them. It rises to it from a good way off. */
function clearOver(x: number, z: number): number {
  let clear = 2;
  for (const { world, x: ix, z: iz } of [HOME_ISLET, ...ISLETS]) {
    const { radius, top } = world === "airfield" ? HOME_LID : LID;
    clear = Math.max(clear, (top + 1.5) * smoothstep(radius + 12, radius + 2, Math.hypot(x - ix, z - iz)));
  }
  for (const post of POSTS) clear = Math.max(clear, (post.top + 0.5) * smoothstep(post.reach + 12, post.reach, Math.hypot(x - post.x, z - post.z)));
  return clear;
}

export class SeaCamera {
  readonly shot: ShotRuntime = { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0 };
  /** Whether the picture has just gone over to another place. */
  cut = true;
  private mode: Mode | null = null;
  private heading = 0;
  /** How far it has drawn back to show the parade, from 0 to 1. */
  private open = 0;
  /** How much nearer to her it is than it would like to be, for something that stands there. */
  private pressed = 0;
  /** A glide: how long it has gone on, and how far off the picture was when it began. */
  private gone = 0;
  /** From which side of her it looks back at the parade, along the ground, and how far off. */
  private way = 0;
  private far = 0;
  private readonly off = newView();
  private readonly aim = newView();
  private readonly view = newView();

  /** Moves on by `dt` seconds. `clouds` are where the parade has them just now. For whoever wants less motion (`calm`) it cuts where it would glide. */
  go(sea: SeaState, clouds: Readonly<Record<GuestWorld, CloudPlace>>, aspect: number, dt: number, calm: boolean): ShotRuntime {
    const { plane, show } = sea;
    const { aim, view, off } = this;
    const first = this.mode === null;
    const mode = modeOf(sea);
    const changed = mode !== this.mode;
    if (changed && mode === "behind") {
      this.heading = plane.yaw;
      this.open = this.drawnBack(sea);
      this.pressed = 0;
    } else {
      this.heading = dampAngle(this.heading, plane.yaw, FOLLOWS, dt);
      this.open = expDamp(this.open, this.drawnBack(sea), DRAWS_BACK.soon, dt);
    }
    const upright = aspect < 1 ? Math.min(1, (1 - aspect) / 0.5) : 0;
    if (mode === "together") this.together(plane, show!, clouds[show!.world], aspect);
    else if (mode === "parade") this.parade(sea, clouds, aspect, upright, changed, dt);
    else if (mode === "waking") this.waking(sea, show!, clouds[show!.world], upright);
    else if (mode === "great") this.great(sea, upright);
    else if (mode === "opens") this.opens(sea, upright);
    else this.behind(plane, upright, dt);

    this.cut = first || (changed && (calm || ELSEWHERE.includes(mode) || Math.hypot(angleDelta(view.yaw, aim.yaw), view.pitch - aim.pitch) > GLIDE.most));
    if (changed) {
      this.gone = this.cut ? GLIDE.time : 0;
      if (!this.cut) for (const key of Object.keys(off) as (keyof View)[]) off[key] = key === "yaw" ? angleDelta(aim.yaw, view.yaw) : view[key] - aim[key];
    }
    this.mode = mode;
    // From wherever the picture was it glides over: what it was off by grows less, and in the end is nothing.
    this.gone = Math.min(GLIDE.time, this.gone + dt);
    const left = 1 - smoothstep(0, GLIDE.time, this.gone);
    for (const key of Object.keys(view) as (keyof View)[]) view[key] = aim[key] + off[key] * left;

    const { shot } = this;
    const flat = Math.cos(view.pitch) * view.far;
    shot.x = view.x - Math.sin(view.yaw) * flat;
    shot.y = view.y - Math.sin(view.pitch) * view.far;
    shot.z = view.z - Math.cos(view.yaw) * flat;
    [shot.lookX, shot.lookY, shot.lookZ] = [view.x, view.y, view.z];
    return shot;
  }

  /** How far back it is to be: not at all by an island where there is still something to do, nor with nobody behind her. */
  private drawnBack({ plane, islands, phase }: SeaState): number {
    if (phase !== "flying") return 0;
    const open = GUEST_WORLDS.filter((world) => islands[world].stage !== "following" && islands[world].stage !== "joining");
    const near = open.length > 0 ? Math.min(...open.map((world) => wayTo(plane, isletOf(world)).far)) : wayTo(plane, HOME_ISLET).far;
    return smoothstep(DRAWS_BACK.from, DRAWS_BACK.to, near) * Math.min(1, (GUEST_WORLDS.length - open.length) / DRAWS_BACK.clouds);
  }

  private behind(plane: Plane, upright: number, dt: number): void {
    const { heading, open } = this;
    const of = (key: "back" | "up" | "ahead" | "lookUp") => lerp(NEAR[key], OPEN[key], open);
    const extra = (key: "back" | "up") => upright * lerp(NEAR.more[key], OPEN.more[key], open);
    const looping = ({ stays, home }: { stays: number; home: number }) => smoothstep(0, LOOPING.out, plane.loop) * smoothstep(home, stays, plane.loop) * (1 - 0.6 * open);
    const [stands, looks] = [looping(LOOPING.stand), looping(LOOPING.look)];
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const back = of("back") + extra("back") + stands * LOOPING.stand.back;
    const up = of("up") + extra("up") + stands * LOOPING.stand.up;
    // Whatever stands behind her on an island is not between them: the camera comes in front of it, at once, and goes back slowly.
    let room: number = back;
    for (const post of POSTS) {
      const [dx, dz] = [post.x - plane.x, post.z - plane.z];
      const behind = -(dx * sin + dz * cos);
      const across = Math.abs(dx * cos - dz * sin);
      if (behind <= 0 || behind - post.reach >= room || across >= post.reach || plane.y + up > post.top) continue;
      room = Math.min(room, behind - Math.sqrt(post.reach ** 2 - across ** 2));
    }
    const wanted = Math.max(0, back - Math.max(KEEPS.nearest, room)) * (1 - open);
    this.pressed = Math.max(wanted, expDamp(this.pressed, 0, KEEPS.soon, dt));
    const eyeX = plane.x - sin * (back - this.pressed);
    const eyeZ = plane.z - cos * (back - this.pressed);
    const eyeY = Math.max(plane.y + up + this.pressed * KEEPS.rise, lerp(2, clearOver(eyeX, eyeZ), open));
    const lookY = plane.y + of("lookUp") + clamp(plane.lift, -PLANE.down, PLANE.up) * CLIMBING + looks * LOOPING.look.up;
    lookFrom(this.aim, eyeX, eyeY, eyeZ, plane.x + sin * of("ahead"), lookY, plane.z + cos * of("ahead"));
  }

  private great({ plane, turn }: SeaState, upright: number): void {
    const { out, up, behind, high, more } = GREAT;
    const from = wayTo(HOME_ISLET, plane);
    const at = from.yaw - turn * (behind + upright * more.behind);
    const far = from.far + out + upright * more.out;
    lookFrom(this.aim, HOME_ISLET.x + Math.sin(at) * far, plane.y + up + upright * more.up, HOME_ISLET.z + Math.cos(at) * far, HOME_ISLET.x, high, HOME_ISLET.z);
  }

  private opens({ plane, now, since }: SeaState, upright: number): void {
    const { back, up, face, field, more } = OPENS;
    const far = back + upright * more.back;
    const looks = lerp(face, field.high, smoothstep(field.from, field.to, now - since));
    const [sin, cos] = [Math.sin(plane.yaw), Math.cos(plane.yaw)];
    // Always as far ahead, so that it looks up and down no faster at the end.
    const ahead = 40;
    lookFrom(this.aim, plane.x - sin * far, plane.y + up + upright * more.up, plane.z - cos * far, plane.x + sin * ahead, looks, plane.z + cos * ahead);
  }

  private waking({ plane, now }: SeaState, { world, turn, since }: Show, cloud: CloudPlace, upright: number): void {
    const islet = isletOf(world);
    const t = smoothstep(DRAWS_OUT.from, DRAWS_OUT.from + DRAWS_OUT.over, now - since);
    const of = (key: "out" | "high" | "looks" | "at" | "behind") => lerp(YAWNS[key], COMES[key], t);
    const extra = (key: "out" | "high" | "behind") => upright * lerp(YAWNS.more[key], COMES.more[key], t);
    // Towards the face at first, and then between the island and the cloud that comes down beside it.
    const x = lerp(islet.x, lerp(plane.x, cloud.x, t), of("at"));
    const z = lerp(islet.z, lerp(plane.z, cloud.z, t), of("at"));
    // Out from the middle of the island on her bearing, a little behind her.
    const from = wayTo(islet, plane);
    const at = from.yaw - turn * (of("behind") + extra("behind"));
    const far = from.far + of("out") + extra("out");
    lookFrom(this.aim, islet.x + Math.sin(at) * far, of("high") + extra("high"), islet.z + Math.cos(at) * far, x, of("looks"), z);
  }

  private together(plane: Plane, { turn }: Show, cloud: CloudPlace, aspect: number): void {
    const { ahead, wide, side, up, looks, beside, under } = TOGETHER;
    const [dx, dz] = [cloud.x - plane.x, cloud.z - plane.z];
    // Between the two of them, and nearer to the cloud.
    const share = Math.min(looks, beside / Math.hypot(dx, dz));
    const [x, y, z] = [plane.x + dx * share, cloud.y - under, plane.z + dz * share];
    // She goes round with the island on her left if `turn` is 1: outwards is to her right.
    const way = plane.yaw - turn * side;
    const far = Math.max(ahead, wide / (Math.tan((viewAngle(aspect) * Math.PI) / 360) * aspect));
    lookFrom(this.aim, x + Math.sin(way) * far, y + up * far, z + Math.cos(way) * far, x, y, z);
  }

  /** Back at everybody. Which side it looks from is found once, as it begins; from then on it only goes along. */
  private parade({ plane }: SeaState, clouds: Readonly<Record<GuestWorld, CloudPlace>>, aspect: number, upright: number, begins: boolean, dt: number): void {
    if (begins) {
      let [x, z, furthest] = [0, 0, 0];
      for (const world of GUEST_WORLDS) furthest = Math.max(furthest, Math.hypot(clouds[world].x - plane.x, clouds[world].z - plane.z));
      for (const world of GUEST_WORLDS) {
        const [dx, dz] = [clouds[world].x - plane.x, clouds[world].z - plane.z];
        // On an upright screen the last ones count for most: they are the far end of the row.
        const counts = lerp(1, (Math.hypot(dx, dz) / furthest) ** 8, upright);
        x -= dx * counts;
        z -= dz * counts;
      }
      this.way = Math.atan2(x, z);
    }
    const tall = Math.tan((viewAngle(aspect) * Math.PI) / 360);
    const { nearest, furthest, gentle } = PARADE;
    let [least, most] = [nearest as number, furthest as number];
    for (let i = 0; i < 12; i++) {
      const far = (least + most) / 2;
      if (this.sees(plane, clouds, far, tall * aspect, tall, upright)) most = far;
      else least = far;
    }
    this.far = begins ? most : expDamp(this.far, most, gentle, dt);
    this.sees(plane, clouds, this.far, tall * aspect, tall, upright);
    const { aim, back } = this;
    if (begins) return void Object.assign(aim, back);
    for (const key of ["x", "y", "z", "pitch", "far"] as const) aim[key] = key === "pitch" || key === "far" ? expDamp(aim[key], back[key], gentle, dt) : back[key];
    aim.yaw = dampAngle(aim.yaw, back.yaw, gentle, dt);
  }
  private readonly back = newView();

  /** Whether all of them and she are in the picture from so far off, with their middle where it belongs; and what is looked at then. */
  private sees(plane: Plane, clouds: Readonly<Record<GuestWorld, CloudPlace>>, off: number, wide: number, tall: number, upright: number): boolean {
    const { up, higher, across, deep, under, over, half, tall: high } = PARADE;
    const [eyeX, eyeY, eyeZ] = [plane.x + Math.sin(this.way) * off, plane.y + up + off * higher, plane.z + Math.cos(this.way) * off];
    let [left, right, top, foot] = [Infinity, -Infinity, -Infinity, Infinity];
    const middle = this.way + Math.PI;
    const see = (x: number, y: number, z: number, side: number, above: number, below: number): void => {
      const [dx, dz] = [x - eyeX, z - eyeZ];
      const flat = Math.max(1, Math.hypot(dx, dz));
      const at = angleDelta(middle, Math.atan2(dx, dz));
      left = Math.min(left, at - side / flat);
      right = Math.max(right, at + side / flat);
      top = Math.max(top, Math.atan2(y + above - eyeY, flat));
      foot = Math.min(foot, Math.atan2(y - below - eyeY, flat));
    };
    see(plane.x, plane.y, plane.z, 4, 2.5, 1);
    for (const world of GUEST_WORLDS) see(clouds[world].x, clouds[world].y, clouds[world].z, half, high, 3);
    const pitch = (top + foot) / 2 + Math.atan(lerp(under, -over, upright) * tall);
    // What it looks at is beside her, as far off as she is.
    const [yaw, far] = [middle + (left + right) / 2, Math.hypot(off, up + off * higher)];
    const flat = Math.cos(pitch) * far;
    const { back } = this;
    [back.x, back.y, back.z] = [eyeX + Math.sin(yaw) * flat, eyeY + Math.sin(pitch) * far, eyeZ + Math.cos(yaw) * flat];
    [back.yaw, back.pitch, back.far] = [yaw, pitch, far];
    return (right - left) / 2 <= Math.atan(across * wide) && (top - foot) / 2 <= Math.atan(deep * tall);
  }
}
