/**
 * A railway as a graph: stretches of track joined end to end at nodes. Each
 * node has two sides, and a train that comes in on one side goes out on the
 * other, as it must on real rails: where a side has more than one stretch
 * there is a set of points, and where it has none the line ends.
 */
import type { Track } from "../track";

/** One end of a stretch of track: which node it meets, and on which of the node's two sides. */
export interface EdgeEnd {
  node: string;
  side: "a" | "b";
}

/** A stretch of track, from one node to another. */
export interface RailEdge {
  id: string;
  from: EdgeEnd;
  to: EdgeEnd;
  track: Track;
}

/** Where stretches of track meet. */
export interface RailNode {
  id: string;
  x: number;
  z: number;
  /** Set where the line ends on a turntable, which turns an engine round. */
  turntable?: true;
}

export interface RailGraph {
  nodes: Readonly<Record<string, RailNode>>;
  edges: Readonly<Record<string, RailEdge>>;
}

/** A stretch of track, taken the way it runs (1) or against it (-1). */
export interface RailWay {
  edge: string;
  way: 1 | -1;
}

/** The node a train on its way along a stretch is coming to, and the side it comes in on. */
export function nodeAhead(graph: RailGraph, on: RailWay): EdgeEnd {
  const edge = graph.edges[on.edge];
  return on.way === 1 ? edge.to : edge.from;
}

/** Every way on past the node a train is coming to; none at the end of a line. Stretches in `shut` are left out. */
export function waysOn(graph: RailGraph, on: RailWay, shut: readonly string[] = []): RailWay[] {
  const { node, side } = nodeAhead(graph, on);
  const out = side === "a" ? "b" : "a";
  const ways: RailWay[] = [];
  for (const edge of Object.values(graph.edges)) {
    if (shut.includes(edge.id)) continue;
    if (edge.from.node === node && edge.from.side === out) ways.push({ edge: edge.id, way: 1 });
    if (edge.to.node === node && edge.to.side === out) ways.push({ edge: edge.id, way: -1 });
  }
  return ways;
}
