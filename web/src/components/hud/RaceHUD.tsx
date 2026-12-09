"use client";

import { useEffect, useMemo, useRef } from "react";
import {
  Camera,
  Download,
  Flag,
  Home,
  Monitor,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Timer,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { endlessPoseInto } from "@/lib/endless";
import { liveTelemetry, raceState } from "@/lib/raceState";
import { formatTime, TRACKS, getRouteTarget, isEndlessTrack, type TrackFeature } from "@/lib/tracks";
import { QUALITY_PRESETS, useGameStore, type Quality } from "@/store/useGameStore";
import { CyberRadio } from "./CyberRadio";
import { MiniMap } from "./MiniMap";

export function RaceHUD({
  countdown,
  onRetry,
  onGarage,
  onExit,
}: {
  countdown: number | null;
  onRetry: () => void;
  onGarage: () => void;
  onExit: () => void;
}) {
  const mode = useGameStore((state) => state.mode);
  const track = useGameStore((state) => state.track);
  const vehicle = useGameStore((state) => state.vehicle);
  void useGameStore((state) => state.cameraMode);
  const bestLapMs = useGameStore((state) => state.bestLapMs);
  const lastLapMs = useGameStore((state) => state.lastLapMs);
  const nextCheckpoint = useGameStore((state) => state.nextCheckpoint);
  const topGhosts = useGameStore((state) => state.topGhosts);
  const lastImpact = useGameStore((state) => state.lastImpact);
  const reward = useGameStore((state) => state.reward);
  const healEffect = useGameStore((state) => state.healEffect);
  const clearReward = useGameStore((state) => state.clearReward);
  const shield = useGameStore((state) => state.shield);
  const muted = useGameStore((state) => state.muted);
  const setMuted = useGameStore((state) => state.setMuted);
  const togglePause = useGameStore((state) => state.togglePause);
  const setDrawerOpen = useGameStore((state) => state.setDrawerOpen);
  const quality = useGameStore((state) => state.quality);
  const setQuality = useGameStore((state) => state.setQuality);

  const endless = isEndlessTrack(track);
  const activeLight = countdown === null ? -1 : countdown > 2 ? 0 : countdown > 0 ? 1 : 2;
  const routeTargets = useMemo(() => [0, 1, 2].map((index) => getRouteTarget(track, index)), [track]);
  const routeTargetsRef = useRef(routeTargets);
  const guidePose = useRef<TrackFeature>({
    key: "",
    position: [0, 0, 0],
    yaw: 0,
    dirX: 0,
    dirZ: 0,
    normalX: 0,
    normalZ: 0,
  }).current;
  routeTargetsRef.current = routeTargets;

  const distanceRef = useRef<HTMLSpanElement>(null);
  const healthTextRef = useRef<HTMLParagraphElement>(null);
  const timeRef = useRef<HTMLParagraphElement>(null);
  const ghostDeltaRef = useRef<HTMLParagraphElement>(null);
  const badgePerfectRef = useRef<HTMLSpanElement>(null);
  const badgeBoostRef = useRef<HTMLSpanElement>(null);
  const badgeBrakeRef = useRef<HTMLSpanElement>(null);
  const badgeGravelRef = useRef<HTMLSpanElement>(null);
  const badgeAirRef = useRef<HTMLSpanElement>(null);
  const badgesWrapRef = useRef<HTMLDivElement>(null);
  const healthBarRef = useRef<HTMLDivElement>(null);
  const healthValueRef = useRef<HTMLSpanElement>(null);
  const shieldIconRef = useRef<HTMLSpanElement>(null);
  const speedRef = useRef<HTMLSpanElement>(null);
  const boostTextRef = useRef<HTMLParagraphElement>(null);
  const maxLimitRef = useRef<HTMLParagraphElement>(null);
  const rpmRef = useRef<HTMLSpanElement>(null);
  const rpmBarRef = useRef<HTMLDivElement>(null);
  const nitroTextRef = useRef<HTMLSpanElement>(null);
  const nitroBarRef = useRef<HTMLDivElement>(null);
  const gearRef = useRef<HTMLParagraphElement>(null);
  const driftRef = useRef<HTMLParagraphElement>(null);
  const guideIconRef = useRef<HTMLSpanElement>(null);
  const guideIconBottomRef = useRef<HTMLSpanElement>(null);
  const speedLinesRef = useRef<HTMLDivElement>(null);
  const participantsYouRef = useRef<HTMLSpanElement>(null);
  const finishedMaxRef = useRef<HTMLSpanElement>(null);
  const finishedDeltaRef = useRef<HTMLParagraphElement>(null);
  const defeatedDistanceRef = useRef<HTMLParagraphElement>(null);
  const defeatedStatsRef = useRef<HTMLParagraphElement>(null);

  const lastRef = useRef({
    distance: -1,
    health: -1,
    timeMs: -1,
    ghostDelta: undefined as number | null | undefined,
    perfect: false,
    boostPad: false,
    braking: false,
    onGravel: false,
    airborne: false,
    boosting: false,
    speed: -1,
    maxSpeed: -1,
    speedLimit: -1,
    rpm: -1,
    nitro: -1,
    gear: -1,
    drift: false,
    guideAngle: 99999,
    shield: false,
  });

  useEffect(() => {
    if (!reward) return;
    const timeout = window.setTimeout(clearReward, 1700);
    return () => window.clearTimeout(timeout);
  }, [reward, clearReward]);

  const damageRef = useRef<HTMLDivElement>(null);
  const damageAlpha = useRef(0);
  const healRef = useRef<HTMLDivElement>(null);
  const healAlpha = useRef(0);
  const fxFrame = useRef(0);
  const fxPrevious = useRef(0);
  const startFx = useRef<(() => void) | null>(null);

  useEffect(() => {
    const tick = (now: number) => {
      const delta = Math.min((now - fxPrevious.current) / 1000, 0.05);
      fxPrevious.current = now;
      let active = false;
      if (damageAlpha.current > 0) {
        damageAlpha.current = Math.max(0, damageAlpha.current - delta * (0.75 / 0.4));
        if (damageRef.current) damageRef.current.style.opacity = damageAlpha.current.toFixed(3);
        active = damageAlpha.current > 0;
      }
      if (healAlpha.current > 0) {
        healAlpha.current = Math.max(0, healAlpha.current - delta / 0.6);
        if (healRef.current) healRef.current.style.opacity = (healAlpha.current * 0.32).toFixed(3);
        if (healAlpha.current === 0 && healthBarRef.current) {
          healthBarRef.current.style.boxShadow = "none";
          healthBarRef.current.style.filter = "none";
        }
        active = active || healAlpha.current > 0;
      }
      if (active) fxFrame.current = window.requestAnimationFrame(tick);
      else fxFrame.current = 0;
    };
    startFx.current = () => {
      if (fxFrame.current) return;
      fxPrevious.current = performance.now();
      fxFrame.current = window.requestAnimationFrame(tick);
    };
    return () => {
      if (fxFrame.current) window.cancelAnimationFrame(fxFrame.current);
      fxFrame.current = 0;
      startFx.current = null;
    };
  }, []);

  useEffect(() => {
    if (!lastImpact || lastImpact.intensity <= 0) return;
    damageAlpha.current = Math.min(0.75, 0.28 + lastImpact.intensity * 0.5);
    startFx.current?.();
  }, [lastImpact]);

  useEffect(() => {
    if (!healEffect) return;
    healAlpha.current = 1;
    if (healRef.current) healRef.current.style.opacity = "0.32";
    if (healthBarRef.current) {
      healthBarRef.current.style.boxShadow = "0 0 18px rgba(52, 211, 153, 0.9)";
      healthBarRef.current.style.filter = "brightness(1.7)";
    }
    startFx.current?.();
  }, [healEffect]);

  useEffect(() => {
    if (mode === "race" || mode === "free") return;
    damageAlpha.current = 0;
    healAlpha.current = 0;
    if (fxFrame.current) window.cancelAnimationFrame(fxFrame.current);
    fxFrame.current = 0;
    if (damageRef.current) damageRef.current.style.opacity = "0";
    if (healRef.current) healRef.current.style.opacity = "0";
    if (healthBarRef.current) {
      healthBarRef.current.style.boxShadow = "none";
      healthBarRef.current.style.filter = "none";
    }
  }, [mode]);

  useEffect(() => {
    const last = lastRef.current;
    let frame = 0;
    const tick = () => {
      frame = window.requestAnimationFrame(tick);
      const state = useGameStore.getState();
      const t = state.telemetry;
      const currentMode = state.mode;
      const currentTrack = state.track;
      const currentEndless = isEndlessTrack(currentTrack);
      const currentNextCheckpoint = state.nextCheckpoint;
      const hudActive = currentMode === "race" || currentMode === "free" || currentMode === "finished" || currentMode === "paused" || currentMode === "defeated";

      const distanceM = liveTelemetry.distanceM;
      const health = liveTelemetry.health;
      const timeMs = liveTelemetry.timeMs;
      const ghostDeltaMs = liveTelemetry.ghostDeltaMs;
      const speedKmh = liveTelemetry.speedKmh;
      const maxSpeedKmh = liveTelemetry.maxSpeedKmh;
      const speedLimitKmh = liveTelemetry.speedLimitKmh;
      const rpm = liveTelemetry.rpm;
      const nitro = liveTelemetry.nitro;
      const gear = liveTelemetry.gear;
      const airborne = liveTelemetry.airborne;
      const boosting = raceState.boosting || speedKmh > 210;
      const braking = raceState.braking;
      const boostPad = raceState.boostPad;
      const drift = raceState.drift;
      const perfectStart = t.perfectStart;
      const onGravel = t.onGravel;
      const shieldNow = state.shield;

      if (distanceRef.current) {
        const rounded = Math.round(distanceM);
        if (last.distance !== rounded) {
          last.distance = rounded;
          distanceRef.current.textContent = String(rounded);
        }
      }
      if (healthTextRef.current && last.health !== health) {
        last.health = health;
        healthTextRef.current.textContent = `Vida ${health}/100`;
      }
      if (timeRef.current && last.timeMs !== timeMs) {
        last.timeMs = timeMs;
        timeRef.current.textContent = formatTime(timeMs);
      }
      if (ghostDeltaRef.current) {
        if (last.ghostDelta !== ghostDeltaMs) {
          last.ghostDelta = ghostDeltaMs;
          if (ghostDeltaMs === null) {
            ghostDeltaRef.current.style.display = "none";
          } else {
            ghostDeltaRef.current.style.display = "";
            ghostDeltaRef.current.textContent = `${ghostDeltaMs < 0 ? "-" : "+"}${(Math.abs(ghostDeltaMs) / 1000).toFixed(2)}s vs fantasma`;
            ghostDeltaRef.current.className = `mt-1 text-sm font-bold tabular-nums ${ghostDeltaMs < 0 ? "text-emerald-300" : "text-red-400"}`;
          }
        }
      }

      const showBadges = hudActive && currentMode !== "paused" && (perfectStart || boostPad || braking || onGravel || airborne);
      if (badgesWrapRef.current) badgesWrapRef.current.style.display = showBadges ? "" : "none";
      if (badgePerfectRef.current && last.perfect !== perfectStart) { last.perfect = perfectStart; badgePerfectRef.current.style.display = perfectStart ? "" : "none"; }
      if (badgeBoostRef.current && last.boostPad !== boostPad) { last.boostPad = boostPad; badgeBoostRef.current.style.display = boostPad ? "" : "none"; }
      if (badgeBrakeRef.current && last.braking !== braking) { last.braking = braking; badgeBrakeRef.current.style.display = braking ? "" : "none"; }
      if (badgeGravelRef.current && last.onGravel !== onGravel) { last.onGravel = onGravel; badgeGravelRef.current.style.display = onGravel ? "" : "none"; }
      if (badgeAirRef.current && last.airborne !== airborne) { last.airborne = airborne; badgeAirRef.current.style.display = airborne ? "" : "none"; }

      if (healthBarRef.current && last.health !== -2) {
        const hp = Math.max(0, Math.min(100, health));
        healthBarRef.current.style.width = `${hp}%`;
        const cls = hp > 40 ? "bg-emerald-400" : hp > 20 ? "bg-amber-400" : "bg-red-500";
        if (healthBarRef.current.dataset.cls !== cls) {
          healthBarRef.current.dataset.cls = cls;
          healthBarRef.current.className = `h-full transition-[width] duration-150 ease-out will-change-[width] ${cls}`;
        }
      }
      if (healthValueRef.current && healthValueRef.current.textContent !== String(health)) {
        healthValueRef.current.textContent = String(health);
      }
      if (shieldIconRef.current) {
        const showShield = shieldNow;
        if (last.shield !== showShield) { last.shield = showShield; shieldIconRef.current.style.display = showShield ? "" : "none"; }
      }

      if (speedRef.current && last.speed !== speedKmh) { last.speed = speedKmh; speedRef.current.textContent = String(speedKmh); }
      if (boostTextRef.current && last.boosting !== boosting) { last.boosting = boosting; boostTextRef.current.style.display = boosting ? "" : "none"; }
      if (maxLimitRef.current && (last.maxSpeed !== maxSpeedKmh || last.speedLimit !== speedLimitKmh)) {
        last.maxSpeed = maxSpeedKmh;
        last.speedLimit = speedLimitKmh;
        maxLimitRef.current.textContent = `Máx ${maxSpeedKmh} / Límite ${speedLimitKmh} km/h`;
      }
      if (rpmRef.current && last.rpm !== rpm) { last.rpm = rpm; rpmRef.current.textContent = String(rpm); }
      if (rpmBarRef.current) {
        const rpmPercent = Math.min(100, (rpm / 9000) * 100);
        rpmBarRef.current.style.width = `${rpmPercent}%`;
      }
      if (nitroTextRef.current && last.nitro !== nitro) { last.nitro = nitro; nitroTextRef.current.textContent = `${nitro}%`; }
      if (nitroBarRef.current) nitroBarRef.current.style.width = `${nitro}%`;
      if (gearRef.current && last.gear !== gear) { last.gear = gear; gearRef.current.textContent = String(gear); }
      if (driftRef.current && last.drift !== drift) { last.drift = drift; driftRef.current.style.display = drift ? "" : "none"; }

      const px = raceState.x;
      const pz = raceState.z;
      let targetX: number;
      let targetZ: number;
      if (currentEndless) {
        endlessPoseInto(Math.max(0, distanceM) + 72, 0, guidePose);
        targetX = guidePose.position[0];
        targetZ = guidePose.position[2];
      } else {
        const target = routeTargetsRef.current[currentNextCheckpoint < 3 ? currentNextCheckpoint : 0];
        targetX = target.x;
        targetZ = target.z;
      }
      const guideAngle = (Math.atan2(targetX - px, -(targetZ - pz)) * 180) / Math.PI;
      const roundedAngle = Math.round(guideAngle);
      if (last.guideAngle !== roundedAngle) {
        last.guideAngle = roundedAngle;
        const rot = `rotate(${roundedAngle}deg)`;
        if (guideIconRef.current) guideIconRef.current.style.transform = rot;
        if (guideIconBottomRef.current) guideIconBottomRef.current.style.transform = rot;
      }

      if (speedLinesRef.current) {
        const show = boosting && (currentMode === "race" || currentMode === "free");
        speedLinesRef.current.style.display = show ? "" : "none";
      }

      if (participantsYouRef.current && last.timeMs !== -3) {
        participantsYouRef.current.textContent = formatTime(timeMs);
      }

      if (currentMode === "finished") {
        if (finishedMaxRef.current) finishedMaxRef.current.textContent = String(t.maxSpeedKmh);
        if (finishedDeltaRef.current) {
          const gd = t.ghostDeltaMs;
          finishedDeltaRef.current.textContent = gd === null ? "--" : `${gd < 0 ? "-" : "+"}${(Math.abs(gd) / 1000).toFixed(2)}s`;
        }
      }
      if (currentMode === "defeated") {
        if (defeatedDistanceRef.current) {
          defeatedDistanceRef.current.textContent = currentEndless ? `${Math.round(distanceM)} m recorridos` : formatTime(timeMs);
        }
        if (defeatedStatsRef.current) {
          defeatedStatsRef.current.textContent = `Velocidad máxima: ${t.maxSpeedKmh} km/h · Límite respetado: ${t.speedLimitKmh} km/h`;
        }
      }
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [guidePose]);

  return (
    <div className="pointer-events-none absolute inset-0 p-4 md:p-8">
      <div ref={speedLinesRef} className="absolute inset-0 overflow-hidden opacity-70" style={{ display: "none" }}>
        <div className="absolute inset-y-0 left-0 w-32 bg-gradient-to-r from-cyan-400/30 via-cyan-300/10 to-transparent blur-sm" />
        <div className="absolute inset-y-0 right-0 w-32 bg-gradient-to-l from-fuchsia-400/30 via-fuchsia-300/10 to-transparent blur-sm" />
        {[18, 42, 68, 86].map((top) => (
          <div
            key={top}
            className="absolute left-0 h-0.5 w-40 animate-[speed-line_650ms_linear_infinite] bg-gradient-to-r from-transparent via-cyan-100 to-transparent"
            style={{ top: `${top}%`, animationDelay: `${top * 8}ms` }}
          />
        ))}
        {[28, 55, 78].map((top) => (
          <div
            key={`right-${top}`}
            className="absolute right-0 h-0.5 w-40 animate-[speed-line-reverse_650ms_linear_infinite] bg-gradient-to-l from-transparent via-fuchsia-100 to-transparent"
            style={{ top: `${top}%`, animationDelay: `${top * 6}ms` }}
          />
        ))}
      </div>

      <div ref={damageRef} className="pointer-events-none absolute inset-0 z-20 bg-red-500 opacity-0" />
      <div ref={healRef} className="pointer-events-none absolute inset-0 z-20 bg-emerald-400 opacity-0 mix-blend-screen" />

      {reward ? (
        <div
          key={`reward-${reward.id}`}
          className={`pointer-events-none absolute left-1/2 top-24 z-30 -translate-x-1/2 animate-[reward-pop_1.7s_ease-out] rounded-full border px-5 py-2 text-[10px] font-bold uppercase tracking-[0.2em] backdrop-blur-md ${
            reward.tone === "green"
              ? "border-emerald-300/60 bg-emerald-500/20 text-emerald-100"
              : reward.tone === "amber"
                ? "border-amber-300/60 bg-amber-500/20 text-amber-100"
                : reward.tone === "red"
                  ? "border-red-400/60 bg-red-500/20 text-red-100"
                  : "border-cyan-300/60 bg-cyan-500/20 text-cyan-100"
          }`}
        >
          {reward.label}
        </div>
      ) : null}

      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <div className="rounded-xl border border-cyan-500/25 bg-slate-950/75 px-4 py-3 backdrop-blur-md">
            <p className="text-[10px] uppercase tracking-[0.35em] text-cyan-400/80">{(TRACKS[track] ?? TRACKS.cyber).name}</p>
            <p className="mt-1 flex items-center gap-2 text-xs uppercase tracking-widest text-slate-400">
              <Flag size={13} /> {vehicle === "moto" ? "Moto deportiva" : "Carro deportivo"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="pointer-events-auto flex items-center gap-2 rounded-lg border border-fuchsia-400/30 bg-slate-950/80 px-3 py-3 text-[10px] uppercase tracking-widest text-fuchsia-200 transition hover:border-fuchsia-300 hover:bg-fuchsia-500/15"
          >
            <Download size={14} /> DLC
          </button>
          <button
            type="button"
            onClick={() => setMuted(!muted)}
            className="pointer-events-auto rounded-lg border border-slate-600 bg-slate-950/80 p-3 text-slate-300 transition hover:border-slate-400"
            aria-label={muted ? "Activar sonido" : "Silenciar sonido"}
          >
            {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </button>
          <CyberRadio />
          {mode === "free" || mode === "paused" ? (
            <button
              type="button"
              onClick={onGarage}
              className="pointer-events-auto flex items-center gap-2 rounded-lg border border-slate-600 bg-slate-950/80 px-3 py-3 text-[10px] uppercase tracking-widest text-slate-300 transition hover:border-slate-400"
            >
              <Home size={14} /> Garaje
            </button>
          ) : null}
        </div>
        <div className="rounded-xl border border-slate-600/40 bg-slate-950/75 px-4 py-3 text-right backdrop-blur-md">
          {mode === "free" ? (
            <>
              <p className="text-[10px] uppercase tracking-widest text-emerald-300">Modo libre</p>
              <p className="mt-1 text-sm text-slate-400">Conducción sin cronómetro</p>
            </>
          ) : endless ? (
            <>
              <p className="text-[10px] uppercase tracking-widest text-cyan-300">Cyber infinito</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-slate-100">
                <span ref={distanceRef}>{Math.round(liveTelemetry.distanceM)}</span> <span className="text-xs text-slate-500">m</span>
              </p>
              <p ref={healthTextRef} className="text-[10px] text-emerald-300">Vida {liveTelemetry.health}/100</p>
            </>
          ) : (
            <>
              <p className="flex items-center justify-end gap-2 text-[10px] uppercase tracking-widest text-slate-500">
                <Timer size={12} /> Vuelta
              </p>
              <p ref={timeRef} className="mt-1 text-2xl tabular-nums text-slate-100">{formatTime(liveTelemetry.timeMs)}</p>
              <p className="text-[10px] tabular-nums text-emerald-300">
                Mejor {bestLapMs ? formatTime(bestLapMs) : "--:--.---"}
              </p>
              <p
                ref={ghostDeltaRef}
                className="mt-1 text-sm font-bold tabular-nums text-emerald-300"
                style={{ display: liveTelemetry.ghostDeltaMs === null ? "none" : undefined }}
              >
                {liveTelemetry.ghostDeltaMs !== null
                  ? `${liveTelemetry.ghostDeltaMs < 0 ? "-" : "+"}${(Math.abs(liveTelemetry.ghostDeltaMs) / 1000).toFixed(2)}s vs fantasma`
                  : ""}
              </p>
            </>
          )}
        </div>
      </div>

      {endless ? (
        <div className="absolute right-5 top-28 rounded-xl border border-cyan-500/30 bg-slate-950/80 p-3 text-[10px] uppercase tracking-widest text-slate-300 backdrop-blur-md md:right-8 md:top-32">
          <p className="flex items-center gap-2 text-cyan-300">
            <span ref={guideIconRef} style={{ display: "inline-flex", transform: "rotate(0deg)" }}><Navigation size={12} /></span> Sigue la carretera
          </p>
          <p className="mt-2 text-slate-500">Obstáculos y muros restan vida.</p>
        </div>
      ) : mode === "race" || mode === "free" ? (
        <MiniMap />
      ) : null}

      {mode === "race" && !endless && topGhosts.length > 0 ? (
        <div className="absolute right-5 top-72 w-40 rounded-xl border border-fuchsia-400/25 bg-slate-950/75 p-3 text-[10px] backdrop-blur-md md:right-8 md:top-80">
          <p className="mb-2 uppercase tracking-widest text-fuchsia-300">Participantes</p>
          <ol className="space-y-1 tabular-nums text-slate-300">
            {topGhosts.slice(0, 3).map((ghost, index) => (
              <li key={ghost.id} className="flex justify-between gap-2">
                <span className="truncate text-slate-500">{index + 1}. Fantasma</span>
                <span>{formatTime(ghost.time_ms)}</span>
              </li>
            ))}
            <li className="flex justify-between gap-2 border-t border-slate-700 pt-1 text-cyan-200">
              <span>Tú</span>
              <span ref={participantsYouRef}>{formatTime(liveTelemetry.timeMs)}</span>
            </li>
          </ol>
        </div>
      ) : null}

      {countdown !== null ? (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <div className="mb-6 flex justify-center gap-4">
              {["bg-red-500", "bg-amber-400", "bg-emerald-400"].map((color, index) => (
                <span
                  key={color}
                  className={`h-7 w-7 rounded-full border-2 border-white/20 ${color} ${
                    activeLight === index ? "scale-125 opacity-100 shadow-[0_0_28px_currentColor]" : "opacity-20"
                  }`}
                />
              ))}
            </div>
            <p className="text-xs uppercase tracking-[0.6em] text-cyan-300">Parrilla de salida</p>
            <p className="animate-pulse text-8xl font-black tabular-nums text-white drop-shadow-[0_0_25px_rgba(34,211,238,0.9)] md:text-9xl">
              {countdown > 0 ? countdown : "¡YA!"}
            </p>
            <p className="mt-4 text-[10px] uppercase tracking-widest text-slate-400">El acelerador se bloquea hasta el verde</p>
          </div>
        </div>
      ) : null}

      {mode === "race" || mode === "finished" || mode === "free" || mode === "paused" || mode === "defeated" ? (
        <div className="absolute bottom-5 left-1/2 w-[min(94vw,760px)] -translate-x-1/2 rounded-2xl border border-cyan-500/35 bg-slate-950/85 px-5 py-3.5 shadow-[0_0_32px_rgba(34,211,238,0.18)] backdrop-blur-xl">
          <div className="mb-2 flex items-center justify-between border-b border-cyan-500/15 pb-1.5 text-[9px] font-semibold uppercase tracking-[0.3em] text-cyan-300/80">
            <span>Hyper-Sport Telemetry</span>
            <span className="text-amber-300/80">60 FPS · Sync</span>
          </div>
          <div ref={badgesWrapRef} className="mb-3 flex flex-wrap justify-center gap-2" style={{ display: "none" }}>
            <span ref={badgePerfectRef} style={{ display: "none" }} className="rounded-full border border-amber-300/50 bg-amber-400/15 px-3 py-1 text-[10px] uppercase tracking-widest text-amber-200 shadow-[0_0_10px_rgba(251,191,36,0.3)]">
              ¡Salida perfecta!
            </span>
            <span ref={badgeBoostRef} style={{ display: "none" }} className="rounded-full border border-cyan-300/50 bg-cyan-400/15 px-3 py-1 text-[10px] uppercase tracking-widest text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.3)]">
              Turbo +25%
            </span>
            <span ref={badgeBrakeRef} style={{ display: "none" }} className="rounded-full border border-red-400/50 bg-red-500/15 px-3 py-1 text-[10px] uppercase tracking-widest text-red-200 shadow-[0_0_10px_rgba(239,68,68,0.3)]">
              Freno
            </span>
            <span ref={badgeGravelRef} style={{ display: "none" }} className="rounded-full border border-amber-500/50 bg-amber-600/15 px-3 py-1 text-[10px] uppercase tracking-widest text-amber-200 shadow-[0_0_10px_rgba(217,119,6,0.3)]">
              Grava
            </span>
            <span ref={badgeAirRef} style={{ display: "none" }} className="rounded-full border border-violet-400/50 bg-violet-500/15 px-3 py-1 text-[10px] uppercase tracking-widest text-violet-200 shadow-[0_0_10px_rgba(139,92,246,0.3)]">
              En el aire
            </span>
          </div>
          <div className="mb-3 flex items-center gap-3">
            <span className="flex w-16 items-center gap-1 text-[10px] uppercase tracking-widest text-slate-500">
              Vida <span ref={shieldIconRef} style={{ display: shield ? undefined : "none" }}><Shield size={11} className="text-cyan-300" /></span>
            </span>
            <div className="h-2 flex-1 overflow-hidden rounded bg-slate-800">
              <div
                ref={healthBarRef}
                data-cls={liveTelemetry.health > 40 ? "bg-emerald-400" : liveTelemetry.health > 20 ? "bg-amber-400" : "bg-red-500"}
                className={`h-full transition-[width] duration-150 ease-out will-change-[width] ${liveTelemetry.health > 40 ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]" : liveTelemetry.health > 20 ? "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]" : "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]"}`}
                style={{ width: `${Math.max(0, Math.min(100, liveTelemetry.health))}%` }}
              />
            </div>
            <span ref={healthValueRef} className="w-10 text-right text-[10px] tabular-nums text-slate-300">{liveTelemetry.health}</span>
          </div>
          <div className="flex items-end justify-between gap-6">
            <div className="w-40 shrink-0">
              <p className="text-[10px] uppercase tracking-[0.35em] text-slate-500">Velocidad</p>
              <p className="text-5xl font-extrabold tabular-nums text-transparent bg-clip-text bg-gradient-to-r from-cyan-200 via-sky-300 to-white md:text-6xl drop-shadow-[0_0_15px_rgba(34,211,238,0.4)]">
                <span ref={speedRef} className="inline-block w-[3ch] text-right">{liveTelemetry.speedKmh}</span>
                <span className="ml-2 text-sm tracking-widest text-slate-500">KM/H</span>
              </p>
              <p ref={boostTextRef} style={{ display: "none" }} className="text-[10px] uppercase tracking-widest text-fuchsia-300 drop-shadow-[0_0_8px_rgba(232,121,249,0.8)]">Sobremarcha activa</p>
              <p ref={maxLimitRef} className="text-[10px] tabular-nums uppercase tracking-widest text-slate-500">
                Máx {liveTelemetry.maxSpeedKmh} / Límite {liveTelemetry.speedLimitKmh} km/h
              </p>
            </div>
            <div className="w-1/2">
              <div className="mb-1 flex justify-between text-[10px] uppercase tracking-widest text-slate-500">
                <span>RPM</span>
                <span ref={rpmRef} className="w-12 text-right tabular-nums text-amber-300">{liveTelemetry.rpm}</span>
              </div>
              <div className="h-2 overflow-hidden rounded bg-slate-800">
                <div
                  ref={rpmBarRef}
                  className="h-full bg-gradient-to-r from-cyan-400 via-amber-400 to-red-500 transition-[width] duration-150 ease-out will-change-[width]"
                  style={{ width: `${Math.min(100, (liveTelemetry.rpm / 9000) * 100)}%` }}
                />
              </div>
              <div className="mt-3 mb-1 flex justify-between text-[10px] uppercase tracking-widest text-slate-500">
                <span className="flex items-center gap-1">
                  <Zap size={11} /> Nitro
                </span>
                <span ref={nitroTextRef} className="tabular-nums text-cyan-300">{liveTelemetry.nitro}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded bg-slate-800">
                <div
                  ref={nitroBarRef}
                  className="h-full bg-cyan-400 transition-[width] duration-150 ease-out will-change-[width]"
                  style={{ width: `${liveTelemetry.nitro}%` }}
                />
              </div>
            </div>
            <div className="text-center">
              <p className="text-[10px] uppercase tracking-widest text-slate-500">Marcha</p>
              <p ref={gearRef} className="text-4xl font-bold tabular-nums text-amber-200">{liveTelemetry.gear}</p>
              <p ref={driftRef} style={{ display: "none" }} className="text-[10px] uppercase tracking-widest text-fuchsia-300">Drift</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-[10px] uppercase tracking-wider text-slate-500">
            <span className="flex items-center gap-1">
              <span ref={guideIconBottomRef} style={{ display: "inline-flex" }}><Navigation size={12} /></span> Próximo punto
            </span>
            <span>Shift / E · Nitro</span>
            <span>S · Frenar</span>
            <span>Espacio · Salto</span>
            <span>Ctrl · Derrape</span>
            <span className="flex items-center gap-1">
              <Camera size={12} /> C · Cámara
            </span>
            <span className="flex items-center gap-1">
              <RotateCcw size={12} /> R · Último checkpoint
            </span>
            <span className="flex items-center gap-1">
              <Pause size={12} /> ESC · Pausa
            </span>
          </div>
        </div>
      ) : null}

      {mode === "paused" ? (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm">
          <div className="w-[min(92vw,420px)] rounded-2xl border border-amber-400/40 bg-slate-950/95 p-8 text-center">
            <p className="text-xs uppercase tracking-[0.5em] text-amber-300">Carrera en pausa</p>
            <p className="mt-3 text-sm text-slate-400">El cronómetro y el fantasma están congelados.</p>
            <div className="mt-5">
              <p className="mb-2 flex items-center justify-center gap-1.5 text-[10px] uppercase tracking-widest text-cyan-300">
                <Monitor size={12} /> Calidad gráfica
              </p>
              <div className="flex gap-1.5">
                {(["low", "medium", "high"] as Quality[]).map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setQuality(value)}
                    className={`flex-1 rounded border px-2 py-1.5 text-[9px] uppercase tracking-wider transition ${
                      quality === value
                        ? "border-cyan-300 bg-cyan-400/15 text-cyan-100"
                        : "border-slate-700 bg-slate-900/60 text-slate-400 hover:border-cyan-500/40"
                    }`}
                  >
                    {value === "low" ? "Baja" : value === "medium" ? "Media" : "Alta"}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-[9px] tabular-nums text-slate-600">
                DPR {QUALITY_PRESETS[quality].dpr[1]} · sombras {QUALITY_PRESETS[quality].shadows ? "on" : "off"} · partículas {QUALITY_PRESETS[quality].particles}
              </p>
            </div>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={togglePause}
                className="flex items-center gap-2 rounded-lg border border-cyan-400/50 bg-cyan-500/15 px-5 py-3 text-xs uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/25"
              >
                <Play size={14} /> Reanudar
              </button>
              <button
                type="button"
                onClick={onRetry}
                className="rounded-lg border border-slate-600 px-5 py-3 text-xs uppercase tracking-widest text-slate-300 transition hover:border-slate-400"
              >
                Reiniciar
              </button>
              <button
                type="button"
                onClick={onGarage}
                className="rounded-lg border border-slate-600 px-5 py-3 text-xs uppercase tracking-widest text-slate-300 transition hover:border-slate-400"
              >
                Salir al garaje
              </button>
              <button
                type="button"
                onClick={onExit}
                className="rounded-lg border border-red-500/50 bg-red-500/10 px-5 py-3 text-xs uppercase tracking-widest text-red-200 transition hover:bg-red-500/20"
              >
                Salir del juego
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {mode === "finished" ? (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm">
          <div className="w-[min(92vw,460px)] rounded-2xl border border-emerald-400/40 bg-slate-950/95 p-8 text-center shadow-[0_0_60px_-15px_rgba(52,211,153,0.7)]">
            <p className="text-xs uppercase tracking-[0.5em] text-emerald-300">Vuelta completada</p>
            <p className="mt-4 text-5xl font-black tabular-nums text-white">{formatTime(lastLapMs ?? 0)}</p>
            <p className="mt-2 text-xs text-slate-400">
              {bestLapMs && lastLapMs !== null && lastLapMs <= bestLapMs
                ? "Nuevo récord personal · fantasma actualizado"
                : `Mejor registro: ${bestLapMs ? formatTime(bestLapMs) : "--:--.---"}`}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3 text-left">
              <div className="rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2">
                <p className="text-[9px] uppercase tracking-widest text-slate-500">Velocidad máxima</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-cyan-200">
                  <span ref={finishedMaxRef}>{useGameStore.getState().telemetry.maxSpeedKmh}</span> <span className="text-[10px] text-slate-500">km/h</span>
                </p>
              </div>
              <div className="rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2">
                <p className="text-[9px] uppercase tracking-widest text-slate-500">Diferencial final</p>
                <p ref={finishedDeltaRef} className="mt-1 text-lg font-bold tabular-nums text-slate-100">
                  {(() => { const gd = useGameStore.getState().telemetry.ghostDeltaMs; return gd === null ? "--" : `${gd < 0 ? "-" : "+"}${(Math.abs(gd) / 1000).toFixed(2)}s`; })()}
                </p>
              </div>
            </div>
            {useGameStore.getState().telemetry.sectorTimes.length > 0 ? (
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {useGameStore.getState().telemetry.sectorTimes.map((sector, index) => (
                  <span
                    key={`${sector}-${index}`}
                    className="rounded-md border border-slate-700 bg-slate-900/70 px-2 py-1 text-[10px] tabular-nums text-slate-300"
                  >
                    S{index + 1} {formatTime(sector)}
                  </span>
                ))}
              </div>
            ) : null}
            <div className="mt-7 flex justify-center gap-3">
              <button
                type="button"
                onClick={onRetry}
                className="rounded-lg border border-cyan-400/50 bg-cyan-500/15 px-5 py-3 text-xs uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/25"
              >
                  Repetir Vuelta
                </button>
              <button
                type="button"
                onClick={onGarage}
                className="rounded-lg border border-slate-600 px-5 py-3 text-xs uppercase tracking-widest text-slate-300 transition hover:border-slate-400"
              >
                Volver al garaje
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {mode === "defeated" ? (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm">
          <div className="w-[min(92vw,440px)] rounded-2xl border border-red-500/45 bg-slate-950/95 p-8 text-center shadow-[0_0_60px_-15px_rgba(239,68,68,0.7)]">
            <p className="text-xs uppercase tracking-[0.5em] text-red-300">Vida agotada</p>
            <p ref={defeatedDistanceRef} className="mt-4 text-4xl font-black text-white">
              {endless ? `${Math.round(liveTelemetry.distanceM)} m recorridos` : formatTime(liveTelemetry.timeMs)}
            </p>
            <p ref={defeatedStatsRef} className="mt-2 text-xs text-slate-400">
              Velocidad máxima: {useGameStore.getState().telemetry.maxSpeedKmh} km/h · Límite respetado: {useGameStore.getState().telemetry.speedLimitKmh} km/h
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={onRetry}
                className="rounded-lg border border-cyan-400/50 bg-cyan-500/15 px-5 py-3 text-xs uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/25"
              >
                Reintentar
              </button>
              <button
                type="button"
                onClick={onGarage}
                className="rounded-lg border border-slate-600 px-5 py-3 text-xs uppercase tracking-widest text-slate-300 transition hover:border-slate-400"
              >
                Volver al garaje
              </button>
              <button
                type="button"
                onClick={onExit}
                className="rounded-lg border border-red-500/50 bg-red-500/10 px-5 py-3 text-xs uppercase tracking-widest text-red-200 transition hover:bg-red-500/20"
              >
                Salir del juego
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}