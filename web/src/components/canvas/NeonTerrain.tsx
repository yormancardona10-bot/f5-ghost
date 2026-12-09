"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, PlaneGeometry, ShaderMaterial, Vector2 } from "three";
import { raceState } from "@/lib/raceState";

const vertexShader = `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = `
  uniform float uTime;
  uniform vec2 uPlayer;
  uniform vec3 uEdge;
  uniform vec3 uAccent;
  uniform vec3 uFog;
  varying vec3 vWorld;

  void main() {
    vec2 p = vWorld.xz;
    float side = abs(p.x - uPlayer.x);
    vec2 cell = abs(fract(p / 9.0) - 0.5);
    float minor = 1.0 - smoothstep(0.012, 0.035, min(cell.x, cell.y));
    vec2 majorCell = abs(fract(p / 45.0) - 0.5);
    float major = 1.0 - smoothstep(0.006, 0.018, min(majorCell.x, majorCell.y));

    vec3 color = vec3(0.006, 0.011, 0.028);
    color += uEdge * minor * 0.16;
    color += uAccent * major * 0.38;

    float terraceZone = smoothstep(26.0, 32.0, side) * (1.0 - smoothstep(150.0, 190.0, side));
    float terraceStep = floor(max(0.0, side - 28.0) / 16.0);
    float terraceEdge = 1.0 - smoothstep(0.02, 0.08, abs(fract((side - 28.0) / 16.0) - 0.02));
    vec3 terrace = color + uAccent * (0.05 + mod(terraceStep, 3.0) * 0.045) + uEdge * terraceEdge * 0.45;
    color = mix(color, terrace, terraceZone * 0.85);

    float riverCenter = 40.0 + sin(p.y * 0.011 + uTime * 0.22) * 7.0;
    float riverDistance = abs(side - riverCenter);
    float river = 1.0 - smoothstep(3.8, 7.4, riverDistance);
    float current = sin(p.y * 0.17 - uTime * 3.1 + sin(p.y * 0.037) * 2.4) * 0.5 + 0.5;
    float filament = pow(current, 7.0);
    vec3 riverColor = mix(vec3(0.01, 0.09, 0.34), uEdge, current * 0.75);
    riverColor += uAccent * filament * 1.45;
    color = mix(color, riverColor, river * 0.92);

    float bank = 1.0 - smoothstep(0.35, 1.5, abs(riverDistance - 7.6));
    color += mix(uEdge, uAccent, filament) * bank * 0.85;

    float distanceFade = 1.0 - smoothstep(170.0, 720.0, length(p - uPlayer));
    gl_FragColor = vec4(mix(uFog, color, distanceFade), 1.0);
  }
`;

export function NeonTerrain({
  edgeColor,
  accentColor,
  fogColor,
}: {
  edgeColor: string;
  accentColor: string;
  fogColor: string;
}) {
  const mesh = useRef<import("three").Mesh>(null);
  const geometry = useMemo(() => new PlaneGeometry(1600, 1600), []);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uTime: { value: 0 },
          uPlayer: { value: new Vector2() },
          uEdge: { value: new Color(edgeColor) },
          uAccent: { value: new Color(accentColor) },
          uFog: { value: new Color(fogColor) },
        },
        depthWrite: true,
      }),
    [accentColor, edgeColor, fogColor],
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((_, delta) => {
    material.uniforms.uTime.value += Math.min(Math.max(delta, 0), 0.05);
    const player = material.uniforms.uPlayer.value as Vector2;
    player.set(raceState.x, raceState.z);
    if (mesh.current) {
      mesh.current.position.x = raceState.x;
      mesh.current.position.z = raceState.z;
    }
  });

  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      material={material}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, -0.085, 0]}
      frustumCulled={false}
      dispose={null}
    />
  );
}
