"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import {
  AdditiveBlending,
  Box3,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  InstancedMesh,
  MathUtils,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type Group,
} from "three";
import { createSoftGlowTexture, getCarbonFiberTexture } from "@/lib/proceduralTextures";
import { liveTelemetry, raceState } from "@/lib/raceState";
import { MOTO_VISUAL_OFFSET_Y, VEHICLE_RIDE_HEIGHT } from "@/lib/tracks";
import type { VehicleId } from "@/store/useGameStore";

function useGlowTexture() {
  const glow = useMemo(() => createSoftGlowTexture(), []);
  useEffect(() => () => glow.dispose(), [glow]);
  return glow;
}

function sideProfile(points: [number, number][], width: number, bevel = 0.035): ExtrudeGeometry {
  const shape = new Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    steps: 1,
  });
  geometry.rotateY(-Math.PI / 2);
  geometry.translate(width / 2, 0, 0);
  return geometry;
}

function limbGeometry(points: [number, number, number][], radius: number): TubeGeometry {
  const curve = new CatmullRomCurve3(points.map((point) => new Vector3(point[0], point[1], point[2])));
  return new TubeGeometry(curve, 24, radius, 10, false);
}

const MOTO_GROUND_Y = -(VEHICLE_RIDE_HEIGHT + MOTO_VISUAL_OFFSET_Y);
const NEON_CYAN = "#00e5ff";
const FRONT_WHEEL_RADIUS = 0.42;
const REAR_WHEEL_RADIUS = 0.44;
const WHEEL_TUBE_RATIO = 0.29;
const FRONT_WHEEL_Y = MOTO_GROUND_Y + FRONT_WHEEL_RADIUS * (1 + WHEEL_TUBE_RATIO);
const REAR_WHEEL_Y = MOTO_GROUND_Y + REAR_WHEEL_RADIUS * (1 + WHEEL_TUBE_RATIO);
const SEAT_SURFACE_Y = 1.04;
const SEAT_Z = 0.42;
const HANDLEBAR_POSITION: [number, number, number] = [0, 1.18, -0.72];
const GRIP_X = 0.42;
const GRIP_Y = HANDLEBAR_POSITION[1] - 0.02;
const GRIP_Z = HANDLEBAR_POSITION[2] - 0.14;
const FOOTPEG_POSITION: [number, number, number] = [0.3, 0.48, 0.1];

const FAIRING_GEOMETRY = sideProfile(
  [
    [-1.46, 0.76],
    [-1.42, 0.92],
    [-1.16, 1.08],
    [-0.86, 1.14],
    [-0.62, 1.08],
    [-0.5, 0.94],
    [-0.6, 0.72],
    [-0.92, 0.66],
    [-1.28, 0.68],
  ],
  0.44,
);
const NOSE_GEOMETRY = sideProfile(
  [
    [-1.56, 0.82],
    [-1.52, 0.9],
    [-1.24, 1.0],
    [-0.9, 1.03],
    [-0.84, 0.94],
    [-1.2, 0.84],
  ],
  0.12,
  0.012,
);
const BELLY_GEOMETRY = sideProfile(
  [
    [-1.02, 0.6],
    [-0.78, 0.74],
    [-0.3, 0.78],
    [0.22, 0.76],
    [0.56, 0.7],
    [0.48, 0.58],
    [-0.08, 0.54],
    [-0.72, 0.56],
  ],
  0.38,
);
const TANK_GEOMETRY = sideProfile(
  [
    [-0.54, 1.0],
    [-0.4, 1.24],
    [-0.02, 1.3],
    [0.3, 1.16],
    [0.3, 0.98],
    [-0.22, 0.94],
  ],
  0.46,
);
const TAIL_GEOMETRY = sideProfile(
  [
    [0.3, 1.02],
    [0.62, 1.06],
    [1.08, 0.98],
    [1.2, 0.86],
    [0.74, 0.82],
    [0.36, 0.88],
  ],
  0.34,
);
const FRONT_FENDER_GEOMETRY = sideProfile(
  [
    [-1.24, 0.8],
    [-1.12, 0.98],
    [-0.84, 1.0],
    [-0.74, 0.82],
  ],
  0.3,
);
const REAR_HUGGER_GEOMETRY = sideProfile(
  [
    [0.52, 0.5],
    [0.7, 0.9],
    [1.0, 0.94],
    [1.22, 0.72],
    [1.18, 0.56],
    [0.94, 0.6],
    [0.68, 0.44],
  ],
  0.44,
);
const INTAKE_GEOMETRY = sideProfile(
  [
    [-0.94, 1.14],
    [-0.72, 1.2],
    [-0.6, 1.06],
    [-0.84, 1.02],
  ],
  0.09,
  0.02,
);
const ENGINE_GEOMETRY = sideProfile(
  [
    [-0.26, 0.52],
    [-0.18, 0.8],
    [0.18, 0.82],
    [0.34, 0.68],
    [0.24, 0.48],
    [-0.12, 0.46],
  ],
  0.4,
);
const REAR_LIGHT_GEOMETRY = sideProfile(
  [
    [1.0, 0.94],
    [1.14, 0.88],
    [1.14, 0.82],
    [1.0, 0.86],
  ],
  0.28,
  0.01,
);
const HEADLIGHT_GEOMETRY = sideProfile(
  [
    [-1.5, 0.99],
    [-1.44, 1.06],
    [-1.18, 1.03],
    [-1.16, 0.95],
  ],
  0.07,
  0.012,
);
const WINDSCREEN_GEOMETRY = sideProfile(
  [
    [-1.12, 1.08],
    [-0.82, 1.36],
    [-0.46, 1.2],
    [-0.72, 1.06],
  ],
  0.3,
  0.012,
);
const WINGLET_GEOMETRY = sideProfile(
  [
    [-1.12, 0.92],
    [-0.78, 0.98],
    [-0.62, 0.9],
    [-0.96, 0.86],
  ],
  0.13,
  0.01,
);
const TRELLIS_CURVES = [
  new CatmullRomCurve3([new Vector3(-0.12, 0.58, -0.42), new Vector3(-0.09, 0.78, -0.08), new Vector3(-0.1, 0.84, 0.34)]),
  new CatmullRomCurve3([new Vector3(0.12, 0.58, -0.42), new Vector3(0.09, 0.78, -0.08), new Vector3(0.1, 0.84, 0.34)]),
  new CatmullRomCurve3([new Vector3(-0.12, 0.58, -0.42), new Vector3(0.12, 0.58, -0.42)]),
  new CatmullRomCurve3([new Vector3(-0.1, 0.84, 0.34), new Vector3(0.1, 0.84, 0.34)]),
];
const TRELLIS_GEOMETRIES = TRELLIS_CURVES.map((curve) => new TubeGeometry(curve, 18, 0.026, 6, false));
const SUBFRAME_CURVES = [-1, 1].map((side) =>
  new CatmullRomCurve3([
    new Vector3(side * 0.08, 0.72, 0.2),
    new Vector3(side * 0.08, 0.8, 0.48),
    new Vector3(side * 0.06, 0.82, 0.92),
  ]),
);
const SUBFRAME_GEOMETRIES = SUBFRAME_CURVES.map((curve) => new TubeGeometry(curve, 16, 0.022, 6, false));
const SHORT_EXHAUST_GEOMETRY = new CylinderGeometry(0.052, 0.064, 0.34, 14).rotateX(Math.PI / 2);
const SHORT_EXHAUST_TIP_GEOMETRY = new CylinderGeometry(0.062, 0.062, 0.035, 14).rotateX(Math.PI / 2);
const BRAKE_HOLE_GEOMETRY = new CylinderGeometry(0.02, 0.02, 0.06, 6);
const MOTOR_CORE_GEOMETRY = new SphereGeometry(0.1, 16, 12);
const MOTOR_FRAME_GEOMETRY = new TorusGeometry(0.15, 0.016, 8, 28);
const TURBINE_ANGLES = Array.from({ length: 7 }, (_, index) => (index / 7) * Math.PI * 2);

const RIDER_HIP_Y = SEAT_SURFACE_Y + 0.14;
const RIDER_HIP_Z = SEAT_Z;
const RIDER_SHOULDER_Y = 1.6;
const RIDER_SHOULDER_Z = -0.04;
const RIDER_TORSO_GEOMETRY = limbGeometry(
  [
    [0, RIDER_HIP_Y, RIDER_HIP_Z],
    [0, 1.46, 0.18],
    [0, RIDER_SHOULDER_Y, RIDER_SHOULDER_Z],
  ],
  0.145,
);
const RIDER_ARM_GEOMETRIES = [-1, 1].map((side) =>
  limbGeometry(
    [
      [side * 0.18, RIDER_SHOULDER_Y - 0.05, RIDER_SHOULDER_Z],
      [side * 0.34, 1.36, -0.42],
      [side * GRIP_X, GRIP_Y, GRIP_Z],
    ],
    0.055,
  ),
);
const RIDER_THIGH_GEOMETRIES = [-1, 1].map((side) =>
  limbGeometry(
    [
      [side * 0.16, RIDER_HIP_Y, RIDER_HIP_Z],
      [side * 0.34, 1.0, 0.18],
      [side * 0.38, 0.84, -0.02],
    ],
    0.085,
  ),
);
const RIDER_CALF_GEOMETRIES = [-1, 1].map((side) =>
  limbGeometry(
    [
      [side * 0.38, 0.84, -0.02],
      [side * 0.33, 0.62, 0.04],
      [side * FOOTPEG_POSITION[0], FOOTPEG_POSITION[1], FOOTPEG_POSITION[2]],
    ],
    0.068,
  ),
);

type SurfaceProps = {
  color: string;
  hologram?: boolean;
  metalness?: number;
  roughness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
};

function Surface({
  color,
  hologram,
  metalness = 0.82,
  roughness = 0.18,
  emissive,
  emissiveIntensity = 0,
  clearcoat = 1.0,
  clearcoatRoughness = 0.1,
}: SurfaceProps) {
  if (hologram) {
    return (
      <meshStandardMaterial
        color="#67e8f9"
        emissive="#22d3ee"
        emissiveIntensity={1.8}
        transparent
        opacity={0.42}
        depthWrite={false}
      />
    );
  }
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={metalness}
      roughness={roughness}
      clearcoat={clearcoat}
      clearcoatRoughness={clearcoatRoughness}
      emissive={emissive ?? "#000000"}
      emissiveIntensity={emissiveIntensity}
      reflectivity={0.9}
    />
  );
}

function CarbonSurface({ hologram }: { hologram?: boolean }) {
  const carbonTex = useMemo(() => getCarbonFiberTexture(), []);
  if (hologram) {
    return <Surface color="#67e8f9" hologram />;
  }
  return (
    <meshStandardMaterial
      color="#1e293b"
      map={carbonTex}
      roughness={0.32}
      metalness={0.7}
      bumpMap={carbonTex}
      bumpScale={0.02}
    />
  );
}

function BrakeDisc({
  radius,
  braking,
  hologram,
  animated,
}: {
  radius: number;
  braking?: boolean;
  hologram?: boolean;
  animated?: boolean;
}) {
  const holesRef = useRef<InstancedMesh>(null);
  const materialRef = useRef<MeshStandardMaterial>(null);
  const dummy = useMemo(() => new Object3D(), []);

  useLayoutEffect(() => {
    for (let index = 0; index < 8; index += 1) {
      const angle = (index / 8) * Math.PI * 2;
      dummy.position.set(Math.cos(angle) * radius * 0.39, 0, Math.sin(angle) * radius * 0.39);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      holesRef.current?.setMatrixAt(index, dummy.matrix);
    }
    if (holesRef.current) holesRef.current.instanceMatrix.needsUpdate = true;
  }, [dummy, radius]);

  useFrame((_, rawDelta) => {
    if (!animated || hologram || !materialRef.current) return;
    const delta = Math.min(rawDelta, 0.033);
    const active = braking || raceState.braking;
    materialRef.current.color.setHex(active ? 0xffedd5 : 0x475569);
    materialRef.current.emissive.setHex(active ? 0xea580c : 0x000000);
    materialRef.current.emissiveIntensity = MathUtils.damp(
      materialRef.current.emissiveIntensity,
      active ? 4.8 : 0,
      14,
      delta,
    );
  });

  if (hologram) return null;

  return (
    <group rotation={[Math.PI / 2, 0, 0]}>
      <mesh>
        <cylinderGeometry args={[radius * 0.58, radius * 0.58, 0.04, 24]} />
        <meshStandardMaterial
          ref={materialRef}
          color={braking ? "#ffedd5" : "#475569"}
          emissive={braking ? "#ea580c" : "#000000"}
          emissiveIntensity={braking ? 4.8 : 0}
          metalness={0.95}
          roughness={0.15}
          toneMapped={false}
        />
      </mesh>
      <instancedMesh ref={holesRef} args={[BRAKE_HOLE_GEOMETRY, undefined, 8]} dispose={null}>
        <meshStandardMaterial color="#020617" metalness={0.2} roughness={1} />
      </instancedMesh>
    </group>
  );
}

/**
 * Rueda deportiva de competición con neumático de perfil bajo, llanta de aleación,
 * aro neón emisivo y disco carbocerámico incandescente al frenar.
 */
function Wheel({
  position,
  radius,
  width = 0.28,
  neonColor = "#22d3ee",
  hologram,
  braking,
  animated,
  tireName,
  steerRef,
  spinRef,
}: {
  position: [number, number, number];
  radius: number;
  width?: number;
  neonColor?: string;
  hologram?: boolean;
  braking?: boolean;
  animated?: boolean;
  tireName?: string;
  steerRef?: RefObject<Group | null>;
  spinRef?: RefObject<Group | null>;
}) {
  return (
    <group ref={steerRef} position={position}>
      <group rotation={[0, Math.PI / 2, 0]}>
        <group ref={spinRef}>
          <mesh name={tireName} castShadow>
            <torusGeometry args={[radius, radius * WHEEL_TUBE_RATIO, 16, 40]} />
            <meshStandardMaterial color="#070b14" roughness={0.9} metalness={0.1} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[radius * 0.71, radius * 0.71, width * 0.6, 20]} />
            <meshStandardMaterial color="#111827" metalness={0.94} roughness={0.16} />
          </mesh>
          {TURBINE_ANGLES.map((angle) => (
            <mesh
              key={angle}
              position={[Math.cos(angle) * radius * 0.34, Math.sin(angle) * radius * 0.34, 0]}
              rotation={[0, 0, angle + 0.28]}
            >
              <boxGeometry args={[radius * 0.58, 0.038, width * 0.52]} />
              <meshStandardMaterial color="#64748b" metalness={0.96} roughness={0.16} />
            </mesh>
          ))}
          <mesh>
            <torusGeometry args={[radius * 0.76, 0.014, 8, 40]} />
            <meshStandardMaterial
              color={NEON_CYAN}
              emissive={NEON_CYAN}
              emissiveIntensity={3.4}
              toneMapped={false}
            />
          </mesh>
          <mesh>
            <torusGeometry args={[radius * 0.88, 0.009, 8, 40]} />
            <meshStandardMaterial
              color={neonColor}
              emissive={neonColor}
              emissiveIntensity={1.8}
              toneMapped={false}
            />
          </mesh>
          <BrakeDisc radius={radius} braking={braking} hologram={hologram} animated={animated} />
        </group>
        <mesh position={[0.055, radius * 0.5, 0]}>
          <boxGeometry args={[0.045, radius * 0.2, width * 0.34]} />
          <meshStandardMaterial color="#111827" metalness={0.9} roughness={0.22} />
        </mesh>
      </group>
    </group>
  );
}

function RearLightTrail({
  position,
  boosting,
}: {
  position: [number, number, number];
  boosting?: boolean;
}) {
  const glow = useGlowTexture();
  if (!boosting) return null;
  const length = 6.5;
  return (
    <mesh position={[position[0], 0.055, position[2] + length / 2]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[0.55, length]} />
      <meshBasicMaterial
        map={glow}
        color="#38bdf8"
        transparent
        opacity={0.82}
        depthWrite={false}
        blending={AdditiveBlending}
        toneMapped={false}
      />
    </mesh>
  );
}

function GroundLightPuddle({ position }: { position: [number, number, number] }) {
  const glow = useGlowTexture();
  return (
    <mesh position={[position[0], 0.045, position[2] - 3.4]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[3.2, 7.2]} />
      <meshBasicMaterial
        map={glow}
        color="#d8f3ff"
        transparent
        opacity={0.42}
        depthWrite={false}
        blending={AdditiveBlending}
        toneMapped={false}
      />
    </mesh>
  );
}

function BrakeHalo({ position, braking }: { position: [number, number, number]; braking?: boolean }) {
  const glow = useGlowTexture();
  if (!braking) return null;
  return (
    <mesh position={position}>
      <planeGeometry args={[1.1, 0.42]} />
      <meshBasicMaterial
        map={glow}
        color="#ff2d55"
        transparent
        opacity={0.9}
        depthWrite={false}
        blending={AdditiveBlending}
        toneMapped={false}
      />
    </mesh>
  );
}

function RacerRider({
  color,
  riderRef,
  torsoRef,
}: {
  color: string;
  riderRef?: RefObject<Group | null>;
  torsoRef?: RefObject<Group | null>;
}) {
  return (
    <group ref={riderRef} name="ApexRider">
      <mesh name="RiderPelvis" position={[0, RIDER_HIP_Y, RIDER_HIP_Z]} scale={[1.15, 0.75, 1.05]}>
        <sphereGeometry args={[0.17, 16, 12]} />
        <meshStandardMaterial color="#0f172a" roughness={0.72} />
      </mesh>
      <group ref={torsoRef}>
        <mesh name="RiderTorso" geometry={RIDER_TORSO_GEOMETRY} dispose={null}>
          <meshStandardMaterial color="#0f172a" roughness={0.88} metalness={0.04} />
        </mesh>
        <mesh position={[0, 1.54, 0.1]} scale={[0.72, 0.95, 1.15]}>
          <sphereGeometry args={[0.13, 14, 10]} />
          <meshStandardMaterial color={color} roughness={0.35} metalness={0.62} />
        </mesh>
        <mesh position={[0, 1.6, -0.07]} rotation={[0.35, 0, 0]}>
          <boxGeometry args={[0.22, 0.07, 0.03]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.4} toneMapped={false} />
        </mesh>
        {[-0.06, 0.06].map((x) => (
          <mesh key={x} position={[x, 1.4, -0.115]} rotation={[0.42, 0, 0]}>
            <boxGeometry args={[0.012, 0.28, 0.012]} />
            <meshStandardMaterial
              color={NEON_CYAN}
              emissive={NEON_CYAN}
              emissiveIntensity={1.3}
              toneMapped={false}
            />
          </mesh>
        ))}

        <mesh position={[0, 1.68, -0.14]} rotation={[0.35, 0, 0]}>
          <cylinderGeometry args={[0.075, 0.085, 0.16, 12]} />
          <meshStandardMaterial color="#0b1220" roughness={0.8} />
        </mesh>
        <group name="RiderHelmet" position={[0, 1.79, -0.23]} rotation={[0.34, 0, 0]}>
          <mesh>
            <sphereGeometry args={[0.185, 20, 16]} />
            <meshPhysicalMaterial
              color="#0b1220"
              metalness={0.86}
              roughness={0.13}
              clearcoat={1}
              clearcoatRoughness={0.08}
            />
          </mesh>
          <mesh position={[0, 0.01, -0.16]} scale={[1, 0.62, 0.55]}>
            <sphereGeometry args={[0.17, 16, 12]} />
            <meshPhysicalMaterial
              color="#082f49"
              emissive="#0ea5e9"
              emissiveIntensity={0.9}
              metalness={0.96}
              roughness={0.05}
              clearcoat={1}
            />
          </mesh>
          <mesh position={[0, 0.06, 0.16]} rotation={[-0.35, 0, 0]}>
            <boxGeometry args={[0.2, 0.045, 0.11]} />
            <meshStandardMaterial color={color} metalness={0.85} roughness={0.18} />
          </mesh>
          {[-0.17, 0.17].map((x) => (
            <mesh key={x} position={[x, 0, 0]}>
              <boxGeometry args={[0.018, 0.038, 0.21]} />
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.2} toneMapped={false} />
            </mesh>
          ))}
        </group>
      </group>

      {[-1, 1].map((side, index) => (
        <group key={side}>
          <mesh geometry={RIDER_ARM_GEOMETRIES[index]} dispose={null}>
            <meshStandardMaterial color="#111827" roughness={0.86} />
          </mesh>
          <mesh position={[side * 0.18, RIDER_SHOULDER_Y - 0.05, RIDER_SHOULDER_Z]}>
            <sphereGeometry args={[0.085, 12, 10]} />
            <meshStandardMaterial color="#334155" metalness={0.88} roughness={0.2} />
          </mesh>
          <mesh
            name={side < 0 ? "RiderHandLeft" : "RiderHandRight"}
            position={[side * GRIP_X, GRIP_Y, GRIP_Z]}
          >
            <boxGeometry args={[0.1, 0.085, 0.13]} />
            <meshStandardMaterial color="#070b14" roughness={0.82} />
          </mesh>
        </group>
      ))}

      {[-1, 1].map((side, index) => (
        <group key={side}>
          <mesh geometry={RIDER_THIGH_GEOMETRIES[index]} dispose={null}>
            <meshStandardMaterial color="#111827" roughness={0.82} />
          </mesh>
          <mesh position={[side * 0.36, 0.92, -0.01]} rotation={[0.55, 0, side * 0.18]}>
            <boxGeometry args={[0.012, 0.22, 0.012]} />
            <meshStandardMaterial
              color={NEON_CYAN}
              emissive={NEON_CYAN}
              emissiveIntensity={1.15}
              toneMapped={false}
            />
          </mesh>
          <mesh geometry={RIDER_CALF_GEOMETRIES[index]} dispose={null}>
            <meshStandardMaterial color="#111827" roughness={0.78} />
          </mesh>
          <mesh position={[side * 0.38, 0.84, -0.02]}>
            <sphereGeometry args={[0.075, 12, 10]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.15} />
          </mesh>
          <mesh
            name={side < 0 ? "RiderBootLeft" : "RiderBootRight"}
            position={[side * FOOTPEG_POSITION[0], FOOTPEG_POSITION[1], FOOTPEG_POSITION[2]]}
          >
            <boxGeometry args={[0.13, 0.09, 0.2]} />
            <meshStandardMaterial color="#050914" roughness={0.86} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function HeadlightCluster({ x }: { x: number }) {
  const glow = useGlowTexture();
  return (
    <group position={[x, 0, 0]}>
      <mesh name={x < 0 ? "HeadlightLeft" : "HeadlightRight"} geometry={HEADLIGHT_GEOMETRY} dispose={null}>
        <meshPhysicalMaterial
          color="#e0f2fe"
          emissive="#a5f3fc"
          emissiveIntensity={6.2}
          metalness={0.2}
          roughness={0.06}
          clearcoat={1}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 1.0, -1.49]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.34, 0.18]} />
        <meshBasicMaterial
          map={glow}
          color="#a5f3fc"
          transparent
          opacity={0.86}
          depthWrite={false}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function MotoModel({
  color,
  hologram,
  braking,
  boosting,
  matte,
  animated,
  bodyRef,
  handlebarRef,
  frontSteerRef,
  frontWheelRef,
  rearWheelRef,
  forkRef,
  swingarmRef,
  riderRef,
  riderTorsoRef,
}: {
  color: string;
  hologram?: boolean;
  braking?: boolean;
  boosting?: boolean;
  matte?: boolean;
  animated?: boolean;
  bodyRef?: RefObject<Group | null>;
  handlebarRef?: RefObject<Group | null>;
  frontSteerRef?: RefObject<Group | null>;
  frontWheelRef?: RefObject<Group | null>;
  rearWheelRef?: RefObject<Group | null>;
  forkRef?: RefObject<Group | null>;
  swingarmRef?: RefObject<Group | null>;
  riderRef?: RefObject<Group | null>;
  riderTorsoRef?: RefObject<Group | null>;
}) {
  const rearLightRef = useRef<MeshStandardMaterial>(null);
  const coreRef = useRef<MeshStandardMaterial>(null);
  const exhaustGlowMaterial = useMemo(
    () =>
      new MeshBasicMaterial({
        color: "#ff8800",
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      }),
    [],
  );
  useEffect(() => () => exhaustGlowMaterial.dispose(), [exhaustGlowMaterial]);
  const paint = {
    color,
    hologram,
    metalness: matte ? 0.35 : 0.7,
    roughness: matte ? 0.82 : 0.12,
    clearcoat: matte ? 0 : 1,
    clearcoatRoughness: 0.1,
  } as const;

  useFrame((_, rawDelta) => {
    if (!animated) return;
    const delta = Math.min(rawDelta, 0.033);
    const activeBrake = braking || raceState.braking;
    if (rearLightRef.current) {
      rearLightRef.current.color.setHex(activeBrake ? 0xff2d55 : 0xef4444);
      rearLightRef.current.emissive.setHex(activeBrake ? 0xff2d55 : 0xef4444);
      rearLightRef.current.emissiveIntensity = MathUtils.damp(
        rearLightRef.current.emissiveIntensity,
        activeBrake ? 9 : 2.5,
        14,
        delta,
      );
    }
    const activeBoost = boosting || raceState.boosting || raceState.boostPad;
    if (coreRef.current) {
      coreRef.current.color.setHex(activeBoost ? 0x00e5ff : 0xff8800);
      coreRef.current.emissive.setHex(activeBoost ? 0x00e5ff : 0xff8800);
      coreRef.current.emissiveIntensity = MathUtils.damp(
        coreRef.current.emissiveIntensity,
        activeBoost ? 7.5 : 4.4,
        14,
        delta,
      );
    }
    exhaustGlowMaterial.color.setHex(activeBoost ? 0x00e5ff : 0xff8800);
    exhaustGlowMaterial.opacity = MathUtils.damp(
      exhaustGlowMaterial.opacity,
      activeBoost ? 0.86 : 0.08,
      12,
      delta,
    );
  });

  return (
    <group ref={bodyRef} name="ApexPanigaleCyberGT">
      <Wheel
        position={[0, FRONT_WHEEL_Y, -1.02]}
        radius={FRONT_WHEEL_RADIUS}
        width={0.24}
        neonColor={NEON_CYAN}
        hologram={hologram}
        braking={braking}
        animated={animated}
        tireName="FrontWheelTire"
        steerRef={frontSteerRef}
        spinRef={frontWheelRef}
      />
      <group ref={swingarmRef} position={[0, REAR_WHEEL_Y, 0.9]}>
        <Wheel
          position={[0, 0, 0]}
          radius={REAR_WHEEL_RADIUS}
          width={0.34}
          neonColor={NEON_CYAN}
          hologram={hologram}
          braking={braking}
          animated={animated}
          tireName="RearWheelTire"
          spinRef={rearWheelRef}
        />
        <mesh position={[0.16, 0.12, -0.38]} rotation={[0.22, 0, 0]}>
          <boxGeometry args={[0.09, 0.17, 0.9]} />
          <meshStandardMaterial color="#64748b" metalness={0.96} roughness={0.12} />
        </mesh>
      </group>

      <group position={[0, 0.66, -0.7]} rotation={[-0.5, 0, 0]}>
        <group ref={forkRef}>
          {[-0.1, 0.1].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <mesh name={x < 0 ? "GoldForkLeft" : "GoldForkRight"} position={[0, 0.11, -0.012]}>
                <cylinderGeometry args={[0.03, 0.03, 0.34, 14]} />
                <meshStandardMaterial color="#d4af37" metalness={0.98} roughness={0.12} />
              </mesh>
              <mesh position={[0, -0.12, 0]}>
                <cylinderGeometry args={[0.045, 0.045, 0.3, 14]} />
                <meshStandardMaterial color="#0b1220" metalness={0.94} roughness={0.14} />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      <group ref={handlebarRef} position={HANDLEBAR_POSITION}>
        <mesh castShadow>
          <boxGeometry args={[0.78, 0.055, 0.09]} />
          <Surface color="#0b1220" hologram={hologram} roughness={0.5} metalness={0.7} />
        </mesh>
        {[-0.42, 0.42].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.035, 0.035, 0.16, 10]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.12} />
            </mesh>
            <mesh
              name={x < 0 ? "GripLeft" : "GripRight"}
              position={[0, -0.02, -0.14]}
              rotation={[-0.25, 0, 0]}
            >
              <boxGeometry args={[0.1, 0.08, 0.16]} />
              <meshStandardMaterial color="#020617" roughness={0.85} />
            </mesh>
          </group>
        ))}
      </group>

      {TRELLIS_GEOMETRIES.map((geometry, index) => (
        <mesh key={index} geometry={geometry} dispose={null}>
          <meshStandardMaterial
            color={hologram ? "#67e8f9" : "#0b1220"}
            emissive={hologram ? "#22d3ee" : "#00e5ff"}
            emissiveIntensity={hologram ? 1.6 : 0.18}
            metalness={0.96}
            roughness={0.18}
          />
        </mesh>
      ))}
      {SUBFRAME_GEOMETRIES.map((geometry, index) => (
        <mesh
          key={`subframe-${index}`}
          name={index === 0 ? "SubframeLeft" : "SubframeRight"}
          geometry={geometry}
          dispose={null}
        >
          <meshStandardMaterial color="#0b1220" metalness={0.94} roughness={0.2} />
        </mesh>
      ))}
      <mesh name="MotorCarbonCore" geometry={MOTOR_CORE_GEOMETRY} position={[0, 0.72, 0.06]} scale={[0.82, 1.15, 0.82]} dispose={null}>
        <CarbonSurface hologram={hologram} />
      </mesh>
      <mesh
        name="MotorAmberFrame"
        geometry={MOTOR_FRAME_GEOMETRY}
        position={[0, 0.72, 0.06]}
        rotation={[0, Math.PI / 2, 0]}
        dispose={null}
      >
        <meshStandardMaterial
          ref={coreRef}
          color="#ff8800"
          emissive="#ff8800"
          emissiveIntensity={4.4}
          toneMapped={false}
        />
      </mesh>
      <mesh name="EngineBlock" geometry={ENGINE_GEOMETRY} dispose={null}>
        <CarbonSurface hologram={hologram} />
      </mesh>
      <mesh name="BellyPan" geometry={BELLY_GEOMETRY} dispose={null}>
        <CarbonSurface hologram={hologram} />
      </mesh>
      {[-0.14, 0.14].map((x) => (
        <mesh key={x} position={[x, 0.68, 0.02]}>
          <boxGeometry args={[0.05, 0.14, 0.24]} />
          <meshStandardMaterial color="#0b1220" metalness={0.94} roughness={0.2} />
        </mesh>
      ))}

      <mesh name="ApexFairing" geometry={FAIRING_GEOMETRY} castShadow dispose={null}>
        <Surface {...paint} />
      </mesh>
      <mesh geometry={NOSE_GEOMETRY} dispose={null}>
        <Surface {...paint} />
      </mesh>
      {[-0.22, 0.22].map((x) => (
        <mesh key={x} geometry={INTAKE_GEOMETRY} position={[x, 0, 0]} dispose={null}>
          <meshStandardMaterial color="#020617" metalness={0.5} roughness={0.3} />
        </mesh>
      ))}
      {[-0.25, 0.25].map((x) => (
        <mesh key={x} name={x < 0 ? "WingletLeft" : "WingletRight"} geometry={WINGLET_GEOMETRY} position={[x, 0, 0]} dispose={null}>
          <meshStandardMaterial color="#050914" roughness={0.38} metalness={0.58} />
        </mesh>
      ))}

      <mesh name="Windscreen" geometry={WINDSCREEN_GEOMETRY} dispose={null}>
        <meshPhysicalMaterial
          color="#050914"
          metalness={0.62}
          roughness={0.05}
          clearcoat={1}
          clearcoatRoughness={0.04}
          transparent
          opacity={0.52}
          side={DoubleSide}
        />
      </mesh>

      <mesh name="FuelTank" geometry={TANK_GEOMETRY} castShadow dispose={null}>
        <Surface {...paint} />
      </mesh>
      <mesh name="Tail" geometry={TAIL_GEOMETRY} position={[0, 0.02, 0.015]} castShadow dispose={null}>
        <Surface {...paint} />
      </mesh>
      <mesh name="Seat" position={[0, SEAT_SURFACE_Y - 0.04, SEAT_Z]} castShadow>
        <boxGeometry args={[0.33, 0.08, 0.42]} />
        <meshStandardMaterial color="#030712" roughness={0.9} metalness={0.08} />
      </mesh>
      <mesh name="RearHugger" geometry={REAR_HUGGER_GEOMETRY} dispose={null}>
        <CarbonSurface hologram={hologram} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          name={side < 0 ? "FootpegLeft" : "FootpegRight"}
          position={[side * FOOTPEG_POSITION[0], FOOTPEG_POSITION[1], FOOTPEG_POSITION[2]]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.022, 0.022, 0.12, 10]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.94} roughness={0.16} />
        </mesh>
      ))}
      <mesh geometry={FRONT_FENDER_GEOMETRY} dispose={null}>
        <CarbonSurface hologram={hologram} />
      </mesh>

      <HeadlightCluster x={-0.13} />
      <HeadlightCluster x={0.13} />
      <GroundLightPuddle position={[0, 0, -1.35]} />

      <mesh name="RearLightBar" geometry={REAR_LIGHT_GEOMETRY} dispose={null}>
        <meshStandardMaterial
          ref={rearLightRef}
          color="#ef4444"
          emissive="#ef4444"
          emissiveIntensity={braking ? 9 : 2.5}
          toneMapped={false}
        />
      </mesh>
      <BrakeHalo position={[0, 0.88, 1.13]} braking={braking} />
      <RearLightTrail position={[0, 0, 1.12]} boosting={boosting} />

      {[-1, 1].map((side) => (
        <group key={side} name={side < 0 ? "ShortExhaustLeft" : "ShortExhaustRight"}>
          <mesh geometry={SHORT_EXHAUST_GEOMETRY} position={[side * 0.13, 0.76, 1.12]} dispose={null}>
            <meshStandardMaterial color="#94a3b8" metalness={0.98} roughness={0.12} />
          </mesh>
          <mesh geometry={SHORT_EXHAUST_TIP_GEOMETRY} position={[side * 0.13, 0.76, 1.3]} dispose={null}>
            <meshStandardMaterial color="#1e293b" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh name={side < 0 ? "NitroGlowLeft" : "NitroGlowRight"} position={[side * 0.13, 0.76, 1.35]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.085, 0.24, 12]} />
            <primitive object={exhaustGlowMaterial} attach="material" />
          </mesh>
        </group>
      ))}

      {!hologram && <RacerRider color={color} riderRef={riderRef} torsoRef={riderTorsoRef} />}
    </group>
  );
}

function CarModel({
  color,
  hologram,
  braking,
  boosting,
  matte,
  animated,
  bodyRef,
  steerRefs,
  wheelRefs,
}: {
  color: string;
  hologram?: boolean;
  braking?: boolean;
  boosting?: boolean;
  matte?: boolean;
  animated?: boolean;
  bodyRef?: RefObject<Group | null>;
  steerRefs?: RefObject<Group | null>[];
  wheelRefs?: RefObject<Group | null>[];
}) {
  return (
    <group ref={bodyRef}>
      {/* Carrocería aerodinámica principal con laca transparente de alto brillo */}
      <mesh position={[0, 0.76, 0]} castShadow>
        <boxGeometry args={[2.05, 0.58, 4.15]} />
        <Surface
          color={color}
          hologram={hologram}
          metalness={matte ? 0.35 : 0.85}
          roughness={matte ? 0.85 : 0.16}
          clearcoat={matte ? 0 : 1.0}
        />
      </mesh>

      {/* Cabina / Cúpula acristalada tintada con reflejos especulares */}
      <mesh position={[0, 1.26, 0.22]} castShadow>
        <boxGeometry args={[1.72, 0.52, 1.85]} />
        <meshPhysicalMaterial
          color="#060913"
          metalness={0.6}
          roughness={0.08}
          clearcoat={1.0}
          clearcoatRoughness={0.05}
          reflectivity={1.0}
        />
      </mesh>

      {/* Alerón trasero aerodinámico en fibra de carbono twill 2x2 */}
      <mesh position={[0, 1.34, 1.95]} castShadow>
        <boxGeometry args={[2.14, 0.08, 0.44]} />
        <CarbonSurface hologram={hologram} />
      </mesh>
      {/* Soportes de alerón en aleación de aluminio negro */}
      {[-0.82, 0.82].map((x) => (
        <mesh key={x} position={[x, 1.08, 1.95]}>
          <boxGeometry args={[0.08, 0.46, 0.12]} />
          <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.3} />
        </mesh>
      ))}

      {/* Splitter delantero inferior en fibra de carbono */}
      <mesh position={[0, 0.44, -2.08]}>
        <boxGeometry args={[1.96, 0.06, 0.35]} />
        <CarbonSurface hologram={hologram} />
      </mesh>

      {/* Difusor trasero en fibra de carbono */}
      <mesh position={[0, 0.46, 2.05]}>
        <boxGeometry args={[1.92, 0.08, 0.35]} />
        <CarbonSurface hologram={hologram} />
      </mesh>

      {/* 4 Ruedas deportivas con discos incandescentes de freno */}
      {[
        [-1.06, -1.35],
        [1.06, -1.35],
        [-1.06, 1.35],
        [1.06, 1.35],
      ].map(([x, z], index) => (
        <Wheel
          key={`${x}-${z}`}
          position={[x, 0.46, z]}
          radius={0.44}
          neonColor={color}
          hologram={hologram}
          braking={braking}
          animated={animated}
          steerRef={steerRefs?.[index]}
          spinRef={wheelRefs?.[index]}
        />
      ))}

      {/* Faros delanteros dobles LED Matrix con proyección limpia sobre asfalto */}
      {[-0.68, 0.68].map((x) => (
        <group key={`head-${x}`} position={[x, 0.82, -2.09]}>
          <mesh>
            <boxGeometry args={[0.5, 0.16, 0.06]} />
            <meshStandardMaterial
              color="#ffffff"
              emissive="#ffffff"
              emissiveIntensity={3.2}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
      <GroundLightPuddle position={[0, 0, -2.2]} />

      {/* Barra de luces traseras LED neón y estelas de luz traseras (Light Trails) */}
      {[-0.68, 0.68].map((x) => (
        <group key={`tail-${x}`} position={[x, 0.82, 2.09]}>
          <mesh>
            <boxGeometry args={[0.5, 0.16, 0.06]} />
            <meshStandardMaterial
              color="#ef4444"
              emissive="#ef4444"
              emissiveIntensity={braking ? 6 : 2.5}
              toneMapped={false}
            />
          </mesh>
          <RearLightTrail position={[0, 0, 0.06]} boosting={boosting} />
        </group>
      ))}

      {/* Salidas de escape dobles y llamaradas de Nitro */}
      {boosting
        ? [-0.62, 0.62].map((x) => (
            <group key={`flame-${x}`} position={[x, 0.62, 2.35]} rotation={[Math.PI / 2, 0, 0]}>
              <mesh>
                <coneGeometry args={[0.18, 1.05, 12]} />
                <meshStandardMaterial
                  color="#fb923c"
                  emissive="#ea580c"
                  emissiveIntensity={5.5}
                  transparent
                  opacity={0.88}
                  toneMapped={false}
                />
              </mesh>
              <mesh position={[0, 0.1, 0]}>
                <coneGeometry args={[0.1, 0.7, 12]} />
                <meshStandardMaterial
                  color="#38bdf8"
                  emissive="#0284c7"
                  emissiveIntensity={7.5}
                  toneMapped={false}
                />
              </mesh>
            </group>
          ))
        : null}
    </group>
  );
}

function VehicleNeonLayer({
  hologram,
  braking,
  boosting,
}: {
  hologram?: boolean;
  braking?: boolean;
  boosting?: boolean;
}) {
  return (
    <group name="DlcNeonLayer">
      {[-0.13, 0.13].map((x) => (
        <mesh key={x} position={[x, 0.95, -1.38]}>
          <boxGeometry args={[0.18, 0.045, 0.04]} />
          <meshStandardMaterial
            color="#e0f2fe"
            emissive="#a5f3fc"
            emissiveIntensity={hologram ? 2.2 : 6.2}
            toneMapped={false}
          />
        </mesh>
      ))}
      {[
        { y: FRONT_WHEEL_Y, z: -1.02, radius: FRONT_WHEEL_RADIUS },
        { y: REAR_WHEEL_Y, z: 0.9, radius: REAR_WHEEL_RADIUS },
      ].map((wheel) => (
        <mesh
          key={wheel.z}
          position={[0, wheel.y, wheel.z]}
          rotation={[0, Math.PI / 2, 0]}
        >
          <torusGeometry args={[wheel.radius * 0.88, 0.012, 8, 40]} />
          <meshStandardMaterial
            color={NEON_CYAN}
            emissive={NEON_CYAN}
            emissiveIntensity={hologram ? 1.8 : 3.6}
            toneMapped={false}
          />
        </mesh>
      ))}
      <GroundLightPuddle position={[0, 0, -1.35]} />
      <mesh position={[0, 0.88, 1.14]}>
        <boxGeometry args={[0.34, 0.06, 0.04]} />
        <meshStandardMaterial
          color={braking ? "#ff2d55" : "#ef4444"}
          emissive={braking ? "#ff2d55" : "#ef4444"}
          emissiveIntensity={braking ? 9 : 2.5}
          toneMapped={false}
        />
      </mesh>
      <BrakeHalo position={[0, 0.88, 1.13]} braking={braking} />
      <RearLightTrail position={[0, 0, 1.12]} boosting={boosting} />
    </group>
  );
}

function DlcVehicle({
  url,
  hologram,
  groundY = 0.04,
}: {
  url: string;
  hologram?: boolean;
  groundY?: number;
}) {
  const { scene } = useGLTF(url);
  const { object, position, scale } = useMemo(() => {
    const clone = scene.clone(true);
    const box = new Box3().setFromObject(clone);
    const size = box.getSize(new Vector3());
    const center = box.getCenter(new Vector3());
    const factor = 4 / Math.max(size.x, size.y, size.z, 0.001);
    return {
      object: clone,
      scale: factor,
        position: [-center.x * factor, -box.min.y * factor + groundY, -center.z * factor] as [

        number,
        number,
        number,
      ],
    };
  }, [scene, groundY]);

  return (
    <group scale={scale} position={position}>
      <primitive object={object} />
      {hologram ? (
        <mesh>
          <boxGeometry args={[1, 1, 4]} />
          <Surface color="#22d3ee" hologram />
        </mesh>
      ) : null}
    </group>
  );
}

export type VehicleModelProps = {
  vehicle: VehicleId;
  color: string;
  finish?: "metallic" | "matte";
  dlcUrl?: string | null;
  hologram?: boolean;
  braking?: boolean;
  boosting?: boolean;
  lean?: number;
  pitch?: number;
  animated?: boolean;
};

export function VehicleModel({
  vehicle,
  color,
  finish = "metallic",
  dlcUrl,
  hologram,
  braking,
  boosting,
  lean = 0,
  pitch = 0,
  animated = false,
}: VehicleModelProps) {
  const matte = finish === "matte";
  const bodyRef = useRef<Group>(null);
  const handlebarRef = useRef<Group>(null);
  const frontSteerRef = useRef<Group>(null);
  const frontWheelRef = useRef<Group>(null);
  const rearWheelRef = useRef<Group>(null);
  const forkRef = useRef<Group>(null);
  const swingarmRef = useRef<Group>(null);
  const riderRef = useRef<Group>(null);
  const riderTorsoRef = useRef<Group>(null);
  const steerRefs = [
    useRef<Group>(null),
    useRef<Group>(null),
    useRef<Group>(null),
    useRef<Group>(null),
  ];
  const wheelRefs = [
    useRef<Group>(null),
    useRef<Group>(null),
    useRef<Group>(null),
    useRef<Group>(null),
  ];
  const smoothed = useRef({ steer: 0, suspension: 0, fork: 0, swingarm: 0, lean: 0 });

  useFrame((_, rawDelta) => {
    if (!animated) return;
    const delta = Math.min(rawDelta, 0.033);
    const activeBrake = braking || raceState.braking;
    const activeBoost = boosting || raceState.boosting || raceState.boostPad;
    const targetFork = (activeBrake ? 0.065 : activeBoost ? -0.04 : 0) + liveTelemetry.suspension * 0.45;
    const targetSwingarm = (activeBoost ? -0.055 : activeBrake ? 0.035 : 0) - liveTelemetry.suspension * 0.35;

    smoothed.current.steer = MathUtils.damp(smoothed.current.steer, liveTelemetry.steer, 12, delta);
    smoothed.current.suspension = MathUtils.damp(
      smoothed.current.suspension,
      liveTelemetry.suspension,
      14,
      delta,
    );
    smoothed.current.fork = MathUtils.damp(smoothed.current.fork, targetFork, 13, delta);
    smoothed.current.swingarm = MathUtils.damp(smoothed.current.swingarm, targetSwingarm, 11, delta);
    smoothed.current.lean = MathUtils.damp(smoothed.current.lean, liveTelemetry.lean, 10, delta);

    const steer = smoothed.current.steer;
    const riderLean = smoothed.current.lean;
    if (bodyRef.current) bodyRef.current.position.y = -smoothed.current.suspension * 0.45;
    if (forkRef.current) forkRef.current.position.y = -smoothed.current.fork * 0.85;
    if (swingarmRef.current) swingarmRef.current.rotation.x = smoothed.current.swingarm;
    if (riderRef.current) riderRef.current.position.x = -riderLean * 0.14;
    if (riderTorsoRef.current) riderTorsoRef.current.rotation.z = riderLean * 0.18;
    if (handlebarRef.current) handlebarRef.current.rotation.y = steer * 0.42;
    if (frontSteerRef.current) frontSteerRef.current.rotation.y = steer * 0.42;
    if (frontWheelRef.current) frontWheelRef.current.rotation.z = liveTelemetry.wheelSpin;
    if (rearWheelRef.current) rearWheelRef.current.rotation.z = liveTelemetry.wheelSpin;
    for (let index = 0; index < steerRefs.length; index += 1) {
      const steerPivot = steerRefs[index];
      if (steerPivot.current) steerPivot.current.rotation.y = index < 2 ? steer * 0.32 : 0;
    }
    for (let index = 0; index < wheelRefs.length; index += 1) {
      const wheel = wheelRefs[index];
      if (wheel.current) wheel.current.rotation.x = liveTelemetry.wheelSpin;
    }
  });

  return (
    <group rotation={[pitch, 0, lean]}>
      {dlcUrl ? (
        <>
          <DlcVehicle
            url={dlcUrl}
            hologram={hologram}
            groundY={vehicle === "moto" ? MOTO_GROUND_Y : 0.04}
          />
          <VehicleNeonLayer hologram={hologram} braking={braking} boosting={boosting} />
        </>
      ) : vehicle === "moto" ? (
        <MotoModel
          color={color}
          hologram={hologram}
          braking={braking}
          boosting={boosting}
          matte={matte}
          animated={animated}
          bodyRef={bodyRef}
          handlebarRef={handlebarRef}
          frontSteerRef={frontSteerRef}
          frontWheelRef={frontWheelRef}
          rearWheelRef={rearWheelRef}
          forkRef={forkRef}
          swingarmRef={swingarmRef}
          riderRef={riderRef}
          riderTorsoRef={riderTorsoRef}
        />
      ) : (
        <CarModel
          color={color}
          hologram={hologram}
          braking={braking}
          boosting={boosting}
          matte={matte}
          animated={animated}
          bodyRef={bodyRef}
          steerRefs={steerRefs}
          wheelRefs={wheelRefs}
        />
      )}
      {dlcUrl && boosting ? (
        <mesh position={[0, 0.6, 2]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.15, 0.9, 10]} />
          <meshStandardMaterial
            color="#fb923c"
            emissive="#f97316"
            emissiveIntensity={5}
            toneMapped={false}
          />
        </mesh>
      ) : null}
    </group>
  );
}
