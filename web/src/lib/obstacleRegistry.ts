import type { RapierRigidBody } from "@react-three/rapier";

const bodies = new Map<string, RapierRigidBody>();

export function registerImpactBody(key: string, body: RapierRigidBody | null): void {
  if (body) bodies.set(key, body);
  else bodies.delete(key);
}

export function getImpactBody(key: string): RapierRigidBody | undefined {
  return bodies.get(key);
}

export function clearImpactBodies(): void {
  bodies.clear();
}

export function registerConeBody(key: string, body: RapierRigidBody | null): void {
  registerImpactBody(`cone:${key}`, body);
}

export function getConeBody(key: string): RapierRigidBody | undefined {
  return getImpactBody(`cone:${key}`);
}

export function registerLightBody(key: string, body: RapierRigidBody | null): void {
  registerImpactBody(`light:${key}`, body);
}

export function getLightBody(key: string): RapierRigidBody | undefined {
  return getImpactBody(`light:${key}`);
}

export function clearConeBodies(): void {
  clearImpactBodies();
}
