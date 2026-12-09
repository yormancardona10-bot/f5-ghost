"use client";

import { create } from "zustand";
import type { GameAsset, GhostFrame, GhostLap, PyLoadSnapshot } from "@/lib/game-types";
import type { PickupKind, TrackId } from "@/lib/tracks";

export type GameMode = "title" | "garage" | "countdown" | "race" | "finished" | "free" | "paused" | "defeated";
export type VehicleId = "moto" | "carro";
export type CameraMode = "third" | "first" | "aerial";
export type PaintFinish = "metallic" | "matte";
export type DamageSource = "muro" | "cono" | "caida" | "salto" | "dron";

export type ImpactEvent = {
  id: number;
  source: DamageSource;
  intensity: number;
  at: number;
};

export type RewardTone = "green" | "cyan" | "amber" | "red";
export type RewardEvent = {
  id: number;
  label: string;
  tone: RewardTone;
};

export type HealEffect = {
  id: number;
  at: number;
};

export type Tuning = {
  speedBias: number;
  gripBias: number;
};

export type Quality = "low" | "medium" | "high";
export type QualityPreset = {
  dpr: [number, number];
  shadows: boolean;
  particles: number;
};

export const QUALITY_PRESETS: Record<Quality, QualityPreset> = {
  low: { dpr: [1, 1], shadows: false, particles: 36 },
  medium: { dpr: [1, 1.25], shadows: true, particles: 70 },
  high: { dpr: [1, 1.5], shadows: true, particles: 110 },
};

export type { PickupKind };

export type Telemetry = {
  speedKmh: number;
  rpm: number;
  gear: number;
  nitro: number;
  timeMs: number;
  drift: boolean;
  lean: number;
  boosting: boolean;
  maxSpeedKmh: number;
  braking: boolean;
  onGravel: boolean;
  airborne: boolean;
  boostPad: boolean;
  perfectStart: boolean;
  sectorTimes: number[];
  ghostDeltaMs: number | null;
  distanceM: number;
  health: number;
  shield: boolean;
  speedLimitKmh: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
};

type GameState = {
  mode: GameMode;
  resumeMode: "race" | "free" | null;
  vehicle: VehicleId;
  dlcVehicleUrl: string | null;
  autoModelUrl: string | null;
  color: string;
  finish: PaintFinish;
  track: TrackId;
  trackVersion: number;
  cameraMode: CameraMode;
  nextCheckpoint: number;
  telemetry: Telemetry;
  health: number;
  maxHealth: number;
  shield: boolean;
  invulnerableUntil: number;
  slowMoUntil: number;
  lastImpact: ImpactEvent | null;
  reward: RewardEvent | null;
  healEffect: HealEffect | null;
  collectedPickups: string[];
  tuning: Tuning;
  quality: Quality;
  bestLapMs: number | null;
  topGhosts: GhostLap[];
  lastLapMs: number | null;
  ghostFrames: GhostFrame[];
  assets: GameAsset[];
  pyload: PyLoadSnapshot;
  drawerOpen: boolean;
  muted: boolean;
  turntable: boolean;
  notice: string | null;
  setMode: (mode: GameMode) => void;
  togglePause: () => void;
  toggleTurntable: () => void;
  setVehicle: (vehicle: VehicleId) => void;
  setDlcVehicleUrl: (url: string | null) => void;
  setAutoModelUrl: (url: string | null) => void;
  setColor: (color: string) => void;
  setFinish: (finish: PaintFinish) => void;
  setTrack: (track: TrackId) => void;
  bumpTrackVersion: () => void;
  setCameraMode: (cameraMode: CameraMode) => void;
  setNextCheckpoint: (index: number) => void;
  setTelemetry: (patch: Partial<Telemetry>) => void;
  applyDamage: (source: DamageSource, amount: number) => void;
  heal: (amount: number) => void;
  activateShield: () => void;
  collectPickup: (key: string, kind: PickupKind) => void;
  clearPickups: () => void;
  triggerSlowMo: () => void;
  pushReward: (label: string, tone: RewardTone) => void;
  clearReward: () => void;
  setTuning: (patch: Partial<Tuning>) => void;
  setQuality: (quality: Quality) => void;
  exitToGarage: () => void;
  exitGame: () => void;
  setBestLapMs: (ms: number | null) => void;
  setTopGhosts: (ghosts: GhostLap[]) => void;
  setLastLapMs: (ms: number | null) => void;
  setGhostFrames: (frames: GhostFrame[]) => void;
  setAssets: (assets: GameAsset[]) => void;
  setPyload: (snapshot: PyLoadSnapshot) => void;
  setDrawerOpen: (open: boolean) => void;
  setMuted: (muted: boolean) => void;
  setNotice: (notice: string | null) => void;
  resetTelemetry: () => void;
};

type VehicleUrlState = {
  vehicle: VehicleId;
  dlcVehicleUrl: string | null;
  autoModelUrl: string | null;
};

export function selectVehicleUrl(state: VehicleUrlState): string | null {
  if (state.dlcVehicleUrl) return state.dlcVehicleUrl;
  if (state.vehicle === "moto" && state.autoModelUrl) return state.autoModelUrl;
  return null;
}

const initialTelemetry: Telemetry = {
  speedKmh: 0,
  rpm: 0,
  gear: 1,
  nitro: 100,
  timeMs: 0,
  drift: false,
  lean: 0,
  boosting: false,
  maxSpeedKmh: 0,
  braking: false,
  onGravel: false,
  airborne: false,
  boostPad: false,
  perfectStart: false,
  sectorTimes: [],
  ghostDeltaMs: null,
  distanceM: 0,
  health: 100,
  shield: false,
  speedLimitKmh: 260,
  x: 0,
  y: 0.75,
  z: 0,
  yaw: 0,
};

const initialPyload: PyLoadSnapshot = {
  online: false,
  paused: true,
  speed: 0,
  active: 0,
  queue: 0,
  total: 0,
  packages: [],
};

let impactId = 0;
let rewardId = 0;
let healEffectId = 0;

export const useGameStore = create<GameState>()((set) => ({
  mode: "title",
  resumeMode: null,
  vehicle: "moto",
  dlcVehicleUrl: null,
  autoModelUrl: null,
  color: "#f8fafc",
  finish: "metallic",
  track: "cyber",
  trackVersion: 0,
  cameraMode: "third",
  nextCheckpoint: 0,
  telemetry: initialTelemetry,
  health: 100,
  maxHealth: 100,
  shield: false,
  invulnerableUntil: 0,
  slowMoUntil: 0,
  lastImpact: null,
  reward: null,
  healEffect: null,
  collectedPickups: [],
  tuning: { speedBias: 100, gripBias: 100 },
  quality: "medium",
  bestLapMs: null,
  topGhosts: [],
  lastLapMs: null,
  ghostFrames: [],
  assets: [],
  pyload: initialPyload,
  drawerOpen: false,
  muted: false,
  turntable: true,
  notice: null,
  setMode: (mode) =>
    set((state) => ({ mode, resumeMode: mode === "paused" ? state.resumeMode : null })),
  toggleTurntable: () => set((state) => ({ turntable: !state.turntable })),
  togglePause: () =>
    set((state) => {
      if (state.mode === "race" || state.mode === "free") {
        return { mode: "paused", resumeMode: state.mode };
      }
      if (state.mode === "paused") {
        return { mode: state.resumeMode ?? "race", resumeMode: null };
      }
      return {};
    }),
  setVehicle: (vehicle) => set({ vehicle, dlcVehicleUrl: null }),
  setDlcVehicleUrl: (dlcVehicleUrl) => set({ dlcVehicleUrl }),
  setAutoModelUrl: (autoModelUrl) => set({ autoModelUrl }),
  setColor: (color) => set({ color }),
  setFinish: (finish) => set({ finish }),
  setTrack: (track) => set({ track }),
  bumpTrackVersion: () => set((state) => ({ trackVersion: state.trackVersion + 1 })),
  setCameraMode: (cameraMode) => set({ cameraMode }),
  setNextCheckpoint: (nextCheckpoint) => set({ nextCheckpoint }),
  setTelemetry: (patch) => set((state) => ({ telemetry: { ...state.telemetry, ...patch } })),
  applyDamage: (source, amount) =>
    set((state) => {
      if (state.mode !== "race" && state.mode !== "free") return {};
      const now = performance.now();
      if (now < state.invulnerableUntil || amount <= 0) return {};
      impactId += 1;
      if (state.shield) {
        rewardId += 1;
        return {
          shield: false,
          invulnerableUntil: now + 500,
          lastImpact: { id: impactId, source, intensity: 0, at: now },
          reward: { id: rewardId, label: "Escudo consumido", tone: "cyan" },
          telemetry: { ...state.telemetry, shield: false },
        };
      }
      const health = Math.max(0, state.health - amount);
      const intensity =
        source === "muro"
          ? Math.min(1, amount / 32)
          : source === "caida"
            ? 0.85
            : source === "dron"
              ? 0.62
              : 0.55;
      return {
        health,
        invulnerableUntil: now + 900,
        lastImpact: { id: impactId, source, intensity, at: now },
        mode: health === 0 ? "defeated" : state.mode,
        telemetry: { ...state.telemetry, health },
      };
    }),
  heal: (amount) =>
    set((state) => {
      const health = Math.min(state.maxHealth, state.health + amount);
      if (health === state.health) return {};
      return { health, telemetry: { ...state.telemetry, health } };
    }),
  activateShield: () =>
    set((state) => ({ shield: true, telemetry: { ...state.telemetry, shield: true } })),
  collectPickup: (key, kind) =>
    set((state) => {
      if (state.collectedPickups.includes(key)) return {};
      rewardId += 1;
      const collectedPickups = [...state.collectedPickups, key];
      if (kind === "repair") {
        healEffectId += 1;
        const health = Math.min(state.maxHealth, state.health + 25);
        return {
          collectedPickups,
          health,
          telemetry: { ...state.telemetry, health },
          healEffect: { id: healEffectId, at: performance.now() },
          reward: { id: rewardId, label: "Nano-reparación +25 vida", tone: "green" },
        };
      }
      return {
        collectedPickups,
        shield: true,
        telemetry: { ...state.telemetry, shield: true },
        reward: { id: rewardId, label: "Escudo de energía listo", tone: "cyan" },
      };
    }),
  clearPickups: () => set({ collectedPickups: [], healEffect: null }),
  triggerSlowMo: () => set({ slowMoUntil: performance.now() + 1500 }),
  pushReward: (label, tone) =>
    set(() => {
      rewardId += 1;
      return { reward: { id: rewardId, label, tone } };
    }),
  clearReward: () => set({ reward: null }),
  setTuning: (patch) => set((state) => ({ tuning: { ...state.tuning, ...patch } })),
  setQuality: (quality) => set({ quality }),
  exitToGarage: () =>
    set({
      mode: "garage",
      resumeMode: null,
      drawerOpen: false,
      telemetry: { ...initialTelemetry },
      health: 100,
      shield: false,
      invulnerableUntil: 0,
      slowMoUntil: 0,
      lastImpact: null,
      reward: null,
      healEffect: null,
      collectedPickups: [],
      notice: null,
    }),
  exitGame: () =>
    set({
      mode: "title",
      resumeMode: null,
      drawerOpen: false,
      telemetry: { ...initialTelemetry },
      health: 100,
      shield: false,
      invulnerableUntil: 0,
      slowMoUntil: 0,
      lastImpact: null,
      reward: null,
      healEffect: null,
      collectedPickups: [],
      notice: null,
    }),
  setBestLapMs: (bestLapMs) => set({ bestLapMs }),
  setTopGhosts: (topGhosts) => set({ topGhosts }),
  setLastLapMs: (lastLapMs) => set({ lastLapMs }),
  setGhostFrames: (ghostFrames) => set({ ghostFrames }),
  setAssets: (assets) => set({ assets }),
  setPyload: (pyload) => set({ pyload }),
  setDrawerOpen: (drawerOpen) =>
    set((state) => {
      if (drawerOpen && (state.mode === "race" || state.mode === "free")) {
        return { drawerOpen: true, mode: "paused", resumeMode: state.mode };
      }
      if (!drawerOpen && state.mode === "paused") {
        return { drawerOpen: false, mode: state.resumeMode ?? "race", resumeMode: null };
      }
      return { drawerOpen };
    }),
  setMuted: (muted) => set({ muted }),
  setNotice: (notice) => set({ notice }),
  resetTelemetry: () =>
    set({
      telemetry: { ...initialTelemetry },
      health: 100,
      shield: false,
      invulnerableUntil: 0,
      slowMoUntil: 0,
      lastImpact: null,
      reward: null,
      healEffect: null,
      collectedPickups: [],
    }),
}));
