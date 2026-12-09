"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  DoubleSide,
  InstancedMesh,
  MathUtils,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  Vector3,
  type Group,
} from "three";
import {
  ENDLESS_CHUNK_LENGTH,
  ENDLESS_ROAD_WIDTH,
  ENDLESS_WALL_OFFSET,
  endlessPose,
  getEndlessChunks,
  getEndlessFeatures,
} from "@/lib/endless";
import { createOpacityGeometry, enableInstanceOpacity } from "@/lib/instanceOpacity";
import { getWetAsphaltTextures } from "@/lib/proceduralTextures";
import { GUIDE_AHEAD_MAX_M, isGuideAhead, liveTelemetry, raceState } from "@/lib/raceState";
import { AnimatedChevronPad } from "./AnimatedChevrons";
import { AtmosphericEnvironment } from "./AtmosphericEnvironment";
import { DynamicObstacles } from "./DynamicObstacles";
import { GantryFinishArch } from "./GantryFinishArch";
import { NeonTerrain } from "./NeonTerrain";
import { ConeInstances, DroneObject, PickupObject } from "./TrackObjects";

const ARROW_COUNT = 12;
const DASH_COUNT = 40;
const BARRIER_SEGMENTS = 24;
const DECOR_CULL_BEHIND_M = 35;
const AXIS_X = new Vector3(1, 0, 0);
const AXIS_Y = new Vector3(0, 1, 0);
const ARROW_TILT = new Quaternion().setFromAxisAngle(AXIS_X, -Math.PI / 2);

const BARRIER_GEOMETRY = new BoxGeometry(1, 1, 1);
const DASH_GEOMETRY = new BoxGeometry(0.16, 0.03, 2.6);
const ARROW_GEOMETRY = new ConeGeometry(1, 2.4, 3);

let roadMaterialInstance: MeshStandardMaterial | null = null;
function getRoadMaterial(): MeshStandardMaterial {
  if (roadMaterialInstance) return roadMaterialInstance;
  const asphalt = getWetAsphaltTextures();
  roadMaterialInstance = new MeshStandardMaterial({
    color: "#152039",
    map: asphalt.map,
    roughnessMap: asphalt.roughnessMap,
    bumpMap: asphalt.bumpMap,
    bumpScale: 0.04,
    roughness: 0.35,
    metalness: 0.45,
    side: DoubleSide,
  });
  return roadMaterialInstance;
}
const GRAVEL_MATERIAL = new MeshStandardMaterial({ color: "#5b513d", roughness: 1, side: DoubleSide });
const LEFT_BARRIER_MATERIAL = new MeshStandardMaterial({ color: "#22d3ee", emissive: "#22d3ee", emissiveIntensity: 1.1, metalness: 0.6, roughness: 0.35 });
const RIGHT_BARRIER_MATERIAL = new MeshStandardMaterial({ color: "#e879f9", emissive: "#e879f9", emissiveIntensity: 1.1, metalness: 0.6, roughness: 0.35 });
const DASH_A_MATERIAL = new MeshStandardMaterial({ color: "#22d3ee", emissive: "#22d3ee", emissiveIntensity: 1.2, toneMapped: false });
const DASH_B_MATERIAL = new MeshStandardMaterial({ color: "#e2e8f0", emissive: "#e2e8f0", emissiveIntensity: 1.2, toneMapped: false });
const ARROW_MATERIAL = new MeshStandardMaterial({ color: "#22d3ee", emissive: "#22d3ee", emissiveIntensity: 2.2, toneMapped: false });

enableInstanceOpacity(DASH_A_MATERIAL);
enableInstanceOpacity(DASH_B_MATERIAL);
enableInstanceOpacity(ARROW_MATERIAL);

const stripCache = new Map<string, BufferGeometry>();
const STRIP_SAMPLES = 32;

function createStripGeometry(samples: number): BufferGeometry {
  const indices: number[] = [];
  for (let index = 0; index < samples; index += 1) {
    const a = index * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array((samples + 1) * 6), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array((samples + 1) * 4), 2));
  geometry.setIndex(indices);
  return geometry;
}

function updateStrip(
  geometry: BufferGeometry,
  start: number,
  end: number,
  width: number,
  offset: number,
  samples = STRIP_SAMPLES,
): void {
  const attribute = geometry.getAttribute("position") as BufferAttribute;
  const positions = attribute.array as Float32Array;
  const uvAttribute = geometry.getAttribute("uv") as BufferAttribute;
  const uvs = uvAttribute ? (uvAttribute.array as Float32Array) : null;

  for (let index = 0; index <= samples; index += 1) {
    const distance = start + ((end - start) * index) / samples;
    const left = endlessPose(distance, offset - width / 2);
    const right = endlessPose(distance, offset + width / 2);
    const cursor = index * 6;
    positions[cursor] = left.position[0];
    positions[cursor + 1] = 0.03;
    positions[cursor + 2] = left.position[2];
    positions[cursor + 3] = right.position[0];
    positions[cursor + 4] = 0.03;
    positions[cursor + 5] = right.position[2];

    if (uvs) {
      const uvCursor = index * 4;
      uvs[uvCursor] = 0;
      uvs[uvCursor + 1] = distance * 0.08;
      uvs[uvCursor + 2] = 1;
      uvs[uvCursor + 3] = distance * 0.08;
    }
  }
  attribute.needsUpdate = true;
  if (uvAttribute) uvAttribute.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
}

function cachedStrip(
  key: string,
  start: number,
  end: number,
  width: number,
  offset: number,
): BufferGeometry {
  let geometry = stripCache.get(key);
  if (!geometry) {
    geometry = createStripGeometry(STRIP_SAMPLES);
    stripCache.set(key, geometry);
  }
  updateStrip(geometry, start, end, width, offset);
  return geometry;
}

type Barrier = {
  key: string;
  position: [number, number, number];
  yaw: number;
  length: number;
  side: "left" | "right";
};

type EndlessGuideItem = {
  position: [number, number, number];
  quaternion?: Quaternion;
  yaw?: number;
  distance: number;
};

function AnimatedEndlessGuides({
  items,
  geometry,
  material,
  maxAhead,
}: {
  items: EndlessGuideItem[];
  geometry: BufferGeometry;
  material: MeshStandardMaterial;
  maxAhead: number;
}) {
  const ref = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const prepared = useMemo(() => createOpacityGeometry(geometry, items.length), [geometry, items.length]);
  useEffect(() => () => prepared.geometry.dispose(), [prepared.geometry]);
  const fade = useRef(new Float32Array(items.length));
  const opacityAttribute = prepared.geometry.getAttribute("instanceOpacity");

  const write = useCallback(
    (guide: number, delta: number) => {
      const blend = 1 - Math.exp(-18 * delta);
      let anyVisible = false;
      for (let index = 0; index < items.length; index += 1) {
        const item = items[index];
        const target = isGuideAhead(item.distance, guide, 0, maxAhead) ? 1 : 0;
        const next = MathUtils.lerp(fade.current[index], target, blend);
        fade.current[index] = next < 0.01 ? 0 : next;
        dummy.position.set(item.position[0], item.position[1], item.position[2]);
        if (item.quaternion) dummy.quaternion.copy(item.quaternion);
        else dummy.rotation.set(0, item.yaw ?? 0, 0);
        dummy.scale.setScalar(fade.current[index]);
        dummy.updateMatrix();
        ref.current?.setMatrixAt(index, dummy.matrix);
        prepared.opacity[index] = fade.current[index];
        if (fade.current[index] > 0.01) anyVisible = true;
      }
      if (ref.current) {
        ref.current.instanceMatrix.needsUpdate = true;
        ref.current.visible = anyVisible;
      }
      opacityAttribute.needsUpdate = true;
    },
    [items, dummy, maxAhead, prepared, opacityAttribute],
  );

  useLayoutEffect(() => {
    fade.current.fill(0);
    write(liveTelemetry.distanceM, 0);
  }, [write]);

  useFrame((_, delta) => {
    write(liveTelemetry.distanceM, Math.min(delta, 0.033));
  });

  return (
    <instancedMesh
      ref={ref}
      args={[prepared.geometry, material, items.length]}
      frustumCulled={false}
      dispose={null}
    />
  );
}

function EndlessChunk({ index, slot }: { index: number; slot: number }) {
  const start = index * ENDLESS_CHUNK_LENGTH;
  const end = start + ENDLESS_CHUNK_LENGTH;
  const road = useMemo(
    () => cachedStrip(`road-${slot}`, start, end, ENDLESS_ROAD_WIDTH, 0),
    [slot, start, end],
  );
  const leftGravel = useMemo(
    () => cachedStrip(`gravel-l-${slot}`, start, end, 3.2, -(ENDLESS_ROAD_WIDTH / 2 + 1.6)),
    [slot, start, end],
  );
  const rightGravel = useMemo(
    () => cachedStrip(`gravel-r-${slot}`, start, end, 3.2, ENDLESS_ROAD_WIDTH / 2 + 1.6),
    [slot, start, end],
  );
  const features = useMemo(() => getEndlessFeatures(index), [index]);
  const arrows = useMemo(
    () =>
      Array.from({ length: ARROW_COUNT }, (_, arrowIndex) => {
        const distance = start + 10 + arrowIndex * 20;
        const pose = endlessPose(distance);
        return {
          distance,
          pose,
          quaternion: new Quaternion().setFromAxisAngle(AXIS_Y, pose.yaw).multiply(ARROW_TILT),
        };
      }),
    [start],
  );
  const dashes = useMemo(
    () =>
      Array.from({ length: DASH_COUNT }, (_, dashIndex) => {
        const distance = start + dashIndex * 6;
        return { distance, pose: endlessPose(distance) };
      }),
    [start],
  );
  const gate = useMemo(() => endlessPose(start), [start]);
  const barriers = useMemo<Barrier[]>(() => {
    const segments: Barrier[] = [];
    for (let segmentIndex = 0; segmentIndex < BARRIER_SEGMENTS; segmentIndex += 1) {
      const s0 = start + (segmentIndex * ENDLESS_CHUNK_LENGTH) / BARRIER_SEGMENTS;
      const s1 = start + ((segmentIndex + 1) * ENDLESS_CHUNK_LENGTH) / BARRIER_SEGMENTS;
      for (const side of [1, -1] as const) {
        const from = endlessPose(s0, ENDLESS_WALL_OFFSET * side);
        const to = endlessPose(s1, ENDLESS_WALL_OFFSET * side);
        const dx = to.position[0] - from.position[0];
        const dz = to.position[2] - from.position[2];
        const length = Math.hypot(dx, dz) || 0.001;
        segments.push({
          key: `endless-wall-${slot}-${segmentIndex}-${side}`,
          position: [
            (from.position[0] + to.position[0]) / 2,
            0.55,
            (from.position[2] + to.position[2]) / 2,
          ],
          yaw: Math.atan2(-dx / length, -dz / length),
          length: length * 1.04,
          side: side === 1 ? "left" : "right",
        });
      }
    }
    return segments;
  }, [slot, start]);

  const leftBarriers = useRef<InstancedMesh>(null);
  const rightBarriers = useRef<InstancedMesh>(null);
  const decorRef = useRef<Group>(null);
  const dummy = useMemo(() => new Object3D(), []);

  useFrame(() => {
    if (decorRef.current) {
      decorRef.current.visible = liveTelemetry.distanceM - end <= DECOR_CULL_BEHIND_M;
    }
  });

  const dashItems = useMemo(() => {
    const even: EndlessGuideItem[] = [];
    const odd: EndlessGuideItem[] = [];
    dashes.forEach((dash, dashIndex) => {
      const item: EndlessGuideItem = {
        position: [dash.pose.position[0], 0.05, dash.pose.position[2]],
        yaw: dash.pose.yaw,
        distance: dash.distance,
      };
      if (dashIndex % 2 === 0) even.push(item);
      else odd.push(item);
    });
    return { even, odd };
  }, [dashes]);

  const arrowItems = useMemo<EndlessGuideItem[]>(
    () =>
      arrows.map((arrow) => ({
        position: [arrow.pose.position[0], 0.07, arrow.pose.position[2]],
        quaternion: arrow.quaternion,
        distance: arrow.distance,
      })),
    [arrows],
  );

  useLayoutEffect(() => {
    let leftIndex = 0;
    let rightIndex = 0;
    for (const barrier of barriers) {
      dummy.position.set(barrier.position[0], barrier.position[1], barrier.position[2]);
      dummy.rotation.set(0, barrier.yaw, 0);
      dummy.scale.set(1.4, 1.1, barrier.length);
      dummy.updateMatrix();
      if (barrier.side === "left") {
        leftBarriers.current?.setMatrixAt(leftIndex++, dummy.matrix);
      } else {
        rightBarriers.current?.setMatrixAt(rightIndex++, dummy.matrix);
      }
    }
    if (leftBarriers.current) leftBarriers.current.instanceMatrix.needsUpdate = true;
    if (rightBarriers.current) rightBarriers.current.instanceMatrix.needsUpdate = true;
  }, [barriers, dummy]);

  return (
    <group>
      <group ref={decorRef}>
      <mesh geometry={road} material={getRoadMaterial()} receiveShadow frustumCulled={false} dispose={null} />
      <mesh geometry={leftGravel} material={GRAVEL_MATERIAL} receiveShadow frustumCulled={false} dispose={null} />
      <mesh geometry={rightGravel} material={GRAVEL_MATERIAL} receiveShadow frustumCulled={false} dispose={null} />

      <RigidBody type="fixed" colliders={false}>
        {barriers.map((barrier) => (
          <CuboidCollider
            key={barrier.key}
            args={[0.7, 0.55, barrier.length / 2]}
            position={barrier.position}
            rotation={[0, barrier.yaw, 0]}
            friction={0.1}
            restitution={0.2}
          />
        ))}
      </RigidBody>

      <instancedMesh
        ref={leftBarriers}
        args={[BARRIER_GEOMETRY, LEFT_BARRIER_MATERIAL, BARRIER_SEGMENTS]}
        frustumCulled={false}
        dispose={null}
      />
      <instancedMesh
        ref={rightBarriers}
        args={[BARRIER_GEOMETRY, RIGHT_BARRIER_MATERIAL, BARRIER_SEGMENTS]}
        frustumCulled={false}
        dispose={null}
      />
      <AnimatedEndlessGuides items={dashItems.even} geometry={DASH_GEOMETRY} material={DASH_A_MATERIAL} maxAhead={140} />
      <AnimatedEndlessGuides items={dashItems.odd} geometry={DASH_GEOMETRY} material={DASH_B_MATERIAL} maxAhead={140} />
      <AnimatedEndlessGuides items={arrowItems} geometry={ARROW_GEOMETRY} material={ARROW_MATERIAL} maxAhead={GUIDE_AHEAD_MAX_M} />

      {index === 0 ? (
        <GantryFinishArch
          width={ENDLESS_ROAD_WIDTH}
          position={gate.position}
          yaw={gate.yaw}
        />
      ) : null}

      {features.boostPads.map((pad, featureIndex) => (
        <group key={`${slot}-boost-${featureIndex}`} position={pad.position} rotation={[0, pad.yaw, 0]}>
          <mesh position={[0, 0.03, 0]}>
            <boxGeometry args={[pad.width + 0.4, 0.04, pad.length + 0.4]} />
            <meshStandardMaterial color="#082f49" metalness={0.8} roughness={0.2} />
          </mesh>
          <AnimatedChevronPad width={pad.width} length={pad.length} color="#22d3ee" />
        </group>
      ))}

      {features.ramps.map((ramp, featureIndex) => {
        const angle = (ramp.angle * Math.PI) / 180;
        const centerY = Math.sin(angle) * (ramp.length / 2) * 0.45;
        return (
          <group key={`${slot}-ramp-${featureIndex}`}>
            <group position={ramp.position} rotation={[0, ramp.yaw, 0]}>
              <mesh position={[0, centerY, 0]} rotation={[angle, 0, 0]} castShadow>
                <boxGeometry args={[ramp.width, 0.3, ramp.length]} />
                <meshStandardMaterial color="#e879f9" emissive="#e879f9" emissiveIntensity={0.65} metalness={0.45} roughness={0.35} />
              </mesh>
              <group position={[0, centerY + 0.16, 0]} rotation={[angle, 0, 0]}>
                <AnimatedChevronPad width={ramp.width * 0.8} length={ramp.length * 0.9} color="#f0abfc" speed={3.0} />
              </group>
            </group>
            <RigidBody type="fixed" colliders={false} position={ramp.position} rotation={[0, ramp.yaw, 0]}>
              <CuboidCollider
                args={[ramp.width / 2, 0.15, ramp.length / 2]}
                position={[0, centerY, 0]}
                rotation={[angle, 0, 0]}
                friction={0.05}
                restitution={0.1}
              />
            </RigidBody>
          </group>
        );
      })}

      <ConeInstances cones={features.cones} />

      <DynamicObstacles features={features} slot={slot} />
      {features.pickups.map((pickup, featureIndex) => (
        <PickupObject key={`${slot}-pickup-${featureIndex}`} pickup={pickup} />
      ))}

      {features.drones.map((drone, featureIndex) => (
        <DroneObject key={`${slot}-drone-${featureIndex}`} drone={drone} />
      ))}
      </group>
    </group>
  );
}

export function EndlessTrackScene({ children }: { children?: ReactNode }) {
  const [base, setBase] = useState(0);
  const baseRef = useRef(0);
  const pendingChunk = useRef(0);
  const pendingSince = useRef(0);
  const baseUpdateScheduled = useRef(false);
  const mounted = useRef(true);

  useFrame(() => {
    if (raceState.airborne) return;
    const chunk = Math.floor(Math.max(0, liveTelemetry.distanceM) / ENDLESS_CHUNK_LENGTH);
    if (chunk !== pendingChunk.current) {
      pendingChunk.current = chunk;
      pendingSince.current = performance.now();
    }
    if (pendingChunk.current === baseRef.current || baseUpdateScheduled.current) return;
    if (performance.now() - pendingSince.current < 180) return;
    baseRef.current = pendingChunk.current;
    baseUpdateScheduled.current = true;
    queueMicrotask(() => {
      baseUpdateScheduled.current = false;
      if (mounted.current) setBase(baseRef.current);
    });
  });

  const chunks = useMemo(() => getEndlessChunks(base * ENDLESS_CHUNK_LENGTH), [base]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      for (const [key, geometry] of stripCache) {
        stripCache.delete(key);
        geometry.dispose();
      }
    };
  }, []);

  return (
    <group>
      <AtmosphericEnvironment track="cyber" />
      <NeonTerrain edgeColor="#22d3ee" accentColor="#e879f9" fogColor="#020617" />
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={[800, 0.15, 800]}
          position={[0, -0.23, -base * ENDLESS_CHUNK_LENGTH]}
          friction={0.1}
          restitution={0.2}
        />
      </RigidBody>
      {chunks.map((chunk, slot) => (
        <EndlessChunk key={slot} slot={slot} index={chunk} />
      ))}
      {children}
    </group>
  );
}
