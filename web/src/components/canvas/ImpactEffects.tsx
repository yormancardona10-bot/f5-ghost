"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  DynamicDrawUsage,
  MeshBasicMaterial,
  Object3D,
  type InstancedMesh,
} from "three";
import { impactCapacity, readImpact, type ImpactKind } from "@/lib/impactBus";

const PARTICLE_COUNT = 128;

function hash(value: number): number {
  const raw = Math.sin(value * 12.9898) * 43758.5453;
  return raw - Math.floor(raw);
}

function kindNumber(kind: ImpactKind): number {
  if (kind === "cone") return 0;
  if (kind === "light") return 1;
  if (kind === "heavy") return 2;
  if (kind === "laser") return 4;
  return 3;
}

export function ImpactEffects() {
  const mesh = useRef<InstancedMesh>(null);
  const cursor = useRef(0);
  const lastId = useRef(0);
  const geometry = useMemo(() => new BoxGeometry(0.045, 0.045, 0.2), []);
  const material = useMemo(
    () =>
      new MeshBasicMaterial({
        color: "#ffffff",
        transparent: true,
        opacity: 0.95,
        blending: AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );
  const dummy = useMemo(() => new Object3D(), []);
  const tint = useMemo(() => new Color(), []);
  const state = useRef({
    x: new Float32Array(PARTICLE_COUNT),
    y: new Float32Array(PARTICLE_COUNT),
    z: new Float32Array(PARTICLE_COUNT),
    vx: new Float32Array(PARTICLE_COUNT),
    vy: new Float32Array(PARTICLE_COUNT),
    vz: new Float32Array(PARTICLE_COUNT),
    life: new Float32Array(PARTICLE_COUNT),
    maxLife: new Float32Array(PARTICLE_COUNT),
    kind: new Uint8Array(PARTICLE_COUNT),
    active: new Uint8Array(PARTICLE_COUNT),
  });

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useLayoutEffect(() => {
    const node = mesh.current;
    if (!node) return;
    node.instanceMatrix.setUsage(DynamicDrawUsage);
    dummy.scale.setScalar(0.0001);
    dummy.updateMatrix();
    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      node.setMatrixAt(index, dummy.matrix);
      tint.setHex(0xffffff);
      node.setColorAt(index, tint);
    }
    node.instanceMatrix.needsUpdate = true;
    if (node.instanceColor) node.instanceColor.needsUpdate = true;
  }, [dummy, tint]);

  useFrame((_, delta) => {
    const node = mesh.current;
    if (!node) return;
    const dt = Math.min(Math.max(delta, 0), 0.05);
    const data = state.current;
    let maxSeen = lastId.current;

    for (let slot = 0; slot < impactCapacity(); slot += 1) {
      const event = readImpact(slot);
      if (event.id <= lastId.current || event.id === 0) continue;
      if (event.id > maxSeen) maxSeen = event.id;
      const kind = kindNumber(event.kind);
      const count = kind === 4 ? 18 : kind === 2 ? 14 : kind === 3 ? 10 : 7;
      const speed = 2.4 + event.intensity * 5.6;
      for (let index = 0; index < count; index += 1) {
        const particle = cursor.current % PARTICLE_COUNT;
        cursor.current += 1;
        const seed = event.id * 13.37 + index * 3.91;
        const spread = kind === 4 ? 2.4 : 1.5;
        data.x[particle] = event.x + (hash(seed) - 0.5) * 0.5;
        data.y[particle] = event.y + (hash(seed + 1.7) - 0.5) * 0.45;
        data.z[particle] = event.z + (hash(seed + 3.3) - 0.5) * 0.5;
        data.vx[particle] = event.nx * speed + (hash(seed + 5.1) - 0.5) * spread;
        data.vy[particle] = kind === 4 ? 1.2 + hash(seed + 7.9) * 2.6 : 1.4 + hash(seed + 7.9) * 4.2;
        data.vz[particle] = event.nz * speed + (hash(seed + 9.4) - 0.5) * spread;
        data.maxLife[particle] = kind === 4 ? 0.45 + hash(seed + 11.2) * 0.35 : 0.28 + hash(seed + 11.2) * 0.38;
        data.life[particle] = data.maxLife[particle];
        data.kind[particle] = kind;
        data.active[particle] = 1;
      }
    }
    lastId.current = maxSeen;

    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      if (!data.active[index]) continue;
      data.life[index] -= dt;
      if (data.life[index] <= 0 || data.y[index] < 0.02) {
        data.active[index] = 0;
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        node.setMatrixAt(index, dummy.matrix);
        continue;
      }
      const gravity = data.kind[index] === 4 ? -1.6 : 9.5;
      data.vy[index] -= gravity * dt;
      data.vx[index] *= 0.965;
      data.vz[index] *= 0.965;
      data.x[index] += data.vx[index] * dt;
      data.y[index] += data.vy[index] * dt;
      data.z[index] += data.vz[index] * dt;
      const lifeRatio = data.life[index] / data.maxLife[index];
      dummy.position.set(data.x[index], data.y[index], data.z[index]);
      dummy.rotation.set(data.vz[index] * 0.3, data.vx[index] * 0.3, data.vy[index] * 0.12);
      dummy.scale.setScalar(Math.max(0.05, lifeRatio) * (data.kind[index] === 4 ? 0.75 : 1));
      dummy.updateMatrix();
      node.setMatrixAt(index, dummy.matrix);
      if (data.kind[index] === 4) tint.setHex(lifeRatio > 0.55 ? 0x67e8f9 : 0xa855f7);
      else if (data.kind[index] === 2 || data.kind[index] === 3) tint.setHex(lifeRatio > 0.55 ? 0xfff7d6 : 0xf97316);
      else if (data.kind[index] === 1) tint.setHex(lifeRatio > 0.5 ? 0xfef08a : 0xf59e0b);
      else tint.setHex(lifeRatio > 0.5 ? 0xffedd5 : 0xfb923c);
      node.setColorAt(index, tint);
    }
    node.instanceMatrix.needsUpdate = true;
    if (node.instanceColor) node.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, material, PARTICLE_COUNT]}
      frustumCulled={false}
      dispose={null}
    />
  );
}
