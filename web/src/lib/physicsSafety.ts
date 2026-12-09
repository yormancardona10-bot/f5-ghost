export type VectorLike = { x: number; y: number; z: number };
export type RotationLike = { x: number; y: number; z: number; w: number };

type RapierBodyLike = {
  isValid?: () => boolean;
  translation?: () => VectorLike;
  linvel?: () => VectorLike;
  setTranslation?: (v: VectorLike, wakeUp: boolean) => void;
  setLinvel?: (v: VectorLike, wakeUp: boolean) => void;
  setAngvel?: (v: VectorLike, wakeUp: boolean) => void;
  setRotation?: (v: RotationLike, wakeUp: boolean) => void;
};

const ZERO: VectorLike = { x: 0, y: 0, z: 0 };
const WRITE_VECTOR: VectorLike = { x: 0, y: 0, z: 0 };
const READ_VECTOR: VectorLike = { x: 0, y: 0, z: 0 };
const WRITE_ROTATION: RotationLike = { x: 0, y: 0, z: 0, w: 1 };

export function finiteNumber(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

export function isSafeBody(body: RapierBodyLike | null | undefined): body is RapierBodyLike {
  if (!body || typeof body.isValid !== "function") return false;
  try {
    return body.isValid();
  } catch {
    return false;
  }
}

export function safeReadTranslation(body: RapierBodyLike | null | undefined): VectorLike {
  READ_VECTOR.x = 0;
  READ_VECTOR.y = 0;
  READ_VECTOR.z = 0;
  if (!isSafeBody(body) || typeof body.translation !== "function") return READ_VECTOR;
  try {
    const value = body.translation();
    READ_VECTOR.x = finiteNumber(value.x, 0);
    READ_VECTOR.y = finiteNumber(value.y, 0);
    READ_VECTOR.z = finiteNumber(value.z, 0);
  } catch {
    return READ_VECTOR;
  }
  return READ_VECTOR;
}

export function safeSetTranslation(
  body: RapierBodyLike | null | undefined,
  x: number,
  y: number,
  z: number,
): void {
  if (!isSafeBody(body) || typeof body.setTranslation !== "function") return;
  WRITE_VECTOR.x = finiteNumber(x, 0);
  WRITE_VECTOR.y = finiteNumber(y, 0);
  WRITE_VECTOR.z = finiteNumber(z, 0);
  try {
    body.setTranslation(WRITE_VECTOR, true);
  } catch {
    return;
  }
}

export function safeSetLinvel(
  body: RapierBodyLike | null | undefined,
  x: number,
  y: number,
  z: number,
): void {
  if (!isSafeBody(body) || typeof body.setLinvel !== "function") return;
  WRITE_VECTOR.x = finiteNumber(x, 0);
  WRITE_VECTOR.y = finiteNumber(y, 0);
  WRITE_VECTOR.z = finiteNumber(z, 0);
  try {
    body.setLinvel(WRITE_VECTOR, true);
  } catch {
    return;
  }
}

export function safeSetAngvel(
  body: RapierBodyLike | null | undefined,
  x: number,
  y: number,
  z: number,
): void {
  if (!isSafeBody(body) || typeof body.setAngvel !== "function") return;
  WRITE_VECTOR.x = finiteNumber(x, 0);
  WRITE_VECTOR.y = finiteNumber(y, 0);
  WRITE_VECTOR.z = finiteNumber(z, 0);
  try {
    body.setAngvel(WRITE_VECTOR, true);
  } catch {
    return;
  }
}

export function safeSetYaw(body: RapierBodyLike | null | undefined, yaw: number): void {
  if (!isSafeBody(body) || typeof body.setRotation !== "function") return;
  const safeYaw = finiteNumber(yaw, 0);
  WRITE_ROTATION.x = 0;
  WRITE_ROTATION.y = Math.sin(safeYaw / 2);
  WRITE_ROTATION.z = 0;
  WRITE_ROTATION.w = Math.cos(safeYaw / 2);
  try {
    body.setRotation(WRITE_ROTATION, true);
  } catch {
    return;
  }
}

export function parkBody(body: RapierBodyLike | null | undefined): void {
  safeSetTranslation(body, 0, -1000, 0);
  safeSetLinvel(body, ZERO.x, ZERO.y, ZERO.z);
  safeSetAngvel(body, ZERO.x, ZERO.y, ZERO.z);
}

export function isBehindPlayer(x: number, z: number, yaw: number, margin = 35): boolean {
  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  const dot = (x - raceX) * forwardX + (z - raceZ) * forwardZ;
  return dot < -margin;
}

let raceX = 0;
let raceZ = 0;

export function syncPlayerPosition(x: number, z: number): void {
  if (Number.isFinite(x)) raceX = x;
  if (Number.isFinite(z)) raceZ = z;
}
