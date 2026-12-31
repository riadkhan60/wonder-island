/**
 * All the small things the games at the city's benches are played with, in
 * one batch: crates, gears, lamps, robots, whatever is to be seen this
 * moment. Each frame the games say afresh what there is and where, and
 * whatever is not named that frame is not there. So a game is drawn from its
 * rules' state alone, with nothing to be put away after it, and all of them
 * together cost a phone one draw call.
 */
import * as THREE from "three";
import { withoutMarks } from "../../lib/geometry";

/** A kind of piece: how it is made, the most there are of it at once, and whether each may have a colour of its own, which that of the model is taken times. */
export interface PieceKind {
  build: () => THREE.BufferGeometry;
  most: number;
  tinted?: boolean;
}

/** Says that a piece is there this frame, where, and in which colour if its kind has none of its own. */
export type Put<Name extends string> = (piece: Name, at: THREE.Matrix4, tint?: THREE.Color) => void;

export interface PieceKit<Name extends string> {
  mesh: THREE.BatchedMesh;
  /** Before the first piece of a frame, and after its last. */
  begin(): void;
  put: Put<Name>;
  end(): void;
  dispose(): void;
}

/** Whether a place is the one that is written down already, in numbers as short as the graphics chip has them. */
function same(at: THREE.Matrix4, written: THREE.Matrix4): boolean {
  for (let i = 0; i < 16; i++) if (Math.fround(at.elements[i]) !== written.elements[i]) return false;
  return true;
}

/** The colour that changes nothing. */
const PLAIN = new THREE.Color(1, 1, 1);

export function newPieceKit<Name extends string>(kinds: Readonly<Record<Name, PieceKind>>, material: THREE.Material): PieceKit<Name> {
  const models = (Object.entries(kinds) as [Name, PieceKind][]).map(([name, { build, most, tinted = false }]) => {
    const model = build();
    const flat = model.index ? model.toNonIndexed() : model;
    if (flat !== model) model.dispose();
    return { name, most, tinted, model: flat };
  });
  const pieces = models.reduce((sum, { most }) => sum + most, 0);
  const points = models.reduce((sum, { model }) => sum + model.attributes.position.count, 0);
  const mesh = new THREE.BatchedMesh(pieces, points, 0, material);
  mesh.name = "the pieces of the games";
  // They are spread over half the city: each is left out by itself while it is out of sight.
  mesh.frustumCulled = false;
  mesh.sortObjects = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const slots = new Map<Name, { ids: number[]; tinted: boolean; used: number; shown: number }>();
  for (const { name, most, tinted, model } of models) {
    const shape = mesh.addGeometry(withoutMarks(model));
    model.dispose();
    const ids = Array.from({ length: most }, () => mesh.addInstance(shape));
    for (const id of ids) {
      mesh.setVisibleAt(id, false);
      // The first colour that a batch is given changes how it is drawn: that is done here, and not in the middle of a game.
      if (tinted) mesh.setColorAt(id, PLAIN);
    }
    slots.set(name, { ids, tinted, used: 0, shown: 0 });
  }
  const was = new THREE.Matrix4();
  const wore = new THREE.Color();
  const wears = new THREE.Color();
  return {
    mesh,
    begin() {
      for (const slot of slots.values()) slot.used = 0;
    },
    put(name, at, tint = PLAIN) {
      const slot = slots.get(name)!;
      if (slot.used >= slot.ids.length) return;
      const id = slot.ids[slot.used++];
      // A piece that has not moved need not be sent to the graphics chip again.
      if (!same(at, mesh.getMatrixAt(id, was))) mesh.setMatrixAt(id, at);
      if (!slot.tinted) return;
      mesh.getColorAt(id, wore);
      if (!wears.setRGB(Math.fround(tint.r), Math.fround(tint.g), Math.fround(tint.b)).equals(wore)) mesh.setColorAt(id, tint);
    },
    end() {
      for (const slot of slots.values()) {
        for (let i = slot.shown; i < slot.used; i++) mesh.setVisibleAt(slot.ids[i], true);
        for (let i = slot.used; i < slot.shown; i++) mesh.setVisibleAt(slot.ids[i], false);
        slot.shown = slot.used;
      }
    },
    dispose: () => {
      mesh.dispose();
    },
  };
}
