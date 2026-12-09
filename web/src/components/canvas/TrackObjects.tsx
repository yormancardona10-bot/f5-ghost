"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import {
  BoxGeometry,
  ConeGeometry,
  DoubleSide,
  MathUtils,
  MeshStandardMaterial,
  Vector3,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
} from "three";
import { getDronePoseInto, type DroneFeature } from "@/lib/endless";
import { registerConeBody } from "@/lib/obstacleRegistry";
import {
  isBehindPlayer,
  safeReadTranslation,
  safeSetAngvel,
  safeSetLinvel,
  safeSetTranslation,
  safeSetYaw,
  syncPlayerPosition,
} from "@/lib/physicsSafety";
import { raceState } from "@/lib/raceState";
import type { PickupFeature, TrackFeature } from "@/lib/tracks";
import { useGameStore } from "@/store/useGameStore";

const MAX_CONE_INSTANCES = 32;
const CONE_GEOMETRY = new ConeGeometry(0.32, 0.9, 12);
const CONE_BASE_GEOMETRY = new BoxGeometry(0.56, 0.08, 0.56);
const CONE_MATERIAL = new MeshStandardMaterial({
  color: "#f97316",
  emissive: "#ea580c",
  emissiveIntensity: 0.35,
  roughness: 0.65,
});
const CONE_BASE_MATERIAL = new MeshStandardMaterial({ color: "#f8fafc", roughness: 0.8 });

export function ConeInstances({ cones }: { cones: TrackFeature[] }) {
  const bodies = useRef<(RapierRigidBody | null)[]>([]);
  const items = useMemo(() => cones.slice(0, MAX_CONE_INSTANCES), [cones]);

  useEffect(() => {
    return () => {
      for (const cone of items) registerConeBody(cone.key, null);
    };
  }, [items]);

  useFrame(() => {
    syncPlayerPosition(raceState.x, raceState.z);
    for (let index = 0; index < items.length; index += 1) {
      const body = bodies.current[index];
      if (!body) continue;
      const position = safeReadTranslation(body);
      const cone = items[index];
      if (isBehindPlayer(position.x, position.z, raceState.yaw, 38) || position.y < -2.5) {
        safeSetTranslation(body, cone.position[0], 0.5, cone.position[2]);
        safeSetLinvel(body, 0, 0, 0);
        safeSetAngvel(body, 0, 0, 0);
        safeSetYaw(body, cone.yaw);
      }
    }
  });

  return (
    <group>
      {items.map((cone, index) => (
        <RigidBody
          key={cone.key}
          ref={(body) => {
            bodies.current[index] = body;
            registerConeBody(cone.key, body);
          }}
          type="dynamic"
          colliders={false}
          position={[cone.position[0], 0.5, cone.position[2]]}
          rotation={[0, cone.yaw, 0]}
          linearDamping={0.22}
          angularDamping={0.55}
          ccd
          canSleep
        >
          <CuboidCollider args={[0.3, 0.46, 0.3]} friction={0.75} restitution={0.48} />
          <mesh geometry={CONE_GEOMETRY} material={CONE_MATERIAL} castShadow />
          <mesh geometry={CONE_BASE_GEOMETRY} material={CONE_BASE_MATERIAL} position={[0, -0.39, 0]} castShadow />
        </RigidBody>
      ))}
    </group>
  );
}

export function PickupObject({ pickup }: { pickup: PickupFeature }) {
  const group = useRef<Group>(null);
  const collected = useGameStore((state) => state.collectedPickups.includes(pickup.key));
  const collectedAt = useRef(0);
  const origin = useRef(new Vector3(pickup.position[0], 1.25, pickup.position[2]));
  const target = useRef(new Vector3());
  const color = pickup.kind === "repair" ? "#34d399" : "#22d3ee";

  useEffect(() => {
    const node = group.current;
    if (!node) return;
    origin.current.set(pickup.position[0], 1.25, pickup.position[2]);
    node.position.copy(origin.current);
    node.scale.setScalar(1);
    node.visible = true;
    collectedAt.current = 0;
  }, [pickup.key, pickup.position]);

  useEffect(() => {
    if (!collected || !group.current) return;
    collectedAt.current = performance.now();
    origin.current.copy(group.current.position);
    target.current.set(raceState.x, raceState.y + 0.85, raceState.z);
  }, [collected]);

  useFrame(({ clock }, rawDelta) => {
    const node = group.current;
    if (!node) return;
    if (collected) {
      const progress = MathUtils.clamp((performance.now() - collectedAt.current) / 260, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      node.position.set(
        MathUtils.lerp(origin.current.x, target.current.x, eased),
        MathUtils.lerp(origin.current.y, target.current.y, eased),
        MathUtils.lerp(origin.current.z, target.current.z, eased),
      );
      node.scale.setScalar(Math.max(0.001, 1 + Math.sin(progress * Math.PI) * 0.65 - progress));
      node.rotation.y += Math.min(rawDelta, 0.033) * 8;
      node.visible = progress < 1;
      return;
    }
    node.rotation.y += Math.min(rawDelta, 0.033) * 1.3;
    node.position.y = 1.25 + Math.sin(clock.elapsedTime * 2.4) * 0.18;
  });

  return (
    <group ref={group} position={[pickup.position[0], 1.25, pickup.position[2]]}>
      {/* Cristal facetado con aura holográfica */}
      <mesh>
        <icosahedronGeometry args={[0.55, 0]} />
        <meshPhysicalMaterial
          color={color}
          emissive={color}
          emissiveIntensity={2.2}
          metalness={0.7}
          roughness={0.12}
          clearcoat={1.0}
          clearcoatRoughness={0.08}
          toneMapped={false}
        />
      </mesh>
      {/* Anillos orbitales de energía */}
      <mesh rotation={[Math.PI / 3, Math.PI / 4, 0]}>
        <torusGeometry args={[0.82, 0.03, 10, 32]} />
        <meshStandardMaterial color="#f8fafc" emissive={color} emissiveIntensity={3.0} toneMapped={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 3, -Math.PI / 4, 0]}>
        <torusGeometry args={[0.92, 0.02, 10, 32]} />
        <meshStandardMaterial color="#f8fafc" emissive={color} emissiveIntensity={2.5} toneMapped={false} />
      </mesh>

      {pickup.kind === "repair" ? (
        <>
          <mesh position={[0, 0, 0.65]}>
            <boxGeometry args={[0.16, 0.64, 0.04]} />
            <meshBasicMaterial color="#f8fafc" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, 0.65]}>
            <boxGeometry args={[0.64, 0.16, 0.04]} />
            <meshBasicMaterial color="#f8fafc" toneMapped={false} />
          </mesh>
        </>
      ) : (
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.75, 0.06, 8, 24]} />
          <meshStandardMaterial color="#e0f2fe" emissive="#22d3ee" emissiveIntensity={2.8} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

export function DroneObject({ drone }: { drone: DroneFeature }) {
  const group = useRef<Group>(null);
  const beacon = useRef<Group>(null);
  const pose = useRef<TrackFeature>({
    key: drone.key,
    position: [0, 0, 0],
    yaw: 0,
    dirX: 0,
    dirZ: 0,
    normalX: 0,
    normalZ: 0,
  });
  useFrame(() => {
    const node = group.current;
    if (!node) return;
    const now = performance.now();
    getDronePoseInto(drone, now / 1000, pose.current);
    node.position.set(pose.current.position[0], 1.15, pose.current.position[2]);
    node.rotation.set(0, pose.current.yaw, 0);
    if (beacon.current) {
      const pulse = 1 + Math.sin(now / 110) * 0.22;
      beacon.current.scale.setScalar(pulse);
    }
  });

  return (
    <group ref={group} name={`Drone-${drone.key}`} position={[drone.position[0], 1.15, drone.position[2]]}>
      {/* Fuselaje principal */}
      <mesh>
        <boxGeometry args={[drone.width, 0.38, 1.4]} />
        <meshStandardMaterial
          color="#0f172a"
          metalness={0.88}
          roughness={0.22}
          emissive="#0284c7"
          emissiveIntensity={0.4}
        />
      </mesh>
      {/* Cubierta superior aerodinámica */}
      <mesh position={[0, 0.26, 0]}>
        <boxGeometry args={[drone.width * 0.75, 0.14, 1.05]} />
        <meshStandardMaterial color="#f59e0b" emissive="#f97316" emissiveIntensity={1.2} />
      </mesh>
      {/* 4 Propulsores de iones en las esquinas */}
      {[-1, 1].flatMap((xSide) =>
        [-0.5, 0.5].map((zPos) => (
          <group key={`${xSide}-${zPos}`} position={[xSide * (drone.width / 2), 0, zPos]}>
            <mesh>
              <cylinderGeometry args={[0.2, 0.2, 0.16, 12]} />
              <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh position={[0, -0.09, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.18, 0.04, 8, 16]} />
              <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={3.2} toneMapped={false} />
            </mesh>
          </group>
        )),
      )}
      {/* Baliza estroboscópica de peligro */}
      <group ref={beacon} position={[0, 0.48, 0]}>
        <mesh>
          <sphereGeometry args={[0.2, 14, 14]} />
          <meshBasicMaterial color="#ef4444" toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

export function HealingBurst() {
  const effect = useGameStore((state) => state.healEffect);
  const group = useRef<Group>(null);
  const ring = useRef<Mesh>(null);
  const ringMaterial = useRef<MeshBasicMaterial>(null);
  const particles = useRef<Group>(null);
  const startedAt = useRef(0);

  useEffect(() => {
    if (effect) startedAt.current = performance.now();
  }, [effect]);

  useFrame(() => {
    const node = group.current;
    if (!node) return;
    const progress = (performance.now() - startedAt.current) / 600;
    const active = effect !== null && progress >= 0 && progress <= 1;
    node.visible = active;
    if (!active) return;
    const eased = 1 - Math.pow(1 - progress, 3);
    if (ring.current) {
      ring.current.scale.setScalar(0.35 + eased * 3.4);
      ring.current.rotation.z = progress * 1.6;
    }
    if (ringMaterial.current) ringMaterial.current.opacity = 0.8 * (1 - progress);
    if (particles.current) {
      const children = particles.current.children;
      for (let index = 0; index < children.length; index += 1) {
        const particle = children[index] as Mesh;
        const angle = (index / children.length) * Math.PI * 2;
        const radius = 0.55 + eased * 1.25;
        particle.position.set(
          Math.cos(angle) * radius,
          0.15 + eased * (1.5 + (index % 3) * 0.25),
          Math.sin(angle) * radius,
        );
        particle.scale.setScalar(0.16 * (1 - progress));
      }
    }
  });

  return (
    <group ref={group} visible={false}>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]}>
        <ringGeometry args={[0.9, 1.05, 48]} />
        <meshBasicMaterial
          ref={ringMaterial}
          color="#34d399"
          transparent
          opacity={0}
          depthWrite={false}
          side={DoubleSide}
          toneMapped={false}
        />
      </mesh>
      <group ref={particles}>
        {Array.from({ length: 10 }, (_, index) => (
          <mesh key={index}>
            <sphereGeometry args={[1, 8, 8]} />
            <meshBasicMaterial color={index % 2 === 0 ? "#6ee7b7" : "#a7f3d0"} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
