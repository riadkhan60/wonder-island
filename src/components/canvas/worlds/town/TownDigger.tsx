"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { TOWN_ROADS } from "@/game/logic/townSite";
import { getBlobGeometry } from "../../effects/BlobShadow";
import { getBlobShadowMaterial, shadeTexture, solidMaterial } from "../../lib/materials";
import { useWorldLook } from "../../lib/sceneWorld";
import { useQuality } from "../../lib/useQuality";
import { buildDigger, diggerShade, diggerShadow, placeArm } from "./digger";
import { buildBucketSand } from "./pieces";
import { townView } from "./townView";

const onTracks = new THREE.Matrix4();
const house = new THREE.Matrix4();
const arm = new THREE.Matrix4();
const bucket = new THREE.Matrix4();
const slewed = new THREE.Matrix4();
const shadow = new THREE.Matrix4();
const position = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const turned = new THREE.Euler(0, 0, 0, "YXZ");
const unscaled = new THREE.Vector3(1, 1, 1);

/** Puts a part of the digger where a matrix says. */
function put(mesh: THREE.Object3D | null, matrix: THREE.Matrix4): void {
  if (mesh) matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
}

/**
 * The digger's soft shadow when the sun casts none, on the lowest graphics
 * setting: the characters' soft shadow, but the shape of the digger, on the
 * ground under it wherever it goes.
 */
function DiggerShadow() {
  const { blobShadow } = useWorldLook();
  const material = useMemo(() => {
    const made = getBlobShadowMaterial().clone();
    made.map = shadeTexture(diggerShade);
    made.name = "digger-shadow";
    return made;
  }, []);
  useEffect(
    () => () => {
      material.map?.dispose();
      material.dispose();
    },
    [material],
  );
  // Tinted like the ground it falls on, as every soft shadow is.
  useEffect(() => {
    material.color.set(blobShadow);
  }, [material, blobShadow]);

  const mesh = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const spot = mesh.current;
    if (!spot) return;
    const { digger } = townView;
    spot.visible = digger.shown;
    if (digger.shown) put(spot, diggerShadow(digger.place, TOWN_ROADS, shadow));
  });
  return <mesh name="the digger's shadow" ref={mesh} geometry={getBlobGeometry()} material={material} visible={false} renderOrder={2} />;
}

/**
 * The town's digger wherever it is this frame (see `townView`): its tracks
 * tipped with the ground under them, its house turned round on them, its arm
 * and bucket where they are in their swing, and the sand in the bucket when
 * it has scooped some. When the sun casts no shadows, it has a soft one of
 * its own on the ground.
 */
export function TownDigger() {
  const { shadows } = useQuality();
  const parts = useMemo(() => buildDigger(), []);
  const sand = useMemo(() => buildBucketSand(), []);
  useEffect(
    () => () => {
      for (const geometry of Object.values(parts)) geometry.dispose();
      sand.dispose();
    },
    [parts, sand],
  );

  const tracks = useRef<THREE.Mesh>(null);
  const body = useRef<THREE.Mesh>(null);
  const armMesh = useRef<THREE.Mesh>(null);
  const bucketMesh = useRef<THREE.Mesh>(null);
  const sandMesh = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const { digger } = townView;
    const meshes = [tracks.current, body.current, armMesh.current, bucketMesh.current];
    for (const mesh of meshes) if (mesh) mesh.visible = digger.shown;
    if (sandMesh.current) sandMesh.current.visible = digger.shown && digger.sand;
    if (!digger.shown) return;
    const { x, y, z, yaw, pitch, roll } = digger.place;
    onTracks.compose(position.set(x, y, z), quaternion.setFromEuler(turned.set(pitch, yaw, roll, "YXZ")), unscaled);
    house.copy(onTracks).multiply(slewed.makeRotationY(digger.slew));
    placeArm(digger.pose, arm, bucket);
    put(tracks.current, onTracks);
    put(body.current, house);
    put(armMesh.current, arm.premultiply(house));
    put(bucketMesh.current, bucket.premultiply(house));
    // The sand lies in the bucket, wherever the bucket is.
    if (digger.sand) put(sandMesh.current, bucket);
  });

  return (
    <>
      <mesh name="the digger's tracks" ref={tracks} geometry={parts.tracks} material={solidMaterial} visible={false} castShadow />
      <mesh name="the digger's house" ref={body} geometry={parts.body} material={solidMaterial} visible={false} castShadow />
      <mesh name="the digger's arm" ref={armMesh} geometry={parts.arm} material={solidMaterial} visible={false} castShadow />
      <mesh name="the digger's bucket" ref={bucketMesh} geometry={parts.bucket} material={solidMaterial} visible={false} castShadow />
      <mesh name="the sand in the digger's bucket" ref={sandMesh} geometry={sand} material={solidMaterial} visible={false} />
      {!shadows && <DiggerShadow />}
    </>
  );
}
