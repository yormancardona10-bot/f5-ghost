"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MathUtils, type Group } from "three";
import type { GhostFrame } from "@/lib/game-types";
import { liveTelemetry } from "@/lib/raceState";
import {
  getGridPose,
  getVehicleVisualOffsetY,
  isEndlessTrack,
  type TrackId,
} from "@/lib/tracks";
import { selectVehicleUrl, useGameStore } from "@/store/useGameStore";
import { VehicleModel } from "./ProceduralVehicles";

function lerpAngle(from: number, to: number, alpha: number): number {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + delta * alpha;
}

export function GhostRacer({
  track,
  gridSlot = 1,
  frames,
  tint,
  offsetMs = 0,
}: {
  track: TrackId;
  gridSlot?: number;
  frames: GhostFrame[];
  tint?: string;
  offsetMs?: number;
}) {
  const ghost = useRef<Group>(null);
  const gridPose = useMemo(
    () => (isEndlessTrack(track) ? null : getGridPose(track, gridSlot)),
    [track, gridSlot],
  );
  const ownColor = useGameStore((state) => state.color);
  const vehicle = useGameStore((state) => state.vehicle);
  const finish = useGameStore((state) => state.finish);
  const dlcVehicleUrl = useGameStore(selectVehicleUrl);

  useFrame(() => {
    const group = ghost.current;
    if (!group || frames.length < 2) return;
    if (useGameStore.getState().mode === "paused") return;
    if (gridPose && liveTelemetry.timeMs < 250) {
      group.position.set(
        gridPose.position[0],
        gridPose.position[1] + getVehicleVisualOffsetY(vehicle),
        gridPose.position[2],
      );
      group.rotation.set(0, gridPose.yaw, 0);
      return;
    }
    const time = liveTelemetry.timeMs - offsetMs;
    if (time > frames[frames.length - 1].t + 1_500) {
      group.visible = false;
      return;
    }
    group.visible = true;
    let lower = 0;
    let upper = frames.length - 1;
    while (lower < upper - 1) {
      const middle = (lower + upper) >> 1;
      if (frames[middle].t <= time) lower = middle;
      else upper = middle;
    }
    const from = frames[lower];
    const to = frames[upper];
    const span = Math.max(to.t - from.t, 1);
    const alpha = MathUtils.clamp((time - from.t) / span, 0, 1);
    group.position.set(
      MathUtils.lerp(from.x, to.x, alpha),
      MathUtils.lerp(from.y, to.y, alpha) + getVehicleVisualOffsetY(vehicle),
      MathUtils.lerp(from.z, to.z, alpha),
    );
    group.rotation.set(
      MathUtils.lerp(from.rx, to.rx, alpha),
      lerpAngle(from.ry, to.ry, alpha),
      MathUtils.lerp(from.rz, to.rz, alpha),
    );
  });

  if (frames.length < 2) return null;

  return (
    <group ref={ghost}>
      <VehicleModel vehicle={vehicle} color={tint ?? ownColor} finish={finish} dlcUrl={dlcVehicleUrl} hologram />
    </group>
  );
}
