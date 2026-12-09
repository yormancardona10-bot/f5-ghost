"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CuboidCollider,
  RigidBody,
  type RapierRigidBody,
} from "@react-three/rapier";
import { useFrame, useThree } from "@react-three/fiber";
import { Camera, Euler, MathUtils, Quaternion, Vector3, type Group } from "three";
import {
  ENDLESS_CHUNK_LENGTH,
  ENDLESS_ROAD_WIDTH,
  ENDLESS_WALL_OFFSET,
  endlessCenterX,
  endlessPose,
  endlessPoseInto,
  getDronePoseInto,
  getEndlessChunks,
  getEndlessFeatures,
  type DroneFeature,
  type EndlessFeatures,
} from "@/lib/endless";
import type { GhostFrame } from "@/lib/game-types";
import { publishImpact } from "@/lib/impactBus";
import { getConeBody, getLightBody } from "@/lib/obstacleRegistry";
import { keys, liveTelemetry, raceState } from "@/lib/raceState";
import {
  CHECKPOINT_TIMES,
  GRID_FIRST_ROW_OFFSET,
  TRACKS,
  VEHICLE_RIDE_HEIGHT,
  getBarrierSegments,
  getCheckpointPose,
  clearLaserSync,
  getLaserState,
  getMoverPoseInto,
  getStartPose,
  getTrackCurve,
  getTrackFeatures,
  getTrackLength,
  getVehicleVisualOffsetY,
  isDangerLive,
  isEndlessTrack,
  type TrackFeature,
  type TrackFeatures,
  type TrackId,
} from "@/lib/tracks";
import {
  selectVehicleUrl,
  useGameStore,
  type CameraMode,
  type DamageSource,
  type GameMode,
} from "@/store/useGameStore";
import { VehicleModel } from "./ProceduralVehicles";
import { HealingBurst } from "./TrackObjects";

type ControllerState = {
  speed: number;
  heading: number;
  nitro: number;
  brakePressure: number;
  stoppedAt: number;
  elapsedMs: number;
  lastResumeAt: number;
  lastHudAt: number;
  lastFrameAt: number;
  nextCheckpoint: number;
  frames: GhostFrame[];
  active: boolean;
  steer: number;
  lean: number;
  pitch: number;
  drift: boolean;
  boostTimer: number;
  boostPadUntil: number;
  padCooldownAt: number;
  rampCooldownAt: number;
  perfectStartUntil: number;
  throttleDownAt: number;
  greenAt: number;
  perfectAwarded: boolean;
  sectorTimes: number[];
  lastSectorAt: number;
  maxSpeedKmh: number;
  ghostDeltaMs: number | null;
  shake: number;
  airborne: boolean;
  isGrounded: boolean;
  suspension: number;
  lastY: number;
  onGravel: boolean;
  boostPad: boolean;
  distanceM: number;
  lastWallAt: number;
  lastConeAt: number;
  lastLaserAt: number;
  lastMoverAt: number;
  lastDangerAt: number;
  lastChicaneAt: number;
  lastFallAt: number;
  lastNearMissAt: number;
  lastRampAt: number;
  lastRampKey: string | null;
  lastDroneAt: number;
  jumpQueuedAt: number;
  airTimeMs: number;
  damagedSinceCheckpoint: boolean;
  collectedPickups: Set<string>;
};

const TRACK_SAMPLE_COUNT = 128;
const JUMP_IMPULSE = 10.2;
const JUMP_RISE_GRAVITY = 22;
const JUMP_FALL_GRAVITY = 38;
const JUMP_BUFFER_MS = 220;
const LASER_HIT_HALF_LENGTH_M = 1.4;
const LASER_HIT_BOTTOM_M = 0.55;
const LASER_HIT_TOP_M = 1.95;
const LASER_VEHICLE_HALF_HEIGHT_M = 0.35;
const AXIS_Y = new Vector3(0, 1, 0);

type VehiclePose = { position: [number, number, number]; yaw: number };
type ObstacleHitResult = "hit" | "blocked" | "dead";
type VectorLike = { x: number; y: number; z: number };
type RotationLike = { x: number; y: number; z: number; w: number };

const ZERO_VECTOR: VectorLike = { x: 0, y: 0, z: 0 };

function createVectorPool(size: number): { items: VectorLike[]; cursor: number } {
  return {
    items: Array.from({ length: size }, () => ({ x: 0, y: 0, z: 0 })),
    cursor: 0,
  };
}

function nextVector(pool: { items: VectorLike[]; cursor: number }): VectorLike {
  const out = pool.items[pool.cursor];
  pool.cursor = (pool.cursor + 1) % pool.items.length;
  out.x = 0;
  out.y = 0;
  out.z = 0;
  return out;
}

const translationScratch = createVectorPool(6);
const rotationScratch: RotationLike[] = Array.from({ length: 4 }, () => ({ x: 0, y: 0, z: 0, w: 1 }));
const rotationCursor = { value: 0 };
const velocityScratch = createVectorPool(10);
const argumentScratch = createVectorPool(12);
const writeVector: VectorLike = { x: 0, y: 0, z: 0 };
const writeRotation: RotationLike = { x: 0, y: 0, z: 0, w: 1 };

function nextRotation(): RotationLike {
  const out = rotationScratch[rotationCursor.value];
  rotationCursor.value = (rotationCursor.value + 1) % rotationScratch.length;
  out.x = 0;
  out.y = 0;
  out.z = 0;
  out.w = 1;
  return out;
}

function vec(x: number, y: number, z: number): VectorLike {
  const out = nextVector(argumentScratch);
  out.x = x;
  out.y = y;
  out.z = z;
  return out;
}

function finiteNumber(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function sanitizePose(pose: VehiclePose): VehiclePose {
  return {
    position: [
      finiteNumber(pose.position[0], 0),
      finiteNumber(pose.position[1], VEHICLE_RIDE_HEIGHT),
      finiteNumber(pose.position[2], 0),
    ],
    yaw: finiteNumber(pose.yaw, 0),
  };
}

function ensureFiniteVector(vector: Vector3, x: number, y: number, z: number): Vector3 {
  if (!Number.isFinite(vector.x) || !Number.isFinite(vector.y) || !Number.isFinite(vector.z)) {
    vector.set(x, y, z);
  }
  return vector;
}

function ensureFiniteQuaternion(quaternion: Quaternion, yaw: number): Quaternion {
  if (
    !Number.isFinite(quaternion.x) ||
    !Number.isFinite(quaternion.y) ||
    !Number.isFinite(quaternion.z) ||
    !Number.isFinite(quaternion.w)
  ) {
    quaternion.setFromAxisAngle(AXIS_Y, yaw);
  }
  return quaternion;
}

function copyVectorInto(value: VectorLike, out: VectorLike): VectorLike {
  out.x = value.x;
  out.y = value.y;
  out.z = value.z;
  return out;
}

function sanitizeVectorInto(value: VectorLike, fallback: VectorLike, out: VectorLike): VectorLike {
  out.x = Number.isFinite(value.x) ? value.x : fallback.x;
  out.y = Number.isFinite(value.y) ? value.y : fallback.y;
  out.z = Number.isFinite(value.z) ? value.z : fallback.z;
  return out;
}

function isRapierBody(body: RapierRigidBody | null | undefined): body is RapierRigidBody {
  if (!body || typeof body.isValid !== "function") return false;
  try {
    return body.isValid();
  } catch {
    return false;
  }
}

function safeReadTranslation(
  body: RapierRigidBody | null | undefined,
  fallback: VectorLike,
): VectorLike {
  const out = nextVector(translationScratch);
  if (!isRapierBody(body)) return copyVectorInto(fallback, out);
  try {
    return sanitizeVectorInto(body.translation(), fallback, out);
  } catch {
    return copyVectorInto(fallback, out);
  }
}

function safeReadLinvel(
  body: RapierRigidBody | null | undefined,
  fallback: VectorLike = ZERO_VECTOR,
): VectorLike {
  const out = nextVector(velocityScratch);
  if (!isRapierBody(body)) return copyVectorInto(fallback, out);
  try {
    return sanitizeVectorInto(body.linvel(), fallback, out);
  } catch {
    return copyVectorInto(fallback, out);
  }
}

function safeReadRotation(
  body: RapierRigidBody | null | undefined,
  yaw: number,
): RotationLike {
  const out = nextRotation();
  const safeYaw = finiteNumber(yaw, 0);
  out.x = 0;
  out.y = Math.sin(safeYaw / 2);
  out.z = 0;
  out.w = Math.cos(safeYaw / 2);
  if (!isRapierBody(body)) return out;
  try {
    const rotation = body.rotation();
    if (
      Number.isFinite(rotation.x) &&
      Number.isFinite(rotation.y) &&
      Number.isFinite(rotation.z) &&
      Number.isFinite(rotation.w)
    ) {
      out.x = rotation.x;
      out.y = rotation.y;
      out.z = rotation.z;
      out.w = rotation.w;
    }
  } catch {
    return out;
  }
  return out;
}

function safeSetTranslation(
  body: RapierRigidBody | null | undefined,
  position: VectorLike,
  fallback: VectorLike,
  wakeUp = true,
): void {
  if (!isRapierBody(body)) return;
  sanitizeVectorInto(position, fallback, writeVector);
  try {
    body.setTranslation(writeVector, wakeUp);
  } catch {
    return;
  }
}

function safeSetLinvel(
  body: RapierRigidBody | null | undefined,
  velocity: VectorLike,
  fallback: VectorLike = ZERO_VECTOR,
  wakeUp = true,
): void {
  if (!isRapierBody(body)) return;
  sanitizeVectorInto(velocity, fallback, writeVector);
  try {
    body.setLinvel(writeVector, wakeUp);
  } catch {
    return;
  }
}

function safeSetAngvel(
  body: RapierRigidBody | null | undefined,
  velocity: VectorLike,
  wakeUp = true,
): void {
  if (!isRapierBody(body)) return;
  sanitizeVectorInto(velocity, ZERO_VECTOR, writeVector);
  try {
    body.setAngvel(writeVector, wakeUp);
  } catch {
    return;
  }
}

function safeApplyImpulse(
  body: RapierRigidBody | null | undefined,
  impulse: VectorLike,
  wakeUp = true,
): void {
  if (!isRapierBody(body)) return;
  sanitizeVectorInto(impulse, ZERO_VECTOR, writeVector);
  try {
    body.applyImpulse(writeVector, wakeUp);
  } catch {
    return;
  }
}

function safeSetRotationYaw(
  body: RapierRigidBody | null | undefined,
  yaw: number,
  wakeUp = true,
): void {
  if (!isRapierBody(body)) return;
  const safeYaw = finiteNumber(yaw, 0);
  writeRotation.x = 0;
  writeRotation.y = Math.sin(safeYaw / 2);
  writeRotation.z = 0;
  writeRotation.w = Math.cos(safeYaw / 2);
  if (!Number.isFinite(writeRotation.y) || !Number.isFinite(writeRotation.w)) return;
  try {
    body.setRotation(writeRotation, wakeUp);
  } catch {
    return;
  }
}

function getSpawnPose(endless: boolean, track: TrackId): VehiclePose {
  if (endless) {
    const pose = endlessPose(0);
    return sanitizePose({
      position: [pose.position[0], VEHICLE_RIDE_HEIGHT, pose.position[2]],
      yaw: pose.yaw,
    });
  }
  return sanitizePose(getStartPose(track));
}

type CameraPose = {
  position: [number, number, number];
  look: [number, number, number];
};

function getCameraPose(mode: CameraMode, x: number, y: number, z: number, yaw: number): CameraPose {
  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);

  if (mode === "first") {
    return {
      position: [x + forwardX * 1.05, y + 1.25, z + forwardZ * 1.05],
      look: [x + forwardX * 30, y + 1.45, z + forwardZ * 30],
    };
  }

  if (mode === "aerial") {
    return {
      position: [x - forwardX * 11, y + 10.5, z - forwardZ * 11],
      look: [x + forwardX * 13, y + 0.8, z + forwardZ * 13],
    };
  }

  return {
    position: [x - forwardX * 7, y + 2.9, z - forwardZ * 7],
    look: [x + forwardX * 4.5, y + 0.85, z + forwardZ * 4.5],
  };
}

function getCameraPoseInto(
  mode: CameraMode,
  x: number,
  y: number,
  z: number,
  yaw: number,
  out: CameraPose,
): void {
  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);

  if (mode === "first") {
    out.position[0] = x + forwardX * 1.05;
    out.position[1] = y + 1.25;
    out.position[2] = z + forwardZ * 1.05;
    out.look[0] = x + forwardX * 30;
    out.look[1] = y + 1.45;
    out.look[2] = z + forwardZ * 30;
    return;
  }

  if (mode === "aerial") {
    out.position[0] = x - forwardX * 11;
    out.position[1] = y + 10.5;
    out.position[2] = z - forwardZ * 11;
    out.look[0] = x + forwardX * 13;
    out.look[1] = y + 0.8;
    out.look[2] = z + forwardZ * 13;
    return;
  }

  out.position[0] = x - forwardX * 7;
  out.position[1] = y + 2.9;
  out.position[2] = z - forwardZ * 7;
  out.look[0] = x + forwardX * 4.5;
  out.look[1] = y + 0.85;
  out.look[2] = z + forwardZ * 4.5;
}

function setCameraWeights(weights: Record<CameraMode, number>, mode: CameraMode): void {
  weights.third = mode === "third" ? 1 : 0;
  weights.first = mode === "first" ? 1 : 0;
  weights.aerial = mode === "aerial" ? 1 : 0;
}

export function VehicleController({
  track,
  onLap,
}: {
  track: TrackId;
  onLap: (timeMs: number, frames: GhostFrame[]) => void;
}) {
  const body = useRef<RapierRigidBody>(null);
  const visual = useRef<Group>(null);
  const mode = useGameStore((state) => state.mode);
  const vehicle = useGameStore((state) => state.vehicle);
  const color = useGameStore((state) => state.color);
  const finish = useGameStore((state) => state.finish);
  const dlcVehicleUrl = useGameStore(selectVehicleUrl);
  const cameraMode = useGameStore((state) => state.cameraMode);
  const setTelemetry = useGameStore((state) => state.setTelemetry);
  const [braking, setBraking] = useState(false);
  const [boostVisual, setBoostVisual] = useState(false);
  const { camera } = useThree();
  const cameraTarget = useRef(new Vector3());
  const cameraBase = useRef(new Vector3());
  const previousMode = useRef<GameMode>(mode);
  const smoothedYaw = useRef(0);
  const targetPosition = useRef(new Vector3());
  const targetQuaternion = useRef(new Quaternion());
  const yawQuaternion = useRef(new Quaternion());
  const tiltQuaternion = useRef(new Quaternion());
  const tiltEuler = useRef(new Euler(0, 0, 0, "XYZ"));
  const cameraHelper = useMemo(() => new Camera(), []);
  const cameraLook = useRef(new Vector3());
  const cameraLookTarget = useRef(new Vector3());
  const cameraWeights = useRef<Record<CameraMode, number>>({ third: 1, first: 0, aerial: 0 });
  const cameraPose = useRef<CameraPose>({ position: [0, 0, 0], look: [0, 0, 0] });
  const fallbackPose = useRef<VectorLike>({ x: 0, y: 0, z: 0 }).current;

  const endless = isEndlessTrack(track);
  const start = useMemo(() => getSpawnPose(endless, track), [endless, track]);
  const curve = useMemo(() => getTrackCurve(track), [track]);
  const trackLength = useMemo(() => getTrackLength(track), [track]);
  const trackSamples = useMemo(() => curve.getSpacedPoints(TRACK_SAMPLE_COUNT), [curve]);
  const initialSample = Math.floor(
    MathUtils.euclideanModulo(-GRID_FIRST_ROW_OFFSET / Math.max(trackLength, 1), 1) * TRACK_SAMPLE_COUNT,
  );
  const progressSample = useRef(endless ? 0 : initialSample);
  const initialProgressM = (initialSample / TRACK_SAMPLE_COUNT) * trackLength;
  const barriers = useMemo(() => getBarrierSegments(track), [track]);
  const features = useMemo(() => getTrackFeatures(track), [track]);
  const checkpointTargets = useMemo(
    () => CHECKPOINT_TIMES.map((time) => curve.getPointAt(time)),
    [curve],
  );
  const finishTarget = useMemo(() => curve.getPointAt(0), [curve]);
  const featureCache = useRef(new Map<number, EndlessFeatures>());
  const cacheKeys = useRef<number[]>([]);
  const activeFeaturesRef = useRef<TrackFeatures>(features);
  const activeChunk = useRef(Number.NaN);
  const nearbyCones = useRef<TrackFeature[]>(features.cones);
  const activeDrones = useRef<DroneFeature[]>([]);
  const dronePose = useRef<TrackFeature>({
    key: "",
    position: [0, 0, 0],
    yaw: 0,
    dirX: 0,
    dirZ: 0,
    normalX: 0,
    normalZ: 0,
  });
  const moverPose = useRef<TrackFeature>({
    key: "",
    position: [0, 0, 0],
    yaw: 0,
    dirX: 0,
    dirZ: 0,
    normalX: 0,
    normalZ: 0,
  });
  const trackWidth = endless ? ENDLESS_ROAD_WIDTH : (TRACKS[track]?.width ?? TRACKS.cyber.width);
  const physicsPosition = useRef(
    new Vector3(start.position[0], start.position[1], start.position[2]),
  );
  const physicsQuaternion = useRef(new Quaternion().setFromAxisAngle(AXIS_Y, start.yaw));

  const state = useRef<ControllerState>({
    speed: 0,
    heading: start.yaw,
    nitro: 100,
    brakePressure: 0,
    stoppedAt: 0,
    elapsedMs: 0,
    lastResumeAt: performance.now(),
    lastHudAt: 0,
    lastFrameAt: 0,
    nextCheckpoint: 0,
    frames: [],
    active: false,
    steer: 0,
    lean: 0,
    pitch: 0,
    drift: false,
    boostTimer: 0,
    boostPadUntil: 0,
    padCooldownAt: 0,
    rampCooldownAt: 0,
    perfectStartUntil: 0,
    throttleDownAt: 0,
    greenAt: 0,
    perfectAwarded: false,
    sectorTimes: [],
    lastSectorAt: 0,
    maxSpeedKmh: 0,
    ghostDeltaMs: null,
    shake: 0,
    airborne: false,
    isGrounded: true,
    suspension: 0,
    lastY: start.position[1],
    onGravel: false,
    boostPad: false,
    distanceM: 0,
    lastWallAt: 0,
    lastConeAt: 0,
    lastLaserAt: 0,
    lastMoverAt: 0,
    lastDangerAt: 0,
    lastChicaneAt: 0,
    lastFallAt: 0,
    lastNearMissAt: 0,
    lastRampAt: 0,
    lastRampKey: null,
    lastDroneAt: 0,
    jumpQueuedAt: 0,
    airTimeMs: 0,
    damagedSinceCheckpoint: false,
    collectedPickups: new Set<string>(),
  });
  const resetRef = useRef<() => void>(() => undefined);

  const placeVehicle = useCallback((pose: VehiclePose) => {
    const safePose = sanitizePose(pose);
    const [x, y, z] = safePose.position;
    const yaw = safePose.yaw;
    const rigidBody = body.current;
    const cameraModeNow = useGameStore.getState().cameraMode;
    setCameraWeights(cameraWeights.current, cameraModeNow);
    if (rigidBody) {
      safeSetTranslation(rigidBody, vec(x, y, z), ZERO_VECTOR, true);
      safeSetRotationYaw(rigidBody, yaw, true);
      safeSetLinvel(rigidBody, ZERO_VECTOR, ZERO_VECTOR, true);
      safeSetAngvel(rigidBody, ZERO_VECTOR, true);
    }
    physicsPosition.current.set(x, y, z);
    ensureFiniteQuaternion(physicsQuaternion.current.setFromAxisAngle(AXIS_Y, yaw), yaw);
    targetPosition.current.set(x, y + getVehicleVisualOffsetY(vehicle), z);
    yawQuaternion.current.setFromAxisAngle(AXIS_Y, yaw);
    tiltEuler.current.set(0, 0, 0);
    tiltQuaternion.current.setFromEuler(tiltEuler.current);
    ensureFiniteQuaternion(targetQuaternion.current.copy(yawQuaternion.current).multiply(tiltQuaternion.current), yaw);
    if (visual.current) {
      visual.current.position.copy(targetPosition.current);
      visual.current.quaternion.copy(targetQuaternion.current);
    }
    smoothedYaw.current = yaw;
    const cameraPose = getCameraPose(cameraModeNow, x, y, z, yaw);
    ensureFiniteVector(cameraBase.current, ...cameraPose.position);
    ensureFiniteVector(cameraLook.current, ...cameraPose.look);
    camera.position.copy(cameraBase.current);
    cameraHelper.position.copy(cameraBase.current);
    cameraHelper.lookAt(cameraLook.current);
    ensureFiniteQuaternion(camera.quaternion.copy(cameraHelper.quaternion), yaw);
  }, [camera, cameraHelper, vehicle]);

  const reset = useCallback(() => {
    const store = useGameStore.getState();
    const pose = getSpawnPose(isEndlessTrack(store.track), store.track);
    placeVehicle(pose);
    const current = state.current;
    current.speed = 0;
    current.heading = pose.yaw;
    current.nitro = 100;
    current.brakePressure = 0;
    current.stoppedAt = 0;
    current.elapsedMs = 0;
    current.lastResumeAt = performance.now();
    current.lastHudAt = 0;
    current.lastFrameAt = 0;
    current.nextCheckpoint = 0;
    current.frames = [];
    current.active = store.mode === "race";
    current.steer = 0;
    current.lean = 0;
    current.pitch = 0;
    current.drift = false;
    current.boostTimer = 0;
    current.boostPadUntil = 0;
    current.padCooldownAt = 0;
    current.rampCooldownAt = 0;
    current.perfectStartUntil = 0;
    current.throttleDownAt = 0;
    current.greenAt = performance.now();
    current.perfectAwarded = false;
    current.sectorTimes = [];
    current.lastSectorAt = 0;
    current.maxSpeedKmh = 0;
    current.ghostDeltaMs = null;
    current.shake = 0;
    current.airborne = false;
    current.isGrounded = true;
    current.suspension = 0;
    current.lastY = pose.position[1];
    current.onGravel = false;
    current.boostPad = false;
    current.distanceM = 0;
    progressSample.current = isEndlessTrack(store.track) ? 0 : initialSample;
    current.lastWallAt = 0;
    current.lastConeAt = 0;
    current.lastLaserAt = 0;
    current.lastMoverAt = 0;
    current.lastDangerAt = 0;
    current.lastChicaneAt = 0;
    current.lastFallAt = 0;
    current.lastNearMissAt = 0;
    current.lastRampAt = 0;
    current.lastRampKey = null;
    current.lastDroneAt = 0;
    current.jumpQueuedAt = 0;
    clearLaserSync();
    current.airTimeMs = 0;
    current.damagedSinceCheckpoint = false;
    current.collectedPickups.clear();
    store.clearPickups();
    featureCache.current.clear();
    cacheKeys.current.length = 0;
    activeChunk.current = Number.NaN;
    raceState.nitro = false;
    raceState.drift = false;
    raceState.boosting = false;
    raceState.braking = false;
    raceState.boostPad = false;
    raceState.airborne = false;
    raceState.speed = 0;
    raceState.active = current.active;
    liveTelemetry.timeMs = 0;
    liveTelemetry.distanceM = 0;
    liveTelemetry.progressM = isEndlessTrack(store.track) ? 0 : initialProgressM;
    liveTelemetry.speedKmh = 0;
    liveTelemetry.rpm = 0;
    liveTelemetry.gear = 1;
    liveTelemetry.nitro = 100;
    liveTelemetry.maxSpeedKmh = 0;
    liveTelemetry.ghostDeltaMs = null;
    liveTelemetry.airborne = false;
    liveTelemetry.steer = 0;
    liveTelemetry.lean = 0;
    liveTelemetry.pitch = 0;
    liveTelemetry.suspension = 0;
    liveTelemetry.wheelSpin = 0;
    store.setNextCheckpoint(0);
    store.setTelemetry({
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
    });
    setBraking(false);
    setBoostVisual(false);
  }, [initialProgressM, initialSample, placeVehicle]);
  resetRef.current = reset;

  const recover = useCallback(() => {
    const store = useGameStore.getState();
    const current = state.current;
    const endlessPoseForRecovery = endlessPose(Math.max(0, current.distanceM - 14));
    const pose = isEndlessTrack(store.track)
      ? sanitizePose({
          position: [
            endlessPoseForRecovery.position[0],
            VEHICLE_RIDE_HEIGHT,
            endlessPoseForRecovery.position[2],
          ],
          yaw: endlessPoseForRecovery.yaw,
        })
      : sanitizePose(getCheckpointPose(store.track, store.nextCheckpoint - 1));
    placeVehicle(pose);
    current.speed = 0;
    current.heading = pose.yaw;
    current.brakePressure = 0;
    current.stoppedAt = 0;
    current.drift = false;
    current.steer = 0;
    current.lean = 0;
    current.pitch = 0;
    current.airborne = false;
    current.isGrounded = true;
    current.suspension = 0;
    current.shake = 0;
    current.lastY = pose.position[1];
    raceState.speed = 0;
    raceState.drift = false;
    raceState.boosting = false;
    raceState.airborne = false;
    liveTelemetry.airborne = false;
    setBraking(false);
  }, [placeVehicle]);

  const getCachedFeatures = useCallback((index: number): EndlessFeatures => {
    const cached = featureCache.current.get(index);
    if (cached) return cached;
    const generated = getEndlessFeatures(index);
    featureCache.current.set(index, generated);
    cacheKeys.current.push(index);
    if (cacheKeys.current.length > 8) {
      const oldest = cacheKeys.current.shift();
      if (oldest !== undefined) featureCache.current.delete(oldest);
    }
    return generated;
  }, []);

  const awardNearMiss = useCallback((minSpeed: number) => {
    const current = state.current;
    const now = performance.now();
    if (now - current.lastNearMissAt < 900 || Math.abs(current.speed) < minSpeed) return;
    current.lastNearMissAt = now;
    current.nitro = MathUtils.clamp(current.nitro + 12, 0, 100);
    useGameStore.getState().pushReward("Near miss +12 nitro", "amber");
  }, []);

  const defeat = useCallback(() => {
    const store = useGameStore.getState();
    store.triggerSlowMo();
    store.pushReward("Vida agotada", "red");
  }, []);

  useEffect(() => {
    const previous = previousMode.current;
    const current = state.current;
    if (mode === "countdown") {
      reset();
    } else if (mode === "race") {
      if (previous !== "race") {
        if (previous !== "paused") {
          current.elapsedMs = 0;
          current.nextCheckpoint = 0;
          current.frames = [];
          current.sectorTimes = [];
          current.lastSectorAt = 0;
          current.maxSpeedKmh = 0;
           current.ghostDeltaMs = null;
           current.distanceM = 0;
           progressSample.current = isEndlessTrack(track) ? 0 : initialSample;
           current.lastNearMissAt = 0;

          current.lastRampKey = null;
          current.airTimeMs = 0;
          current.damagedSinceCheckpoint = false;
          current.collectedPickups.clear();
          useGameStore.getState().clearPickups();
          featureCache.current.clear();
          cacheKeys.current.length = 0;
          activeChunk.current = Number.NaN;
          useGameStore.getState().setNextCheckpoint(0);
        }
        current.greenAt = performance.now();
        current.perfectAwarded = false;
        current.lastResumeAt = performance.now();
        current.lastHudAt = 0;
        current.lastFrameAt = 0;
      }
      current.active = true;
      raceState.active = true;
    } else if (mode === "free") {
      if (previous !== "free" && previous !== "paused") reset();
      current.lastResumeAt = performance.now();
      current.active = true;
      raceState.active = true;
    } else if (mode === "paused") {
      if (current.active) current.elapsedMs += performance.now() - current.lastResumeAt;
      current.active = false;
      raceState.active = false;
    } else {
      current.active = false;
      raceState.active = false;
    }
    previousMode.current = mode;
  }, [mode, track, reset, initialSample]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const wasPressed = keys[event.code];
      keys[event.code] = true;
      if (!wasPressed && (event.code === "KeyW" || event.code === "ArrowUp")) {
        state.current.throttleDownAt = performance.now();
      }
      if (!wasPressed && (event.code === "KeyS" || event.code === "ArrowDown")) {
        state.current.stoppedAt = performance.now();
      }
      if (!wasPressed && event.code === "Space") {
        state.current.jumpQueuedAt = performance.now();
      }
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
        event.preventDefault();
      }
      const storeMode = useGameStore.getState().mode;
      if (event.code === "KeyC" && (storeMode === "race" || storeMode === "free")) {
        const store = useGameStore.getState();
        const nextCameraMode: CameraMode =
          store.cameraMode === "third" ? "first" : store.cameraMode === "first" ? "aerial" : "third";
        store.setCameraMode(nextCameraMode);
      }
      if (event.code === "KeyR" && (storeMode === "race" || storeMode === "free")) {
        recover();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      keys[event.code] = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [recover]);

  useFrame((_, rawDelta) => {
    const rigidBody = body.current;
    if (!rigidBody) return;
    fallbackPose.x = finiteNumber(start.position[0], 0);
    fallbackPose.y = finiteNumber(start.position[1], VEHICLE_RIDE_HEIGHT);
    fallbackPose.z = finiteNumber(start.position[2], 0);
    const initialTranslation = safeReadTranslation(rigidBody, fallbackPose);
    const initialRotation = safeReadRotation(rigidBody, start.yaw);
    physicsPosition.current.set(initialTranslation.x, initialTranslation.y, initialTranslation.z);
    ensureFiniteVector(physicsPosition.current, fallbackPose.x, fallbackPose.y, fallbackPose.z);
    physicsQuaternion.current.set(
      initialRotation.x,
      initialRotation.y,
      initialRotation.z,
      initialRotation.w,
    );
    ensureFiniteQuaternion(physicsQuaternion.current, start.yaw);
    const current = state.current;
    const store = useGameStore.getState();
    const now = performance.now();
    const slowMo = now < store.slowMoUntil;
    const frameDelta = Number.isFinite(rawDelta) ? MathUtils.clamp(rawDelta, 0, 0.033) : 0.016;
    const delta = frameDelta * (slowMo ? 0.4 : 1);
    const isMoto = store.vehicle === "moto";
    const running = (mode === "race" || mode === "free") && current.active;
    const topScale = 0.8 + 0.2 * (store.tuning.speedBias / 100);
    const accelScale = 1.25 - 0.25 * (store.tuning.speedBias / 100);
    const gripScale = 0.75 + 0.25 * (store.tuning.gripBias / 100);
    const driftScale = 1 + ((100 - store.tuning.gripBias) / 100) * 0.6;
    const normalMax = ((isMoto ? 240 : 260) / 3.6) * topScale;
    const boostedMax = ((isMoto ? 285 : 310) / 3.6) * topScale;
    const chunk = Math.floor(Math.max(0, current.distanceM) / ENDLESS_CHUNK_LENGTH);
    if (endless && chunk !== activeChunk.current) {
      activeChunk.current = chunk;
      const generated = getCachedFeatures(chunk);
      const chunkFeatures = getEndlessChunks(chunk * ENDLESS_CHUNK_LENGTH).map(getCachedFeatures);
      const combined: EndlessFeatures = {
        ...generated,
        boostPads: chunkFeatures.flatMap((item) => item.boostPads),
        ramps: generated.ramps,
        cones: chunkFeatures.flatMap((item) => item.cones),
        pickups: chunkFeatures.flatMap((item) => item.pickups),
        lasers: chunkFeatures.flatMap((item) => item.lasers),
        movers: chunkFeatures.flatMap((item) => item.movers),
        dangerZones: chunkFeatures.flatMap((item) => item.dangerZones),
        chicanes: chunkFeatures.flatMap((item) => item.chicanes),
        drones: chunkFeatures.flatMap((item) => item.drones),
      };
      activeFeaturesRef.current = combined;
      nearbyCones.current = combined.cones;
      activeDrones.current = combined.drones;
    } else if (!endless) {
      activeFeaturesRef.current = features;
      nearbyCones.current = features.cones;
      activeDrones.current = [];
    }
    const activeFeatures = activeFeaturesRef.current;
    const conesToCheck = nearbyCones.current;
    const nearMissMinSpeed = normalMax * 0.55;

    if (mode === "paused") {
      safeSetLinvel(rigidBody, ZERO_VECTOR, ZERO_VECTOR, true);
      safeSetAngvel(rigidBody, ZERO_VECTOR, true);
    } else if (running) {
      const throttle = keys.KeyW || keys.ArrowUp ? 1 : 0;
      const brake = keys.KeyS || keys.ArrowDown ? 1 : 0;
      const rawSteer = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      current.steer = MathUtils.damp(current.steer, rawSteer, isMoto ? 20 : 14, delta);
      const steer = current.steer;
      const handbrake =
        Boolean(keys.ControlLeft || keys.ControlRight) ||
        (Boolean(brake) && Math.abs(rawSteer) > 0.75 && Math.abs(current.speed) > 12);
      const wantsNitro =
        Boolean(keys.ShiftLeft || keys.ShiftRight || keys.KeyE) && current.nitro > 0;
      const boostActive = wantsNitro || current.boostTimer > 0;
      current.boostTimer = Math.max(0, current.boostTimer - delta);

      const elapsed = current.elapsedMs + (current.active ? now - current.lastResumeAt : 0);
      if (
        mode === "race" &&
        !current.perfectAwarded &&
        elapsed < 260 &&
        throttle &&
        now - current.throttleDownAt < 220 &&
        current.throttleDownAt >= current.greenAt - 120
      ) {
        current.perfectAwarded = true;
        current.perfectStartUntil = now + 1200;
        current.boostTimer = Math.max(current.boostTimer, 1.2);
        current.speed = Math.max(current.speed, 9);
        current.nitro = MathUtils.clamp(current.nitro + 10, 0, 100);
      }

      const maxSpeed = (boostActive ? boostedMax : normalMax) * (current.onGravel ? 0.68 : 1);
      const forwardX = -Math.sin(current.heading);
      const forwardZ = -Math.cos(current.heading);
      const speedFactor = MathUtils.clamp(Math.abs(current.speed) / 25, 0, 1);
      const cornerLoad = Math.min(Math.abs(steer) * speedFactor, 1);
      const launchTorque = 1 + (1 - MathUtils.clamp(Math.abs(current.speed) / 22, 0, 1)) * 0.45;
      const acceleration =
        ((isMoto ? 26 : 22) + (wantsNitro ? 18 : 0)) *
        (1 - cornerLoad * (isMoto ? 0.2 : 0.35)) *
        launchTorque *
        accelScale;

      current.brakePressure = MathUtils.damp(current.brakePressure, brake ? 1 : 0, brake ? 12 : 14, delta);
      const measuredVelocity = safeReadLinvel(
        rigidBody,
        vec(forwardX * current.speed, 0, forwardZ * current.speed),
      );
      const measuredForward = measuredVelocity.x * forwardX + measuredVelocity.z * forwardZ;
      let lateralSpeed =
        measuredVelocity.x * Math.cos(current.heading) - measuredVelocity.z * Math.sin(current.heading);
      const lateralGrip = isMoto
        ? brake
          ? 6
          : handbrake
            ? 1.3
            : 3.2
        : brake
          ? 5.5
          : handbrake
            ? 1.2
            : 2.4;
      lateralSpeed *= Math.exp(-lateralGrip * delta);
      let targetSpeed: number;
      if (brake) {
        const deceleration = 22 + 38 * current.brakePressure;
        if (measuredForward > 0.12) {
          targetSpeed = Math.max(0, measuredForward - deceleration * delta);
          current.stoppedAt = now;
        } else if (measuredForward > -0.12) {
          targetSpeed = 0;
        } else if (now - current.stoppedAt >= 180) {
          targetSpeed = Math.max(-9, Math.min(current.speed, -0.2) - 12 * delta);
        } else {
          targetSpeed = 0;
        }
      } else {
        targetSpeed = current.speed;
        if (targetSpeed < 0) targetSpeed = Math.min(0, targetSpeed + 28 * delta);
        else targetSpeed += throttle * acceleration * delta;
      }
      const rollingDrag = (throttle && !brake ? 1 : 3.4) * delta * (1 + Math.abs(targetSpeed) / 40);
      if (Math.abs(targetSpeed) <= rollingDrag) targetSpeed = 0;
      else targetSpeed -= Math.sign(targetSpeed) * rollingDrag;
      if (current.onGravel) {
        const gravelDrag = 5.5 * delta;
        if (Math.abs(targetSpeed) <= gravelDrag) targetSpeed = 0;
        else targetSpeed -= Math.sign(targetSpeed) * gravelDrag;
      }
      targetSpeed = MathUtils.clamp(targetSpeed, -9, maxSpeed);
      current.speed = targetSpeed;

      const gripSpeed = isMoto ? 6 : 12;
      const grip =
        MathUtils.clamp(Math.abs(current.speed) / gripSpeed, isMoto ? 0.45 : 0, 1) * gripScale;
      current.drift = handbrake && Math.abs(current.speed) > 8 && Math.abs(rawSteer) > 0.1;
      if (current.drift) current.speed -= 6.5 * delta;
      const lowSpeedBonus = isMoto
        ? 1 + 0.18 * (1 - Math.min(Math.abs(current.speed) / 20, 1))
        : 1;
      const highSpeedFalloff = isMoto
        ? 1 - Math.min(Math.abs(current.speed) / 220, 0.12)
        : 1 - Math.min(Math.abs(current.speed) / 140, 0.25);
      const yawRate =
        steer *
        (isMoto ? 1.85 : 1.05) *
        grip *
        lowSpeedBonus *
        highSpeedFalloff *
        (handbrake ? 1.55 * driftScale : 1);
      current.heading -= yawRate * delta * Math.sign(current.speed || 1);

      current.nitro = MathUtils.clamp(current.nitro + (wantsNitro ? -30 : 8) * delta, 0, 100);
      const leanLimit = isMoto ? 0.68 : 0.55;
      current.lean = MathUtils.clamp(
        MathUtils.damp(current.lean, -steer * grip * (isMoto ? 0.68 : 0.12), isMoto ? 9 : 6, delta),
        -leanLimit,
        leanLimit,
      );
      current.pitch = MathUtils.damp(current.pitch, boostActive && isMoto ? 0.16 : 0, 5, delta);

      const slide = current.drift ? steer * current.speed * 0.14 * driftScale : 0;
      const lateralTotal = lateralSpeed + slide;
      safeSetLinvel(
        rigidBody,
        vec(
          forwardX * current.speed + Math.cos(current.heading) * lateralTotal,
          measuredVelocity.y,
          forwardZ * current.speed - Math.sin(current.heading) * lateralTotal,
        ),
        measuredVelocity,
        true,
      );
      safeSetRotationYaw(rigidBody, current.heading, true);

      const radius = isMoto ? 0.5 : 1.1;
      const hitObstacle = (source: DamageSource, amount: number): ObstacleHitResult => {
        const before = useGameStore.getState();
        if (now < before.invulnerableUntil) return "blocked";
        before.applyDamage(source, amount);
        const after = useGameStore.getState();
        const shieldConsumed = before.shield && !after.shield;
        if (after.health >= before.health && !shieldConsumed) return "blocked";
        if (after.health < before.health) current.damagedSinceCheckpoint = true;
        if (after.health <= 0) {
          defeat();
          current.active = false;
          raceState.active = false;
          return "dead";
        }
        return "hit";
      };
      const launchLightBody = (
        target: ReturnType<typeof getConeBody>,
        awayX: number,
        awayZ: number,
        force: number,
        spinPhase: number,
      ): void => {
        if (!target || !isRapierBody(target)) return;
        const length = Math.hypot(awayX, awayZ);
        const nx = length > 0.0001 ? awayX / length : 0;
        const nz = length > 0.0001 ? awayZ / length : -1;
        const impulse = MathUtils.clamp(force, 3.2, 15);
        safeSetLinvel(
          target,
          vec(nx * impulse + Math.sin(spinPhase) * 1.4, MathUtils.clamp(impulse * 0.52, 2.4, 7.2), nz * impulse),
          ZERO_VECTOR,
          true,
        );
        safeSetAngvel(
          target,
          vec(Math.cos(spinPhase) * 9, Math.sin(spinPhase * 1.7) * 12, Math.sin(spinPhase + 1.3) * 8),
          true,
        );
      };
      let impacted = false;
      let wallIntensity = 0;
      let minBarrierDistance = Infinity;
      const position = safeReadTranslation(rigidBody, fallbackPose);
      if (endless) {
        const lateral = position.x - endlessCenterX(-position.z);
        const limit = ENDLESS_WALL_OFFSET - 0.7 - radius - 0.05;
        if (Math.abs(lateral) > limit) {
          const sign = Math.sign(lateral);
          safeSetTranslation(
            rigidBody,
            vec(position.x - sign * (Math.abs(lateral) - limit), position.y, position.z),
            position,
            true,
          );
          const velocity = safeReadLinvel(rigidBody, ZERO_VECTOR);
          const outward = Math.max(0, velocity.x * sign);
          current.speed *= 0.76;
          safeSetLinvel(
            rigidBody,
            vec(forwardX * current.speed - sign * outward * 1.1, velocity.y, forwardZ * current.speed),
            velocity,
            true,
          );
          wallIntensity = MathUtils.clamp(outward / 10, 0.3, 1);
          current.shake = Math.max(current.shake, MathUtils.clamp(outward / 34, 0.08, 0.26));
          current.suspension = Math.max(current.suspension, MathUtils.clamp(outward * 0.012, 0.04, 0.15));
          publishImpact(
            "wall",
            position.x - sign * Math.abs(lateral),
            position.y + 0.35,
            position.z,
            sign,
            0,
            wallIntensity,
          );
          impacted = true;
        } else if (Math.abs(lateral) < limit + 2.2) {
          awardNearMiss(nearMissMinSpeed);
        }
      } else {
        for (const segment of barriers) {
          const dx = position.x - segment.position[0];
          const dz = position.z - segment.position[2];
          const along = MathUtils.clamp(
            dx * segment.dirX + dz * segment.dirZ,
            -segment.length / 2,
            segment.length / 2,
          );
          const closestX = segment.position[0] + segment.dirX * along;
          const closestZ = segment.position[2] + segment.dirZ * along;
          const distance = Math.hypot(position.x - closestX, position.z - closestZ);
          minBarrierDistance = Math.min(minBarrierDistance, distance);
          const limit = segment.halfThickness + radius + 0.05;
          if (distance >= limit) {
            if (distance < limit + 2.2) awardNearMiss(nearMissMinSpeed);
            continue;
          }
          const correction = limit - distance;
          const velocity = safeReadLinvel(
            rigidBody,
            vec(forwardX * current.speed, 0, forwardZ * current.speed),
          );
          const outward = Math.max(0, velocity.x * segment.normalX + velocity.z * segment.normalZ);
          safeSetTranslation(
            rigidBody,
            vec(
              position.x - segment.normalX * correction,
              position.y,
              position.z - segment.normalZ * correction,
            ),
            position,
            true,
          );
          current.speed *= 0.76;
          safeSetLinvel(
            rigidBody,
            vec(
              forwardX * current.speed - segment.normalX * outward * 1.1,
              velocity.y,
              forwardZ * current.speed - segment.normalZ * outward * 1.1,
            ),
            velocity,
            true,
          );
          wallIntensity = MathUtils.clamp(outward / 10, 0.3, 1);
          current.shake = Math.max(current.shake, MathUtils.clamp(outward / 34, 0.08, 0.26));
          current.suspension = Math.max(current.suspension, MathUtils.clamp(outward * 0.012, 0.04, 0.15));
          publishImpact(
            "wall",
            closestX,
            position.y + 0.35,
            closestZ,
            segment.normalX,
            segment.normalZ,
            wallIntensity,
          );
          impacted = true;
          break;
        }
      }
      if (impacted && now - current.lastWallAt > 450) {
        const result = hitObstacle("muro", 14 + wallIntensity * 16);
        if (result === "dead") return;
        if (result === "hit") current.lastWallAt = now;
      }

      const translation = safeReadTranslation(rigidBody, fallbackPose);
      physicsPosition.current.set(translation.x, translation.y, translation.z);
      ensureFiniteVector(physicsPosition.current, fallbackPose.x, fallbackPose.y, fallbackPose.z);
      if (!endless) {
        let bestSample = progressSample.current;
        let bestDistance = Infinity;
        for (let offset = -10; offset <= 10; offset += 1) {
          const index = MathUtils.euclideanModulo(progressSample.current + offset, TRACK_SAMPLE_COUNT);
          const sample = trackSamples[index];
          const dx = translation.x - sample.x;
          const dz = translation.z - sample.z;
          const distance = dx * dx + dz * dz;
          if (distance < bestDistance) {
            bestDistance = distance;
            bestSample = index;
          }
        }
        progressSample.current = bestSample;
        liveTelemetry.progressM = (bestSample / TRACK_SAMPLE_COUNT) * trackLength;
      } else {
        liveTelemetry.progressM = current.distanceM;
      }
      let roadOffset: number;
      if (endless) {
        roadOffset = Math.abs(translation.x - endlessCenterX(-translation.z));
      } else {
        roadOffset = Math.max(0, trackWidth / 2 + 3.6 - minBarrierDistance);
      }
      current.onGravel = roadOffset > trackWidth / 2 - 0.6;
      if (translation.y < -3 || roadOffset > trackWidth / 2 + 14) {
        if (now - current.lastFallAt > 700) {
          const result = hitObstacle("caida", 18);
          if (result === "dead") return;
          if (result === "hit") current.lastFallAt = now;
        }
        recover();
        return;
      }

      for (const pad of activeFeatures.boostPads) {
        const dx = translation.x - pad.position[0];
        const dz = translation.z - pad.position[2];
        const along = dx * pad.dirX + dz * pad.dirZ;
        const lateral = dx * pad.normalX + dz * pad.normalZ;
        if (
          Math.abs(along) < pad.length / 2 &&
          Math.abs(lateral) < pad.width / 2 &&
          now - current.padCooldownAt > 450
        ) {
          current.padCooldownAt = now;
          current.boostPadUntil = now + 1200;
          current.boostTimer = Math.max(current.boostTimer, 1.4);
          current.speed = Math.min(boostedMax, current.speed + 14);
          current.nitro = MathUtils.clamp(current.nitro + 25, 0, 100);
          current.shake = Math.max(current.shake, 0.08);
        }
      }
      current.boostPad = now < current.boostPadUntil;

      let onRamp = false;
      for (const ramp of activeFeatures.ramps) {
        const dx = translation.x - ramp.position[0];
        const dz = translation.z - ramp.position[2];
        const along = dx * ramp.dirX + dz * ramp.dirZ;
        const lateral = dx * ramp.normalX + dz * ramp.normalZ;
        const inside = Math.abs(along) < ramp.length / 2 && Math.abs(lateral) < ramp.width / 2;
        if (inside) onRamp = true;
        if (
          inside &&
          current.lastRampKey !== ramp.key &&
          now - current.lastRampAt > 900
        ) {
          current.lastRampKey = ramp.key;
          current.lastRampAt = now;
          current.airborne = true;
          current.isGrounded = false;
          current.airTimeMs = 0;
          const lift = MathUtils.clamp(0.9 + Math.abs(current.speed) * 0.011, 1.2, 2.3);
          const velocity = safeReadLinvel(rigidBody, ZERO_VECTOR);
          safeSetLinvel(
            rigidBody,
            vec(velocity.x, MathUtils.clamp(Math.max(velocity.y, lift), -1.5, JUMP_IMPULSE), velocity.z),
            velocity,
            true,
          );
          current.shake = Math.max(current.shake, 0.045);
        }
      }
      if (!onRamp) current.lastRampKey = null;
      const groundY = start.position[1];
      const isGrounded = !current.airborne && (onRamp || translation.y <= groundY + 0.18);
      current.isGrounded = isGrounded;
      if (
        isGrounded &&
        current.jumpQueuedAt > 0 &&
        now - current.jumpQueuedAt <= JUMP_BUFFER_MS &&
        !onRamp
      ) {
        current.jumpQueuedAt = 0;
        current.airborne = true;
        current.isGrounded = false;
        current.airTimeMs = 0;
        const velocity = safeReadLinvel(rigidBody, ZERO_VECTOR);
        safeSetLinvel(rigidBody, vec(velocity.x, JUMP_IMPULSE, velocity.z), velocity, true);
        current.shake = Math.max(current.shake, 0.05);
      }
      if (!current.isGrounded) {
        const velocity = safeReadLinvel(rigidBody, ZERO_VECTOR);
        const airDrag = Math.exp(-0.28 * delta);
        const gravity = velocity.y > 0 ? JUMP_RISE_GRAVITY : JUMP_FALL_GRAVITY;
        safeSetLinvel(
          rigidBody,
          vec(
            velocity.x * airDrag,
            MathUtils.clamp(velocity.y - gravity * delta, -18, JUMP_IMPULSE),
            velocity.z * airDrag,
          ),
          velocity,
          true,
        );
      }
      if (current.airborne) {
        current.airTimeMs += delta * 1000;
        const velocity = safeReadLinvel(rigidBody, ZERO_VECTOR);
        if (translation.y <= groundY + 0.12 && velocity.y <= 0) {
          const impact = Math.abs(velocity.y);
          current.suspension = MathUtils.clamp(impact * 0.026, 0.04, 0.16);
          current.shake = Math.max(current.shake, MathUtils.clamp(impact / 30, 0.03, 0.12));
          safeSetTranslation(
            rigidBody,
            vec(translation.x, groundY + 0.02, translation.z),
            translation,
            true,
          );
          safeSetLinvel(
            rigidBody,
            vec(velocity.x * 0.96, 0, velocity.z * 0.96),
            velocity,
            true,
          );
          if (current.airTimeMs > 220) {
            const nitroGain = Math.round(MathUtils.clamp(8 + current.airTimeMs / 110, 8, 20));
            current.nitro = MathUtils.clamp(current.nitro + nitroGain, 0, 100);
            store.pushReward(`Salto limpio +${nitroGain} nitro`, "cyan");
          }
          current.airborne = false;
          current.isGrounded = true;
          current.airTimeMs = 0;
        }
      }
      current.suspension = MathUtils.damp(current.suspension, 0, 12, delta);
      current.lastY = translation.y;

      for (const cone of conesToCheck) {
        const distance = Math.hypot(translation.x - cone.position[0], translation.z - cone.position[2]);
        if (distance < radius + 0.8 && now - current.lastConeAt > 650) {
          const result = hitObstacle("cono", 10);
          if (result === "dead") return;
          if (result === "hit") {
            current.lastConeAt = now;
            const impactSpeed = Math.abs(current.speed);
            const awayX = translation.x - cone.position[0];
            const awayZ = translation.z - cone.position[2];
            launchLightBody(getConeBody(cone.key), -awayX, -awayZ, impactSpeed * 0.62 + 3.6, now / 90);
            current.speed *= 0.88;
            current.shake = Math.max(current.shake, 0.1);
            publishImpact("cone", cone.position[0], 0.55, cone.position[2], -awayX, -awayZ, impactSpeed / 42);
            break;
          }
        }
        if (distance < 3.3) awardNearMiss(nearMissMinSpeed);
      }

      const obstacleTime = now / 1000;
      const laserDistance = endless ? current.distanceM : liveTelemetry.progressM;
      for (const laser of activeFeatures.lasers) {
        const laserState = getLaserState(
          laser,
          obstacleTime,
          laserDistance,
          Math.abs(current.speed),
        );
        if (laserState !== "active" || now - current.lastLaserAt < 750) continue;
        const dx = translation.x - laser.position[0];
        const dz = translation.z - laser.position[2];
        const along = dx * laser.dirX + dz * laser.dirZ;
        const lateral = dx * laser.normalX + dz * laser.normalZ;
        const sweptHalfLength = LASER_HIT_HALF_LENGTH_M + Math.abs(current.speed) * frameDelta;
        if (
          Math.abs(along) < sweptHalfLength &&
          Math.abs(lateral) < laser.width / 2 + radius &&
          translation.y - LASER_VEHICLE_HALF_HEIGHT_M < LASER_HIT_TOP_M &&
          translation.y + LASER_VEHICLE_HALF_HEIGHT_M > LASER_HIT_BOTTOM_M
        ) {
          const result = hitObstacle("muro", 12);
          if (result === "dead") return;
          if (result === "hit") {
            current.lastLaserAt = now;
            const impactSpeed = Math.abs(current.speed);
            const awayX = Math.abs(dx) + Math.abs(dz) > 0.001 ? dx : laser.normalX;
            const awayZ = Math.abs(dx) + Math.abs(dz) > 0.001 ? dz : laser.normalZ;
            const length = Math.hypot(awayX, awayZ);
            const nx = length > 0.0001 ? awayX / length : 0;
            const nz = length > 0.0001 ? awayZ / length : -1;
            const velocity = safeReadLinvel(rigidBody, ZERO_VECTOR);
            current.speed *= 0.72;
            current.suspension = Math.max(current.suspension, MathUtils.clamp(impactSpeed * 0.008, 0.03, 0.13));
            current.shake = Math.max(current.shake, MathUtils.clamp(impactSpeed / 48, 0.12, 0.3));
            safeSetLinvel(
              rigidBody,
              vec(forwardX * current.speed + nx * 2.6, velocity.y, forwardZ * current.speed + nz * 2.6),
              velocity,
              true,
            );
            publishImpact("laser", translation.x, 1.25, translation.z, nx, nz, MathUtils.clamp(impactSpeed / 38, 0.4, 1));
          }
        }
      }
      for (const mover of activeFeatures.movers) {
        if (now - current.lastMoverAt < 750) continue;
        const moverHeight = mover.height ?? 1.3;
        if (translation.y > moverHeight + 0.55) continue;
        getMoverPoseInto(mover, obstacleTime, moverPose.current);
        const pose = moverPose.current;
        const dx = translation.x - pose.position[0];
        const dz = translation.z - pose.position[2];
        const along = Math.abs(dx * pose.dirX + dz * pose.dirZ);
        const lateral = Math.abs(dx * pose.normalX + dz * pose.normalZ);
        if (along < mover.length / 2 + radius && lateral < mover.width / 2 + radius) {
          const result = hitObstacle("cono", 10);
          if (result === "dead") return;
          if (result === "hit") {
            current.lastMoverAt = now;
            const impactSpeed = Math.abs(current.speed);
            const awayX = translation.x - pose.position[0];
            const awayZ = translation.z - pose.position[2];
            const length = Math.hypot(awayX, awayZ);
            const nx = length > 0.0001 ? awayX / length : pose.normalX;
            const nz = length > 0.0001 ? awayZ / length : pose.normalZ;
            const velocity = safeReadLinvel(rigidBody, ZERO_VECTOR);
            const push = MathUtils.clamp(impactSpeed * 0.24, 1.4, 5.2);
            current.speed *= 0.62;
            current.suspension = Math.max(current.suspension, MathUtils.clamp(impactSpeed * 0.012, 0.05, 0.19));
            current.shake = Math.max(current.shake, MathUtils.clamp(impactSpeed / 42, 0.11, 0.28));
            safeSetLinvel(
              rigidBody,
              vec(forwardX * current.speed + nx * push, Math.max(velocity.y, 0.35), forwardZ * current.speed + nz * push),
              velocity,
              true,
            );
            publishImpact("heavy", translation.x, 0.85, translation.z, nx, nz, MathUtils.clamp(impactSpeed / 42, 0.45, 1));
          }
        }
      }
      for (const zone of activeFeatures.dangerZones) {
        if (!isDangerLive(zone, obstacleTime) || now - current.lastDangerAt < 900) continue;
        const dx = translation.x - zone.position[0];
        const dz = translation.z - zone.position[2];
        const along = Math.abs(dx * zone.dirX + dz * zone.dirZ);
        const lateral = Math.abs(dx * zone.normalX + dz * zone.normalZ);
        if (along < zone.length / 2 && lateral < zone.width / 2) {
          const result = hitObstacle("salto", 8);
          if (result === "dead") return;
          if (result === "hit") {
            current.lastDangerAt = now;
            current.speed *= 0.9;
            current.shake = Math.max(current.shake, 0.08);
          }
        }
      }
      for (const chicane of activeFeatures.chicanes) {
        if (now - current.lastChicaneAt < 800) continue;
        const offset = chicane.width / 2 - 1.2;
        for (const side of [-1, 1]) {
          const signX = chicane.position[0] + chicane.normalX * side * offset;
          const signZ = chicane.position[2] + chicane.normalZ * side * offset;
          const distance = Math.hypot(translation.x - signX, translation.z - signZ);
          if (distance >= 1.3 + radius) continue;
          const result = hitObstacle("muro", 10);
          if (result === "dead") return;
          if (result === "hit") {
            current.lastChicaneAt = now;
            const impactSpeed = Math.abs(current.speed);
            const awayX = translation.x - signX;
            const awayZ = translation.z - signZ;
            launchLightBody(
              getLightBody(`${chicane.key}:${side}`),
              awayX,
              awayZ,
              impactSpeed * 0.5 + 4.2,
              now / 80 + side,
            );
            current.speed *= 0.86;
            current.shake = Math.max(current.shake, 0.12);
            publishImpact("light", signX, 1.35, signZ, awayX, awayZ, MathUtils.clamp(impactSpeed / 46, 0.35, 1));
          }
          break;
        }
      }

      if (endless) {
        const timeSec = now / 1000;
        for (const drone of activeDrones.current) {
          const pose = getDronePoseInto(drone, timeSec, dronePose.current);
          const distance = Math.hypot(translation.x - pose.position[0], translation.z - pose.position[2]);
          if (distance < drone.width / 2 + radius + 0.6 && now - current.lastDroneAt > 800) {
            const result = hitObstacle("dron", 12);
            if (result === "dead") return;
            if (result === "hit") {
              current.lastDroneAt = now;
              const impactSpeed = Math.abs(current.speed);
              const awayX = translation.x - pose.position[0];
              const awayZ = translation.z - pose.position[2];
              const velocity = safeReadLinvel(rigidBody, ZERO_VECTOR);
              current.speed *= 0.74;
              current.suspension = Math.max(current.suspension, MathUtils.clamp(impactSpeed * 0.009, 0.04, 0.16));
              current.shake = Math.max(current.shake, MathUtils.clamp(impactSpeed / 40, 0.13, 0.3));
              safeSetLinvel(
                rigidBody,
                vec(
                  forwardX * current.speed + awayX * 0.55,
                  velocity.y,
                  forwardZ * current.speed + awayZ * 0.55,
                ),
                velocity,
                true,
              );
              publishImpact("heavy", pose.position[0], 1.1, pose.position[2], awayX, awayZ, impactSpeed / 40);
            }
            break;
          }
          if (distance < 3.8) awardNearMiss(nearMissMinSpeed);
        }
      }

      for (const pickup of activeFeatures.pickups) {
        if (current.collectedPickups.has(pickup.key)) continue;
        const distance = Math.hypot(translation.x - pickup.position[0], translation.z - pickup.position[2]);
        if (distance > 2.4) continue;
        current.collectedPickups.add(pickup.key);
        store.collectPickup(pickup.key, pickup.kind);
      }

      const activeLimit =
        (boostActive ? boostedMax : normalMax) * (current.onGravel ? 0.68 : 1);
      const velocity = safeReadLinvel(
        rigidBody,
        vec(forwardX * current.speed, 0, forwardZ * current.speed),
      );
      const horizontalSpeed = Math.hypot(velocity.x, velocity.z);
      if (horizontalSpeed > activeLimit) {
        const scale = activeLimit / horizontalSpeed;
        safeSetLinvel(
          rigidBody,
          vec(velocity.x * scale, MathUtils.clamp(velocity.y, -18, 7.5), velocity.z * scale),
          velocity,
          true,
        );
      }
      const finalVelocity = safeReadLinvel(rigidBody, velocity);
      current.speed = MathUtils.clamp(
        finalVelocity.x * forwardX + finalVelocity.z * forwardZ,
        -activeLimit,
        activeLimit,
      );

      if (endless) current.distanceM = Math.max(current.distanceM, -translation.z);

      raceState.x = translation.x;
      raceState.y = translation.y;
      raceState.z = translation.z;
      raceState.yaw = current.heading;
      raceState.speed = current.speed;
      raceState.nitro = boostActive;
      raceState.boosting = boostActive;
      raceState.braking = Boolean(brake || impacted);
      raceState.boostPad = current.boostPad;
      raceState.drift = current.drift;
      raceState.airborne = current.airborne;
      raceState.active = true;

      const speedKmh = Math.round(Math.abs(current.speed) * 3.6);
      const rpm = Math.round(
        MathUtils.clamp(Math.abs(current.speed) / normalMax, 0, 1) * 9000 + (throttle ? 800 : 0),
      );
      const gear = MathUtils.clamp(Math.floor(Math.abs(current.speed) / 14) + 1, 1, 6);
      const nitro = Math.round(current.nitro);
      const timeMs = mode === "race" ? Math.round(elapsed) : 0;
      const speedLimitKmh = Math.round(activeLimit * 3.6);
      const healthNow = useGameStore.getState().health;
      const shieldNow = useGameStore.getState().shield;
      current.maxSpeedKmh = Math.max(current.maxSpeedKmh, speedKmh);

      liveTelemetry.timeMs = timeMs;
      liveTelemetry.distanceM = current.distanceM;
      liveTelemetry.speedKmh = speedKmh;
      liveTelemetry.rpm = rpm;
      liveTelemetry.gear = gear;
      liveTelemetry.nitro = nitro;
      liveTelemetry.maxSpeedKmh = current.maxSpeedKmh;
      liveTelemetry.speedLimitKmh = speedLimitKmh;
      liveTelemetry.health = healthNow;
      liveTelemetry.ghostDeltaMs = current.ghostDeltaMs;
      liveTelemetry.airborne = current.airborne;
      liveTelemetry.steer = current.steer;
      liveTelemetry.lean = current.lean;
      liveTelemetry.pitch = current.pitch;
      liveTelemetry.suspension = current.suspension;
      liveTelemetry.wheelSpin = (liveTelemetry.wheelSpin + current.speed * frameDelta * 1.6) % (Math.PI * 2);

      if (elapsed - current.lastHudAt >= 180) {
        current.lastHudAt = elapsed;
        setTelemetry({
          speedKmh,
          rpm,
          gear,
          nitro,
          timeMs,
          drift: current.drift,
          lean: current.lean,
          boosting: boostActive,
          maxSpeedKmh: current.maxSpeedKmh,
          braking: raceState.braking,
          onGravel: current.onGravel,
          airborne: current.airborne,
          boostPad: current.boostPad,
          perfectStart: now < current.perfectStartUntil,
          sectorTimes: [...current.sectorTimes],
          ghostDeltaMs: current.ghostDeltaMs,
          distanceM: Math.round(current.distanceM),
          health: healthNow,
          shield: shieldNow,
          speedLimitKmh,
          x: translation.x,
          y: translation.y,
          z: translation.z,
          yaw: current.heading,
        });
        const nextBraking = Boolean(brake || impacted);
        setBraking((previous) => (previous === nextBraking ? previous : nextBraking));
        setBoostVisual((previous) => (previous === boostActive ? previous : boostActive));
      }
      if (mode === "race" && !endless) {
        if (elapsed - current.lastFrameAt >= 50) {
          current.lastFrameAt = elapsed;
          current.frames.push({
            t: Math.round(elapsed),
            x: Number(translation.x.toFixed(3)),
            y: Number(translation.y.toFixed(3)),
            z: Number(translation.z.toFixed(3)),
            rx: 0,
            ry: Number(current.heading.toFixed(4)),
            rz: Number(current.lean.toFixed(4)),
          });
        }

        const checkpointDistance = Math.max(18, trackWidth * 1.2);
        if (current.nextCheckpoint < 3) {
          const target = checkpointTargets[current.nextCheckpoint];
          if (Math.hypot(translation.x - target.x, translation.z - target.z) < checkpointDistance) {
            current.sectorTimes.push(Math.round(elapsed - current.lastSectorAt));
            current.lastSectorAt = elapsed;
            let ghostTime: number | null = null;
            for (const frame of store.ghostFrames) {
              if (Math.hypot(frame.x - target.x, frame.z - target.z) < checkpointDistance) {
                ghostTime = frame.t;
                break;
              }
            }
            current.ghostDeltaMs = ghostTime === null ? null : Math.round(elapsed - ghostTime);
            if (!current.damagedSinceCheckpoint) {
              store.heal(10);
              store.pushReward("Checkpoint limpio +10 vida", "green");
            }
            current.damagedSinceCheckpoint = false;
            current.nextCheckpoint += 1;
            store.setNextCheckpoint(current.nextCheckpoint);
          }
        } else if (elapsed > 2500) {
          const finishPoint = finishTarget;
          if (Math.hypot(translation.x - finishPoint.x, translation.z - finishPoint.z) < checkpointDistance) {
            current.sectorTimes.push(Math.round(elapsed - current.lastSectorAt));
            current.active = false;
            raceState.active = false;
            setTelemetry({
              timeMs: Math.round(elapsed),
              maxSpeedKmh: current.maxSpeedKmh,
          sectorTimes: current.sectorTimes,
              ghostDeltaMs: current.ghostDeltaMs,
            });
            store.triggerSlowMo();
            store.pushReward("Meta cruzada", "cyan");
            onLap(Math.round(elapsed), current.frames);
          }
        }
      }
    } else {
      if (slowMo) {
        const velocity = safeReadLinvel(rigidBody, ZERO_VECTOR);
        safeSetLinvel(
          rigidBody,
          vec(velocity.x * 0.92, velocity.y, velocity.z * 0.92),
          velocity,
          true,
        );
      }
      current.speed = MathUtils.damp(current.speed, 0, 8, delta);
      raceState.speed = current.speed;
      raceState.nitro = false;
      raceState.boosting = false;
      raceState.drift = false;
      raceState.airborne = false;
      raceState.active = false;
      liveTelemetry.airborne = false;
      liveTelemetry.steer = MathUtils.damp(liveTelemetry.steer, 0, 10, frameDelta);
      liveTelemetry.suspension = MathUtils.damp(liveTelemetry.suspension, 0, 10, frameDelta);
    }

    const fallbackX = finiteNumber(start.position[0], 0);
    const fallbackY = finiteNumber(start.position[1], VEHICLE_RIDE_HEIGHT);
    const fallbackZ = finiteNumber(start.position[2], 0);
    const fallbackYaw = finiteNumber(start.yaw, 0);
    const visualOffset = getVehicleVisualOffsetY(store.vehicle);
    const safeSuspension = finiteNumber(current.suspension, 0);
    const safePitch = finiteNumber(current.pitch, 0);
    const safeLean = finiteNumber(current.lean, 0);
    const safeHeading = finiteNumber(current.heading, fallbackYaw);
    ensureFiniteVector(physicsPosition.current, fallbackX, fallbackY, fallbackZ);
    ensureFiniteQuaternion(physicsQuaternion.current, safeHeading);
    targetPosition.current.copy(physicsPosition.current);
    targetPosition.current.y += visualOffset - safeSuspension;
    ensureFiniteVector(targetPosition.current, fallbackX, fallbackY + visualOffset, fallbackZ);
    targetQuaternion.current.copy(physicsQuaternion.current);
    tiltEuler.current.set(safePitch, 0, safeLean);
    tiltQuaternion.current.setFromEuler(tiltEuler.current);
    ensureFiniteQuaternion(targetQuaternion.current.multiply(tiltQuaternion.current), safeHeading);
    if (visual.current) {
      ensureFiniteVector(visual.current.position, targetPosition.current.x, targetPosition.current.y, targetPosition.current.z);
      ensureFiniteQuaternion(visual.current.quaternion, safeHeading);
      visual.current.position.lerp(targetPosition.current, 1 - Math.exp(-24 * frameDelta));
      visual.current.quaternion.slerp(targetQuaternion.current, 1 - Math.exp(-20 * frameDelta));
    }
    const yawDelta = Math.atan2(
      Math.sin(safeHeading - smoothedYaw.current),
      Math.cos(safeHeading - smoothedYaw.current),
    );
    if (Number.isFinite(yawDelta)) smoothedYaw.current += yawDelta * (1 - Math.exp(-18 * frameDelta));
    if (!Number.isFinite(smoothedYaw.current)) smoothedYaw.current = fallbackYaw;

    if (mode !== "garage" && mode !== "title") {
      const anchorX = finiteNumber(visual.current ? visual.current.position.x : physicsPosition.current.x, fallbackX);
      const anchorY = finiteNumber(
        visual.current ? visual.current.position.y - visualOffset : physicsPosition.current.y,
        fallbackY,
      );
      const anchorZ = finiteNumber(visual.current ? visual.current.position.z : physicsPosition.current.z, fallbackZ);
      const yaw = finiteNumber(smoothedYaw.current, fallbackYaw);
      const weights = cameraWeights.current;
      weights.third = MathUtils.damp(
        finiteNumber(weights.third, 0),
        cameraMode === "third" ? 1 : 0,
        9,
        frameDelta,
      );
      weights.first = MathUtils.damp(
        finiteNumber(weights.first, 0),
        cameraMode === "first" ? 1 : 0,
        9,
        frameDelta,
      );
      weights.aerial = MathUtils.damp(
        finiteNumber(weights.aerial, 0),
        cameraMode === "aerial" ? 1 : 0,
        9,
        frameDelta,
      );
      const weightSum = finiteNumber(weights.third + weights.first + weights.aerial, 0);
      if (Number.isFinite(weightSum) && weightSum > 0.001) {
        weights.third /= weightSum;
        weights.first /= weightSum;
        weights.aerial /= weightSum;
      } else {
        setCameraWeights(weights, cameraMode);
      }
      const pose = cameraPose.current;
      getCameraPoseInto("third", anchorX, anchorY, anchorZ, yaw, pose);
      const thirdX = pose.position[0];
      const thirdY = pose.position[1];
      const thirdZ = pose.position[2];
      const thirdLookX = pose.look[0];
      const thirdLookY = pose.look[1];
      const thirdLookZ = pose.look[2];
      cameraTarget.current.set(thirdX * weights.third, thirdY * weights.third, thirdZ * weights.third);
      getCameraPoseInto("first", anchorX, anchorY, anchorZ, yaw, pose);
      cameraTarget.current.x += pose.position[0] * weights.first;
      cameraTarget.current.y += pose.position[1] * weights.first;
      cameraTarget.current.z += pose.position[2] * weights.first;
      getCameraPoseInto("aerial", anchorX, anchorY, anchorZ, yaw, pose);
      cameraTarget.current.x += pose.position[0] * weights.aerial;
      cameraTarget.current.y += pose.position[1] * weights.aerial;
      cameraTarget.current.z += pose.position[2] * weights.aerial;
      ensureFiniteVector(cameraTarget.current, thirdX, thirdY, thirdZ);
      ensureFiniteVector(cameraBase.current, cameraTarget.current.x, cameraTarget.current.y, cameraTarget.current.z);
      cameraBase.current.lerp(cameraTarget.current, 1 - Math.exp(-9 * frameDelta));
      if (cameraMode === "third") cameraBase.current.y = Math.max(cameraBase.current.y, anchorY + 1.2);
      ensureFiniteVector(cameraBase.current, thirdX, thirdY, thirdZ);
      camera.position.copy(cameraBase.current);
      const speedShake = MathUtils.clamp(Math.abs(finiteNumber(current.speed, 0)) / Math.max(normalMax, 1), 0, 1) * 0.02;
      current.shake = MathUtils.damp(finiteNumber(current.shake, 0), 0, 5, frameDelta);
      const shake = Number.isFinite(current.shake) ? speedShake + current.shake : speedShake;
      if (shake > 0.001) {
        const phase = now / 1000;
        camera.position.x += Math.sin(phase * 37) * shake;
        camera.position.y += Math.sin(phase * 43 + 1.7) * shake * 0.6;
        camera.position.z += Math.sin(phase * 31 + 3.1) * shake;
      }
      ensureFiniteVector(camera.position, thirdX, thirdY, thirdZ);
      cameraLookTarget.current.set(
        thirdLookX * weights.third,
        thirdLookY * weights.third - safeSuspension * 0.5 * weights.third,
        thirdLookZ * weights.third,
      );
      getCameraPoseInto("first", anchorX, anchorY, anchorZ, yaw, pose);
      cameraLookTarget.current.x += pose.look[0] * weights.first;
      cameraLookTarget.current.y += pose.look[1] * weights.first;
      cameraLookTarget.current.z += pose.look[2] * weights.first;
      getCameraPoseInto("aerial", anchorX, anchorY, anchorZ, yaw, pose);
      cameraLookTarget.current.x += pose.look[0] * weights.aerial;
      cameraLookTarget.current.y += pose.look[1] * weights.aerial;
      cameraLookTarget.current.z += pose.look[2] * weights.aerial;
      ensureFiniteVector(cameraLookTarget.current, thirdLookX, thirdLookY, thirdLookZ);
      ensureFiniteVector(cameraLook.current, cameraLookTarget.current.x, cameraLookTarget.current.y, cameraLookTarget.current.z);
      cameraLook.current.lerp(cameraLookTarget.current, 1 - Math.exp(-10 * frameDelta));
      ensureFiniteVector(cameraLook.current, cameraLookTarget.current.x, cameraLookTarget.current.y, cameraLookTarget.current.z);
      cameraHelper.position.copy(camera.position);
      cameraHelper.lookAt(cameraLook.current);
      ensureFiniteQuaternion(cameraHelper.quaternion, yaw);
      camera.quaternion.slerp(cameraHelper.quaternion, 1 - Math.exp(-12 * frameDelta));
      ensureFiniteQuaternion(camera.quaternion, yaw);
      const perspective = camera as typeof camera & { fov?: number };
      if (typeof perspective.fov === "number") {
        const safeSpeed = Math.abs(finiteNumber(current.speed, 0));
        const baseFov = cameraMode === "aerial" ? 58 : cameraMode === "first" ? 70 : 62;
        const targetFov = finiteNumber(raceState.nitro ? baseFov + 16 : baseFov, baseFov) + Math.min(safeSpeed / 12, 4);
        perspective.fov = MathUtils.damp(finiteNumber(perspective.fov, baseFov), targetFov, 6, frameDelta);
        if (!Number.isFinite(perspective.fov)) perspective.fov = baseFov;
        perspective.updateProjectionMatrix();
      }
    }
  });

  return (
    <>
      <RigidBody
        ref={body}
        type="dynamic"
        colliders={false}
        enabledRotations={[false, false, false]}
        linearDamping={0.08}
        position={start.position}
        rotation={[0, start.yaw, 0]}
        ccd
      >
        <CuboidCollider
          args={[vehicle === "moto" ? 0.4 : 1.05, 0.65, vehicle === "moto" ? 1.05 : 2.05]}
          friction={0.1}
          restitution={0.2}
        />
      </RigidBody>
      <group
        ref={visual}
        position={[
          start.position[0],
          start.position[1] + getVehicleVisualOffsetY(vehicle),
          start.position[2],
        ]}
        rotation={[0, start.yaw, 0]}
      >
        <VehicleModel
          vehicle={vehicle}
          color={color}
          finish={finish}
          dlcUrl={dlcVehicleUrl}
          braking={braking}
          boosting={boostVisual}
          animated
        />
        <HealingBurst />
      </group>
    </>
  );
}
