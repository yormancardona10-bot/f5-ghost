"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { DoubleSide, Mesh, MeshStandardMaterial } from "three";
import { getChevronArrowTexture } from "@/lib/proceduralTextures";

export function AnimatedChevronPad({
  width,
  length,
  color = "#22d3ee",
  speed = 2.4,
}: {
  width: number;
  length: number;
  color?: string;
  speed?: number;
}) {
  const meshRef = useRef<Mesh>(null);
  const texture = useMemo(() => {
    const tex = getChevronArrowTexture(color).clone();
    tex.repeat.set(Math.max(1, Math.round(width / 4)), Math.max(1, Math.round(length / 4)));
    tex.needsUpdate = true;
    return tex;
  }, [color, width, length]);

  const material = useMemo(
    () =>
      new MeshStandardMaterial({
        color: color,
        map: texture,
        emissive: color,
        emissiveMap: texture,
        emissiveIntensity: 2.8,
        transparent: true,
        opacity: 0.95,
        roughness: 0.2,
        metalness: 0.8,
        side: DoubleSide,
        toneMapped: false,
      }),
    [color, texture],
  );

  useFrame((_, delta) => {
    // Desplazamiento continuo del offset UV hacia adelante en el sentido de marcha
    texture.offset.y -= Math.min(delta, 0.05) * speed;
  });

  return (
    <mesh ref={meshRef} position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[width, length]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}
