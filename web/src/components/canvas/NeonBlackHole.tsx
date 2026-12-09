"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  CircleGeometry,
  Color,
  DoubleSide,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  RingGeometry,
  SphereGeometry,
  type Group,
} from "three";
import { createSoftGlowTexture } from "@/lib/proceduralTextures";

const ORBIT_COUNT = 56;
const HORIZON_RADIUS = 92;
const HORIZON_POSITION_X = 900;
const HORIZON_POSITION_Y = 1250;
const HORIZON_POSITION_Z = -9000;
const HORIZON_SCALE = 2.4;

export function NeonBlackHole({ accentColor }: { accentColor: string }) {
  const group = useRef<Group>(null);
  const innerDisk = useRef<Group>(null);
  const outerDisk = useRef<Group>(null);
  const upperLens = useRef<Group>(null);
  const orbits = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const tint = useMemo(() => new Color(), []);
  const glowTexture = useMemo(() => createSoftGlowTexture(), []);

  const geometries = useMemo(
    () => ({
      glow: new PlaneGeometry(620, 620),
      horizon: new CircleGeometry(HORIZON_RADIUS, 96),
      innerDisk: new RingGeometry(102, 148, 96, 4),
      midDisk: new RingGeometry(150, 224, 96, 4),
      outerDisk: new RingGeometry(226, 318, 96, 4),
      photon: new RingGeometry(96, 104, 96),
      upperLens: new RingGeometry(118, 270, 96, 1, Math.PI * 0.12, Math.PI * 0.76),
      lowerLens: new RingGeometry(118, 270, 96, 1, Math.PI * 1.12, Math.PI * 0.76),
      orbit: new SphereGeometry(1.6, 6, 4),
    }),
    [],
  );

  const materials = useMemo(
    () => ({
      glow: new MeshBasicMaterial({
        map: glowTexture,
        color: accentColor,
        transparent: true,
        opacity: 0.42,
        blending: AdditiveBlending,
        depthWrite: false,
        depthTest: true,
        fog: false,
        toneMapped: false,
      }),
      horizon: new MeshBasicMaterial({
        color: "#000000",
        transparent: false,
        depthWrite: true,
        depthTest: true,
        fog: false,
        toneMapped: false,
      }),
      inner: new MeshBasicMaterial({
        color: "#ffffff",
        transparent: true,
        opacity: 0.96,
        blending: AdditiveBlending,
        depthWrite: false,
        depthTest: true,
        fog: false,
        side: DoubleSide,
        toneMapped: false,
      }),
      mid: new MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.72,
        blending: AdditiveBlending,
        depthWrite: false,
        depthTest: true,
        fog: false,
        side: DoubleSide,
        toneMapped: false,
      }),
      outer: new MeshBasicMaterial({
        color: "#22d3ee",
        transparent: true,
        opacity: 0.42,
        blending: AdditiveBlending,
        depthWrite: false,
        depthTest: true,
        fog: false,
        side: DoubleSide,
        toneMapped: false,
      }),
      photon: new MeshBasicMaterial({
        color: "#a5f3fc",
        transparent: true,
        opacity: 0.95,
        blending: AdditiveBlending,
        depthWrite: false,
        depthTest: true,
        fog: false,
        side: DoubleSide,
        toneMapped: false,
      }),
      lens: new MeshBasicMaterial({
        color: "#c026d3",
        transparent: true,
        opacity: 0.38,
        blending: AdditiveBlending,
        depthWrite: false,
        depthTest: true,
        fog: false,
        side: DoubleSide,
        toneMapped: false,
      }),
      orbit: new MeshBasicMaterial({
        color: "#ffffff",
        transparent: true,
        opacity: 0.85,
        blending: AdditiveBlending,
        depthWrite: false,
        depthTest: true,
        fog: false,
        toneMapped: false,
      }),
    }),
    [accentColor, glowTexture],
  );

  useEffect(() => {
    return () => {
      glowTexture.dispose();
      for (const geometry of Object.values(geometries)) geometry.dispose();
      for (const material of Object.values(materials)) material.dispose();
    };
  }, [geometries, glowTexture, materials]);

  useLayoutEffect(() => {
    const mesh = orbits.current;
    if (!mesh) return;
    for (let index = 0; index < ORBIT_COUNT; index += 1) {
      tint.setHex(index % 5 === 0 ? 0xffffff : index % 3 === 0 ? 0x38bdf8 : 0x22d3ee);
      mesh.setColorAt(index, tint);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [tint]);

  useFrame((_, delta) => {
    if (innerDisk.current) innerDisk.current.rotation.z += delta * 0.22;
    if (outerDisk.current) outerDisk.current.rotation.z -= delta * 0.09;
    if (upperLens.current) upperLens.current.rotation.z += delta * 0.035;
    const mesh = orbits.current;
    if (!mesh) return;
    const time = performance.now() / 1000;
    for (let index = 0; index < ORBIT_COUNT; index += 1) {
      const radius = 116 + (index % 7) * 27;
      const speed = 0.32 + (index % 4) * 0.09;
      const angle = time * speed + index * 1.37;
      dummy.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.34, Math.sin(angle * 2.3) * 6);
      dummy.rotation.set(0, 0, angle);
      dummy.scale.setScalar(0.7 + (index % 5) * 0.22);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group
      ref={group}
      name="NeonBlackHole"
      position={[HORIZON_POSITION_X, HORIZON_POSITION_Y, HORIZON_POSITION_Z]}
      scale={HORIZON_SCALE}
    >
      <mesh geometry={geometries.glow} material={materials.glow} renderOrder={0} />
      <group ref={upperLens}>
        <mesh geometry={geometries.upperLens} material={materials.lens} renderOrder={1} />
        <mesh geometry={geometries.lowerLens} material={materials.lens} renderOrder={1} />
      </group>
      <group ref={outerDisk} rotation={[0, 0, 0.2]}>
        <mesh geometry={geometries.outerDisk} material={materials.outer} renderOrder={2} />
      </group>
      <group ref={innerDisk} rotation={[0, 0, -0.5]}>
        <mesh geometry={geometries.midDisk} material={materials.mid} renderOrder={3} />
        <mesh geometry={geometries.innerDisk} material={materials.inner} renderOrder={4} />
      </group>
      <instancedMesh
        ref={orbits}
        args={[geometries.orbit, materials.orbit, ORBIT_COUNT]}
        frustumCulled={false}
        dispose={null}
        renderOrder={5}
      />
      <mesh geometry={geometries.horizon} material={materials.horizon} renderOrder={6} />
      <mesh geometry={geometries.photon} material={materials.photon} renderOrder={7} />
    </group>
  );
}
