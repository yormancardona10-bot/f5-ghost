export type GhostFrame = {
  t: number;
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
};

export type GhostLap = {
  id: number;
  track: string;
  vehicle: string;
  player: string;
  time_ms: number;
  telemetry: GhostFrame[];
  created_at: string;
};

export type AssetKind = "vehicle" | "track" | "ghost" | "audio";

export type GameAsset = {
  id: string;
  kind: AssetKind;
  name: string;
  url: string;
  size: number;
  modifiedAt: string;
};

export type PyLoadFile = {
  fid: number;
  name: string;
  size: number;
  progress: number;
  speed: number;
  status: string;
  eta: number;
  path?: string;
};

export type PyLoadPackage = {
  pid: number;
  name: string;
  size: number;
  files: PyLoadFile[];
};

export type PyLoadSnapshot = {
  online: boolean;
  paused: boolean;
  speed: number;
  active: number;
  queue: number;
  total: number;
  packages: PyLoadPackage[];
  error?: string;
};
