"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Download, Loader2, Pause, Play, RefreshCw, Trash2, X } from "lucide-react";
import type { GhostFrame, PyLoadSnapshot } from "@/lib/game-types";
import { parseTrackDefinition, registerTrack } from "@/lib/tracks";
import { useGameStore } from "@/store/useGameStore";

function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

function isGhostFrame(value: unknown): value is GhostFrame {
  if (!value || typeof value !== "object") return false;
  const frame = value as Record<string, unknown>;
  return ["t", "x", "y", "z", "rx", "ry", "rz"].every(
    (key) => typeof frame[key] === "number" && Number.isFinite(frame[key]),
  );
}

export function PyloadDlcDrawer() {
  const open = useGameStore((state) => state.drawerOpen);
  const setDrawerOpen = useGameStore((state) => state.setDrawerOpen);
  const pyload = useGameStore((state) => state.pyload);
  const setPyload = useGameStore((state) => state.setPyload);
  const assets = useGameStore((state) => state.assets);
  const setAssets = useGameStore((state) => state.setAssets);
  const setDlcVehicleUrl = useGameStore((state) => state.setDlcVehicleUrl);
  const setGhostFrames = useGameStore((state) => state.setGhostFrames);
  const setTrack = useGameStore((state) => state.setTrack);
  const setNotice = useGameStore((state) => state.setNotice);
  const dlcVehicleUrl = useGameStore((state) => state.dlcVehicleUrl);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [statusResponse, assetsResponse] = await Promise.all([
        fetch("/api/pyload", { cache: "no-store" }),
        fetch("/api/assets", { cache: "no-store" }),
      ]);
      if (statusResponse.ok) setPyload((await statusResponse.json()) as PyLoadSnapshot);
      if (assetsResponse.ok) {
        const data = (await assetsResponse.json()) as { assets?: typeof assets };
        setAssets(data.assets ?? []);
      }
    } catch {
      setNotice("No se pudo contactar con el backend de Next.js");
    }
  }, [setAssets, setNotice, setPyload]);

  useEffect(() => {
    if (!open) return;
    void refresh();
    const interval = window.setInterval(() => void refresh(), 2_500);
    return () => window.clearInterval(interval);
  }, [open, refresh]);

  const mutate = async (method: "POST" | "PATCH" | "DELETE", payload: unknown, query = "") => {
    setBusy(true);
    try {
      const response = await fetch(`/api/pyload${query}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: payload === undefined ? undefined : JSON.stringify(payload),
      });
      const data = (await response.json()) as PyLoadSnapshot & { error?: string };
      if (response.ok) {
        setPyload(data);
        setNotice("Cola de pyLoad actualizada");
        await refresh();
      } else {
        setNotice(data.error ?? "pyLoad no está disponible");
      }
    } catch {
      setNotice("pyLoad no está disponible en este momento");
    } finally {
      setBusy(false);
    }
  };

  const equipGhost = async (assetUrl: string) => {
    try {
      const response = await fetch(assetUrl);
      const data = (await response.json()) as { telemetry?: unknown } | unknown[];
      const frames = Array.isArray(data) ? data : "telemetry" in data ? data.telemetry : null;
      if (!Array.isArray(frames) || frames.length < 2 || !frames.every(isGhostFrame)) {
        setNotice("El archivo .ghost.json no contiene telemetría válida");
        return;
      }
      setGhostFrames(frames);
      setNotice("Fantasma DLC equipado");
    } catch {
      setNotice("No se pudo leer el fantasma DLC");
    }
  };

  const equipTrack = async (assetUrl: string, assetName: string) => {
    try {
      const response = await fetch(assetUrl, { cache: "no-store" });
      if (!response.ok) throw new Error("Respuesta inválida");
      const definition = parseTrackDefinition(
        await response.json(),
        assetName.replace(/\.track\.json$/i, ""),
      );
      if (!definition) {
        setNotice("El archivo .track.json no contiene un circuito válido");
        return;
      }
      registerTrack(definition);
      setTrack(definition.id);
      setNotice(`Circuito DLC cargado: ${definition.name}`);
    } catch {
      setNotice("No se pudo leer el circuito DLC");
    }
  };

  if (!open) return null;

  return (
    <div className="pointer-events-auto absolute inset-y-0 right-0 z-30 flex w-full max-w-md flex-col border-l border-cyan-500/25 bg-slate-950/95 shadow-[-20px_0_60px_-25px_rgba(34,211,238,0.7)] backdrop-blur-xl">
      <header className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.4em] text-cyan-400">pyLoad · DLCs</p>
          <h2 className="mt-1 text-lg font-bold tracking-widest text-slate-100">GESTOR DE DESCARGAS</h2>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="rounded border border-slate-700 p-2 text-slate-400 transition hover:border-slate-400 hover:text-slate-100"
          aria-label="Cerrar gestor DLC"
        >
          <X size={17} />
        </button>
      </header>

      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3 text-[11px]">
        <span className={pyload.online ? "text-emerald-300" : "text-rose-300"}>
          {pyload.online ? "● pyLoad en línea" : "● pyLoad sin conexión"}
        </span>
        <span className="tabular-nums text-cyan-300">{(pyload.speed / 1024 / 1024).toFixed(2)} MB/s</span>
        <button type="button" onClick={() => void refresh()} className="text-slate-400 hover:text-cyan-300" aria-label="Actualizar">
          <RefreshCw size={14} />
        </button>
      </div>

      <div className="border-b border-slate-800 p-5">
        <label className="text-[10px] uppercase tracking-widest text-slate-500" htmlFor="dlc-url">
          Enlace directo
        </label>
        <div className="mt-2 flex gap-2">
          <input
            id="dlc-url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://…/modelo.glb"
            className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-400"
          />
          <button
            type="button"
            disabled={busy || !url.trim()}
            onClick={async () => {
              await mutate("POST", { url: url.trim() });
              setUrl("");
            }}
            className="flex items-center gap-1 rounded border border-cyan-500/50 bg-cyan-500/15 px-3 py-2 text-xs text-cyan-100 disabled:opacity-40"
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} Añadir
          </button>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void mutate("PATCH", { paused: !pyload.paused })}
          className="mt-3 flex items-center gap-2 rounded border border-slate-700 px-3 py-2 text-[11px] uppercase tracking-widest text-slate-300 hover:border-amber-400/60 disabled:opacity-40"
        >
          {pyload.paused ? <Play size={13} /> : <Pause size={13} />}
          {pyload.paused ? "Reanudar cola" : "Pausar cola"}
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        <section>
          <h3 className="mb-2 text-[10px] uppercase tracking-[0.3em] text-slate-500">
            Cola activa ({pyload.packages.length})
          </h3>
          {pyload.packages.length === 0 ? (
            <p className="text-xs text-slate-600">No hay paquetes en pyLoad.</p>
          ) : (
            <div className="space-y-3">
              {pyload.packages.map((pack) => {
                const progress = pack.files.length
                  ? Math.round(
                      pack.files.reduce((sum, file) => sum + file.progress, 0) / pack.files.length,
                    )
                  : 0;
                return (
                  <div key={pack.pid} className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs text-slate-200">{pack.name}</p>
                      <button
                        type="button"
                        onClick={() => void mutate("DELETE", undefined, `?pid=${pack.pid}`)}
                        className="text-slate-500 hover:text-rose-400"
                        aria-label={`Eliminar ${pack.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded bg-slate-800">
                      <div className="h-full bg-cyan-400" style={{ width: `${Math.max(0, Math.min(progress, 100))}%` }} />
                    </div>
                    <div className="mt-2 flex justify-between text-[10px] tabular-nums text-slate-500">
                      <span>{progress}%</span>
                      <span>{formatBytes(pack.size)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section>
          <h3 className="mb-2 text-[10px] uppercase tracking-[0.3em] text-slate-500">
            DLCs detectados ({assets.length})
          </h3>
          {assets.length === 0 ? (
            <p className="text-xs text-slate-600">Coloca .glb, .ghost.json, .track.json o audio en game-assets/dlcs.</p>
          ) : (
            <div className="space-y-2">
              {assets.map((asset) => (
                <div
                  key={asset.id}
                  className="flex items-center justify-between gap-2 rounded border border-slate-800 bg-slate-900/50 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs text-slate-200">{asset.name}</p>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">
                      {asset.kind} · {formatBytes(asset.size)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (asset.kind === "vehicle") {
                        setDlcVehicleUrl(dlcVehicleUrl === asset.url ? null : asset.url);
                        setNotice("Modelo DLC equipado en el garaje");
                      } else if (asset.kind === "ghost") {
                        void equipGhost(asset.url);
                      } else if (asset.kind === "track") {
                        void equipTrack(asset.url, asset.name);
                      } else {
                        setNotice("Recurso de audio disponible en /dlcs");
                      }
                    }}
                    className="shrink-0 rounded border border-slate-700 px-2 py-1 text-[10px] uppercase tracking-wider text-slate-300 hover:border-emerald-400/60 hover:text-emerald-200"
                  >
                    <span className="flex items-center gap-1">
                      <Check size={12} /> Equipar
                    </span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <footer className="border-t border-slate-800 px-5 py-3 text-[10px] text-slate-600">
        La clave API de pyLoad permanece en el servidor (X-API-Key).
      </footer>
    </div>
  );
}
