"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, type Points } from "three";
import { raceState } from "@/lib/raceState";
import { QUALITY_PRESETS, useGameStore } from "@/store/useGameStore";

const MAX_PARTICLES = 110;

export function SpeedParticles() {
  const points = useRef<Points>(null);
  const quality = useGameStore((state) => state.quality);
  const drifting = useGameStore((state) => state.telemetry.drift);
  const particles = QUALITY_PRESETS[quality].particles;
  const life = useRef(new Float32Array(MAX_PARTICLES));
  const geometry = useMemo(() => {
    const positions = new Float32Array(MAX_PARTICLES * 3);
    const buffer = new BufferGeometry();
    buffer.setAttribute("position", new BufferAttribute(positions, 3));
    return buffer;
  }, []);

  useEffect(() => {
    geometry.setDrawRange(0, particles);
  }, [geometry, particles]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const active = raceState.active && (raceState.boosting || raceState.drift);
    if (points.current) points.current.visible = active;
    if (!active) return;

    const attribute = geometry.getAttribute("position") as BufferAttribute;
    const positions = attribute.array as Float32Array;
    const backX = Math.sin(raceState.yaw);
    const backZ = Math.cos(raceState.yaw);
    for (let index = 0; index < particles; index += 1) {
      const offset = index * 3;
      life.current[index] -= delta;
      if (life.current[index] <= 0) {
        const spread = (Math.random() - 0.5) * 2.4;
        const behind = 1 + Math.random() * 6;
        positions[offset] = raceState.x + backX * behind + Math.cos(raceState.yaw) * spread;
        positions[offset + 1] = raceState.y + 0.3 + Math.random() * 1.4;
        positions[offset + 2] = raceState.z + backZ * behind - Math.sin(raceState.yaw) * spread;
        life.current[index] = 0.25 + Math.random() * 0.35;
      } else {
        positions[offset] += backX * delta * 28;
        positions[offset + 2] += backZ * delta * 28;
      }
    }
    attribute.needsUpdate = true;
  });

  return (
    <points ref={points} geometry={geometry} visible={false}>
      <pointsMaterial color={drifting ? "#f0abfc" : "#a5f3fc"} size={0.22} transparent opacity={0.75} sizeAttenuation />
    </points>
  );
}
