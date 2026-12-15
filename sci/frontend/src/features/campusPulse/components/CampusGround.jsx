import React, { useMemo } from "react";
import { CAMPUS_LEISURE_GEO } from "../data/skcetGeoData";
import { polygonToThreeShape } from "../utils/geoProjection";
import { CAMPUS_BOUNDS } from "../utils/campusCoordinates";
import { CampusBoundary } from "./CampusBoundary";
import { CampusRoadNetwork } from "./CampusRoadNetwork";

/** Ground, perimeter, roads and the stadium/park outlines. Only mapped features are drawn. */
export function CampusGround() {
  const [cx, cz] = CAMPUS_BOUNDS.center;
  const areas = useMemo(
    () => CAMPUS_LEISURE_GEO.map((a) => ({ id: a.id, ...polygonToThreeShape(a.footprint) })),
    []
  );

  return (
    <group name="CampusGround">
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, -0.05, cz]} receiveShadow>
        <planeGeometry args={[900, 900]} />
        <meshStandardMaterial color="#050506" roughness={0.96} />
      </mesh>
      <CampusBoundary />
      <CampusRoadNetwork />
      {areas.map((a) => (
        <mesh key={a.id} rotation={[-Math.PI / 2, 0, 0]} position={[a.center[0], 0.01, a.center[1]]} receiveShadow>
          <shapeGeometry args={[a.shape]} />
          <meshStandardMaterial color="#0B4A28" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}
