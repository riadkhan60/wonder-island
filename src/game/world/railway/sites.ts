/**
 * Hand-placed landmarks of Whistle Junction. Everything here is plain data
 * with no dependency on the terrain, so the terrain can shape itself around
 * it. The rails themselves are in `tracks.ts`.
 *
 * Two tracks run right round the island. Milo starts south of them, by his
 * carriage house and the balloon, and a footpath takes him over the level
 * crossing to the junction station. Inside the loop, the clock tower and the
 * goods yard are west of the station, and the engine shed with its turntable
 * north of the yard; the branch line forks northwards to seven little halts,
 * past the signal box; the ferns where Daphne's fawns sleep are in the
 * north-west, and the pond in the north-east, with a stream that runs under
 * the viaduct to the sea. The tracks go through a hill in the west.
 */
import type { Point2, Spawn } from "../types";

export const SPAWN: Spawn = { x: 0, z: 60, yaw: Math.PI };

/** A round patch of ground kept level: fully level inside `inner`, back to the rolling grass by `outer`. */
export interface LevelDisc extends Point2 {
  inner: number;
  outer: number;
}

/** A square-cornered patch of level ground. */
export interface LevelRect {
  west: number;
  east: number;
  north: number;
  south: number;
}

/** The station house, and the paved platform between it and the loop. */
export const STATION = { x: -16, z: 26, radius: 4 } as const;
export const PLATFORM: LevelRect = { west: -26, east: -3, north: 32.6, south: 35.9 };

/** The level crossing, where the footpath goes over both tracks of the loop. */
export const CROSSING = { x: 0, halfWidth: 2.2 } as const;

/** Gilbert's clock tower. */
export const CLOCK_TOWER = { x: -31, z: 28, radius: 1.8 } as const;

/** Pippa's goods yard: four short sidings side by side, and the track in front that the trucks are pushed along. */
export const GOODS_YARD = {
  ground: { west: -47, east: -28, north: 10, south: 21.5 } as LevelRect,
  /** The middle of the yard's display track, and how far apart its sidings are, going north from it. */
  x: -37.5,
  z: 19,
  siding: 2.6,
} as const;

/** The engine shed, past the turntable at the end of the shed line. */
export const ENGINE_SHED = { x: -33, z: 4, radius: 3.4 } as const;
export const TURNTABLE = { x: -40, z: 4, radius: 2.7 } as const;

/** Angus's signal box, over the start of the branch line. */
export const SIGNAL_BOX = { x: 29, z: 28, radius: 2 } as const;

/** The water tower beside the loop, by the shed line. */
export const WATER_TOWER = { x: -48.5, z: -1.5, radius: 1.5 } as const;

/** The hill the tunnel goes through: a long mound over both tracks. */
export const TUNNEL = {
  x: -56,
  z: -20,
  /** Half its length along the tracks, half its width at its foot, half the width of the way through, and its height. */
  halfLength: 9,
  halfWidth: 13,
  halfBore: 4.8,
  height: 7.5,
} as const;

/** The viaduct: one wide deck that carries both tracks over the stream. */
export const VIADUCT = { x: 56, z: -21, length: 20, width: 9.4 } as const;

/** The pond in the north-east, and the stream that runs from it under the viaduct to the sea. */
export const POND = { x: 42.5, z: -24, radius: 4.6, shore: 3.8, bed: -1.4 } as const;
export const STREAM = {
  points: [
    { x: 45, z: -23 },
    { x: 56, z: -21 },
    { x: 72, z: -23 },
    { x: 100, z: -20 },
  ] as readonly Point2[],
  halfWidth: 2.4,
  bank: 4.4,
  bed: -1.3,
} as const;

/** The number line: along the loop's north side, 0 at its west end and 100 at its east. */
export const NUMBER_LINE = {
  z: -46,
  from: -36,
  to: 36,
  top: 100,
  ground: { west: -40, east: 40, north: -44.4, south: -38.5 } as LevelRect,
} as const;

/** The bed of ferns where the fawns sleep. */
export const FERN_BED = { x: -38, z: -29, radius: 1.8 } as const;

/** The music corner, where the singing sleepers lie on an arc round this point. */
export const MUSIC_CORNER = { x: 42, z: 23, radius: 4.5 } as const;

/** Milo's carriage house, the balloon and the signpost, round the place he starts from. */
export const CARRIAGE = { x: -8.6, z: 61.5, radius: 3 } as const;
export const BALLOON = { x: 12, z: 54 } as const;
export const SIGNPOST = { x: 5.5, z: 56 } as const;

/** The heap of soft mailbags to bounce on, and the three travelling trunks to climb. */
export const MAILBAGS = { x: 21, z: 61 } as const;
export const TRUNKS = { x: 33, z: 57 } as const;

/** The heather hill in the south-west. */
export const HEATHER_HILL = { x: -35, z: 62, radius: 13, height: 5 } as const;

/** Open grass in front of the number line and the goods yard, where the cameras of their games stand: nothing tall grows there to hide the numbers. */
export const OPEN_VIEWS: readonly LevelRect[] = [
  { west: -44, east: 44, north: -44, south: -31 },
  { west: -47, east: -28, north: 21, south: 32 },
];

/** Where each friend waits. */
export const FRIEND_SPOTS = {
  daphne: { x: -31, z: -23 },
  freddie: { x: 5, z: 30 },
  maggie: { x: -7.5, z: 29.5 },
  clyde: { x: -41, z: -40 },
  gilbert: { x: -25.5, z: 26.5 },
  pippa: { x: -25, z: 14 },
  // Clear of the signal box as Milo sees him coming from the station: a brown moose before brown bricks is hard to find.
  angus: { x: 23, z: 29.5 },
} as const;

/** Footpaths: from Milo's door over the crossing to the station and up the middle, and out to the ferns and the music corner. */
export const PATHS: readonly (readonly Point2[])[] = [
  [
    { x: 0, z: 66 },
    { x: 0, z: 28 },
    { x: -8, z: 18 },
    { x: -20, z: 6 },
    { x: -27, z: -12 },
    { x: -30, z: -19 },
  ],
  [
    { x: 0, z: 31.4 },
    { x: -24, z: 31.4 },
  ],
];

/** Level ground round every building, friend and gathering place. */
export const LEVEL_DISCS: readonly LevelDisc[] = [
  { x: SPAWN.x, z: SPAWN.z, inner: 4, outer: 7 },
  { x: CARRIAGE.x, z: CARRIAGE.z, inner: 6, outer: 9 },
  { x: BALLOON.x, z: BALLOON.z, inner: 5, outer: 8 },
  { x: SIGNPOST.x, z: SIGNPOST.z, inner: 2.5, outer: 4.5 },
  { x: MAILBAGS.x, z: MAILBAGS.z, inner: 3.5, outer: 6 },
  { x: TRUNKS.x, z: TRUNKS.z - 1, inner: 4.5, outer: 7 },
  { x: STATION.x, z: STATION.z, inner: 7, outer: 10 },
  { x: CLOCK_TOWER.x, z: CLOCK_TOWER.z, inner: 5, outer: 8 },
  { x: ENGINE_SHED.x, z: ENGINE_SHED.z, inner: 6, outer: 9 },
  { x: TURNTABLE.x, z: TURNTABLE.z, inner: 5, outer: 8 },
  { x: SIGNAL_BOX.x, z: SIGNAL_BOX.z, inner: 5, outer: 8 },
  { x: FERN_BED.x, z: FERN_BED.z, inner: FERN_BED.radius + 2.5, outer: FERN_BED.radius + 4.5 },
  { x: MUSIC_CORNER.x, z: MUSIC_CORNER.z, inner: MUSIC_CORNER.radius + 3, outer: MUSIC_CORNER.radius + 6 },
  ...Object.values(FRIEND_SPOTS).map((spot) => ({ x: spot.x, z: spot.z, inner: 4.5, outer: 7.5 })),
];

/** Paved or gravelled ground kept dead level: the platform, the goods yard, the number line, and the foot of the tunnel's hill. */
export const LEVEL_RECTS: readonly LevelRect[] = [
  PLATFORM,
  GOODS_YARD.ground,
  NUMBER_LINE.ground,
  {
    west: TUNNEL.x - TUNNEL.halfWidth - 2,
    east: TUNNEL.x + TUNNEL.halfWidth + 2,
    north: TUNNEL.z - TUNNEL.halfLength - 3,
    south: TUNNEL.z + TUNNEL.halfLength + 3,
  },
];
