export type PyLoadStatus = {
  pause: boolean;
  active: number;
  queue: number;
  total: number;
  speed: number;
  download: boolean;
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

type Method = "GET" | "POST" | "DELETE";

async function callPyLoad<T>(
  method: Method,
  endpoint: string,
  params: Record<string, string> = {},
  body?: unknown,
): Promise<T> {
  const configured = (process.env.PYLOAD_API_URL ?? "http://pyload-ng:8000/api").replace(/\/+$/, "");
  const base = configured.endsWith("/api") ? configured : `${configured}/api`;
  const url = new URL(`${base}/${endpoint}`);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));

  const response = await fetch(url, {
    method,
    headers: {
      "X-API-Key": process.env.PYLOAD_API_KEY ?? "",
      Accept: "application/json",
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(3_000),
  });

  if (!response.ok) throw new Error(`pyLoad respondió ${response.status}`);
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

function offlineSnapshot(error: unknown): PyLoadSnapshot {
  return {
    online: false,
    paused: true,
    speed: 0,
    active: 0,
    queue: 0,
    total: 0,
    packages: [],
    error: error instanceof Error ? error.message : "Servidor pyLoad no disponible",
  };
}

function asNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function normalizePackages(raw: unknown, active: PyLoadFile[]): PyLoadPackage[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item, index) => {
    const pack = (item ?? {}) as Record<string, unknown>;
    const rawFiles = Array.isArray(pack.files) ? pack.files : [];
    const files = rawFiles.map((entry, fileIndex) => {
      const file = (entry ?? {}) as Record<string, unknown>;
      const fid = asNumber(file.fid);
      const live = active.find((candidate) => candidate.fid === fid);
      return {
        fid,
        name: typeof file.name === "string" ? file.name : `archivo-${fileIndex + 1}`,
        size: asNumber(file.size),
        progress: live?.progress ?? asNumber(file.progress),
        speed: live?.speed ?? asNumber(file.speed),
        status: typeof file.status === "string" ? file.status : "finished",
        eta: asNumber(file.eta),
        path: typeof file.path === "string" ? file.path : undefined,
      };
    });
    return {
      pid: asNumber(pack.pid ?? pack.id ?? index),
      name: typeof pack.name === "string" ? pack.name : `Paquete ${index + 1}`,
      size: asNumber(pack.size) || files.reduce((sum, file) => sum + file.size, 0),
      files,
    };
  });
}

export async function getPyLoadSnapshot(): Promise<PyLoadSnapshot> {
  try {
    const [status, queue, activeRaw] = await Promise.all([
      callPyLoad<Partial<PyLoadStatus>>("GET", "status_server"),
      callPyLoad<unknown>("GET", "get_queue"),
      callPyLoad<unknown>("GET", "status_downloads").catch(() => []),
    ]);
    const active: PyLoadFile[] = Array.isArray(activeRaw)
      ? activeRaw.map((entry) => {
          const file = (entry ?? {}) as Record<string, unknown>;
          return {
            fid: asNumber(file.fid ?? file.id),
            name: typeof file.name === "string" ? file.name : "",
            size: asNumber(file.size),
            progress: asNumber(file.progress),
            speed: asNumber(file.speed),
            status: typeof file.status === "string" ? file.status : "loading",
            eta: asNumber(file.eta),
            path: typeof file.path === "string" ? file.path : undefined,
          };
        })
      : [];
    const packages = normalizePackages(queue, active);
    const fallbackSpeed = active.reduce((sum, file) => sum + file.speed, 0);
    return {
      online: true,
      paused: Boolean(status.pause),
      speed: asNumber(status.speed) || fallbackSpeed,
      active: asNumber(status.active),
      queue: asNumber(status.queue),
      total: asNumber(status.total),
      packages,
    };
  } catch (error) {
    return offlineSnapshot(error);
  }
}

export async function addPyLoadPackage(name: string, links: string[]): Promise<number> {
  return callPyLoad<number>("POST", "add_package", {}, { name, links, dest: 1 });
}

export async function setPyLoadPaused(paused: boolean): Promise<void> {
  await callPyLoad<void>("POST", paused ? "pause_server" : "unpause_server");
}

export async function deletePyLoadPackage(pid: number): Promise<void> {
  await callPyLoad<void>("POST", "delete_packages", {}, { package_ids: [pid] });
}

export function pyLoadUnavailable(error: unknown): PyLoadSnapshot {
  return offlineSnapshot(error);
}
