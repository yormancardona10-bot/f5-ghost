"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { QUALITY_PRESETS, useGameStore } from "@/store/useGameStore";
import type { GhostFrame } from "@/lib/game-types";
import { TRACKS, isEndlessTrack } from "@/lib/tracks";
import { EndlessTrackScene } from "./EndlessTrackScene";
import { GarageScene } from "./GarageScene";
import { GhostRacer } from "./GhostRacer";
import { ImpactEffects } from "./ImpactEffects";
import { SkidMarks } from "./SkidMarks";
import { SpeedParticles } from "./SpeedParticles";
import { TrackScene } from "./TrackScene";
import { VehicleController } from "./VehicleController";

export default function GameCanvas({ onLap }: { onLap: (timeMs: number, frames: GhostFrame[]) => void }) {
  const mode = useGameStore((state) => state.mode);
  const track = useGameStore((state) => state.track);
  const ghostFrames = useGameStore((state) => state.ghostFrames);
  const topGhosts = useGameStore((state) => state.topGhosts);
  const quality = useGameStore((state) => state.quality);
  const preset = QUALITY_PRESETS[quality];
  const inGarage = mode === "garage" || mode === "title";
  const endless = isEndlessTrack(track);
  const background = inGarage ? "#020617" : (TRACKS[track] ?? TRACKS.cyber).fogColor;
  const rivals = topGhosts.filter((ghost) => Array.isArray(ghost.telemetry) && ghost.telemetry.length > 1).slice(0, 3);

  return (
    <Canvas
      shadows={preset.shadows}
      dpr={preset.dpr}
      camera={{ position: [7, 5, 9], fov: 62, near: 0.5, far: 12000 }}
      gl={{ powerPreference: "high-performance", antialias: false, stencil: false }}
    >
      <color attach="background" args={[background]} />
      {inGarage ? (
        <GarageScene />
      ) : (
        <>
          <fog attach="fog" args={[background, 180, 1400]} />
          <Physics gravity={[0, -9.81, 0]} timeStep={1 / 60} interpolate={false} updatePriority={-1}>
            <Suspense fallback={null}>
              {endless ? (
                <EndlessTrackScene>
                  <VehicleController track={track} onLap={onLap} />
                  <SkidMarks />
                  <SpeedParticles />
                </EndlessTrackScene>
              ) : (
                <TrackScene track={track}>
                  <VehicleController track={track} onLap={onLap} />
                  {mode !== "free" ? (
                    rivals.length > 0 ? (
                      rivals.map((ghost, index) => (
                        <GhostRacer
                          key={ghost.id}
                          track={track}
                          gridSlot={index + 1}
                          frames={ghost.telemetry}
                          tint={["#e879f9", "#f59e0b", "#34d399"][index]}
                          offsetMs={[0, -1300, -2600][index]}
                        />
                      ))
                    ) : (
                      <GhostRacer track={track} gridSlot={1} frames={ghostFrames} tint="#e879f9" />
                    )
                  ) : null}
                  <SkidMarks />
                  <SpeedParticles />
                </TrackScene>
              )}
              <ImpactEffects />
            </Suspense>
          </Physics>
        </>
      )}
    </Canvas>
  );
}
