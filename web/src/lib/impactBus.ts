export type ImpactKind = "cone" | "light" | "heavy" | "wall" | "laser";

export type ImpactEvent = {
  id: number;
  kind: ImpactKind;
  x: number;
  y: number;
  z: number;
  nx: number;
  nz: number;
  intensity: number;
};

const CAPACITY = 16;
const events: ImpactEvent[] = Array.from({ length: CAPACITY }, () => ({
  id: 0,
  kind: "heavy",
  x: 0,
  y: 0,
  z: 0,
  nx: 0,
  nz: 0,
  intensity: 0,
}));
let cursor = 0;
let nextId = 0;

export function publishImpact(
  kind: ImpactKind,
  x: number,
  y: number,
  z: number,
  nx: number,
  nz: number,
  intensity: number,
): void {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(z) ||
    !Number.isFinite(nx) ||
    !Number.isFinite(nz) ||
    !Number.isFinite(intensity)
  ) {
    return;
  }
  nextId += 1;
  const event = events[cursor];
  cursor = (cursor + 1) % CAPACITY;
  event.id = nextId;
  event.kind = kind;
  event.x = x;
  event.y = y;
  event.z = z;
  const length = Math.hypot(nx, nz);
  event.nx = length > 0.0001 ? nx / length : 0;
  event.nz = length > 0.0001 ? nz / length : -1;
  event.intensity = Math.max(0, Math.min(1, intensity));
}

export function readImpact(slot: number): ImpactEvent {
  return events[slot];
}

export function impactCapacity(): number {
  return CAPACITY;
}
