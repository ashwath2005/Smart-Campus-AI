import React, { useMemo } from "react";
import * as THREE from "three";
import { CAMPUS_BOUNDARY } from "../data/skcetGeoData";
import { geoToLocal } from "../utils/geoProjection";

/** Campus perimeter line. OpenStreetMap has no gates mapped, so none are drawn. */
export function CampusBoundary() {
  const geometry = useMemo(
    () =>
      new THREE.BufferGeometry().setFromPoints(
        CAMPUS_BOUNDARY.map(([lat, lon]) => {
          const [x, z] = geoToLocal(lat, lon);
          return new THREE.Vector3(x, 0.06, z);
        })
      ),
    []
  );

  return (
    <lineLoop geometry={geometry}>
      <lineBasicMaterial color="#F21722" transparent opacity={0.6} />
    </lineLoop>
  );
}
