import React, { useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, PerspectiveCamera } from "@react-three/drei";
import * as THREE from "three";
import { CampusGround } from "./CampusGround";
import { CampusBuilding } from "./CampusBuilding";
import { CampusCompass } from "./CampusCompass";
import { CAMPUS_BUILDINGS, CAMERA_PRESETS } from "../utils/campusCoordinates";

const FOV = 38;
const BUILDING_SPAN = 60;

/** Moves the camera to the chosen preset or building, sized to fit the current viewport. */
function CameraController({ view, selectedBuilding, isOrbiting, northKey, onAngleChange }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const goal = useRef({ position: new THREE.Vector3(), target: new THREE.Vector3(), active: false });
  const lastAngle = useRef(0);

  useEffect(() => {
    const preset = CAMERA_PRESETS.find((p) => p.id === view) || CAMERA_PRESETS[0];
    const target = selectedBuilding ? selectedBuilding.position : preset.target;
    const span = selectedBuilding ? BUILDING_SPAN : preset.span;
    const distance = span / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * Math.max(aspect, 0.6));
    goal.current.target.set(...target);
    // Looking north and down; tilt of about 50 degrees.
    goal.current.position.set(target[0], distance * 0.78, target[2] + distance * 0.64);
    goal.current.active = true;
  }, [view, selectedBuilding, aspect, northKey]);

  // Dragging or zooming takes over from an automatic move.
  useEffect(() => {
    if (!controls) return undefined;
    const stop = () => {
      goal.current.active = false;
    };
    controls.addEventListener("start", stop);
    return () => controls.removeEventListener("start", stop);
  }, [controls]);

  useFrame(() => {
    if (!controls) return;
    const { position, target, active } = goal.current;
    if (active) {
      camera.position.lerp(position, 0.09);
      controls.target.lerp(target, 0.09);
      controls.update();
      if (camera.position.distanceTo(position) < 0.3) goal.current.active = false;
    }
    controls.autoRotate = isOrbiting && !active;
    const angle = controls.getAzimuthalAngle();
    if (Math.abs(angle - lastAngle.current) > 0.02) {
      lastAngle.current = angle;
      onAngleChange(angle);
    }
  });

  return null;
}

export function CampusScene({ view = "overview", selectedBuilding, occupancyById = {}, isOrbiting = false, onSelectBuilding }) {
  const [angle, setAngle] = useState(0);
  const [northKey, setNorthKey] = useState(0);
  const [tx, , tz] = CAMERA_PRESETS[0].target;

  return (
    <div className="dt-scene-wrapper">
      <CampusCompass cameraAngle={angle} onResetNorth={() => setNorthKey((k) => k + 1)} />
      <Canvas
        shadows
        dpr={[1, 1.5]}
        gl={{ antialias: true, toneMappingExposure: 1.3 }}
        className="dt-canvas"
        onPointerMissed={() => onSelectBuilding(null)}
      >
        <PerspectiveCamera makeDefault position={[tx, 320, tz + 280]} fov={FOV} near={1} far={2000} />
        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.08}
          maxPolarAngle={Math.PI / 2.1}
          minDistance={20}
          maxDistance={900}
          autoRotateSpeed={0.8}
          target={[tx, 0, tz]}
        />
        <CameraController
          view={view}
          selectedBuilding={selectedBuilding}
          isOrbiting={isOrbiting}
          northKey={northKey}
          onAngleChange={setAngle}
        />

        <color attach="background" args={["#000000"]} />
        <ambientLight intensity={1.1} />
        <directionalLight
          position={[tx + 80, 160, tz + 90]}
          intensity={2}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-170}
          shadow-camera-right={170}
          shadow-camera-top={170}
          shadow-camera-bottom={-170}
          shadow-camera-near={10}
          shadow-camera-far={450}
          shadow-bias={-0.0004}
          target-position={[tx, 0, tz]}
        />
        <directionalLight position={[tx - 90, 80, tz - 90]} intensity={0.7} />

        <CampusGround />
        {CAMPUS_BUILDINGS.map((b) => (
          <CampusBuilding
            key={b.id}
            building={b}
            occupancy={occupancyById[b.id] ?? null}
            isSelected={selectedBuilding?.id === b.id}
            onSelect={onSelectBuilding}
          />
        ))}
      </Canvas>
    </div>
  );
}

export default CampusScene;
