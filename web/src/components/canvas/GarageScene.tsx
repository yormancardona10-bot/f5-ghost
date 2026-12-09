"use client";

import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  Points,
  type Group,
} from "three";
import { getShowroomFloorTexture } from "@/lib/proceduralTextures";
import { MOTO_VISUAL_OFFSET_Y, VEHICLE_RIDE_HEIGHT } from "@/lib/tracks";
import { selectVehicleUrl, useGameStore } from "@/store/useGameStore";
import { VehicleModel } from "./ProceduralVehicles";

const SHOWROOM_MOTO_LIFT_Y = VEHICLE_RIDE_HEIGHT + MOTO_VISUAL_OFFSET_Y;
const DUST_COUNT = 45;
const RADIAL_SPOKE_COUNT = 16;
const RADIAL_SPOKE_GEOMETRY = new BoxGeometry(0.025, 0.008, 4.1);

function ShowroomDustParticles() {
  const pointsRef = useRef<Points>(null);
  const geometry = useMemo(() => {
    const positions = new Float32Array(DUST_COUNT * 3);
    for (let i = 0; i < DUST_COUNT; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 1] = 0.5 + Math.random() * 5.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 16;
    }
    const buffer = new BufferGeometry();
    buffer.setAttribute("position", new BufferAttribute(positions, 3));
    return buffer;
  }, []);

  useFrame(({ clock }) => {
    if (!pointsRef.current) return;
    const t = clock.elapsedTime * 0.15;
    const positions = geometry.getAttribute("position") as BufferAttribute;
    const arr = positions.array as Float32Array;
    for (let i = 0; i < DUST_COUNT; i++) {
      arr[i * 3 + 1] += Math.sin(t + i) * 0.003;
    }
    positions.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial
        color="#a5f3fc"
        size={0.06}
        transparent
        opacity={0.55}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}

export function GarageScene() {
  const platform = useRef<Group>(null);
  const radialLinesRef = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const vehicle = useGameStore((state) => state.vehicle);
  const color = useGameStore((state) => state.color);
  const finish = useGameStore((state) => state.finish);
  const dlcVehicleUrl = useGameStore(selectVehicleUrl);
  const turntable = useGameStore((state) => state.turntable);

  const floorTextures = useMemo(() => getShowroomFloorTexture(), []);
  const floorMaterial = useMemo(
    () =>
      new MeshStandardMaterial({
        color: "#060b16",
        map: floorTextures.map,
        roughnessMap: floorTextures.roughnessMap,
        bumpMap: floorTextures.bumpMap,
        bumpScale: 0.025,
        roughness: 0.14,
        metalness: 0.92,
        side: DoubleSide,
      }),
    [floorTextures],
  );

  useEffect(() => {
    return () => {
      floorMaterial.dispose();
    };
  }, [floorMaterial]);

  useLayoutEffect(() => {
    if (!radialLinesRef.current) return;
    for (let i = 0; i < RADIAL_SPOKE_COUNT; i += 1) {
      const angle = (i / RADIAL_SPOKE_COUNT) * Math.PI;
      dummy.position.set(0, 0.009, 0);
      dummy.rotation.set(0, angle, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      radialLinesRef.current.setMatrixAt(i, dummy.matrix);
    }
    radialLinesRef.current.instanceMatrix.needsUpdate = true;
  }, [dummy]);

  useFrame((_, delta) => {
    if (platform.current && turntable) platform.current.rotation.y += delta * 0.22;
  });

  return (
    <group>
      {/* Iluminación de Tres Puntos de Estudio Automotriz */}
      <ambientLight intensity={0.35} color="#0b1120" />
      <hemisphereLight args={["#38bdf8", "#020617", 0.55]} />

      {/* 1. Key Light principal (Superior frontal derecha) */}
      <spotLight
        position={[6.5, 10.5, 6.5]}
        angle={0.62}
        penumbra={0.85}
        intensity={220}
        color="#f8fafc"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
      />
      {/* 2. Fill Light lateral cian para resaltar flancos y aros neón */}
      <spotLight
        position={[-7.5, 5.2, -3.5]}
        angle={0.75}
        penumbra={0.85}
        intensity={135}
        color="#22d3ee"
      />
      {/* 3. Rim / Back Light magenta-ámbar para recortar silueta del carenado perlado */}
      <spotLight
        position={[-5.5, 7.5, 7.5]}
        angle={0.68}
        penumbra={0.85}
        intensity={155}
        color="#e879f9"
      />
      {/* Relleno frontal bajo el carenado y cenital de precisión */}
      <pointLight position={[0, 2.2, -5.8]} intensity={55} color="#38bdf8" distance={15} />
      <pointLight position={[0, 5.1, 0]} intensity={42} color="#ffffff" distance={11} />
      <pointLight position={[2.8, 1.4, 3.8]} intensity={28} color="#fbbf24" distance={10} />

      {/* Aro de luz de techo tipo estudio automotriz suspendido */}
      <group position={[0, 5.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh>
          <torusGeometry args={[4.6, 0.06, 16, 64]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} />
        </mesh>
        <mesh position={[0, 0, 0.05]}>
          <torusGeometry args={[4.75, 0.02, 12, 64]} />
          <meshBasicMaterial color="#38bdf8" toneMapped={false} />
        </mesh>
      </group>

      {/* Suelo del Showroom con losas reflectantes PBR */}
      <mesh
        receiveShadow
        position={[0, -0.26, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={floorMaterial}
      >
        <planeGeometry args={[120, 120]} />
      </mesh>

      {/* Plataforma giratoria de exhibición con retícula radial luminosa */}
      <group ref={platform}>
        <mesh receiveShadow position={[0, -0.12, 0]}>
          <cylinderGeometry args={[4.6, 4.85, 0.24, 64]} />
          <meshStandardMaterial color="#070b14" metalness={0.95} roughness={0.14} />
        </mesh>
        {/* Retícula radial luminosa cian instanciada */}
        <instancedMesh
          ref={radialLinesRef}
          args={[RADIAL_SPOKE_GEOMETRY, undefined, RADIAL_SPOKE_COUNT]}
          dispose={null}
        >
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.28} toneMapped={false} />
        </instancedMesh>
        {/* Anillos concéntricos de telemetría sobre el plato */}
        <mesh position={[0, 0.011, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.65, 1.7, 64]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.45} side={DoubleSide} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.011, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.85, 2.91, 64]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.4} side={DoubleSide} toneMapped={false} />
        </mesh>
        {/* Anillo de luz neón integrado en el borde de la plataforma */}
        <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[3.95, 4.32, 64]} />
          <meshStandardMaterial
            color="#22d3ee"
            emissive="#22d3ee"
            emissiveIntensity={3.2}
            side={DoubleSide}
            toneMapped={false}
          />
        </mesh>
        <pointLight position={[0, 0.95, -1.65]} intensity={6} distance={5} color="#bae6fd" />
        <Suspense fallback={null}>
          <group position={[0, vehicle === "moto" ? SHOWROOM_MOTO_LIFT_Y : 0, 0]}>
            <VehicleModel vehicle={vehicle} color={color} finish={finish} dlcUrl={dlcVehicleUrl} />
          </group>
        </Suspense>
      </group>

      {/* Partículas atmosféricas suspendidas */}
      <ShowroomDustParticles />

      {/* Sombra de contacto de alta fidelidad */}
      <ContactShadows position={[0, -0.01, 0]} opacity={0.7} scale={11} blur={2.2} far={4} />

      <OrbitControls
        makeDefault
        enablePan={false}
        minDistance={4.5}
        maxDistance={14}
        minPolarAngle={0.4}
        maxPolarAngle={Math.PI / 2.05}
        target={[0, 0.85, 0]}
      />
    </group>
  );
}
