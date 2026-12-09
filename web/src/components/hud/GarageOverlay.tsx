"use client";

import {
  Activity,
  Bike,
  CarFront,
  Compass,
  Cpu,
  Download,
  Flag,
  LogOut,
  Monitor,
  Play,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Wind,
} from "lucide-react";
import { clearKeys } from "@/lib/raceState";
import { TRACKS, formatTime, isEndlessTrack, type TrackId } from "@/lib/tracks";
import {
  QUALITY_PRESETS,
  selectVehicleUrl,
  useGameStore,
  type PaintFinish,
  type Quality,
  type VehicleId,
} from "@/store/useGameStore";

const COLORS = ["#f8fafc", "#22d3ee", "#f59e0b", "#34d399", "#e879f9", "#ef4444"];

export function GarageOverlay() {
  const vehicle = useGameStore((state) => state.vehicle);
  const color = useGameStore((state) => state.color);
  const finish = useGameStore((state) => state.finish);
  const track = useGameStore((state) => state.track);
  const trackVersion = useGameStore((state) => state.trackVersion);
  const assets = useGameStore((state) => state.assets);
  const dlcVehicleUrl = useGameStore(selectVehicleUrl);
  const manualDlcUrl = useGameStore((state) => state.dlcVehicleUrl);
  const bestLapMs = useGameStore((state) => state.bestLapMs);
  const topGhosts = useGameStore((state) => state.topGhosts);
  const setVehicle = useGameStore((state) => state.setVehicle);
  const setColor = useGameStore((state) => state.setColor);
  const setFinish = useGameStore((state) => state.setFinish);
  const setTrack = useGameStore((state) => state.setTrack);
  const setDlcVehicleUrl = useGameStore((state) => state.setDlcVehicleUrl);
  const setBestLapMs = useGameStore((state) => state.setBestLapMs);
  const setDrawerOpen = useGameStore((state) => state.setDrawerOpen);
  const setMode = useGameStore((state) => state.setMode);
  const resetTelemetry = useGameStore((state) => state.resetTelemetry);
  const tuning = useGameStore((state) => state.tuning);
  const setTuning = useGameStore((state) => state.setTuning);
  const quality = useGameStore((state) => state.quality);
  const setQuality = useGameStore((state) => state.setQuality);
  const turntable = useGameStore((state) => state.turntable);
  const toggleTurntable = useGameStore((state) => state.toggleTurntable);

  const endless = isEndlessTrack(track);
  const dlcVehicles = assets.filter((asset) => asset.kind === "vehicle");
  const activeDlc = manualDlcUrl ? dlcVehicles.find((asset) => asset.url === manualDlcUrl) : null;
  const activeModelTitle = activeDlc
    ? activeDlc.name.toUpperCase()
    : dlcVehicleUrl
      ? "SUPERBIKE CUSTOM"
      : vehicle === "moto"
        ? "APEX PANIGALE CYBER-GT"
        : "APEX VORTEX GT-R";
  const aeroCd = vehicle === "moto" ? "0.28" : "0.31";
  const trackOptions = (trackVersion >= 0 ? Object.keys(TRACKS) : []) as TrackId[];

  const selectVehicle = (id: VehicleId) => {
    setVehicle(id);
    setDlcVehicleUrl(null);
  };

  const selectTrack = (id: TrackId) => {
    setTrack(id);
    setBestLapMs(null);
  };

  const start = () => {
    resetTelemetry();
    setMode("countdown");
  };

  const startFree = () => {
    resetTelemetry();
    setMode("free");
  };

  const exitGame = () => {
    clearKeys();
    useGameStore.getState().exitGame();
  };

  return (
    <div className="pointer-events-none absolute inset-0 flex h-full max-h-dvh w-full min-w-0 flex-col justify-between overflow-hidden p-2 sm:p-3 lg:p-6">
      <header className="pointer-events-auto flex min-w-0 flex-wrap items-center justify-between gap-2 lg:gap-3">
        <div className="min-w-0 rounded-2xl border border-cyan-500/35 bg-slate-950/85 px-3 py-2.5 shadow-[0_0_25px_rgba(34,211,238,0.18)] backdrop-blur-xl sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded border border-cyan-400/40 bg-cyan-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.28em] text-cyan-300">
              Hyper-Sport Spec
            </span>
            <span className="text-[9px] uppercase tracking-[0.35em] text-amber-300/90">
              F5 Ghost 3D · Showroom
            </span>
          </div>
          <h1 className="mt-1 truncate text-lg font-black tracking-[0.14em] text-transparent bg-clip-text bg-gradient-to-r from-cyan-100 via-sky-300 to-white sm:text-2xl">
            {activeModelTitle}
          </h1>
          <p className="text-[10px] text-slate-400">
            Arrastra para rotar · Telemetría en vivo · Récord vs Fantasma
          </p>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-slate-950/85 px-2.5 py-1.5 text-[9px] font-semibold uppercase tracking-widest text-cyan-200 backdrop-blur-xl">
            <Wind size={12} className="text-cyan-400" />
            <span>AERO CD {aeroCd}</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-slate-950/85 px-2.5 py-1.5 text-[9px] font-semibold uppercase tracking-widest text-emerald-200 backdrop-blur-xl">
            <Activity size={12} className="text-emerald-400" />
            <span>RIDER SYNC ON</span>
          </div>
          <div className="hidden items-center gap-1.5 rounded-xl border border-amber-500/30 bg-slate-950/85 px-2.5 py-1.5 text-[9px] font-semibold uppercase tracking-widest text-amber-200 backdrop-blur-xl sm:flex">
            <Cpu size={12} className="text-amber-400" />
            <span>MODO NEÓN</span>
          </div>
          <button
            type="button"
            onClick={toggleTurntable}
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[9px] font-bold uppercase tracking-widest backdrop-blur-xl transition ${
              turntable
                ? "border-cyan-400/70 bg-cyan-500/20 text-cyan-100 shadow-[0_0_18px_rgba(34,211,238,0.28)]"
                : "border-slate-700 bg-slate-950/85 text-slate-400 hover:border-cyan-500/40"
            }`}
          >
            <RotateCw size={12} className={turntable ? "animate-spin" : ""} />
            Turntable 360°
          </button>
        </div>
      </header>

      <div className="flex min-h-0 min-w-0 flex-1 items-start justify-between gap-2 overflow-hidden py-2 lg:gap-3 lg:py-3">
        <section className="pointer-events-auto max-h-full min-w-0 w-full max-w-[340px] shrink overflow-x-hidden overflow-y-auto rounded-2xl border border-cyan-500/25 bg-slate-950/85 p-3 shadow-[0_0_25px_rgba(34,211,238,0.12)] backdrop-blur-lg sm:p-4">
          <h2 className="mb-2.5 flex min-w-0 items-center gap-2 break-words text-[11px] font-bold uppercase tracking-widest text-cyan-300">
            <Sparkles size={13} /> Configuración de Vehículo
          </h2>
          <div className="flex gap-2">
            {(["moto", "carro"] as VehicleId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => selectVehicle(id)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[10px] uppercase tracking-wider transition ${
                  vehicle === id && !manualDlcUrl
                    ? "border-cyan-300 bg-cyan-400/15 text-cyan-100"
                    : "border-slate-700 bg-slate-900/60 text-slate-400 hover:border-cyan-500/40"
                }`}
              >
                {id === "moto" ? <Bike size={14} /> : <CarFront size={14} />}
                {id === "moto" ? "Moto" : "Carro"}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {COLORS.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={`Color ${swatch}`}
                onClick={() => setColor(swatch)}
                className={`h-5 w-5 rounded-full border-2 transition ${
                  color === swatch ? "scale-110 border-white" : "border-slate-700"
                }`}
                style={{ backgroundColor: swatch }}
              />
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            {(["metallic", "matte"] as PaintFinish[]).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setFinish(value)}
                className={`rounded border px-2 py-1 text-[9px] uppercase tracking-wider ${
                  finish === value ? "border-amber-300 text-amber-200" : "border-slate-700 text-slate-500"
                }`}
              >
                {value === "metallic" ? "Metálico" : "Mate"}
              </button>
            ))}
          </div>
          <div className="mt-3 border-t border-slate-800 pt-2">
            <h3 className="mb-2 flex min-w-0 items-center gap-1.5 break-words text-[10px] uppercase tracking-widest text-cyan-300">
              <SlidersHorizontal size={12} /> Tuning
            </h3>
            <label className="block text-[9px] uppercase tracking-wider text-slate-500" htmlFor="tuning-velocidad">
              Aceleración ↔ Velocidad punta
            </label>
            <input
              id="tuning-velocidad"
              type="range"
              min={0}
              max={100}
              value={tuning.speedBias}
              onChange={(event) => setTuning({ speedBias: Number(event.target.value) })}
              className="mt-1 w-full accent-cyan-400"
            />
            <p className="text-[9px] tabular-nums text-slate-600">
              {tuning.speedBias}% · hasta +25% aceleración / -20% tope
            </p>
            <label className="mt-2 block text-[9px] uppercase tracking-wider text-slate-500" htmlFor="tuning-agarre">
              Derrape ↔ Agarre
            </label>
            <input
              id="tuning-agarre"
              type="range"
              min={0}
              max={100}
              value={tuning.gripBias}
              onChange={(event) => setTuning({ gripBias: Number(event.target.value) })}
              className="mt-1 w-full accent-amber-400"
            />
            <p className="text-[9px] tabular-nums text-slate-600">
              {tuning.gripBias}% · más agarre estabiliza; menos derrape aumenta el giro
            </p>
          </div>
          <div className="mt-3 border-t border-slate-800 pt-2">
            <h3 className="mb-2 flex min-w-0 items-center gap-1.5 break-words text-[10px] uppercase tracking-widest text-cyan-300">
              <Monitor size={12} /> Calidad gráfica
            </h3>
            <div className="flex gap-1.5">
              {(["low", "medium", "high"] as Quality[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setQuality(value)}
                  className={`flex-1 rounded border px-2 py-1 text-[9px] uppercase tracking-wider transition ${
                    quality === value
                      ? "border-cyan-300 bg-cyan-400/15 text-cyan-100"
                      : "border-slate-700 bg-slate-900/60 text-slate-400 hover:border-cyan-500/40"
                  }`}
                >
                  {value === "low" ? "Baja" : value === "medium" ? "Media" : "Alta"}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[9px] tabular-nums text-slate-600">
              DPR {QUALITY_PRESETS[quality].dpr[1]} · sombras {QUALITY_PRESETS[quality].shadows ? "on" : "off"} · partículas {QUALITY_PRESETS[quality].particles}
            </p>
          </div>
          {dlcVehicles.length > 0 ? (
            <div className="mt-2 border-t border-slate-800 pt-2">
              <p className="mb-1 text-[9px] uppercase tracking-widest text-slate-500">Modelos DLC</p>
              <div className="flex max-h-14 flex-col gap-0.5 overflow-y-auto pr-1">
                {dlcVehicles.map((asset) => (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => setDlcVehicleUrl(asset.url)}
                    className={`truncate text-left text-[10px] ${
                      manualDlcUrl === asset.url ? "text-cyan-300" : "text-slate-400 hover:text-cyan-200"
                    }`}
                  >
                    {manualDlcUrl === asset.url ? "● " : "○ "}
                    {asset.name}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        <section className="pointer-events-auto max-h-full min-w-0 w-full max-w-[340px] shrink overflow-x-hidden overflow-y-auto rounded-2xl border border-fuchsia-500/25 bg-slate-950/85 p-3 shadow-[0_0_25px_rgba(232,121,249,0.12)] backdrop-blur-lg sm:p-4">
          <h2 className="mb-2.5 flex min-w-0 items-center gap-2 break-words text-[11px] font-bold uppercase tracking-widest text-fuchsia-300">
            <Flag size={13} /> Selección de Circuito
          </h2>
          <div className="flex max-h-28 flex-col gap-1.5 overflow-y-auto pr-1">
            {trackOptions.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => selectTrack(id)}
                className={`rounded-lg border px-2 py-1.5 text-left transition ${
                  track === id
                    ? "border-fuchsia-300 bg-fuchsia-500/15"
                    : "border-slate-700 bg-slate-900/60 hover:border-fuchsia-400/40"
                }`}
              >
                <span className="block text-[11px] font-semibold text-slate-100">{TRACKS[id].name}</span>
                <span className="block text-[9px] text-slate-500">{TRACKS[id].subtitle}</span>
              </button>
            ))}
          </div>
          {endless ? (
            <div className="mt-3 border-t border-slate-800 pt-2">
              <p className="text-[9px] uppercase tracking-wider text-cyan-300">Circuito infinito</p>
              <p className="mt-1 text-[10px] text-slate-500">Sin vueltas ni fantasmas guardados.</p>
            </div>
          ) : (
            <>
              <div className="mt-3 border-t border-slate-800 pt-2">
                <p className="text-[9px] uppercase tracking-wider text-slate-500">Mejor vuelta</p>
                <p className="text-xl tabular-nums text-emerald-300">{bestLapMs ? formatTime(bestLapMs) : "--:--.---"}</p>
              </div>
              <div className="mt-2 border-t border-slate-800 pt-2">
                <h3 className="mb-1 flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-amber-300">
                  <Trophy size={12} /> Top 3 locales
                </h3>
                {topGhosts.length > 0 ? (
                  <ol className="space-y-0.5 text-[10px] tabular-nums text-slate-300">
                    {topGhosts.slice(0, 3).map((ghost, index) => (
                      <li key={ghost.id}>
                        <span className="text-amber-400">{index + 1}.</span> {formatTime(ghost.time_ms)}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-[10px] text-slate-500">Sin registros en este circuito.</p>
                )}
              </div>
            </>
          )}
          <div className="mt-2 grid min-w-0 grid-cols-2 gap-x-2 gap-y-0.5 border-t border-slate-800 pt-2 text-[9px] text-slate-500 [&>span]:min-w-0 [&>span]:break-words">
            <span>WASD / Flechas</span>
            <span>Acelerar y girar</span>
            <span>Espacio</span>
            <span>Salto</span>
            <span>Ctrl + giro / S + giro</span>
            <span>Derrape</span>
            <span>Shift / E</span>
            <span>Nitro</span>
            <span>C / ESC</span>
            <span>Cámara / pausa</span>
          </div>
        </section>
      </div>

      <footer className="pointer-events-auto flex w-full max-w-full min-w-0 flex-wrap items-center justify-center gap-2 rounded-xl border border-slate-600/40 bg-slate-950/85 p-2 backdrop-blur-md">
        <button
          type="button"
          onClick={exitGame}
          className="flex items-center gap-2 rounded-lg border border-red-500/40 px-3 py-3 text-[10px] uppercase tracking-widest text-red-200 transition hover:border-red-400 hover:bg-red-500/10"
        >
          <LogOut size={14} /> Salir del juego
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex items-center gap-2 rounded-lg border border-fuchsia-400/30 px-3 py-3 text-[10px] uppercase tracking-widest text-fuchsia-200 transition hover:border-fuchsia-300 hover:bg-fuchsia-500/15"
        >
          <Download size={14} /> Gestor DLC
        </button>
        <button
          type="button"
          onClick={startFree}
          className="flex items-center gap-2 rounded-lg border border-slate-600 px-4 py-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-300 transition hover:border-cyan-400/60 hover:text-cyan-200"
        >
          <Compass size={15} /> Modo libre
        </button>
        <button
          type="button"
          onClick={start}
          className="flex items-center gap-2 rounded-lg border border-cyan-300/60 bg-gradient-to-r from-cyan-500/25 to-emerald-500/20 px-5 py-3 text-[11px] font-bold uppercase tracking-[0.25em] text-cyan-100 shadow-[0_0_35px_-8px_rgba(34,211,238,0.6)] transition hover:from-cyan-400/40 hover:to-emerald-400/30"
        >
          <Play size={16} fill="currentColor" /> Iniciar carrera
        </button>
      </footer>
    </div>
  );
}
