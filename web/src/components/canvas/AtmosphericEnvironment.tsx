"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Group,
} from "three";
import { ENDLESS_ROAD_WIDTH, endlessCenterX } from "@/lib/endless";
import { getBuildingFacadeTexture, getHologramAdTexture } from "@/lib/proceduralTextures";
import { raceState } from "@/lib/raceState";
import { TRACKS, getTrackCurve, isEndlessTrack, type TrackId } from "@/lib/tracks";
import { useGameStore } from "@/store/useGameStore";
import { NeonBlackHole } from "./NeonBlackHole";

const SKYLINE_BUILDING_COUNT = 68;
const SKYBRIDGE_COUNT = 8;
const SAFE_CORRIDOR_MARGIN = 24; // Mínimo 22+ unidades del borde del asfalto
const CULL_BEHIND_M = 35;
const TRAFFIC_COUNT = { low: 4, medium: 8, high: 14 } as const;
const STAR_COUNT = { low: 140, medium: 260, high: 420 } as const;
const AMBIENT_PARTICLE_COUNT = { low: 18, medium: 32, high: 48 } as const;
const BLACK_HOLE_ACCENT = "#38bdf8";

const BUILDING_BOX_GEOMETRY = new BoxGeometry(1, 1, 1);
const BRIDGE_BEAM_GEOMETRY = new BoxGeometry(1, 1, 1);
const ANTENNA_GEOMETRY = new CylinderGeometry(0.3, 0.6, 18, 8);
const BEACON_GEOMETRY = new CylinderGeometry(0.45, 0.45, 1, 8);
const ARCH_GEOMETRY = new TorusGeometry(1, 0.035, 8, 48, Math.PI);
const TURBINE_GEOMETRY = new TorusGeometry(1, 0.03, 8, 32);
const TRAFFIC_GEOMETRY = new BoxGeometry(1, 1, 1);
const BILLBOARD_GEOMETRY = new PlaneGeometry(1, 1);
const STREETLIGHT_GEOMETRY = new BoxGeometry(1, 1, 1);
const AMBIENT_PARTICLE_GEOMETRY = new SphereGeometry(0.14, 6, 4);
const CITY_COLOR = new Color("#0b1220");

type TransformItem = {
  position: [number, number, number];
  scale: [number, number, number];
  yaw: number;
};

export function AtmosphericEnvironment({ track }: { track: TrackId }) {
  const quality = useGameStore((state) => state.quality);
  const endless = isEndlessTrack(track);
  const isCyber = track === "cyber" || endless;
  const definition = TRACKS[track] ?? TRACKS.cyber;

  const buildingsRef = useRef<InstancedMesh>(null);
  const skybridgesRef = useRef<InstancedMesh>(null);
  const antennasRef = useRef<InstancedMesh>(null);
  const beaconsRef = useRef<InstancedMesh>(null);
  const beaconMaterialRef = useRef<MeshStandardMaterial>(null);
  const skyRef = useRef<Group>(null);
  const distantCityRef = useRef<InstancedMesh>(null);
  const starsRef = useRef<Group>(null);
  const archesRef = useRef<InstancedMesh>(null);
  const archMaterialRef = useRef<MeshStandardMaterial>(null);
  const turbinesRef = useRef<InstancedMesh>(null);
  const trafficRef = useRef<InstancedMesh>(null);
  const streetlightsRef = useRef<InstancedMesh>(null);
  const ambientParticlesRef = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const scratch = useMemo(
    () => ({ toObject: new Vector3(), forward: new Vector3(), color: new Color() }),
    [],
  );
  const isBehind = useMemo(
    () =>
      (x: number, y: number, z: number, camX: number, camY: number, camZ: number): boolean => {
        scratch.toObject.set(x - camX, y - camY, z - camZ);
        return scratch.toObject.dot(scratch.forward) < -CULL_BEHIND_M;
      },
    [scratch],
  );
  const writeCulled = useMemo(
    () => (mesh: InstancedMesh | null, items: TransformItem[], camX: number, camY: number, camZ: number) => {
      if (!mesh) return;
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        const hidden = isBehind(item.position[0], item.position[1], item.position[2], camX, camY, camZ);
        const scale = hidden ? 0 : 1;
        dummy.position.set(item.position[0], item.position[1], item.position[2]);
        dummy.rotation.set(0, item.yaw, 0);
        dummy.scale.set(item.scale[0] * scale, item.scale[1] * scale, item.scale[2] * scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    [dummy, isBehind],
  );

  // Curva y muestreo de la pista para exclusión matemática 100% libre de colisiones
  const trackCurve = useMemo(() => (endless ? null : getTrackCurve(track)), [endless, track]);
  const trackSamples = useMemo(() => {
    if (!trackCurve) return [];
    const samples: Vector3[] = [];
    const count = 200;
    for (let i = 0; i < count; i++) {
      samples.push(trackCurve.getPointAt(i / count));
    }
    return samples;
  }, [trackCurve]);

  // Material PBR de fachadas de megaestructuras con ventanas procedurales
  const buildingMaterial = useMemo(() => {
    const facadeTex = getBuildingFacadeTexture();
    return new MeshStandardMaterial({
      color: "#0b1220",
      map: facadeTex,
      emissive: isCyber ? "#0284c7" : "#1e293b",
      emissiveMap: facadeTex,
      emissiveIntensity: isCyber ? 1.8 : 0.8,
      roughness: 0.35,
      metalness: 0.85,
    });
  }, [isCyber]);

  // Material para pasarelas y puentes aéreos altos
  const skybridgeMaterial = useMemo(
    () =>
      new MeshStandardMaterial({
        color: "#0f172a",
        emissive: isCyber ? "#e879f9" : "#38bdf8",
        emissiveIntensity: 1.4,
        roughness: 0.4,
        metalness: 0.8,
      }),
    [isCyber],
  );

  /**
   * Validador estricto de Zona de Exclusión: asegura que ningún edificio
   * caiga a menos de (anchoPista/2 + SAFE_CORRIDOR_MARGIN) del asfalto.
   */
  const isValidBuildingLocation = useMemo(() => {
    return (x: number, z: number, halfWidth: number, halfDepth: number): boolean => {
      const bRad = Math.hypot(halfWidth, halfDepth);
      const roadHalfWidth = definition.width / 2;
      const minSafeDistance = roadHalfWidth + SAFE_CORRIDOR_MARGIN + bRad;

      if (endless) {
        // En pista infinita, verificar contra el centro de la carretera en z
        const distM = Math.max(0, -z);
        const roadX = endlessCenterX(distM);
        return Math.abs(x - roadX) >= minSafeDistance;
      }

      // En circuitos cerrados, verificar contra todos los puntos de la curva
      for (let i = 0; i < trackSamples.length; i++) {
        const p = trackSamples[i];
        const distSq = (x - p.x) * (x - p.x) + (z - p.z) * (z - p.z);
        if (distSq < minSafeDistance * minSafeDistance) {
          return false;
        }
      }
      return true;
    };
  }, [endless, definition.width, trackSamples]);

  // Posicionamiento de rascacielos continuos y avenidas futuristas garantizando exclusión
  const buildingTransforms = useMemo(() => {
    const list: { position: [number, number, number]; scale: [number, number, number]; yaw: number }[] = [];
    const targetCount = quality === "high" ? SKYLINE_BUILDING_COUNT : Math.floor(SKYLINE_BUILDING_COUNT * 0.65);

    if (endless) {
      // Avenida urbana paralela a la carretera infinita a izquierda y derecha
      for (let i = 0; i < targetCount; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const z = -((i * 32) % 1800) - 20;
        const roadX = endlessCenterX(Math.max(0, -z));
        const lateralDist = 36 + ((i * 17) % 85);
        const x = roadX + side * lateralDist;

        const width = 22 + ((i * 7) % 36);
        const depth = 22 + ((i * 11) % 36);
        const height = 75 + ((i * 29) % 240);

        if (isValidBuildingLocation(x, z, width / 2, depth / 2)) {
          list.push({
            position: [x, height / 2 - 5, z],
            scale: [width, height, depth],
            yaw: ((i * 33) * Math.PI) / 180,
          });
        }
      }
    } else {
      // Circuito cerrado: generar edificios en la periferia externa e interna
      // garantizando al 100% que ninguno invade la zona segura
      for (let i = 0; i < targetCount * 2; i++) {
        if (list.length >= targetCount) break;
        const angle = (i / (targetCount * 2)) * Math.PI * 2;
        const dist = 280 + (i % 9) * 65 + ((i * 19) % 150);
        const x = Math.cos(angle) * dist + 110;
        const z = Math.sin(angle) * dist - 160;

        const width = 24 + ((i * 13) % 40);
        const depth = 24 + ((i * 17) % 40);
        const height = 80 + ((i * 31) % 260);

        if (isValidBuildingLocation(x, z, width / 2, depth / 2)) {
          list.push({
            position: [x, height / 2 - 5, z],
            scale: [width, height, depth],
            yaw: angle + Math.PI / 4,
          });
        }
      }
    }
    return list;
  }, [endless, quality, isValidBuildingLocation]);

  // Puentes aéreos altos que cruzan a gran altura (y >= 15 m) sin tocar jamás la pista
  const skybridgeTransforms = useMemo(() => {
    const list: { position: [number, number, number]; scale: [number, number, number]; yaw: number }[] = [];
    if (!endless && trackSamples.length > 0) {
      const step = Math.floor(trackSamples.length / SKYBRIDGE_COUNT);
      for (let i = 0; i < SKYBRIDGE_COUNT; i++) {
        const sampleIdx = (i * step + 15) % trackSamples.length;
        const p = trackSamples[sampleIdx];
        list.push({
          position: [p.x, 16.5, p.z],
          scale: [definition.width + 28, 2.5, 6],
          yaw: (i * 0.45),
        });
      }
    }
    return list;
  }, [endless, trackSamples, definition.width]);

  const antennaTransforms = useMemo(
    () =>
      buildingTransforms
        .filter((item) => item.scale[1] > 180)
        .map((item) => ({
          position: [item.position[0], item.position[1] + item.scale[1] / 2 + 9, item.position[2]] as [
            number,
            number,
            number,
          ],
          scale: [1, 1, 1] as [number, number, number],
          yaw: 0,
        })),
    [buildingTransforms],
  );

  const beaconTransforms = useMemo(
    () =>
      antennaTransforms.slice(0, 18).map((item) => ({
        position: [item.position[0], item.position[1] + 10, item.position[2]] as [number, number, number],
        scale: [1, 0.35, 1] as [number, number, number],
        yaw: 0,
      })),
    [antennaTransforms],
  );

  const distantCityTransforms = useMemo(() => {
    const count = quality === "high" ? 56 : quality === "medium" ? 40 : 26;
    const list: { position: [number, number, number]; scale: [number, number, number]; yaw: number }[] = [];
    for (let i = 0; i < count; i += 1) {
      const side = i % 2 === 0 ? 1 : -1;
      const x = side * (150 + ((i * 47) % 420));
      const z = -420 - ((i * 83) % 680);
      const height = 70 + ((i * 37) % 180);
      list.push({
        position: [x, height / 2 - 12, z],
        scale: [26 + ((i * 13) % 46), height, 26 + ((i * 19) % 46)],
        yaw: ((i * 27) * Math.PI) / 180,
      });
    }
    return list;
  }, [quality]);

  const starPositions = useMemo(() => {
    const count = STAR_COUNT[quality];
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 1500;
      positions[i * 3 + 1] = 120 + Math.random() * 420;
      positions[i * 3 + 2] = -280 - Math.random() * 900;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    return geometry;
  }, [quality]);

  useEffect(() => () => starPositions.dispose(), [starPositions]);

  const archTransforms = useMemo(() => {
    const count = quality === "high" ? 4 : 3;
    return Array.from({ length: count }, (_, index) => ({
      z: -130 - index * 190,
      width: definition.width / 2 + 22,
      height: 22 + index * 2,
    }));
  }, [definition.width, quality]);

  const turbineTransforms = useMemo(() => {
    const count = quality === "high" ? 8 : quality === "medium" ? 6 : 4;
    return Array.from({ length: count }, (_, index) => {
      const side = index % 2 === 0 ? 1 : -1;
      return {
        position: [side * (120 + ((index * 53) % 260)), 85 + ((index * 29) % 70), -240 - index * 95] as [
          number,
          number,
          number,
        ],
        radius: 10 + ((index * 7) % 14),
        speed: 0.15 + (index % 3) * 0.07,
      };
    });
  }, [quality]);

  const trafficItems = useMemo(
    () =>
      Array.from({ length: TRAFFIC_COUNT[quality] }, (_, index) => ({
        radius: 150 + ((index * 61) % 260),
        height: 95 + ((index * 31) % 90),
        phase: index * 0.9,
        speed: 0.08 + (index % 4) * 0.025,
        length: 4 + (index % 3) * 2.5,
      })),
    [quality],
  );

  const ambientParticleItems = useMemo(
    () =>
      Array.from({ length: AMBIENT_PARTICLE_COUNT[quality] }, (_, index) => ({
        x: (((index * 37) % 140) - 70) + (index % 2 === 0 ? -definition.width : definition.width),
        y: 1.5 + ((index * 11) % 26),
        phase: index * 0.73,
        speed: 0.12 + (index % 5) * 0.03,
        size: 0.6 + (index % 4) * 0.35,
      })),
    [quality, definition.width],
  );

  const streetlightTransforms = useMemo(() => {
    const list: { x: number; z: number }[] = [];
    const lateral = definition.width / 2 + SAFE_CORRIDOR_MARGIN + 8;
    for (let i = 0; i < 6; i += 1) {
      for (const side of [-1, 1]) {
        list.push({ x: side * lateral, z: -30 - i * 38 });
      }
    }
    return list;
  }, [definition.width]);

  const billboardTextures = useMemo(
    () => [getHologramAdTexture("cyan"), getHologramAdTexture("fuchsia"), getHologramAdTexture("amber")],
    [],
  );

  useEffect(
    () => () => {
      buildingMaterial.dispose();
      skybridgeMaterial.dispose();
    },
    [buildingMaterial, skybridgeMaterial],
  );

  useLayoutEffect(() => {
    const write = (mesh: InstancedMesh | null, items: TransformItem[]) => {
      if (!mesh) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        dummy.position.set(item.position[0], item.position[1], item.position[2]);
        dummy.rotation.set(0, item.yaw, 0);
        dummy.scale.set(item.scale[0], item.scale[1], item.scale[2]);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };

    write(buildingsRef.current, buildingTransforms);
    write(skybridgesRef.current, skybridgeTransforms);
    write(antennaTransforms.length ? antennasRef.current : null, antennaTransforms);
    write(beaconTransforms.length ? beaconsRef.current : null, beaconTransforms);
    write(distantCityRef.current, distantCityTransforms);

    if (buildingsRef.current) {
      for (let i = 0; i < buildingTransforms.length; i++) {
        scratch.color.copy(CITY_COLOR).offsetHSL((i % 5) * 0.015, 0.05, (i % 7) * 0.012);
        buildingsRef.current.setColorAt(i, scratch.color);
      }
      if (buildingsRef.current.instanceColor) buildingsRef.current.instanceColor.needsUpdate = true;
    }
    if (trafficRef.current) {
      for (let i = 0; i < trafficItems.length; i++) {
        scratch.color.set(i % 2 === 0 ? "#22d3ee" : "#e879f9");
        trafficRef.current.setColorAt(i, scratch.color);
      }
      if (trafficRef.current.instanceColor) trafficRef.current.instanceColor.needsUpdate = true;
    }
  }, [
    buildingTransforms,
    skybridgeTransforms,
    antennaTransforms,
    beaconTransforms,
    distantCityTransforms,
    trafficItems,
    dummy,
    scratch,
  ]);

  useLayoutEffect(() => {
    if (!streetlightsRef.current) return;
    for (let i = 0; i < streetlightTransforms.length; i += 1) {
      const item = streetlightTransforms[i];
      dummy.position.set(item.x, 4, item.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.22, 8, 0.22);
      dummy.updateMatrix();
      streetlightsRef.current.setMatrixAt(i, dummy.matrix);
    }
    streetlightsRef.current.instanceMatrix.needsUpdate = true;
  }, [streetlightTransforms, dummy]);

  useLayoutEffect(() => {
    if (!archesRef.current) return;
    for (let i = 0; i < archTransforms.length; i += 1) {
      const item = archTransforms[i];
      dummy.position.set(0, 0, item.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(item.width, item.height, 1);
      dummy.updateMatrix();
      archesRef.current.setMatrixAt(i, dummy.matrix);
    }
    archesRef.current.instanceMatrix.needsUpdate = true;
  }, [archTransforms, dummy]);

  useFrame(({ camera, clock }) => {
    camera.getWorldDirection(scratch.forward);
    const camX = camera.position.x;
    const camY = camera.position.y;
    const camZ = camera.position.z;

    writeCulled(buildingsRef.current, buildingTransforms, camX, camY, camZ);
    writeCulled(skybridgesRef.current, skybridgeTransforms, camX, camY, camZ);
    writeCulled(antennaTransforms.length ? antennasRef.current : null, antennaTransforms, camX, camY, camZ);
    writeCulled(beaconTransforms.length ? beaconsRef.current : null, beaconTransforms, camX, camY, camZ);

    if (skyRef.current) {
      skyRef.current.position.x = raceState.x;
      skyRef.current.position.z = raceState.z;
    }
    if (starsRef.current) starsRef.current.rotation.y = clock.elapsedTime * 0.003;
    if (beaconMaterialRef.current) {
      beaconMaterialRef.current.emissiveIntensity = Math.sin(clock.elapsedTime * 4.5) > 0 ? 7 : 0.7;
    }
    if (archMaterialRef.current) {
      archMaterialRef.current.emissiveIntensity = 2.2 + Math.sin(clock.elapsedTime * 2) * 0.7;
    }

    if (trafficRef.current) {
      for (let i = 0; i < trafficItems.length; i += 1) {
        const item = trafficItems[i];
        const t = clock.elapsedTime * item.speed + item.phase;
        dummy.position.set(Math.sin(t) * item.radius, item.height + Math.sin(t * 1.7) * 4, -140 - ((t * 22) % 320));
        dummy.rotation.set(0, Math.atan2(Math.cos(t) * item.radius, 22), 0);
        dummy.scale.set(0.8, 0.18, item.length);
        dummy.updateMatrix();
        trafficRef.current.setMatrixAt(i, dummy.matrix);
      }
      trafficRef.current.instanceMatrix.needsUpdate = true;
    }

    if (ambientParticlesRef.current) {
      for (let i = 0; i < ambientParticleItems.length; i += 1) {
        const item = ambientParticleItems[i];
        const t = clock.elapsedTime * item.speed + item.phase;
        dummy.position.set(item.x + Math.sin(t) * 3.5, item.y + Math.sin(t * 0.7) * 0.8, -12 - ((t * 18) % 520));
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(item.size);
        dummy.updateMatrix();
        ambientParticlesRef.current.setMatrixAt(i, dummy.matrix);
      }
      ambientParticlesRef.current.instanceMatrix.needsUpdate = true;
    }

    if (turbinesRef.current) {
      for (let i = 0; i < turbineTransforms.length; i += 1) {
        const item = turbineTransforms[i];
        dummy.position.set(item.position[0], item.position[1], item.position[2]);
        dummy.rotation.set(0, 0, clock.elapsedTime * item.speed + i);
        dummy.scale.set(item.radius, item.radius, 1);
        dummy.updateMatrix();
        turbinesRef.current.setMatrixAt(i, dummy.matrix);
      }
      turbinesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      <hemisphereLight
        args={[isCyber ? "#38bdf8" : "#93c5fd", isCyber ? "#030712" : "#0b1220", 0.75]}
      />
      <directionalLight
        position={[140, 280, -220]}
        intensity={isCyber ? 1.6 : 2.2}
        color={isCyber ? "#cffafe" : "#fef08a"}
        castShadow={quality !== "low"}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
      />
      <directionalLight
        position={[-120, 80, 150]}
        intensity={0.45}
        color={isCyber ? "#e879f9" : "#94a3b8"}
      />

      <NeonBlackHole accentColor={BLACK_HOLE_ACCENT} />

      <group ref={skyRef}>
        <group ref={starsRef}>
          <points geometry={starPositions}>
            <pointsMaterial
              color="#e0f2fe"
              size={2.4}
              sizeAttenuation={false}
              transparent
              opacity={0.75}
              depthWrite={false}
              toneMapped={false}
            />
          </points>
        </group>

        <instancedMesh
          ref={distantCityRef}
          args={[BUILDING_BOX_GEOMETRY, buildingMaterial, distantCityTransforms.length]}
          frustumCulled={false}
          dispose={null}
        />

        {billboardTextures.map((texture, index) => {
          const side = index % 2 === 0 ? 1 : -1;
          return (
            <mesh
              key={index}
              geometry={BILLBOARD_GEOMETRY}
              position={[side * (definition.width / 2 + 52), 34 + index * 14, -180 - index * 120]}
              rotation={[0, side > 0 ? -0.32 : 0.32, 0]}
              scale={[26, 13, 1]}
              dispose={null}
            >
              <meshBasicMaterial
                map={texture}
                transparent
                opacity={0.86}
                side={DoubleSide}
                depthWrite={false}
                blending={AdditiveBlending}
                toneMapped={false}
              />
            </mesh>
          );
        })}

        <instancedMesh
          ref={archesRef}
          args={[ARCH_GEOMETRY, undefined, archTransforms.length]}
          frustumCulled={false}
          dispose={null}
        >
          <meshStandardMaterial
            ref={archMaterialRef}
            color={isCyber ? "#22d3ee" : "#fbbf24"}
            emissive={isCyber ? "#22d3ee" : "#f97316"}
            emissiveIntensity={2.2}
            metalness={0.85}
            roughness={0.18}
            toneMapped={false}
          />
        </instancedMesh>

        <instancedMesh
          ref={turbinesRef}
          args={[TURBINE_GEOMETRY, undefined, turbineTransforms.length]}
          frustumCulled={false}
          dispose={null}
        >
          <meshStandardMaterial
            color={isCyber ? "#e879f9" : "#94a3b8"}
            emissive={isCyber ? "#e879f9" : "#000000"}
            emissiveIntensity={1.6}
            metalness={0.9}
            roughness={0.15}
            toneMapped={false}
          />
        </instancedMesh>

        <instancedMesh
          ref={trafficRef}
          args={[TRAFFIC_GEOMETRY, undefined, trafficItems.length]}
          frustumCulled={false}
          dispose={null}
        >
          <meshBasicMaterial color="#ffffff" transparent opacity={0.9} toneMapped={false} />
        </instancedMesh>

        <instancedMesh
          ref={streetlightsRef}
          args={[STREETLIGHT_GEOMETRY, undefined, streetlightTransforms.length]}
          frustumCulled={false}
          dispose={null}
        >
          <meshStandardMaterial
            color="#22d3ee"
            emissive="#22d3ee"
            emissiveIntensity={2.4}
            metalness={0.8}
            roughness={0.2}
            toneMapped={false}
          />
        </instancedMesh>

        <instancedMesh
          ref={ambientParticlesRef}
          args={[AMBIENT_PARTICLE_GEOMETRY, undefined, ambientParticleItems.length]}
          frustumCulled={false}
          dispose={null}
        >
          <meshBasicMaterial color={isCyber ? "#a5f3fc" : "#fde68a"} transparent opacity={0.75} toneMapped={false} />
        </instancedMesh>
      </group>

      <instancedMesh
        ref={buildingsRef}
        args={[BUILDING_BOX_GEOMETRY, buildingMaterial, buildingTransforms.length]}
        receiveShadow
        frustumCulled={false}
        dispose={null}
      />

      {antennaTransforms.length > 0 && (
        <instancedMesh
          ref={antennasRef}
          args={[ANTENNA_GEOMETRY, undefined, antennaTransforms.length]}
          frustumCulled={false}
          dispose={null}
        >
          <meshStandardMaterial color="#64748b" metalness={0.95} roughness={0.15} />
        </instancedMesh>
      )}

      {beaconTransforms.length > 0 && (
        <instancedMesh
          ref={beaconsRef}
          args={[BEACON_GEOMETRY, undefined, beaconTransforms.length]}
          frustumCulled={false}
          dispose={null}
        >
          <meshStandardMaterial
            ref={beaconMaterialRef}
            color="#ef4444"
            emissive="#ef4444"
            emissiveIntensity={3}
            toneMapped={false}
          />
        </instancedMesh>
      )}

      {skybridgeTransforms.length > 0 && (
        <instancedMesh
          ref={skybridgesRef}
          args={[BRIDGE_BEAM_GEOMETRY, skybridgeMaterial, skybridgeTransforms.length]}
          frustumCulled={false}
          dispose={null}
        />
      )}
    </group>
  );
}
