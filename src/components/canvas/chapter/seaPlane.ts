/**
 * Draws Buttercup out over the sea: herself with her wheels and the cups for
 * the little ones in one piece, her propeller with the soft disc before it,
 * and the ribbon of smoke she leaves in a loop. No React in here.
 */
import * as THREE from "three";
import type { Point3 } from "@/game/world/types";
import { merge } from "../lib/geometry";
import { solidMaterial } from "../lib/materials";
import { blade, discOf, type Whirl } from "../worlds/airfield/planeRide";
import { buildNest, buildPlane, buildPropeller, buildWheel, PLANE_WHEELS, PROPELLER } from "../worlds/airfield/planes";
import { LOOP_RIBBON, Trail } from "../worlds/airfield/trail";
import type { Place } from "../worlds/peaks/rides";

const turned = new THREE.Euler(0, 0, 0, "YXZ");

export class SeaPlane {
  readonly group = new THREE.Group();
  /** She and all that is fast on her. */
  private readonly whole: THREE.Mesh;
  private readonly propeller: THREE.Mesh;
  private readonly disc: THREE.Mesh;
  private readonly smoke: THREE.Mesh;
  private readonly ribbon = new Trail(LOOP_RIBBON);

  constructor(materials: { disc: THREE.Material; smoke: THREE.Material }) {
    const add = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material, order = 0): THREE.Mesh => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name;
      mesh.renderOrder = order;
      mesh.rotation.order = "YXZ";
      this.group.add(mesh);
      return mesh;
    };
    this.whole = add("Buttercup", merge([buildPlane("milo"), buildNest(), ...PLANE_WHEELS.map((at) => buildWheel().translate(...at))]), solidMaterial);
    this.propeller = add("propeller", buildPropeller(), solidMaterial);
    // See-through things after the water, the smoke before the disc.
    this.disc = add("propeller disc", new THREE.PlaneGeometry(2, 2), materials.disc, 4);
    this.smoke = add("loop smoke", this.ribbon.geometry, materials.smoke, 3);
    this.smoke.frustumCulled = false;
    this.smoke.visible = this.disc.visible = false;
  }

  /** Where she is `now`, seen from `eye`. For whoever wants less motion (`calm`) the propeller stands still behind its disc. */
  draw(place: Place, spin: Whirl, loops: boolean, now: number, eye: Point3, calm: boolean): void {
    const { whole, propeller, disc, smoke, ribbon } = this;
    whole.position.set(place.x, place.y, place.z);
    whole.quaternion.setFromEuler(turned.set(place.pitch, place.yaw, place.roll));
    for (const [mesh, ahead] of [[propeller, 0], [disc, 0.02]] as const) {
      const [x, y, z] = PROPELLER.at;
      mesh.position.set(x, y, z + ahead).applyQuaternion(whole.quaternion).add(whole.position);
      mesh.quaternion.copy(whole.quaternion);
    }
    propeller.rotateZ(blade(spin, calm));
    const open = discOf(spin) * PROPELLER.radius;
    disc.visible = open > 0;
    disc.scale.set(open, open, 1);
    ribbon.lay(loops ? place : null, now);
    smoke.visible = ribbon.draw(now, eye);
  }

  dispose(): void {
    for (const { geometry } of [this.whole, this.propeller, this.disc, this.smoke]) geometry.dispose();
  }
}
