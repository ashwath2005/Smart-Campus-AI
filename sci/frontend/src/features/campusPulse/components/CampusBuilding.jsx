import React, { useMemo, useState } from "react";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { occupancyLevel } from "../utils/campusCoordinates";

function outlineAt(localPoints, y) {
  return new THREE.BufferGeometry().setFromPoints(localPoints.map(([x, z]) => new THREE.Vector3(x, y, z)));
}

/** One mapped outline extruded to height, tinted by occupancy. `occupancy` is null without data. */
export function CampusBuilding({ building, occupancy = null, isSelected, onSelect }) {
  const [hovered, setHovered] = useState(false);
  const { height, drawnFloors, localPoints, shape } = building;
  const level = occupancyLevel(occupancy);

  const extrude = useMemo(() => [shape, { depth: height, bevelEnabled: false }], [shape, height]);
  const floorLines = useMemo(
    () => Array.from({ length: drawnFloors }, (_, i) => outlineAt(localPoints, ((i + 1) / drawnFloors) * height + 0.02)),
    [localPoints, drawnFloors, height]
  );

  const bodyColor = occupancy == null ? "#3A3A42" : level.color;
  const lineColor = isSelected ? "#F21722" : hovered ? "#FFFFFF" : "#8E9196";

  return (
    <group position={building.position}>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onSelect(building);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = "auto";
        }}
      >
        <extrudeGeometry args={extrude} />
        <meshStandardMaterial
          color={bodyColor}
          emissive={isSelected ? "#F21722" : "#000000"}
          emissiveIntensity={isSelected ? 0.35 : 0}
          roughness={0.6}
          metalness={0.15}
        />
      </mesh>

      {floorLines.map((geometry, i) => (
        <lineLoop key={i} geometry={geometry}>
          <lineBasicMaterial color={lineColor} transparent opacity={isSelected || hovered ? 0.95 : 0.5} />
        </lineLoop>
      ))}

      {(isSelected || hovered) && (
        <Html position={[0, height + 2, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
          <div className={`dt-3d-badge ${isSelected ? "selected" : ""}`}>
            <span className="dt-status-dot" style={{ backgroundColor: level.color }} />
            <span className="dt-badge-name">{building.name}</span>
            <span className="dt-badge-density">{occupancy == null ? "No data" : `${occupancy}%`}</span>
          </div>
        </Html>
      )}
    </group>
  );
}
