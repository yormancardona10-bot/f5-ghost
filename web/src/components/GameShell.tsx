"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { GameAsset, GhostFrame, GhostLap } from "@/lib/game-types";
import { clearKeys } from "@/lib/raceState";
import { isEndlessTrack, parseTrackDefinition, registerTrack } from "@/lib/tracks";
import { useGameStore } from "@/store/useGameStore";
import { AudioEngine } from "./hud/AudioEngine";
import { GarageOverlay } from "./hud/GarageOverlay";
import { PyloadDlcDrawer } from "./hud/PyloadDlcDrawer";
import { RaceHUD } from "./hud/RaceHUD";
import { TitleOverlay } from "./hud/TitleOverlay";

const GameCanvas = dynamic(() => import("./canvas/GameCanvas"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-xs uppercase tracking-[0.4em] text-cyan-300">
      Cargando motor 3D…
    </div>
  ),
});

export function GameShell() {
  const mode = useGameStore((state) => state.mode);
  const track = useGameStore((state) => state.track);
  const vehicle = useGameStore((state) => state.vehicle);
  const notice = useGameStore((state) => state.notice);
  const setMode = useGameStore((state) => state.setMode);
  const setNotice = useGameStore((state) => state.setNotice);
  const setBestLapMs = useGameStore((state) => state.setBestLapMs);
  const setLastLapMs = useGameStore((state) => state.setLastLapMs);
  const setGhostFrames = useGameStore((state) => state.setGhostFrames);
  const setTopGhosts = useGameStore((state) => state.setTopGhosts);
  const setAssets = useGameStore((state) => state.setAssets);
  const setAutoModelUrl = useGameStore((state) => state.setAutoModelUrl);
  const togglePause = useGameStore((state) => state.togglePause);
  const drawerOpen = useGameStore((state) => state.drawerOpen);
  const setDrawerOpen = useGameStore((state) => state.setDrawerOpen);
  const [countdown, setCountdown] = useState<number | null>(null);
  const timers = useRef<number[]>([]);
  const registeredTracks = useRef(new Set<string>());

  useEffect(() => {
    if (mode !== "countdown") {
      setCountdown(null);
      return;
    }
    let remaining = 3;
    setCountdown(remaining);
    const interval = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(interval);
        setCountdown(0);
        const timeout = window.setTimeout(() => {
          setCountdown(null);
          setMode("race");
        }, 700);
        timers.current.push(timeout);
      } else {
        setCountdown(remaining);
      }
    }, 1_000);
    timers.current.push(interval);
    return () => {
      window.clearInterval(interval);
      timers.current.forEach((timer) => window.clearTimeout(timer));
      timers.current = [];
    };
  }, [mode, setMode]);

  useEffect(() => {
    let cancelled = false;
    setGhostFrames([]);
    setTopGhosts([]);
    setBestLapMs(null);
    if (isEndlessTrack(track)) return () => { cancelled = true; };
    fetch(`/api/ghosts?track=${encodeURIComponent(track)}&vehicle=${encodeURIComponent(vehicle)}`, {
      cache: "no-store",
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { best?: GhostLap; ghosts?: GhostLap[] } | null) => {
        if (cancelled) return;
        setTopGhosts(Array.isArray(data?.ghosts) ? data.ghosts : []);
        if (!data?.best) {
          setBestLapMs(null);
          setGhostFrames([]);
          return;
        }
        setBestLapMs(data.best.time_ms);
        if (Array.isArray(data.best.telemetry)) setGhostFrames(data.best.telemetry);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [track, vehicle, setBestLapMs, setGhostFrames, setTopGhosts]);

  useEffect(() => {
    const loadAssets = () => {
      fetch("/api/assets", { cache: "no-store" })
        .then((response) => (response.ok ? response.json() : null))
        .then(async (data: { assets?: GameAsset[] } | null) => {
          if (!data?.assets) return;
          setAssets(data.assets);
          let tracksChanged = false;
          for (const asset of data.assets) {
            if (asset.kind !== "track" || registeredTracks.current.has(asset.url)) continue;
            registeredTracks.current.add(asset.url);
            try {
              const response = await fetch(asset.url, { cache: "no-store" });
              if (!response.ok) continue;
              const definition = parseTrackDefinition(
                await response.json(),
                asset.name.replace(/\.track\.json$/i, ""),
              );
              if (definition) {
                registerTrack(definition);
                tracksChanged = true;
              }
            } catch {
              registeredTracks.current.delete(asset.url);
            }
          }
          if (tracksChanged) useGameStore.getState().bumpTrackVersion();
        })
        .catch(() => undefined);
    };
    loadAssets();
    const interval = window.setInterval(loadAssets, 12_000);
    return () => window.clearInterval(interval);
  }, [setAssets]);

  useEffect(() => {
    let cancelled = false;
    const detectModel = () => {
      fetch("/api/model", { cache: "no-store" })
        .then((response) => (response.ok ? response.json() : null))
        .then((data: { available?: boolean; url?: string | null } | null) => {
          if (cancelled) return;
          setAutoModelUrl(data?.available && typeof data.url === "string" ? data.url : null);
        })
        .catch(() => undefined);
    };
    detectModel();
    const interval = window.setInterval(detectModel, 12_000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [setAutoModelUrl]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(null), 4_000);
    return () => window.clearTimeout(timeout);
  }, [notice, setNotice]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const target = event.target as HTMLElement | null;
      if (target?.tagName === "INPUT" || target?.tagName === "TEXTAREA") return;
      event.preventDefault();
      if (drawerOpen) setDrawerOpen(false);
      else togglePause();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen, setDrawerOpen, togglePause]);

  const handleLap = useCallback(
    (timeMs: number, frames: GhostFrame[]) => {
      if (isEndlessTrack(track)) return;
      setMode("finished");
      setLastLapMs(timeMs);
      const store = useGameStore.getState();
      if (store.bestLapMs === null || timeMs < store.bestLapMs) {
        setBestLapMs(timeMs);
        setGhostFrames(frames);
      }
      fetch("/api/ghosts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ track, vehicle, timeMs, player: "Piloto", telemetry: frames }),
      })
        .then((response) => (response.ok ? response.json() : null))
        .then((data: { best?: GhostLap; ghosts?: GhostLap[] } | null) => {
          if (Array.isArray(data?.ghosts)) setTopGhosts(data.ghosts);
          if (data?.best?.telemetry?.length) {
            const remoteBest = data.best.time_ms;
            const currentBest = useGameStore.getState().bestLapMs;
            if (currentBest === null || remoteBest <= currentBest) {
              setBestLapMs(remoteBest);
              setGhostFrames(data.best.telemetry);
            }
          }
        })
        .catch(() => setNotice("La vuelta se guardó localmente; la base de datos no responde"));
    },
    [setBestLapMs, setGhostFrames, setLastLapMs, setMode, setNotice, setTopGhosts, track, vehicle],
  );

  const startAgain = () => {
    useGameStore.getState().resetTelemetry();
    setLastLapMs(null);
    setMode("countdown");
  };

  const goToGarage = () => {
    clearKeys();
    useGameStore.getState().exitToGarage();
    setCountdown(null);
  };

  const exitGame = () => {
    clearKeys();
    useGameStore.getState().exitGame();
    setCountdown(null);
  };

  return (
    <main className="relative h-dvh w-full min-w-0 overflow-hidden bg-slate-950">
      <div className="absolute inset-0">
        <GameCanvas onLap={handleLap} />
      </div>
      <AudioEngine countdown={countdown} />
      {mode === "title" ? <TitleOverlay /> : null}
      {mode === "garage" ? <GarageOverlay /> : null}
      {mode !== "title" && mode !== "garage" ? (
        <RaceHUD
          countdown={countdown}
          onRetry={startAgain}
          onGarage={goToGarage}
          onExit={exitGame}
        />
      ) : null}
      <PyloadDlcDrawer />
      {notice ? (
        <div className="pointer-events-none absolute bottom-4 left-1/2 z-40 -translate-x-1/2 rounded-lg border border-amber-400/40 bg-slate-950/90 px-4 py-2 text-xs text-amber-200 backdrop-blur">
          {notice}
        </div>
      ) : null}
    </main>
  );
}
