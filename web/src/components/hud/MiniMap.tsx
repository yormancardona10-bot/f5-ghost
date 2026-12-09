"use client";

import { useEffect, useMemo, useRef } from "react";
import { liveTelemetry, raceState } from "@/lib/raceState";
import { TRACKS, getRouteTarget, getTrackCurve } from "@/lib/tracks";
import { useGameStore } from "@/store/useGameStore";

export function MiniMap() {
  const track = useGameStore((state) => state.track);
  const ghostFrames = useGameStore((state) => state.ghostFrames);
  const nextCheckpoint = useGameStore((state) => state.nextCheckpoint);
  const definition = TRACKS[track] ?? TRACKS.cyber;

  const map = useMemo(() => {
    const curve = getTrackCurve(track);
    const points = Array.from({ length: 140 }, (_, index) => curve.getPointAt(index / 140));
    const xs = points.map((point) => point.x);
    const zs = points.map((point) => point.z);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    const span = Math.max(maxX - minX, maxZ - minZ, 1);
    const scale = 132 / span;
    const offsetX = (160 - (maxX - minX) * scale) / 2;
    const offsetZ = (160 - (maxZ - minZ) * scale) / 2;
    const project = (x: number, z: number) => ({
      x: offsetX + (x - minX) * scale,
      y: offsetZ + (z - minZ) * scale,
    });
    const projectInto = (x: number, z: number, out: { x: number; y: number }) => {
      out.x = offsetX + (x - minX) * scale;
      out.y = offsetZ + (z - minZ) * scale;
      return out;
    };
    const path = points
      .map((point, index) => {
        const projected = project(point.x, point.z);
        return `${index === 0 ? "M" : "L"}${projected.x.toFixed(2)},${projected.y.toFixed(2)}`;
      })
      .join(" ");
    const checkpoints = [0, 1, 2].map((index) => {
      const target = getRouteTarget(track, index);
      return { index, ...project(target.x, target.z) };
    });
    const routeTargets = [0, 1, 2].map((index) => getRouteTarget(track, index));
    const start = curve.getPointAt(0);
    return { path, checkpoints, finish: project(start.x, start.z), projectInto, routeTargets };
  }, [track]);

  const playerRef = useRef<SVGCircleElement>(null);
  const ghostRef = useRef<SVGCircleElement>(null);
  const distanceRef = useRef<HTMLParagraphElement>(null);
  const ghostFramesRef = useRef(ghostFrames);
  const nextCheckpointRef = useRef(nextCheckpoint);
  const mapRef = useRef(map);
  const playerPoint = useRef({ x: 0, y: 0 }).current;
  const ghostPoint = useRef({ x: 0, y: 0 }).current;

  ghostFramesRef.current = ghostFrames;
  nextCheckpointRef.current = nextCheckpoint;
  mapRef.current = map;

  useEffect(() => {
    let frame = 0;
    let lastDistance = -1;
    let lastGhostVisible = false;
    const tick = () => {
      frame = window.requestAnimationFrame(tick);
      const currentMap = mapRef.current;
      const px = raceState.x;
      const pz = raceState.z;
      currentMap.projectInto(px, pz, playerPoint);
      if (playerRef.current) {
        playerRef.current.setAttribute("cx", playerPoint.x.toFixed(2));
        playerRef.current.setAttribute("cy", playerPoint.y.toFixed(2));
      }

      const cp = nextCheckpointRef.current;
      const target = currentMap.routeTargets[cp < 3 ? cp : 0];
      const distance = Math.round(Math.hypot(px - target.x, pz - target.z));
      if (distanceRef.current && distance !== lastDistance) {
        lastDistance = distance;
        distanceRef.current.textContent = `Próximo punto · ${distance} m`;
      }

      const frames = ghostFramesRef.current;
      if (frames.length > 1) {
        const t = liveTelemetry.timeMs;
        let lower = 0;
        let upper = frames.length - 1;
        while (lower < upper - 1) {
          const middle = (lower + upper) >> 1;
          if (frames[middle].t <= t) lower = middle;
          else upper = middle;
        }
        const from = frames[lower];
        const to = frames[upper];
        const alpha = Math.max(0, Math.min(1, (t - from.t) / Math.max(to.t - from.t, 1)));
        const gx = from.x + (to.x - from.x) * alpha;
        const gz = from.z + (to.z - from.z) * alpha;
        currentMap.projectInto(gx, gz, ghostPoint);
        if (ghostRef.current) {
          ghostRef.current.setAttribute("cx", ghostPoint.x.toFixed(2));
          ghostRef.current.setAttribute("cy", ghostPoint.y.toFixed(2));
          if (!lastGhostVisible) {
            lastGhostVisible = true;
            ghostRef.current.style.display = "";
          }
        }
      } else if (ghostRef.current && lastGhostVisible) {
        lastGhostVisible = false;
        ghostRef.current.style.display = "none";
      }
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [ghostPoint, playerPoint]);

  return (
    <div className="pointer-events-none absolute right-5 top-28 rounded-xl border border-slate-600/40 bg-slate-950/80 p-2 backdrop-blur-md md:right-8 md:top-32">
      <svg viewBox="0 0 160 160" className="h-36 w-36 md:h-44 md:w-44">
        <path d={map.path} fill="none" stroke="#334155" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
        <path
          d={map.path}
          fill="none"
          stroke={definition.edgeColor}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.9"
        />
        {map.checkpoints.map((checkpoint) => (
          <circle
            key={checkpoint.index}
            cx={checkpoint.x}
            cy={checkpoint.y}
            r="4"
            fill={checkpoint.index < nextCheckpoint ? "#a3e635" : checkpoint.index === nextCheckpoint ? "#fbbf24" : "#8b5cf6"}
          />
        ))}
        <rect
          x={map.finish.x - 4}
          y={map.finish.y - 4}
          width="8"
          height="8"
          fill="#f8fafc"
          stroke="#0f172a"
          strokeWidth="2"
        />
        <circle ref={ghostRef} cx="0" cy="0" r="5" fill="#e879f9" opacity="0.8" style={{ display: ghostFrames.length > 1 ? undefined : "none" }} />
        <circle ref={playerRef} cx="0" cy="0" r="6" fill="#22d3ee" stroke="#f8fafc" strokeWidth="2" />
      </svg>
      <p ref={distanceRef} className="mt-1 text-center text-[9px] uppercase tracking-widest text-slate-400">
        Próximo punto · 0 m
      </p>
    </div>
  );
}