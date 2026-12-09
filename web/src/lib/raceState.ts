export type RaceState = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  nitro: boolean;
  drift: boolean;
  boosting: boolean;
  braking: boolean;
  boostPad: boolean;
  airborne: boolean;
  active: boolean;
};

export type LiveTelemetry = {
  timeMs: number;
  distanceM: number;
  progressM: number;
  speedKmh: number;
  rpm: number;
  gear: number;
  nitro: number;
  maxSpeedKmh: number;
  speedLimitKmh: number;
  health: number;
  ghostDeltaMs: number | null;
  airborne: boolean;
  steer: number;
  lean: number;
  pitch: number;
  suspension: number;
  wheelSpin: number;
};

export const raceState: RaceState = {
  x: 0,
  y: 0.75,
  z: 0,
  yaw: 0,
  speed: 0,
  nitro: false,
  drift: false,
  boosting: false,
  braking: false,
  boostPad: false,
  airborne: false,
  active: false,
};

export const liveTelemetry: LiveTelemetry = {
  timeMs: 0,
  distanceM: 0,
  progressM: 0,
  speedKmh: 0,
  rpm: 0,
  gear: 1,
  nitro: 100,
  maxSpeedKmh: 0,
  speedLimitKmh: 260,
  health: 100,
  ghostDeltaMs: null,
  airborne: false,
  steer: 0,
  lean: 0,
  pitch: 0,
  suspension: 0,
  wheelSpin: 0,
};

export const GUIDE_AHEAD_MAX_M = 160;

export function isGuideAhead(
  itemDistance: number,
  playerDistance: number,
  loopLength = 0,
  maxAhead = GUIDE_AHEAD_MAX_M,
): boolean {
  const delta =
    loopLength > 0
      ? ((itemDistance - playerDistance) % loopLength + loopLength) % loopLength
      : itemDistance - playerDistance;
  return delta >= 0 && delta <= maxAhead;
}

export const keys: Record<string, boolean> = {};

export function clearKeys(): void {
  for (const code of Object.keys(keys)) keys[code] = false;
}
