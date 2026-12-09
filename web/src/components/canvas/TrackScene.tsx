"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  ConeGeometry,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  MathUtils,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  Vector3,
} from "three";
import { createOpacityGeometry, enableInstanceOpacity } from "@/lib/instanceOpacity";
import {
  getCurbTextures,
  getTechnicalTrackTextures,
  getWetAsphaltTextures,
} from "@/lib/proceduralTextures";
import { GUIDE_AHEAD_MAX_M, isGuideAhead, liveTelemetry } from "@/lib/raceState";
import {
  CHECKPOINT_TIMES,
  GRID_LATERAL_SPACING,
  GRID_SLOTS,
  TRACKS,
  getBarrierSegments,
  getGridPose,
  getTrackCurve,
  getTrackFeatures,
  getTrackLength,
  type TrackDefinition,
  type TrackId,
} from "@/lib/tracks";
import { useGameStore } from "@/store/useGameStore";
import { AnimatedChevronPad } from "./AnimatedChevrons";
import { AtmosphericEnvironment } from "./AtmosphericEnvironment";
import { DynamicObstacles } from "./DynamicObstacles";
import { GantryFinishArch } from "./GantryFinishArch";
import { NeonTerrain } from "./NeonTerrain";
import { ConeInstances, PickupObject } from "./TrackObjects";

const DECOR_CULL_BEHIND_M = 35;
const AXIS_X = new Vector3(1, 0, 0);
const AXIS_Y = new Vector3(0, 1, 0);
const ARROW_TILT = new Quaternion().setFromAxisAngle(AXIS_X, -Math.PI / 2);

const BARRIER_GEOMETRY = new BoxGeometry(1, 1, 1);
const ARROW_GEOMETRY = new ConeGeometry(0.9, 2.2, 3);
const DASH_GEOMETRY = new BoxGeometry(0.12, 0.02, 2.4);
const CURB_GEOMETRY = new BoxGeometry(1.2, 0.06, 1.2);
const BLOCK_GEOMETRY = new BoxGeometry(9, 1, 9);
const GRID_OUTER_GEOMETRY = new BoxGeometry(GRID_LATERAL_SPACING - 0.2, 0.006, 6.4);
const GRID_INNER_GEOMETRY = new BoxGeometry(GRID_LATERAL_SPACING - 0.9, 0.008, 5.3);
const GRID_STRIPE_GEOMETRY = new BoxGeometry(0.12, 0.01, 4.8);
const CHECKPOINT_POST_GEOMETRY = new BoxGeometry(0.2, 3.2, 0.2);
const CHECKPOINT_POST_MATERIALS = {
  green: new MeshStandardMaterial({ color: "#a3e635", emissive: "#a3e635", emissiveIntensity: 1.8, toneMapped: false }),
  amber: new MeshStandardMaterial({ color: "#fbbf24", emissive: "#fbbf24", emissiveIntensity: 1.8, toneMapped: false }),
  violet: new MeshStandardMaterial({ color: "#8b5cf6", emissive: "#8b5cf6", emissiveIntensity: 1.8, toneMapped: false }),
};

const stripCache = new Map<string, BufferGeometry>();

type TrackMaterials = {
  ground: MeshStandardMaterial;
  road: MeshStandardMaterial;
  gravel: MeshStandardMaterial;
  leftEdge: MeshStandardMaterial;
  rightEdge: MeshStandardMaterial;
  curb: MeshStandardMaterial;
  barrierLeft: MeshStandardMaterial;
  barrierRight: MeshStandardMaterial;
  arrow: MeshStandardMaterial;
  dashA: MeshStandardMaterial;
  dashB: MeshStandardMaterial;
  curbRed: MeshStandardMaterial;
  curbWhite: MeshStandardMaterial;
  gridDark: MeshStandardMaterial;
  gridWhite: MeshStandardMaterial;
  gridNeon: MeshStandardMaterial;
  block: MeshStandardMaterial;
};

const materialCache = new Map<TrackId, TrackMaterials>();

function getTrackMaterials(track: TrackId, definition: TrackDefinition): TrackMaterials {
  const cached = materialCache.get(track);
  if (cached) return cached;
  const cyber = track === "cyber";
  const asphalt = cyber ? getWetAsphaltTextures() : getTechnicalTrackTextures();
  const curbTex = getCurbTextures(cyber ? definition.edgeColor : "#ef4444", "#f8fafc");

  const materials: TrackMaterials = {
    ground: new MeshStandardMaterial({ color: cyber ? "#070b17" : "#111827", roughness: 0.9 }),
    road: new MeshStandardMaterial({
      color: definition.roadColor,
      map: asphalt.map,
      roughnessMap: asphalt.roughnessMap,
      bumpMap: asphalt.bumpMap,
      bumpScale: cyber ? 0.04 : 0.025,
      roughness: cyber ? 0.35 : 0.82,
      metalness: cyber ? 0.45 : 0.08,
      side: DoubleSide,
    }),
    gravel: new MeshStandardMaterial({ color: cyber ? "#57513d" : "#615844", roughness: 1, side: DoubleSide }),
    leftEdge: new MeshStandardMaterial({ color: definition.edgeColor, emissive: definition.edgeColor, emissiveIntensity: 2.8, toneMapped: false, side: DoubleSide }),
    rightEdge: new MeshStandardMaterial({ color: definition.accentColor, emissive: definition.accentColor, emissiveIntensity: 2.8, toneMapped: false, side: DoubleSide }),
    curb: new MeshStandardMaterial({
      map: curbTex,
      roughness: 0.65,
      metalness: 0.15,
      side: DoubleSide,
    }),
    barrierLeft: new MeshStandardMaterial({ color: definition.edgeColor, emissive: definition.edgeColor, emissiveIntensity: 1.1, metalness: 0.6, roughness: 0.35 }),
    barrierRight: new MeshStandardMaterial({ color: definition.accentColor, emissive: definition.accentColor, emissiveIntensity: 1.1, metalness: 0.6, roughness: 0.35 }),
    arrow: new MeshStandardMaterial({ color: definition.edgeColor, emissive: definition.edgeColor, emissiveIntensity: 2.2, toneMapped: false }),
    dashA: new MeshStandardMaterial({ color: definition.edgeColor, emissive: definition.edgeColor, emissiveIntensity: 1.2, toneMapped: false }),
    dashB: new MeshStandardMaterial({ color: definition.accentColor, emissive: definition.accentColor, emissiveIntensity: 1.2, toneMapped: false }),
    curbRed: new MeshStandardMaterial({ color: "#ef4444", emissive: "#ef4444", emissiveIntensity: 0.35, roughness: 0.6 }),
    curbWhite: new MeshStandardMaterial({ color: "#f8fafc", emissive: "#f8fafc", emissiveIntensity: 0.35, roughness: 0.6 }),
    gridDark: new MeshStandardMaterial({ color: "#0b1220", roughness: 0.65, metalness: 0.1 }),
    gridWhite: new MeshStandardMaterial({ color: "#f8fafc", emissive: "#e2e8f0", emissiveIntensity: 0.45, roughness: 0.6 }),
    gridNeon: new MeshStandardMaterial({ color: definition.edgeColor, emissive: definition.edgeColor, emissiveIntensity: 2.0, toneMapped: false }),
    block: new MeshStandardMaterial({ color: cyber ? "#0f172a" : "#1f2937", metalness: cyber ? 0.7 : 0.15, roughness: 0.5, emissive: cyber ? definition.accentColor : "#000000", emissiveIntensity: cyber ? 0.18 : 0 }),
  };
  enableInstanceOpacity(materials.arrow);
  enableInstanceOpacity(materials.dashA);
  enableInstanceOpacity(materials.dashB);
  materialCache.set(track, materials);
  return materials;
}

function buildStrip(curve: CatmullRomCurve3, width: number, offset: number, samples = 420): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const point = new Vector3();
  const tangent = new Vector3();
  const normal = new Vector3();
  const center = new Vector3();
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    curve.getPointAt(t, point);
    curve.getTangentAt(t, tangent).normalize();
    normal.set(-tangent.z, 0, tangent.x).normalize();
    center.copy(point).addScaledVector(normal, offset);
    positions.push(
      center.x - normal.x * (width / 2),
      0.03,
      center.z - normal.z * (width / 2),
      center.x + normal.x * (width / 2),
      0.03,
      center.z + normal.z * (width / 2),
    );
    uvs.push(0, t * 40, 1, t * 40);
  }
  for (let i = 0; i < samples; i += 1) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function cachedStrip(key: string, curve: CatmullRomCurve3, width: number, offset: number): BufferGeometry {
  const cached = stripCache.get(key);
  if (cached) return cached;
  const geometry = buildStrip(curve, width, offset);
  stripCache.set(key, geometry);
  return geometry;
}

function yawFromTangent(tangent: Vector3): number {
  return Math.atan2(-tangent.x, -tangent.z);
}

type InstanceData = {
  position: [number, number, number];
  yaw: number;
  scale?: [number, number, number];
  quaternion?: Quaternion;
};

function InstancedGroup({
  geometry,
  material,
  items,
  receiveShadow = false,
  castShadow = false,
}: {
  geometry: BufferGeometry;
  material: MeshStandardMaterial;
  items: InstanceData[];
  receiveShadow?: boolean;
  castShadow?: boolean;
}) {
  const ref = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);

  useLayoutEffect(() => {
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      dummy.position.set(item.position[0], item.position[1], item.position[2]);
      if (item.quaternion) {
        dummy.quaternion.copy(item.quaternion);
      } else {
        dummy.rotation.set(0, item.yaw, 0);
      }
      if (item.scale) {
        dummy.scale.set(item.scale[0], item.scale[1], item.scale[2]);
      } else {
        dummy.scale.setScalar(1);
      }
      dummy.updateMatrix();
      ref.current?.setMatrixAt(index, dummy.matrix);
    }
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  }, [items, dummy]);

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, items.length]}
      receiveShadow={receiveShadow}
      castShadow={castShadow}
      frustumCulled={false}
      dispose={null}
    />
  );
}

function CulledInstancedGroup({
  geometry,
  material,
  items,
}: {
  geometry: BufferGeometry;
  material: MeshStandardMaterial;
  items: InstanceData[];
}) {
  const ref = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const scratch = useMemo(() => ({ toObject: new Vector3(), forward: new Vector3() }), []);

  useFrame(({ camera }) => {
    if (!ref.current) return;
    camera.getWorldDirection(scratch.forward);
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      scratch.toObject.set(
        item.position[0] - camera.position.x,
        item.position[1] - camera.position.y,
        item.position[2] - camera.position.z,
      );
      const factor = scratch.toObject.dot(scratch.forward) < -DECOR_CULL_BEHIND_M ? 0 : 1;
      dummy.position.set(item.position[0], item.position[1], item.position[2]);
      if (item.quaternion) dummy.quaternion.copy(item.quaternion);
      else dummy.rotation.set(0, item.yaw, 0);
      dummy.scale.set(
        (item.scale ? item.scale[0] : 1) * factor,
        (item.scale ? item.scale[1] : 1) * factor,
        (item.scale ? item.scale[2] : 1) * factor,
      );
      dummy.updateMatrix();
      ref.current.setMatrixAt(index, dummy.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, items.length]}
      castShadow
      frustumCulled={false}
      dispose={null}
    />
  );
}

type AnimatedGuideItem = {
  position: [number, number, number];
  quaternion?: Quaternion;
  yaw?: number;
  distance: number;
};

function AnimatedGuideInstances({
  items,
  geometry,
  material,
  loopLength,
  maxAhead,
}: {
  items: AnimatedGuideItem[];
  geometry: BufferGeometry;
  material: MeshStandardMaterial;
  loopLength: number;
  maxAhead: number;
}) {
  const ref = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const prepared = useMemo(() => createOpacityGeometry(geometry, items.length), [geometry, items.length]);
  useEffect(() => () => prepared.geometry.dispose(), [prepared.geometry]);
  const fade = useRef(new Float32Array(items.length));
  const opacityAttribute = prepared.geometry.getAttribute("instanceOpacity");

  const write = useCallback(
    (progress: number, delta: number) => {
      const blend = 1 - Math.exp(-18 * delta);
      let anyVisible = false;
      for (let index = 0; index < items.length; index += 1) {
        const item = items[index];
        const target = isGuideAhead(item.distance, progress, loopLength, maxAhead) ? 1 : 0;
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
    [items, dummy, loopLength, maxAhead, prepared, opacityAttribute],
  );

  useLayoutEffect(() => {
    fade.current.fill(0);
    write(liveTelemetry.progressM, 0);
  }, [write]);

  useFrame((_, delta) => {
    write(liveTelemetry.progressM, Math.min(delta, 0.033));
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

export function TrackScene({ track, children }: { track: TrackId; children?: ReactNode }) {
  const definition = TRACKS[track] ?? TRACKS.cyber;
  const nextCheckpoint = useGameStore((state) => state.nextCheckpoint);
  const curve = useMemo(() => getTrackCurve(track), [track]);
  const trackLength = useMemo(() => getTrackLength(track), [track]);
  const gridSlots = useMemo(
    () => Array.from({ length: GRID_SLOTS }, (_, index) => getGridPose(track, index)),
    [track],
  );
  const materials = useMemo(() => getTrackMaterials(track, definition), [track, definition]);
  const road = useMemo(
    () => cachedStrip(`road-${track}`, curve, definition.width, 0),
    [curve, definition.width, track],
  );
  const leftEdge = useMemo(
    () => cachedStrip(`edge-l-${track}`, curve, 0.32, -definition.width / 2 + 0.25),
    [curve, definition.width, track],
  );
  const rightEdge = useMemo(
    () => cachedStrip(`edge-r-${track}`, curve, 0.32, definition.width / 2 - 0.25),
    [curve, definition.width, track],
  );
  const leftCurb = useMemo(
    () => cachedStrip(`curb-l-${track}`, curve, 0.8, -definition.width / 2 + 0.95),
    [curve, definition.width, track],
  );
  const rightCurb = useMemo(
    () => cachedStrip(`curb-r-${track}`, curve, 0.8, definition.width / 2 - 0.95),
    [curve, definition.width, track],
  );
  const leftGravel = useMemo(
    () => cachedStrip(`gravel-l-${track}`, curve, 3.2, -(definition.width / 2 + 1.6)),
    [curve, definition.width, track],
  );
  const rightGravel = useMemo(
    () => cachedStrip(`gravel-r-${track}`, curve, 3.2, definition.width / 2 + 1.6),
    [curve, definition.width, track],
  );
  const barriers = useMemo(() => getBarrierSegments(track), [track]);
  const features = useMemo(() => getTrackFeatures(track), [track]);
  const brakeBoards = useMemo(
    () =>
      track === "tecnico"
        ? [features.cones[0], features.cones[3]]
            .filter(Boolean)
            .map((cone) => ({
              key: `frenada-${cone.key}`,
              position: [
                cone.position[0] - cone.dirX * 28,
                0,
                cone.position[2] - cone.dirZ * 28,
              ] as [number, number, number],
              yaw: cone.yaw,
            }))
        : [],
    [track, features],
  );

  const gridItems = useMemo(() => {
    const outer: InstanceData[] = [];
    const inner: InstanceData[] = [];
    const stripe: InstanceData[] = [];
    for (const slot of gridSlots) {
      outer.push({ position: [slot.position[0], 0.034, slot.position[2]], yaw: slot.yaw });
      inner.push({ position: [slot.position[0], 0.039, slot.position[2]], yaw: slot.yaw });
      for (const x of [-GRID_LATERAL_SPACING / 2 + 0.35, GRID_LATERAL_SPACING / 2 - 0.35]) {
        stripe.push({
          position: [
            slot.position[0] + slot.normalX * x,
            0.045,
            slot.position[2] + slot.normalZ * x,
          ],
          yaw: slot.yaw,
        });
      }
    }
    return { outer, inner, stripe };
  }, [gridSlots]);

  const barrierItems = useMemo(() => {
    const left: InstanceData[] = [];
    const right: InstanceData[] = [];
    for (const barrier of barriers) {
      const item: InstanceData = {
        position: barrier.position,
        yaw: barrier.yaw,
        scale: [barrier.halfThickness * 2, 1.1, barrier.length],
      };
      if (barrier.side === "left") left.push(item);
      else right.push(item);
    }
    return { left, right };
  }, [barriers]);

  const checkpoints = useMemo(
    () =>
      CHECKPOINT_TIMES.map((t, index) => {
        const tangent = curve.getTangentAt(t).normalize();
        return {
          index,
          t,
          point: curve.getPointAt(t),
          yaw: yawFromTangent(tangent),
          normalX: -tangent.z,
          normalZ: tangent.x,
        };
      }),
    [curve],
  );

  const checkpointPosts = useMemo(() => {
    const green: InstanceData[] = [];
    const amber: InstanceData[] = [];
    const violet: InstanceData[] = [];
    for (const checkpoint of checkpoints) {
      const target =
        checkpoint.index < nextCheckpoint
          ? green
          : checkpoint.index === nextCheckpoint
            ? amber
            : violet;
      for (const side of [-1, 1]) {
        target.push({
          position: [
            checkpoint.point.x + checkpoint.normalX * side * (definition.width / 2),
            1.6,
            checkpoint.point.z + checkpoint.normalZ * side * (definition.width / 2),
          ],
          yaw: checkpoint.yaw,
        });
      }
    }
    return { green, amber, violet };
  }, [checkpoints, definition.width, nextCheckpoint]);

  const chevrons = useMemo<AnimatedGuideItem[]>(
    () =>
      Array.from({ length: 18 }, (_, index) => {
        const t = (index + 0.5) / 18;
        const yaw = yawFromTangent(curve.getTangentAt(t).normalize());
        const point = curve.getPointAt(t);
        return {
          position: [point.x, 0.07, point.z] as [number, number, number],
          quaternion: new Quaternion().setFromAxisAngle(AXIS_Y, yaw).multiply(ARROW_TILT),
          distance: t * trackLength,
        };
      }),
    [curve, trackLength],
  );

  const centerDashes = useMemo(
    () =>
      Array.from({ length: 64 }, (_, index) => {
        const t = index / 64;
        return {
          key: `dash-${index}`,
          point: curve.getPointAt(t),
          yaw: yawFromTangent(curve.getTangentAt(t).normalize()),
        };
      }),
    [curve],
  );

  const dashItems = useMemo(() => {
    const even: AnimatedGuideItem[] = [];
    const odd: AnimatedGuideItem[] = [];
    centerDashes.forEach((dash, index) => {
      const item: AnimatedGuideItem = {
        position: [dash.point.x, 0.05, dash.point.z],
        yaw: dash.yaw,
        distance: (index / centerDashes.length) * trackLength,
      };
      if (index % 2 === 0) even.push(item);
      else odd.push(item);
    });
    return { even, odd };
  }, [centerDashes, trackLength]);

  const curbs = useMemo(
    () =>
      [0.08, 0.33, 0.58, 0.82].flatMap((t) => {
        const point = curve.getPointAt(t);
        const tangent = curve.getTangentAt(t).normalize();
        const normal = new Vector3(-tangent.z, 0, tangent.x).normalize();
        return Array.from({ length: 8 }, (_, index) => {
          const side = index < 4 ? -1 : 1;
          const along = (index % 4) * 1.3 - 2;
          const offset = side * (definition.width / 2 - 0.9);
          return {
            key: `curb-${t}-${index}`,
            position: [
              point.x + normal.x * (offset + tangent.x * along),
              0.06,
              point.z + normal.z * (offset + tangent.z * along),
            ] as [number, number, number],
            yaw: yawFromTangent(tangent),
            color: index % 2 === 0 ? "#ef4444" : "#f8fafc",
          };
        });
      }),
    [curve, definition.width],
  );

  const curbItems = useMemo(() => {
    const red: InstanceData[] = [];
    const white: InstanceData[] = [];
    for (const curb of curbs) {
      const item: InstanceData = { position: curb.position, yaw: curb.yaw };
      if (curb.color === "#ef4444") red.push(item);
      else white.push(item);
    }
    return { red, white };
  }, [curbs]);

  const finish = useMemo(() => {
    const point = curve.getPointAt(0);
    const tangent = curve.getTangentAt(0).normalize();
    const normal = new Vector3(-tangent.z, 0, tangent.x).normalize();
    return { point, normal, yaw: yawFromTangent(tangent) };
  }, [curve]);

  const decorations = useMemo(() => {
    const arches = [0.12, 0.42, 0.68].map((t) => {
      const point = curve.getPointAt(t);
      return { t, point, yaw: yawFromTangent(curve.getTangentAt(t).normalize()) };
    });
    const samples = Array.from({ length: 120 }, (_, i) => curve.getPointAt(i / 120));
    const blocks: InstanceData[] = [];
    for (let i = 0; i < 24; i++) {
      const t = i / 24;
      const point = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t).normalize();
      const normal = new Vector3(-tangent.z, 0, tangent.x).normalize();
      const side = i % 2 === 0 ? 1 : -1;
      const distance = definition.width / 2 + 26 + (i % 4) * 8;
      const bx = point.x + normal.x * side * distance;
      const bz = point.z + normal.z * side * distance;

      // Verificar que el bloque no se acerque a ninguna otra sección del circuito
      let safe = true;
      for (const p of samples) {
        if ((bx - p.x) * (bx - p.x) + (bz - p.z) * (bz - p.z) < (definition.width / 2 + 22) ** 2) {
          safe = false;
          break;
        }
      }
      if (safe) {
        const height = 12 + ((i * 7) % 20);
        blocks.push({
          position: [bx, 0, bz],
          yaw: yawFromTangent(tangent),
          scale: [1, height, 1],
        });
      }
    }
    return { arches, blocks };
  }, [curve, definition.width]);

  return (
    <group>
      <AtmosphericEnvironment track={track} />

      <NeonTerrain edgeColor={definition.edgeColor} accentColor={definition.accentColor} fogColor={definition.fogColor} />
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[800, 0.15, 800]} position={[0, -0.23, 0]} friction={0.1} restitution={0.2} />
      </RigidBody>

      <mesh geometry={road} material={materials.road} receiveShadow frustumCulled={false} dispose={null} />
      <mesh geometry={leftGravel} material={materials.gravel} receiveShadow frustumCulled={false} dispose={null} />
      <mesh geometry={rightGravel} material={materials.gravel} receiveShadow frustumCulled={false} dispose={null} />
      <mesh geometry={leftEdge} material={materials.leftEdge} frustumCulled={false} dispose={null} />
      <mesh geometry={rightEdge} material={materials.rightEdge} frustumCulled={false} dispose={null} />
      <mesh geometry={leftCurb} material={materials.curb} frustumCulled={false} dispose={null} />
      <mesh geometry={rightCurb} material={materials.curb} frustumCulled={false} dispose={null} />

      <InstancedGroup geometry={GRID_OUTER_GEOMETRY} material={materials.gridDark} items={gridItems.outer} />
      <InstancedGroup geometry={GRID_INNER_GEOMETRY} material={materials.gridWhite} items={gridItems.inner} />
      <InstancedGroup geometry={GRID_STRIPE_GEOMETRY} material={materials.gridNeon} items={gridItems.stripe} />

      <RigidBody type="fixed" colliders={false}>
        {barriers.map((barrier) => (
          <CuboidCollider
            key={barrier.key}
            args={[barrier.halfThickness, 0.55, barrier.length / 2]}
            position={barrier.position}
            rotation={[0, barrier.yaw, 0]}
            friction={0.1}
            restitution={0.2}
          />
        ))}
      </RigidBody>

      <InstancedGroup geometry={BARRIER_GEOMETRY} material={materials.barrierLeft} items={barrierItems.left} receiveShadow />
      <InstancedGroup geometry={BARRIER_GEOMETRY} material={materials.barrierRight} items={barrierItems.right} receiveShadow />
      <AnimatedGuideInstances items={chevrons} geometry={ARROW_GEOMETRY} material={materials.arrow} loopLength={trackLength} maxAhead={GUIDE_AHEAD_MAX_M} />
      <AnimatedGuideInstances items={dashItems.even} geometry={DASH_GEOMETRY} material={materials.dashA} loopLength={trackLength} maxAhead={140} />
      <AnimatedGuideInstances items={dashItems.odd} geometry={DASH_GEOMETRY} material={materials.dashB} loopLength={trackLength} maxAhead={140} />
      <InstancedGroup geometry={CURB_GEOMETRY} material={materials.curbRed} items={curbItems.red} />
      <InstancedGroup geometry={CURB_GEOMETRY} material={materials.curbWhite} items={curbItems.white} />
      <CulledInstancedGroup geometry={BLOCK_GEOMETRY} material={materials.block} items={decorations.blocks} />

      {brakeBoards.map((board) => (
        <group key={board.key} position={board.position} rotation={[0, board.yaw, 0]}>
          <mesh position={[0, 1.5, 0]}>
            <boxGeometry args={[8, 2.4, 0.18]} />
            <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.6} />
          </mesh>
          {[-2.4, 0, 2.4].map((x) => (
            <mesh key={x} position={[x, 1.5, 0.12]} rotation={[0, 0, -0.7]}>
              <boxGeometry args={[0.5, 2, 0.05]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
          ))}
          {[-3.6, 3.6].map((x) => (
            <mesh key={x} position={[x, 0.6, 0]}>
              <boxGeometry args={[0.18, 1.2, 0.18]} />
              <meshStandardMaterial color="#1e293b" emissive="#f59e0b" emissiveIntensity={1.2} />
            </mesh>
          ))}
        </group>
      ))}

      {features.boostPads.map((pad) => (
        <group key={pad.key} position={pad.position} rotation={[0, pad.yaw, 0]}>
          <mesh position={[0, 0.03, 0]}>
            <boxGeometry args={[pad.width + 0.4, 0.04, pad.length + 0.4]} />
            <meshStandardMaterial color="#082f49" metalness={0.8} roughness={0.2} />
          </mesh>
          <AnimatedChevronPad width={pad.width} length={pad.length} color={definition.edgeColor} />
        </group>
      ))}

      {features.ramps.map((ramp) => {
        const angle = (ramp.angle * Math.PI) / 180;
        const centerY = Math.sin(angle) * (ramp.length / 2) * 0.45;
        return (
          <group key={ramp.key}>
            <group position={ramp.position} rotation={[0, ramp.yaw, 0]}>
              <mesh position={[0, centerY, 0]} rotation={[angle, 0, 0]} receiveShadow castShadow>
                <boxGeometry args={[ramp.width, 0.3, ramp.length]} />
                <meshStandardMaterial color={definition.accentColor} emissive={definition.accentColor} emissiveIntensity={0.65} metalness={0.45} roughness={0.35} />
              </mesh>
              <group position={[0, centerY + 0.16, 0]} rotation={[angle, 0, 0]}>
                <AnimatedChevronPad width={ramp.width * 0.8} length={ramp.length * 0.9} color="#f0abfc" speed={3.0} />
              </group>
              <mesh position={[0, 0.1, -ramp.length / 2 - 1.5]}>
                <boxGeometry args={[ramp.width + 3, 0.04, 3]} />
                <meshStandardMaterial color="#f8fafc" emissive="#e2e8f0" emissiveIntensity={0.5} />
              </mesh>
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

      <DynamicObstacles features={features} />
      {features.pickups.map((pickup) => (
        <PickupObject key={pickup.key} pickup={pickup} />
      ))}

      {checkpoints.map((checkpoint) => {
        const color =
          checkpoint.index < nextCheckpoint
            ? "#a3e635"
            : checkpoint.index === nextCheckpoint
              ? "#fbbf24"
              : "#8b5cf6";
        return (
          <group
            key={checkpoint.index}
            position={[checkpoint.point.x, 0, checkpoint.point.z]}
            rotation={[0, checkpoint.yaw, 0]}
          >
            <mesh position={[0, 3.1, 0]}>
              <torusGeometry args={[definition.width * 0.55, 0.14, 8, 36]} />
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.4} toneMapped={false} />
            </mesh>
          </group>
        );
      })}
      <InstancedGroup geometry={CHECKPOINT_POST_GEOMETRY} material={CHECKPOINT_POST_MATERIALS.green} items={checkpointPosts.green} />
      <InstancedGroup geometry={CHECKPOINT_POST_GEOMETRY} material={CHECKPOINT_POST_MATERIALS.amber} items={checkpointPosts.amber} />
      <InstancedGroup geometry={CHECKPOINT_POST_GEOMETRY} material={CHECKPOINT_POST_MATERIALS.violet} items={checkpointPosts.violet} />

      <GantryFinishArch
        width={definition.width}
        position={[finish.point.x, 0, finish.point.z]}
        yaw={finish.yaw}
      />

      {decorations.arches.map((arch) => (
        <group key={arch.t} position={[arch.point.x, 0, arch.point.z]} rotation={[0, arch.yaw, 0]}>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * (definition.width / 2 + 3.6), 3.5, 0]}>
              <boxGeometry args={[0.35, 7, 0.35]} />
              <meshStandardMaterial color="#1e293b" emissive={definition.edgeColor} emissiveIntensity={1.2} />
            </mesh>
          ))}
          <mesh position={[0, 7, 0]}>
            <boxGeometry args={[definition.width + 7.2, 0.35, 0.35]} />
            <meshStandardMaterial color={definition.edgeColor} emissive={definition.edgeColor} emissiveIntensity={2.8} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {children}
    </group>
  );
}
