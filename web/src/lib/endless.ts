import {
  LASER_ACTIVE_S,
  LASER_OFF_S,
  RAMP_BARRIER_AFTER_END_M,
  RAMP_BARRIER_HEIGHT_M,
  RAMP_BARRIER_LENGTH_M,
  isObstacleUnlocked,
  obstacleDifficulty,
  spaceOutByDistance,
  type ChicaneFeature,
  type DangerFeature,
  type LaserFeature,
  type MoverFeature,
  type PickupFeature,
  type RampFeature,
  type TrackFeature,
  type TrackFeatures,
} from "./tracks";

export const ENDLESS_CHUNK_LENGTH = 240;
export const ENDLESS_ROAD_WIDTH = 18;
export const ENDLESS_WALL_OFFSET = ENDLESS_ROAD_WIDTH / 2 + 3.6;
export const ENDLESS_OBSTACLE_GAP_M = 30;
export const ENDLESS_WARMUP_GAP_M = 72;
export const ENDLESS_RAMP_CLEARANCE_M = 44;

export type DroneFeature = TrackFeature & {
  distance: number;
  lane: number;
  lateralSpeed: number;
  phase: number;
  width: number;
};

export type EndlessFeatures = TrackFeatures & { drones: DroneFeature[] };

export function endlessCenterX(distance: number): number {
  return (
    Math.sin(distance / 260) * 55 +
    Math.sin(distance / 97) * 14 +
    Math.sin(distance / 41) * 4
  );
}

function endlessSlope(distance: number): number {
  return (
    (55 / 260) * Math.cos(distance / 260) +
    (14 / 97) * Math.cos(distance / 97) +
    (4 / 41) * Math.cos(distance / 41)
  );
}

export function endlessPose(distance: number, lateral = 0): TrackFeature {
  const slope = endlessSlope(distance);
  const magnitude = Math.hypot(slope, 1);
  const dirX = slope / magnitude;
  const dirZ = -1 / magnitude;
  const normalX = -dirZ;
  const normalZ = dirX;
  const x = endlessCenterX(distance) + normalX * lateral;
  const z = -distance + normalZ * lateral;
  return {
    key: `endless-${distance.toFixed(2)}-${lateral}`,
    position: [x, 0, z],
    yaw: Math.atan2(-dirX, -dirZ),
    dirX,
    dirZ,
    normalX,
    normalZ,
    distance,
    lateral,
  };
}

export function endlessPoseInto(distance: number, lateral: number, out: TrackFeature): TrackFeature {
  const slope = endlessSlope(distance);
  const magnitude = Math.hypot(slope, 1);
  const dirX = slope / magnitude;
  const dirZ = -1 / magnitude;
  const normalX = -dirZ;
  const normalZ = dirX;
  out.position[0] = endlessCenterX(distance) + normalX * lateral;
  out.position[1] = 0;
  out.position[2] = -distance + normalZ * lateral;
  out.yaw = Math.atan2(-dirX, -dirZ);
  out.dirX = dirX;
  out.dirZ = dirZ;
  out.normalX = normalX;
  out.normalZ = normalZ;
  out.distance = distance;
  out.lateral = lateral;
  return out;
}

export function getEndlessChunks(distance: number): number[] {
  const base = Math.floor(distance / ENDLESS_CHUNK_LENGTH) - 1;
  return [base, base + 1, base + 2, base + 3];
}

export function getEndlessGuide(distance: number): { x: number; z: number } {
  const pose = endlessPose(distance + 72);
  return { x: pose.position[0], z: pose.position[2] };
}

export function getDronePose(drone: DroneFeature, timeSec: number): TrackFeature {
  const lateral = drone.lane + Math.sin(timeSec * drone.lateralSpeed + drone.phase) * 3.2;
  const pose = endlessPose(drone.distance, lateral);
  return { ...pose, key: drone.key };
}

export function getDronePoseInto(drone: DroneFeature, timeSec: number, out: TrackFeature): TrackFeature {
  const lateral = drone.lane + Math.sin(timeSec * drone.lateralSpeed + drone.phase) * 3.2;
  return endlessPoseInto(drone.distance, lateral, out);
}

export function getEndlessFeatures(index: number): EndlessFeatures {
  const start = index * ENDLESS_CHUNK_LENGTH;
  const length = ENDLESS_CHUNK_LENGTH;
  const difficulty = obstacleDifficulty(start + length * 0.5);
  const coneLanes = difficulty < 0.35 ? [-3, 3] : difficulty < 0.7 ? [-3, 1, 3] : [-3, -1, 1, 3];
  const hasRamp = index % 3 === 0;
  const ramps: RampFeature[] = hasRamp
    ? [
        {
          ...endlessPose(start + length * 0.66),
          key: `endless-rampa-${index}`,
          width: 12,
          length: 18,
          angle: 8,
        },
      ]
    : [];
  const boostPads =
    index % 2 === 0
      ? [{ ...endlessPose(start + length * 0.48), key: `endless-boost-${index}`, width: 7, length: 16 }]
      : [];
  type Hazard = {
    kind: "laser" | "cone" | "mover" | "danger" | "drone";
    key: string;
    desired: number;
    distance: number;
    laterals: number[];
    lateralSpeed?: number;
    phase?: number;
  };
  const droneA: Hazard[] =
    index % 2 === 0 && isObstacleUnlocked("drone", difficulty)
      ? [
          {
            kind: "drone",
            key: `endless-dron-${index}-a`,
            desired: start + length * 0.3,
            distance: start + length * 0.3,
            laterals: [-3.4],
            lateralSpeed: 1.15,
            phase: 0,
          },
        ]
      : [];
  const droneB: Hazard[] = [];
  if (isObstacleUnlocked("drone", difficulty)) {
    if (hasRamp) {
      droneB.push({
        kind: "drone",
        key: `endless-dron-${index}-b`,
        desired: start + length * 0.9,
        distance: start + length * 0.9,
        laterals: [3.4],
        lateralSpeed: 0.95,
        phase: 1.7,
      });
    } else {
      droneB.push({
        kind: "drone",
        key: `endless-dron-${index}-c`,
        desired: start + length * 0.7,
        distance: start + length * 0.7,
        laterals: index % 2 === 0 ? [3.4] : [0],
        lateralSpeed: index % 2 === 0 ? 0.95 : 1.35,
        phase: index % 2 === 0 ? 1.7 : 0.8,
      });
    }
  }
  const hazards: Hazard[] = [];
  if (isObstacleUnlocked("laser", difficulty)) {
    hazards.push({
      kind: "laser",
      key: `endless-laser-${index}`,
      desired: start + length * 0.18,
      distance: start + length * 0.18,
      laterals: [0],
    });
  }
  hazards.push(...droneA);
  hazards.push({
    kind: "cone",
    key: `endless-cono-${index}`,
    desired: start + length * 0.42,
    distance: start + length * 0.42,
    laterals: coneLanes,
  });
  if (isObstacleUnlocked("mover", difficulty)) {
    hazards.push({
      kind: "mover",
      key: `endless-mover-${index}`,
      desired: start + length * 0.55,
      distance: start + length * 0.55,
      laterals: [0],
    });
  }
  hazards.push(...droneB);
  if (!hasRamp) {
    if (isObstacleUnlocked("danger", difficulty)) {
      hazards.push({
        kind: "danger",
        key: `endless-peligro-${index}`,
        desired: start + length * 0.82,
        distance: start + length * 0.82,
        laterals: [0],
      });
    }
    if (difficulty >= 0.8) {
      hazards.push({
        kind: "cone",
        key: `endless-cono-extra-${index}`,
        desired: start + length * 0.92,
        distance: start + length * 0.92,
        laterals: [-2.4, 2.4],
      });
    }
  }
  const spaced = spaceOutByDistance<Hazard>(
    hazards,
    (hazard) => hazard.desired,
    ramps,
    length,
    (hazard, distance) => ({ ...hazard, distance }),
    {
      minGap: ENDLESS_OBSTACLE_GAP_M + (ENDLESS_WARMUP_GAP_M - ENDLESS_OBSTACLE_GAP_M) * (1 - difficulty),
      rampClearance: ENDLESS_RAMP_CLEARANCE_M,
      clampToLength: false,
    },
  );
  const cones: TrackFeature[] = [];
  const lasers: LaserFeature[] = [];
  const movers: MoverFeature[] = [];
  const dangerZones: DangerFeature[] = [];
  const drones: DroneFeature[] = [];
  for (const hazard of spaced) {
    hazard.laterals.forEach((lateral, lateralIndex) => {
      const pose = endlessPose(hazard.distance, lateral);
      const key = hazard.laterals.length > 1 ? `${hazard.key}-${lateralIndex}` : hazard.key;
      if (hazard.kind === "cone") cones.push({ ...pose, key });
      else if (hazard.kind === "laser") {
        lasers.push({
          ...pose,
          key,
          width: ENDLESS_ROAD_WIDTH,
          period: LASER_ACTIVE_S + LASER_OFF_S,
          phase: index * 0.9,
          activeFor: LASER_ACTIVE_S,
          etaSync: {},
        });
      } else if (hazard.kind === "mover") {
        movers.push({
          ...pose,
          key,
          width: 5.4,
          length: 2.4,
          travel: 5.4,
          speed: 0.72,
          phase: index * 1.1,
        });
      } else if (hazard.kind === "danger") {
        dangerZones.push({
          ...pose,
          key,
          width: 9,
          length: 14,
          period: 2.6,
          phase: index * 1.3,
        });
      } else {
        drones.push({
          ...pose,
          key,
          distance: hazard.distance,
          lane: lateral,
          lateralSpeed: hazard.lateralSpeed ?? 1,
          phase: hazard.phase ?? 0,
          width: 2.7,
        });
      }
    });
  }
  if (ramps.length > 0) {
    const ramp = ramps[0];
    const barrierDistance = (ramp.distance ?? start + length * 0.66) + ramp.length / 2 + RAMP_BARRIER_AFTER_END_M;
    movers.push({
      ...endlessPose(barrierDistance),
      key: `${ramp.key}-barrera`,
      width: ENDLESS_ROAD_WIDTH,
      length: RAMP_BARRIER_LENGTH_M,
      travel: 0,
      speed: 0,
      phase: 0,
      height: RAMP_BARRIER_HEIGHT_M,
    });
  }
  const chicanes: ChicaneFeature[] = [0.2, 0.66].map((t, chicaneIndex) => ({
    ...endlessPose(start + length * t),
    key: `endless-chicana-${index}-${chicaneIndex}`,
    width: ENDLESS_ROAD_WIDTH,
  }));
  const pickups: PickupFeature[] = [];
  if (index % 3 === 1) {
    pickups.push({
      ...endlessPose(start + length * 0.24, 2.4),
      key: `endless-reparacion-${index}`,
      kind: "repair",
    });
  }
  if (index % 3 === 2) {
    pickups.push({
      ...endlessPose(start + length * 0.66, -2.4),
      key: `endless-escudo-${index}`,
      kind: "shield",
    });
  }
  return { boostPads, ramps, cones, pickups, lasers, movers, dangerZones, chicanes, drones };
}
