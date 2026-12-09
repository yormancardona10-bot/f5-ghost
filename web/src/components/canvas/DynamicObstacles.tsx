"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import type { Group, MeshStandardMaterial } from "three";
import { registerLightBody } from "@/lib/obstacleRegistry";
import {
  isBehindPlayer,
  safeReadTranslation,
  safeSetAngvel,
  safeSetLinvel,
  safeSetTranslation,
  safeSetYaw,
  syncPlayerPosition,
} from "@/lib/physicsSafety";
import { liveTelemetry, raceState } from "@/lib/raceState";
import { getHazardTexture } from "@/lib/proceduralTextures";
import {
  getLaserState,
  getMoverPoseInto,
  isDangerLive,
  type ChicaneFeature,
  type DangerFeature,
  type LaserFeature,
  type MoverFeature,
  type TrackFeature,
  type TrackFeatures,
} from "@/lib/tracks";

function LaserObstacle({ laser }: { laser: LaserFeature }) {
  const haloMaterial = useRef<MeshStandardMaterial>(null);
  const coreMaterial = useRef<MeshStandardMaterial>(null);

  useFrame(() => {
    const state = getLaserState(
      laser,
      performance.now() / 1000,
      liveTelemetry.progressM,
      Math.abs(raceState.speed),
    );
    const color =
      state === "active" ? "#ef4444" : state === "warning" ? "#f59e0b" : state === "clear" ? "#22c55e" : "#475569";
    
    if (haloMaterial.current) {
      haloMaterial.current.color.set(color);
      haloMaterial.current.emissive.set(color);
      haloMaterial.current.emissiveIntensity =
        state === "active" ? 3.8 : state === "warning" ? 2.2 : state === "clear" ? 1.4 : 0.12;
      haloMaterial.current.opacity =
        state === "active" ? 0.85 : state === "warning" ? 0.45 : state === "clear" ? 0.35 : 0.06;
    }
    if (coreMaterial.current) {
      coreMaterial.current.opacity = state === "active" ? 0.95 : state === "warning" ? 0.6 : 0.2;
    }
  });

  return (
    <group position={laser.position} rotation={[0, laser.yaw, 0]}>
      {/* Núcleo blanco ultra-brillante del rayo láser */}
      <mesh position={[0, 1.25, 0]}>
        <boxGeometry args={[laser.width, 0.05, 0.05]} />
        <meshStandardMaterial
          ref={coreMaterial}
          color="#ffffff"
          emissive="#ffffff"
          emissiveIntensity={4.5}
          transparent
          opacity={0.95}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      {/* Halo volumétrico de dispersión lumínica */}
      <mesh position={[0, 1.25, 0]}>
        <boxGeometry args={[laser.width, 0.22, 0.22]} />
        <meshStandardMaterial
          ref={haloMaterial}
          color="#ef4444"
          emissive="#ef4444"
          emissiveIntensity={3.8}
          transparent
          opacity={0.85}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Torres emisoras metálicas detalladas con anillos de inducción */}
      {[-laser.width / 2, laser.width / 2].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          {/* Base sólida de aleación con bisel */}
          <mesh position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.3, 0.42, 0.4, 12]} />
            <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.2} />
          </mesh>
          {/* Columna principal del emisor */}
          <mesh position={[0, 0.85, 0]}>
            <cylinderGeometry args={[0.18, 0.22, 1.1, 12]} />
            <meshStandardMaterial color="#1e293b" metalness={0.85} roughness={0.25} />
          </mesh>
          {/* Anillos de bobina de energía emisiva */}
          {[0.6, 0.85, 1.1].map((y) => (
            <mesh key={y} position={[0, y, 0]}>
              <torusGeometry args={[0.22, 0.035, 8, 16]} />
              <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={2.0} toneMapped={false} />
            </mesh>
          ))}
          {/* Lente focal emisora */}
          <mesh position={[0, 1.25, 0]}>
            <sphereGeometry args={[0.14, 14, 12]} />
            <meshStandardMaterial color="#f8fafc" emissive="#f59e0b" emissiveIntensity={2.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function MoverObstacle({ mover }: { mover: MoverFeature }) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const beaconRef = useRef<Group>(null);
  const pose = useRef<TrackFeature>({ ...mover, position: [...mover.position] });
  const nextKinematic = useRef({ x: mover.position[0], y: mover.position[1], z: mover.position[2] }).current;
  const height = mover.height ?? 1.3;
  const hazardTex = useMemo(() => getHazardTexture(), []);

  useFrame(() => {
    const now = performance.now();
    getMoverPoseInto(mover, now / 1000, pose.current);
    const body = bodyRef.current;
    if (body && typeof body.setNextKinematicTranslation === "function") {
      nextKinematic.x = pose.current.position[0];
      nextKinematic.y = pose.current.position[1];
      nextKinematic.z = pose.current.position[2];
      try {
        body.setNextKinematicTranslation(nextKinematic);
      } catch {
        return;
      }
    }
    if (beaconRef.current) {
      const pulse = 1 + Math.sin(now / 140) * 0.25;
      beaconRef.current.scale.set(pulse, 1, pulse);
    }
  });

  return (
    <RigidBody
      ref={bodyRef}
      type="kinematicPosition"
      colliders={false}
      position={mover.position}
      rotation={[0, mover.yaw, 0]}
    >
      <CuboidCollider
        args={[mover.width / 2, height / 2, mover.length / 2]}
        position={[0, height / 2, 0]}
        friction={0.2}
        restitution={0.45}
      />
      {/* Estructura metálica principal con bordes biselados industriales */}
      <mesh name={`MoverBody-${mover.key}`} position={[0, height / 2, 0]} castShadow>
        <boxGeometry args={[mover.width, height, mover.length]} />
        <meshStandardMaterial
          color="#0f172a"
          metalness={0.88}
          roughness={0.22}
        />
      </mesh>

      {/* Paneles frontal y posterior con franjas diagonales de peligro (Hazard Stripes) */}
      {[-mover.length / 2 - 0.01, mover.length / 2 + 0.01].map((z, idx) => (
        <mesh key={idx} position={[0, height / 2, z]}>
          <planeGeometry args={[mover.width * 0.92, height * 0.82]} />
          <meshStandardMaterial
            map={hazardTex}
            emissive="#eab308"
            emissiveMap={hazardTex}
            emissiveIntensity={0.65}
            roughness={0.3}
            metalness={0.7}
          />
        </mesh>
      ))}

      {/* Núcleos emisivos laterales en ámbar neón de advertencia */}
      {[-mover.width / 2, mover.width / 2].map((x) => (
        <mesh key={x} position={[x, height / 2, 0]}>
          <boxGeometry args={[0.08, height * 0.7, mover.length * 0.75]} />
          <meshStandardMaterial
            color="#f59e0b"
            emissive="#f59e0b"
            emissiveIntensity={2.8}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Cubierta superior reforzada */}
      <mesh position={[0, height + 0.03, 0]}>
        <boxGeometry args={[mover.width * 0.94, 0.06, mover.length * 0.94]} />
        <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.2} />
      </mesh>

      {/* Baliza luminosa superior pulsante en ámbar */}
      <group ref={beaconRef} position={[0, height + 0.18, 0]}>
        <mesh>
          <cylinderGeometry args={[0.22, 0.28, 0.24, 16]} />
          <meshStandardMaterial
            color="#fbbf24"
            emissive="#f59e0b"
            emissiveIntensity={3.5}
            toneMapped={false}
          />
        </mesh>
      </group>
    </RigidBody>
  );
}

function DangerZone({ zone }: { zone: DangerFeature }) {
  const material = useRef<MeshStandardMaterial>(null);

  useFrame(() => {
    if (!material.current) return;
    const live = isDangerLive(zone, performance.now() / 1000);
    material.current.opacity = live ? 0.38 : 0.12;
    material.current.emissiveIntensity = live ? 1.8 : 0.35;
  });

  return (
    <group position={zone.position} rotation={[0, zone.yaw, 0]}>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[zone.width, 0.03, zone.length]} />
        <meshStandardMaterial ref={material} color="#ef4444" emissive="#ef4444" emissiveIntensity={1.8} transparent opacity={0.38} depthWrite={false} toneMapped={false} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (zone.width / 2 + 0.4), 0.65, 0]}>
          <boxGeometry args={[0.16, 1.3, 0.16]} />
          <meshStandardMaterial color="#0f172a" emissive="#ef4444" emissiveIntensity={1.4} />
        </mesh>
      ))}
    </group>
  );
}

function ChicaneBoard({
  chicane,
  side,
  hazardTex,
}: {
  chicane: ChicaneFeature;
  side: number;
  hazardTex: ReturnType<typeof getHazardTexture>;
}) {
  const body = useRef<RapierRigidBody>(null);
  const offset = chicane.width / 2 - 1.2;
  const originX = chicane.position[0] + chicane.normalX * side * offset;
  const originZ = chicane.position[2] + chicane.normalZ * side * offset;
  const key = `${chicane.key}:${side}`;

  useEffect(() => {
    return () => registerLightBody(key, null);
  }, [key]);

  useFrame(() => {
    syncPlayerPosition(raceState.x, raceState.z);
    if (!body.current) return;
    const position = safeReadTranslation(body.current);
    if (isBehindPlayer(position.x, position.z, raceState.yaw, 38) || position.y < -2.5) {
      safeSetTranslation(body.current, originX, 0, originZ);
      safeSetLinvel(body.current, 0, 0, 0);
      safeSetAngvel(body.current, 0, 0, 0);
      safeSetYaw(body.current, chicane.yaw);
    }
  });

  return (
    <RigidBody
      ref={(instance) => {
        body.current = instance;
        registerLightBody(key, instance);
      }}
      type="dynamic"
      colliders={false}
      position={[originX, 0, originZ]}
      rotation={[0, chicane.yaw, 0]}
      linearDamping={0.3}
      angularDamping={0.7}
      ccd
      canSleep
    >
      <CuboidCollider args={[1.15, 1.35, 0.12]} position={[0, 1.35, 0]} friction={0.7} restitution={0.42} />
      <mesh position={[0, 1.35, 0]}>
        <boxGeometry args={[2.2, 2.2, 0.14]} />
        <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh position={[0, 1.35, 0.08]}>
        <planeGeometry args={[2.0, 2.0]} />
        <meshStandardMaterial map={hazardTex} emissive="#eab308" emissiveMap={hazardTex} emissiveIntensity={0.8} />
      </mesh>
      <mesh position={[-side * 0.45, 1.35, 0.12]} rotation={[0, 0, side * 0.65]}>
        <boxGeometry args={[0.28, 1.6, 0.06]} />
        <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={1.6} />
      </mesh>
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.1, 0.12, 0.45, 8]} />
        <meshStandardMaterial color="#334155" metalness={0.9} />
      </mesh>
      <mesh position={[0, 2.55, 0]}>
        <sphereGeometry args={[0.16, 12, 12]} />
        <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={3.0} toneMapped={false} />
      </mesh>
    </RigidBody>
  );
}

function ChicaneSign({ chicane }: { chicane: ChicaneFeature }) {
  const hazardTex = useMemo(() => getHazardTexture(), []);
  return (
    <group>
      {[-1, 1].map((side) => (
        <ChicaneBoard key={`${chicane.key}:${side}`} chicane={chicane} side={side} hazardTex={hazardTex} />
      ))}
    </group>
  );
}

export function DynamicObstacles({
  features,
  slot = "fixed",
}: {
  features: TrackFeatures;
  slot?: string | number;
}) {
  return (
    <group>
      {features.lasers.map((laser, index) => (
        <LaserObstacle key={`${slot}-laser-${index}`} laser={laser} />
      ))}
      {features.movers.map((mover, index) => (
        <MoverObstacle key={`${slot}-mover-${index}`} mover={mover} />
      ))}
      {features.dangerZones.map((zone, index) => (
        <DangerZone key={`${slot}-danger-${index}`} zone={zone} />
      ))}
      {features.chicanes.map((chicane, index) => (
        <ChicaneSign key={`${slot}-chicane-${index}`} chicane={chicane} />
      ))}
    </group>
  );
}
