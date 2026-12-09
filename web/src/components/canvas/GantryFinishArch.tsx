"use client";

import { useMemo } from "react";
import { DoubleSide, MeshStandardMaterial } from "three";
import { getFinishGridTexture } from "@/lib/proceduralTextures";
import { useGameStore } from "@/store/useGameStore";

export function GantryFinishArch({
  width,
  position,
  yaw,
}: {
  width: number;
  position: [number, number, number];
  yaw: number;
}) {
  const mode = useGameStore((state) => state.mode);
  const gridTexture = useMemo(() => getFinishGridTexture(), []);

  // Material de vigas y columnas de acero titanio
  const trussMaterial = useMemo(
    () =>
      new MeshStandardMaterial({
        color: "#0f172a",
        metalness: 0.9,
        roughness: 0.25,
      }),
    [],
  );

  return (
    <group position={position} rotation={[0, yaw, 0]}>
      {/* 1. Línea de Meta en el Asfalto: Baldosas ajedrezadas con neón perimetral */}
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, 1.8]} />
        <meshStandardMaterial
          map={gridTexture}
          roughness={0.4}
          metalness={0.6}
          side={DoubleSide}
        />
      </mesh>

      {/* 2. Torres laterales monumentales de soporte */}
      {[-width / 2 - 0.8, width / 2 + 0.8].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          {/* Base masiva de hormigón/aleación */}
          <mesh position={[0, 0.4, 0]}>
            <boxGeometry args={[1.2, 0.8, 1.2]} />
            <meshStandardMaterial color="#0b0f19" metalness={0.9} roughness={0.3} />
          </mesh>
          {/* Columnas verticales dobles */}
          {[-0.3, 0.3].map((cz) => (
            <mesh key={cz} position={[0, 4.0, cz]}>
              <boxGeometry args={[0.24, 7.2, 0.24]} />
              <primitive object={trussMaterial} attach="material" />
            </mesh>
          ))}
          {/* Tirantes diagonales en celosía */}
          <mesh position={[0, 4.0, 0]} rotation={[0.42, 0, 0]}>
            <boxGeometry args={[0.12, 7.5, 0.12]} />
            <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.2} />
          </mesh>
          {/* Borde neón vertical en la columna interior */}
          <mesh position={[-Math.sign(x) * 0.45, 4.0, 0]}>
            <boxGeometry args={[0.06, 7.2, 0.06]} />
            <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={2.5} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* 3. Viga horizontal principal superior */}
      <mesh position={[0, 7.4, 0]}>
        <boxGeometry args={[width + 3.2, 0.48, 0.8]} />
        <primitive object={trussMaterial} attach="material" />
      </mesh>
      {/* Viga secundaria inferior */}
      <mesh position={[0, 6.2, 0]}>
        <boxGeometry args={[width + 3.2, 0.3, 0.8]} />
        <primitive object={trussMaterial} attach="material" />
      </mesh>

      {/* 4. Panel de señalización de META con textura ajedrezada y bordes neón */}
      <mesh position={[0, 6.8, 0.42]}>
        <planeGeometry args={[width * 0.85, 1.1]} />
        <meshStandardMaterial
          map={gridTexture}
          emissive="#22d3ee"
          emissiveMap={gridTexture}
          emissiveIntensity={0.65}
          side={DoubleSide}
        />
      </mesh>

      {/* Franja neón superior e inferior en el pórtico */}
      <mesh position={[0, 7.68, 0.42]}>
        <boxGeometry args={[width * 0.88, 0.08, 0.08]} />
        <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={3.2} toneMapped={false} />
      </mesh>
      <mesh position={[0, 5.92, 0.42]}>
        <boxGeometry args={[width * 0.88, 0.08, 0.08]} />
        <meshStandardMaterial color="#e879f9" emissive="#e879f9" emissiveIntensity={3.2} toneMapped={false} />
      </mesh>

      {/* 5. Semáforo 3D Colgante en el Centro del Arco */}
      <group position={[0, 5.1, 0]}>
        {/* Carcasa del semáforo con viseras */}
        <mesh>
          <boxGeometry args={[2.4, 0.9, 0.35]} />
          <meshStandardMaterial color="#050811" roughness={0.8} metalness={0.6} />
        </mesh>
        {/* Soporte vertical desde la viga */}
        <mesh position={[0, 0.65, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.5, 8]} />
          <meshStandardMaterial color="#1e293b" metalness={0.9} />
        </mesh>

        {/* 3 Focos reales: Rojo, Ámbar, Verde */}
        {[-0.7, 0, 0.7].map((fx, idx) => {
          const isRed = idx === 0;
          const isAmber = idx === 1;
          const isGreen = idx === 2;

          const activeColor = isRed ? "#ef4444" : isAmber ? "#f59e0b" : "#22c55e";
          const isActive = mode === "countdown";

          return (
            <group key={idx} position={[fx, 0, 0.16]}>
              {/* Lente focal */}
              <mesh>
                <circleGeometry args={[0.24, 20]} />
                <meshStandardMaterial
                  color={activeColor}
                  emissive={activeColor}
                  emissiveIntensity={isActive ? 3.8 : 0.8}
                  toneMapped={false}
                />
              </mesh>
              {/* Visera antideslumbrante de cada foco */}
              <mesh position={[0, 0.18, 0.06]} rotation={[-0.4, 0, 0]}>
                <boxGeometry args={[0.5, 0.04, 0.16]} />
                <meshStandardMaterial color="#090d16" roughness={0.7} />
              </mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
}
