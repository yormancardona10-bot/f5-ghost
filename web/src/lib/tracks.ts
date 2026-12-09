import { CatmullRomCurve3, MathUtils, Vector3 } from "three";

export type TrackId = string;

export const VEHICLE_RIDE_HEIGHT = 0.57;
export const VEHICLE_VISUAL_OFFSET_Y = -0.55;
export const MOTO_VISUAL_OFFSET_Y = -0.41;

export function getVehicleVisualOffsetY(vehicle: "moto" | "carro"): number {
  return vehicle === "moto" ? MOTO_VISUAL_OFFSET_Y : VEHICLE_VISUAL_OFFSET_Y;
}
export const GRID_SLOTS = 4;
export const GRID_FIRST_ROW_OFFSET = 9;
export const GRID_ROW_SPACING = 8;
export const GRID_LATERAL_SPACING = 3.8;

export type TrackDefinition = {
  id: TrackId;
  name: string;
  subtitle: string;
  width: number;
  points: [number, number, number][];
  roadColor: string;
  edgeColor: string;
  accentColor: string;
  fogColor: string;
  endless?: boolean;
};

export type BarrierSegment = {
  key: string;
  position: [number, number, number];
  yaw: number;
  dirX: number;
  dirZ: number;
  normalX: number;
  normalZ: number;
  length: number;
  halfThickness: number;
  side: "left" | "right";
};

export type TrackFeature = {
  key: string;
  position: [number, number, number];
  yaw: number;
  dirX: number;
  dirZ: number;
  normalX: number;
  normalZ: number;
  distance?: number;
  lateral?: number;
};

export type BoostPadFeature = TrackFeature & { width: number; length: number };
export type RampFeature = TrackFeature & { width: number; length: number; angle: number };
export type ConeFeature = TrackFeature;
export type PickupKind = "repair" | "shield";
export type PickupFeature = TrackFeature & { kind: PickupKind };
export type LaserFeature = TrackFeature & {
  width: number;
  period: number;
  phase: number;
  activeFor: number;
  etaSync?: { loopLengthM?: number };
};
export type MoverFeature = TrackFeature & {
  width: number;
  length: number;
  travel: number;
  speed: number;
  phase: number;
  height?: number;
};
export type DangerFeature = TrackFeature & { width: number; length: number; period: number; phase: number };
export type ChicaneFeature = TrackFeature & { width: number };

export type TrackFeatures = {
  boostPads: BoostPadFeature[];
  ramps: RampFeature[];
  cones: ConeFeature[];
  pickups: PickupFeature[];
  lasers: LaserFeature[];
  movers: MoverFeature[];
  dangerZones: DangerFeature[];
  chicanes: ChicaneFeature[];
};

export type GridPose = {
  position: [number, number, number];
  yaw: number;
  dirX: number;
  dirZ: number;
  normalX: number;
  normalZ: number;
};

export const TRACKS: Record<string, TrackDefinition> = {
  cyber: {
    id: "cyber",
    name: "Cyber-Nocturno",
    subtitle: "Recta larga, curvas rápidas y chicanas de neón",
    width: 18,
    points: [
      [0, 0, 0],
      [0, 0, -140],
      [0, 0, -300],
      [35, 0, -380],
      [120, 0, -430],
      [230, 0, -420],
      [300, 0, -350],
      [320, 0, -250],
      [290, 0, -160],
      [230, 0, -100],
      [250, 0, -30],
      [320, 0, 30],
      [320, 0, 130],
      [260, 0, 200],
      [170, 0, 225],
      [80, 0, 200],
      [20, 0, 150],
      [-40, 0, 100],
      [-100, 0, 40],
      [-110, 0, -40],
      [-70, 0, -100],
    ],
    roadColor: "#152039",
    edgeColor: "#22d3ee",
    accentColor: "#e879f9",
    fogColor: "#050914",
    endless: true,
  },
  tecnico: {
    id: "tecnico",
    name: "Circuito Técnico",
    subtitle: "Recta extendida, chicanas fluidas y pianos anchos",
    width: 20,
    points: [
      [0, 0, 0],
      [0, 0, -180],
      [0, 0, -360],
      [40, 0, -430],
      [130, 0, -470],
      [230, 0, -450],
      [290, 0, -390],
      [270, 0, -320],
      [200, 0, -280],
      [180, 0, -220],
      [240, 0, -180],
      [300, 0, -120],
      [280, 0, -40],
      [210, 0, 0],
      [150, 0, 40],
      [180, 0, 100],
      [260, 0, 140],
      [280, 0, 220],
      [220, 0, 290],
      [120, 0, 310],
      [20, 0, 280],
      [-60, 0, 220],
      [-100, 0, 140],
      [-90, 0, 60],
      [-40, 0, 20],
    ],
    roadColor: "#1e293b",
    edgeColor: "#f59e0b",
    accentColor: "#34d399",
    fogColor: "#0b1120",
  },
};

const curves = new Map<string, CatmullRomCurve3>();
const curveLengths = new Map<string, number>();

export function registerTrack(definition: TrackDefinition): void {
  TRACKS[definition.id] = definition;
  curves.delete(definition.id);
}

export function parseTrackDefinition(value: unknown, fallbackId?: string): TrackDefinition | null {
  if (!value || typeof value !== "object") return null;
  const body = value as Record<string, unknown>;
  const id = typeof body.id === "string" && body.id.trim() ? body.id.trim() : fallbackId;
  if (!id) return null;
  if (!Array.isArray(body.points) || body.points.length < 6) return null;
  const points: [number, number, number][] = [];
  for (const point of body.points) {
    if (
      !Array.isArray(point) ||
      point.length !== 3 ||
      !point.every((coordinate) => typeof coordinate === "number" && Number.isFinite(coordinate))
    ) {
      return null;
    }
    points.push([point[0], point[1], point[2]]);
  }
  const readText = (key: string, fallback: string): string =>
    typeof body[key] === "string" && body[key].trim() ? body[key].trim() : fallback;
  const width =
    typeof body.width === "number" && Number.isFinite(body.width) && body.width > 0 ? body.width : 18;
  return {
    id,
    name: readText("name", id),
    subtitle: readText("subtitle", "Circuito DLC cargado desde /dlcs"),
    width,
    points,
    roadColor: readText("roadColor", "#0b1220"),
    edgeColor: readText("edgeColor", "#22d3ee"),
    accentColor: readText("accentColor", "#e879f9"),
    fogColor: readText("fogColor", "#050914"),
  };
}

export function getTrackCurve(id: TrackId): CatmullRomCurve3 {
  const cached = curves.get(id);
  if (cached) return cached;
  const definition = TRACKS[id] ?? TRACKS.cyber;
  const curve = new CatmullRomCurve3(
    definition.points.map(([x, y, z]) => new Vector3(x, y, z)),
    true,
    "catmullrom",
    0.5,
  );
  curves.set(id, curve);
  return curve;
}

export function getTrackLength(id: TrackId): number {
  const cached = curveLengths.get(id);
  if (cached !== undefined) return cached;
  const length = getTrackCurve(id).getLength();
  curveLengths.set(id, length);
  return length;
}

export function getGridPose(id: TrackId, slot: number): GridPose {
  const curve = getTrackCurve(id);
  const length = getTrackLength(id);
  const index = MathUtils.euclideanModulo(slot, GRID_SLOTS);
  const back = GRID_FIRST_ROW_OFFSET + Math.floor(index / 2) * GRID_ROW_SPACING;
  const lateral = (index % 2 === 0 ? -1 : 1) * (GRID_LATERAL_SPACING / 2);
  const t = MathUtils.euclideanModulo(-back / length, 1);
  const point = curve.getPointAt(t);
  const tangent = curve.getTangentAt(t).normalize();
  const normal = new Vector3(-tangent.z, 0, tangent.x).normalize();
  return {
    position: [
      point.x + normal.x * lateral,
      VEHICLE_RIDE_HEIGHT,
      point.z + normal.z * lateral,
    ],
    yaw: Math.atan2(-tangent.x, -tangent.z),
    dirX: tangent.x,
    dirZ: tangent.z,
    normalX: normal.x,
    normalZ: normal.z,
  };
}

export function getStartPose(id: TrackId): { position: [number, number, number]; yaw: number } {
  const pose = getGridPose(id, 0);
  return { position: pose.position, yaw: pose.yaw };
}

export function getFeaturePose(id: TrackId, t: number, lateral = 0): TrackFeature {
  const curve = getTrackCurve(id);
  const point = curve.getPointAt(t);
  const tangent = curve.getTangentAt(t).normalize();
  const normal = new Vector3(-tangent.z, 0, tangent.x).normalize();
  const distance = MathUtils.euclideanModulo(t, 1) * getTrackLength(id);
  return {
    key: `${id}-${t}-${lateral}`,
    position: [point.x + normal.x * lateral, 0, point.z + normal.z * lateral],
    yaw: Math.atan2(-tangent.x, -tangent.z),
    dirX: tangent.x,
    dirZ: tangent.z,
    normalX: normal.x,
    normalZ: normal.z,
    distance,
    lateral,
  };
}

export function cyclePhase(period: number, phase: number, timeSec: number): number {
  return ((timeSec + phase) % period + period) % period;
}

export type LaserState = "off" | "clear" | "warning" | "active";

export const LASER_ACTIVE_S = 1.5;
export const LASER_OFF_S = 3.1;
export const LASER_WARNING_S = 0.7;
export const LASER_ETA_ARM_M = 120;
export const LASER_ETA_PASS_M = 12;
export const LASER_ETA_GREEN_GRACE_S = 2;
export const LASER_ETA_CLEAR_S = 1.2;
export const LASER_ETA_WARNING_S = 1.2;
export const LASER_ETA_ACTIVE_S = 1.5;
export const RAMP_BARRIER_AFTER_END_M = 10;
export const RAMP_BARRIER_HEIGHT_M = 1.05;
export const RAMP_BARRIER_LENGTH_M = 2.4;

type LaserSync = { anchoredAt: number; etaAtArm: number; lastGap: number };
const laserSync = new Map<string, LaserSync>();

export function clearLaserSync(): void {
  laserSync.clear();
}

function laserGapAhead(laser: LaserFeature, playerDistance: number): number {
  const laserDistance = laser.distance ?? 0;
  const loop = laser.etaSync?.loopLengthM ?? 0;
  if (loop <= 0) return laserDistance - playerDistance;
  return MathUtils.euclideanModulo(laserDistance - playerDistance, loop);
}

function getEtaLaserState(
  laser: LaserFeature,
  timeSec: number,
  playerDistance: number,
  playerSpeed: number,
): LaserState {
  const gap = laserGapAhead(laser, playerDistance);
  const loop = laser.etaSync?.loopLengthM ?? 0;
  if (gap > LASER_ETA_ARM_M || gap < -LASER_ETA_PASS_M) {
    laserSync.delete(laser.key);
    return "off";
  }
  const previous = laserSync.get(laser.key);
  if (previous && Math.abs(gap - previous.lastGap) > Math.max(60, loop * 0.5)) {
    laserSync.delete(laser.key);
  }
  const sync = laserSync.get(laser.key);
  if (!sync) {
    const speed = Math.max(8, Math.abs(playerSpeed));
    laserSync.set(laser.key, {
      anchoredAt: timeSec,
      etaAtArm: Math.min(10, gap / speed),
      lastGap: gap,
    });
    return "clear";
  }
  sync.lastGap = gap;
  const elapsed = timeSec - sync.anchoredAt;
  const firstWarningAt = Math.max(0.4, sync.etaAtArm + LASER_ETA_GREEN_GRACE_S);
  if (elapsed < firstWarningAt) return "clear";
  const warningS = LASER_ETA_WARNING_S;
  const activeS = LASER_ETA_ACTIVE_S;
  const clearS = LASER_ETA_CLEAR_S;
  const phase = MathUtils.euclideanModulo(elapsed - firstWarningAt, warningS + activeS + clearS);
  if (phase < warningS) return "warning";
  if (phase < warningS + activeS) return "active";
  return "clear";
}

export function getLaserState(
  laser: LaserFeature,
  timeSec: number,
  playerDistance?: number,
  playerSpeed?: number,
): LaserState {
  if (laser.etaSync && playerDistance !== undefined && playerSpeed !== undefined) {
    return getEtaLaserState(laser, timeSec, playerDistance, playerSpeed);
  }
  const phase = cyclePhase(laser.period, laser.phase, timeSec);
  if (phase < laser.activeFor) return "active";
  const warningWindow = Math.min(LASER_WARNING_S, Math.max(0, laser.period - laser.activeFor));
  return phase >= laser.period - warningWindow ? "warning" : "off";
}

export function isLaserActive(
  laser: LaserFeature,
  timeSec: number,
  playerDistance?: number,
  playerSpeed?: number,
): boolean {
  return getLaserState(laser, timeSec, playerDistance, playerSpeed) === "active";
}

export function isLaserWarning(
  laser: LaserFeature,
  timeSec: number,
  playerDistance?: number,
  playerSpeed?: number,
): boolean {
  return getLaserState(laser, timeSec, playerDistance, playerSpeed) === "warning";
}

export function getMoverPoseInto(mover: MoverFeature, timeSec: number, out: TrackFeature): void {
  const lateral = Math.sin(timeSec * mover.speed + mover.phase) * mover.travel;
  out.key = mover.key;
  out.position[0] = mover.position[0] + mover.normalX * lateral;
  out.position[1] = mover.position[1];
  out.position[2] = mover.position[2] + mover.normalZ * lateral;
  out.yaw = mover.yaw;
  out.dirX = mover.dirX;
  out.dirZ = mover.dirZ;
  out.normalX = mover.normalX;
  out.normalZ = mover.normalZ;
  out.distance = mover.distance;
  out.lateral = mover.lateral;
}

export function getMoverPose(mover: MoverFeature, timeSec: number): TrackFeature {
  const out: TrackFeature = { ...mover, position: [...mover.position] };
  getMoverPoseInto(mover, timeSec, out);
  return out;
}

export function isDangerLive(zone: DangerFeature, timeSec: number): boolean {
  return cyclePhase(zone.period, zone.phase, timeSec) < zone.period * 0.55;
}

export const MIN_OBSTACLE_GAP_M = 44;
export const RAMP_LANDING_CLEARANCE_M = 62;
export const DIFFICULTY_WARMUP_END_M = 400;
export const DIFFICULTY_FULL_M = 1500;

export type ObstacleKind = "cone" | "laser" | "mover" | "danger" | "drone";

const OBSTACLE_UNLOCK_DIFFICULTY: Record<ObstacleKind, number> = {
  cone: 0,
  laser: 0.12,
  mover: 0.28,
  drone: 0.42,
  danger: 0.6,
};

export function obstacleDifficulty(distance: number): number {
  return MathUtils.clamp(
    (distance - DIFFICULTY_WARMUP_END_M) / (DIFFICULTY_FULL_M - DIFFICULTY_WARMUP_END_M),
    0,
    1,
  );
}

export function isObstacleUnlocked(kind: ObstacleKind, difficulty: number): boolean {
  return difficulty >= OBSTACLE_UNLOCK_DIFFICULTY[kind];
}

export function obstacleConeCount(difficulty: number, fullCount: number): number {
  return Math.round(MathUtils.lerp(2, fullCount, difficulty));
}

export function spaceOutByDistance<T>(
  items: T[],
  getDistance: (item: T) => number,
  ramps: RampFeature[],
  trackLength: number,
  place: (item: T, distance: number) => T,
  options: { minGap?: number; rampClearance?: number; clampToLength?: boolean } = {},
): T[] {
  const minGap = options.minGap ?? MIN_OBSTACLE_GAP_M;
  const rampClearance = options.rampClearance ?? RAMP_LANDING_CLEARANCE_M;
  const clampToLength = options.clampToLength !== false;
  const rampRanges = ramps.map((ramp) => {
    const center = ramp.distance ?? 0;
    return {
      start: center - ramp.length / 2 - 8,
      end: center + ramp.length / 2 + rampClearance,
    };
  });
  let previous = Number.NEGATIVE_INFINITY;
  return [...items]
    .sort((a, b) => getDistance(a) - getDistance(b))
    .map((item) => {
      const desired = getDistance(item);
      let distance = previous === Number.NEGATIVE_INFINITY ? desired : Math.max(desired, previous + minGap);
      for (const range of rampRanges) {
        if (distance >= range.start && distance <= range.end) {
          distance = range.end + minGap / 2;
        }
      }
      if (clampToLength && trackLength > 0) distance = Math.min(distance, trackLength - 8);
      previous = distance;
      return place(item, distance);
    });
}

const FEATURE_LAYOUTS: Record<
  string,
  {
    boostPads: [number, number][];
    ramps: [number, number][];
    cones: [number, number][];
    pickups: [number, number, PickupKind][];
    lasers: [number, number][];
    movers: [number, number][];
    dangerZones: [number, number][];
    chicanes: [number, number][];
  }
> = {
  cyber: {
    boostPads: [
      [0.14, 0],
      [0.55, 0],
      [0.82, 0],
    ],
    ramps: [
      [0.36, 0],
      [0.68, 0],
    ],
    cones: [
      [0.22, -2.4],
      [0.235, 0],
      [0.25, 2.4],
      [0.49, -3],
      [0.5, 3],
      [0.73, 2.4],
      [0.745, 0],
      [0.76, -2.4],
      [0.91, -2.8],
      [0.925, 2.8],
    ],
    pickups: [
      [0.08, 0, "repair"],
      [0.44, 2.6, "shield"],
      [0.62, -2.6, "repair"],
      [0.9, 0, "shield"],
    ],
    lasers: [
      [0.18, 0],
      [0.64, 0],
    ],
    movers: [
      [0.3, 0],
      [0.79, 0],
    ],
    dangerZones: [
      [0.41, 0],
      [0.87, 0],
    ],
    chicanes: [
      [0.26, 0],
      [0.72, 0],
    ],
  },
  tecnico: {
    boostPads: [
      [0.12, 0],
      [0.47, 0],
      [0.78, 0],
    ],
    ramps: [
      [0.31, 0],
      [0.71, 0],
    ],
    cones: [
      [0.2, 2.6],
      [0.215, 0],
      [0.23, -2.6],
      [0.45, -3.1],
      [0.46, 3.1],
      [0.57, -2.6],
      [0.585, 0],
      [0.6, 2.6],
      [0.8, 2.8],
      [0.815, -2.8],
    ],
    pickups: [
      [0.06, 0, "repair"],
      [0.4, -2.8, "shield"],
      [0.66, 2.8, "repair"],
      [0.88, 0, "shield"],
    ],
    lasers: [
      [0.27, 0],
      [0.76, 0],
    ],
    movers: [
      [0.16, 0],
      [0.63, 0],
    ],
    dangerZones: [
      [0.38, 0],
      [0.84, 0],
    ],
    chicanes: [
      [0.22, 0],
      [0.56, 0],
    ],
  },
};

export function getTrackFeatures(id: TrackId): TrackFeatures {
  const layout = FEATURE_LAYOUTS[id] ?? {
    boostPads: [[0.18, 0], [0.68, 0]] as [number, number][],
    ramps: [[0.45, 0]] as [number, number][],
    cones: [[0.32, -2], [0.33, 0], [0.34, 2], [0.78, 2], [0.79, -2]] as [number, number][],
    pickups: [[0.1, 0, "repair"], [0.58, 2.4, "shield"]] as [number, number, PickupKind][],
    lasers: [[0.25, 0], [0.72, 0]] as [number, number][],
    movers: [[0.4, 0]] as [number, number][],
    dangerZones: [[0.54, 0]] as [number, number][],
    chicanes: [[0.3, 0], [0.66, 0]] as [number, number][],
  };
  const trackLength = getTrackLength(id);
  const ramps: RampFeature[] = layout.ramps.map(([t, lateral], index) => ({
    ...getFeaturePose(id, t, lateral),
    key: `${id}-rampa-${index}`,
    width: 12,
    length: 18,
    angle: 8,
  }));
  type Hazard =
    | { kind: "cone"; feature: ConeFeature }
    | { kind: "laser"; feature: LaserFeature }
    | { kind: "mover"; feature: MoverFeature }
    | { kind: "danger"; feature: DangerFeature };
  const hazards: Hazard[] = [];
  layout.cones.forEach(([t, lateral], index) => {
    const difficulty = obstacleDifficulty(MathUtils.euclideanModulo(t, 1) * trackLength);
    if (index >= obstacleConeCount(difficulty, layout.cones.length)) return;
    hazards.push({
      kind: "cone",
      feature: { ...getFeaturePose(id, t, lateral), key: `${id}-cono-${index}` },
    });
  });
  layout.lasers.forEach(([t, lateral], index) => {
    const difficulty = obstacleDifficulty(MathUtils.euclideanModulo(t, 1) * trackLength);
    if (!isObstacleUnlocked("laser", difficulty)) return;
    hazards.push({
      kind: "laser",
      feature: {
        ...getFeaturePose(id, t, lateral),
        key: `${id}-laser-${index}`,
        width: TRACKS[id]?.width ?? 18,
        period: LASER_ACTIVE_S + LASER_OFF_S + index * 0.2,
        phase: index * 1.6,
        activeFor: LASER_ACTIVE_S,
        etaSync: { loopLengthM: trackLength },
      },
    });
  });
  layout.movers.forEach(([t, lateral], index) => {
    const difficulty = obstacleDifficulty(MathUtils.euclideanModulo(t, 1) * trackLength);
    if (!isObstacleUnlocked("mover", difficulty)) return;
    hazards.push({
      kind: "mover",
      feature: {
        ...getFeaturePose(id, t, lateral),
        key: `${id}-mover-${index}`,
        width: 5.2,
        length: 2.2,
        travel: 5.2,
        speed: 0.75 + index * 0.12,
        phase: index * 1.9,
      },
    });
  });
  layout.dangerZones.forEach(([t, lateral], index) => {
    const difficulty = obstacleDifficulty(MathUtils.euclideanModulo(t, 1) * trackLength);
    if (!isObstacleUnlocked("danger", difficulty)) return;
    hazards.push({
      kind: "danger",
      feature: {
        ...getFeaturePose(id, t, lateral),
        key: `${id}-peligro-${index}`,
        width: 9,
        length: 14,
        period: 2.6,
        phase: index * 1.3,
      },
    });
  });
  const spaced = spaceOutByDistance<Hazard>(
    hazards,
    (hazard) => hazard.feature.distance ?? 0,
    ramps,
    trackLength,
    (hazard, distance) => {
      const pose = getFeaturePose(id, distance / trackLength, hazard.feature.lateral ?? 0);
      const key = hazard.feature.key;
      if (hazard.kind === "cone") {
        return { kind: "cone" as const, feature: { ...hazard.feature, ...pose, key } };
      }
      if (hazard.kind === "laser") {
        return { kind: "laser" as const, feature: { ...hazard.feature, ...pose, key } };
      }
      if (hazard.kind === "mover") {
        return { kind: "mover" as const, feature: { ...hazard.feature, ...pose, key } };
      }
      return { kind: "danger" as const, feature: { ...hazard.feature, ...pose, key } };
    },
  );
  const cones: ConeFeature[] = [];
  const lasers: LaserFeature[] = [];
  const movers: MoverFeature[] = [];
  const dangerZones: DangerFeature[] = [];
  for (const hazard of spaced) {
    if (hazard.kind === "cone") cones.push(hazard.feature);
    else if (hazard.kind === "laser") lasers.push(hazard.feature);
    else if (hazard.kind === "mover") movers.push(hazard.feature);
    else dangerZones.push(hazard.feature);
  }
  const rampBarriers: MoverFeature[] = ramps.map((ramp) => {
    const distance = (ramp.distance ?? 0) + ramp.length / 2 + RAMP_BARRIER_AFTER_END_M;
    return {
      ...getFeaturePose(id, MathUtils.euclideanModulo(distance / trackLength, 1)),
      key: `${ramp.key}-barrera`,
      width: TRACKS[id]?.width ?? 18,
      length: RAMP_BARRIER_LENGTH_M,
      travel: 0,
      speed: 0,
      phase: 0,
      height: RAMP_BARRIER_HEIGHT_M,
    };
  });
  return {
    boostPads: layout.boostPads.map(([t, lateral], index) => ({
      ...getFeaturePose(id, t, lateral),
      key: `${id}-boost-${index}`,
      width: 7,
      length: 16,
    })),
    ramps,
    cones,
    pickups: layout.pickups.map(([t, lateral, kind], index) => ({
      ...getFeaturePose(id, t, lateral),
      key: `${id}-pickup-${index}`,
      kind,
    })),
    lasers,
    movers: [...movers, ...rampBarriers],
    dangerZones,
    chicanes: layout.chicanes.map(([t, lateral], index) => ({
      ...getFeaturePose(id, t, lateral),
      key: `${id}-chicana-${index}`,
      width: TRACKS[id]?.width ?? 18,
    })),
  };
}

export const CHECKPOINT_TIMES = [0.25, 0.5, 0.75, 0] as const;

export function getPoseAt(id: TrackId, t: number): { position: [number, number, number]; yaw: number } {
  const curve = getTrackCurve(id);
  const point = curve.getPointAt(t);
  const tangent = curve.getTangentAt(t).normalize();
  return {
    position: [point.x, VEHICLE_RIDE_HEIGHT, point.z],
    yaw: Math.atan2(-tangent.x, -tangent.z),
  };
}

export function getCheckpointPose(id: TrackId, checkpointIndex: number): { position: [number, number, number]; yaw: number } {
  if (checkpointIndex < 0) return getPoseAt(id, 0);
  return getPoseAt(id, CHECKPOINT_TIMES[Math.min(checkpointIndex, CHECKPOINT_TIMES.length - 1)]);
}

export function getCheckpointTarget(id: TrackId, checkpointIndex: number): { x: number; z: number } {
  const pose = getCheckpointPose(id, checkpointIndex);
  return { x: pose.position[0], z: pose.position[2] };
}

export function isEndlessTrack(id: TrackId): boolean {
  return Boolean(TRACKS[id]?.endless);
}

export function getRouteTarget(id: TrackId, nextCheckpoint: number): { x: number; z: number } {
  if (nextCheckpoint < 3) return getCheckpointTarget(id, nextCheckpoint);
  const point = getTrackCurve(id).getPointAt(0);
  return { x: point.x, z: point.z };
}

export function getCheckpoints(id: TrackId): Vector3[] {
  const curve = getTrackCurve(id);
  return CHECKPOINT_TIMES.map((t) => curve.getPointAt(t));
}

export function getBarrierSegments(id: TrackId, count = 192): BarrierSegment[] {
  const curve = getTrackCurve(id);
  const width = TRACKS[id]?.width ?? TRACKS.cyber.width;
  const offset = width / 2 + 3.6;
  const halfThickness = 0.7;
  const segments: BarrierSegment[] = [];
  for (let index = 0; index < count; index += 1) {
    const t0 = index / count;
    const t1 = (index + 1) / count;
    const a = curve.getPointAt(t0);
    const b = curve.getPointAt(t1);
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.hypot(dx, dz) || 0.001;
    const dirX = dx / length;
    const dirZ = dz / length;
    const leftX = -dirZ;
    const leftZ = dirX;
    const yaw = Math.atan2(-dirX, -dirZ);
    const centerX = (a.x + b.x) / 2;
    const centerZ = (a.z + b.z) / 2;
    for (const side of ["left", "right"] as const) {
      const sign = side === "left" ? 1 : -1;
      const normalX = leftX * sign;
      const normalZ = leftZ * sign;
      segments.push({
        key: `${id}-${index}-${side}`,
        position: [centerX + normalX * offset, 0.55, centerZ + normalZ * offset],
        yaw,
        dirX,
        dirZ,
        normalX,
        normalZ,
        length: length * 1.02,
        halfThickness,
        side,
      });
    }
  }
  return segments;
}

export function formatTime(ms: number): string {
  const safe = Math.max(0, Math.floor(ms));
  const minutes = Math.floor(safe / 60_000);
  const seconds = Math.floor((safe % 60_000) / 1_000);
  const millis = safe % 1_000;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}
