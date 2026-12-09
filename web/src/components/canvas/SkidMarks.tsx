"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { InstancedMesh, Object3D } from "three";
import { raceState } from "@/lib/raceState";

type Mark = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  expiresAt: number;
  active: boolean;
};

const MAX_MARKS = 220;

export function SkidMarks() {
  const mesh = useRef<InstancedMesh>(null);
  const cursor = useRef(0);
  const wasActive = useRef(false);
  const marks = useMemo<Mark[]>(
    () =>
      Array.from({ length: MAX_MARKS }, () => ({
        x: 0,
        y: -50,
        z: 0,
        yaw: 0,
        expiresAt: 0,
        active: false,
      })),
    [],
  );
  const dummy = useMemo(() => new Object3D(), []);

  useFrame(() => {
    const now = performance.now();
    if (!raceState.active && wasActive.current) {
      for (const mark of marks) mark.active = false;
    }
    wasActive.current = raceState.active;

    const emit =
      raceState.active &&
      ((raceState.braking && raceState.speed > 12.5) || raceState.drift || raceState.boostPad);
    if (emit) {
      const offset = raceState.nitro ? 0.22 : 0.82;
      for (let side = -1; side <= 1; side += 2) {
        const mark = marks[cursor.current];
        cursor.current = (cursor.current + 1) % MAX_MARKS;
        mark.x = raceState.x + Math.cos(raceState.yaw) * side * offset;
        mark.y = raceState.y - 0.66;
        mark.z = raceState.z - Math.sin(raceState.yaw) * side * offset;
        mark.yaw = raceState.yaw;
        mark.expiresAt = now + 6500;
        mark.active = true;
      }
    }

    const instance = mesh.current;
    if (!instance) return;
    for (let index = 0; index < MAX_MARKS; index += 1) {
      const mark = marks[index];
      if (mark.active && mark.expiresAt <= now) mark.active = false;
      if (!mark.active) {
        dummy.scale.setScalar(0);
        dummy.position.set(0, -50, 0);
        dummy.rotation.set(0, 0, 0);
      } else {
        dummy.position.set(mark.x, mark.y, mark.z);
        dummy.rotation.set(0, mark.yaw, 0);
        dummy.rotateX(-Math.PI / 2);
        dummy.scale.set(1, raceState.drift ? 1.35 : 1, 1);
      }
      dummy.updateMatrix();
      instance.setMatrixAt(index, dummy.matrix);
    }
    instance.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, MAX_MARKS]} frustumCulled={false}>
      <planeGeometry args={[0.34, 1.8]} />
      <meshBasicMaterial color="#020617" transparent opacity={0.72} depthWrite={false} />
    </instancedMesh>
  );
}
