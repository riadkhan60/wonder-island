"use client";

import { useEffect, useMemo } from "react";
import { roadMaterial } from "../../lib/materials";
import { buildRaceRoad, buildStreets } from "./roads";

/** The honeycomb of the streets and the race road round the city: flat paint on the ground, a piece for each. */
export function Roadway() {
  const [streets, race] = useMemo(() => [buildStreets(), buildRaceRoad()], []);
  useEffect(
    () => () => {
      streets.dispose();
      race.dispose();
    },
    [streets, race],
  );
  return (
    <>
      <mesh geometry={streets} material={roadMaterial} receiveShadow />
      <mesh geometry={race} material={roadMaterial} receiveShadow />
    </>
  );
}
