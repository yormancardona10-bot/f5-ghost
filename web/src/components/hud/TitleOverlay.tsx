"use client";

import { Flag, Play, Sparkles } from "lucide-react";
import { useGameStore } from "@/store/useGameStore";

export function TitleOverlay() {
  const setMode = useGameStore((state) => state.setMode);

  return (
    <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-slate-950/75 backdrop-blur-md">
      <div className="relative w-[min(92vw,480px)] overflow-hidden rounded-3xl border border-cyan-500/40 bg-slate-950/90 p-8 text-center shadow-[0_0_80px_-15px_rgba(34,211,238,0.55)] backdrop-blur-xl">
        {/* Destello decorativo superior */}
        <div className="pointer-events-none absolute -top-24 left-1/2 h-40 w-80 -translate-x-1/2 rounded-full bg-cyan-500/20 blur-3xl" />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/40 bg-cyan-950/60 px-4 py-1 text-[10px] font-bold uppercase tracking-[0.35em] text-cyan-300 shadow-[0_0_15px_rgba(34,211,238,0.3)]">
            <Sparkles size={12} /> Arcade Racing 3D
          </div>

          <h1 className="mt-5 text-4xl font-black tracking-[0.15em] text-transparent bg-clip-text bg-gradient-to-r from-cyan-200 via-sky-300 to-white drop-shadow-[0_0_25px_rgba(34,211,238,0.6)] md:text-5xl">
            F5 GHOST 3D
          </h1>

          <p className="mt-3 text-xs uppercase tracking-[0.25em] text-slate-400">
            Físicas Rapier · Gráficos PBR · Cyber-Radio · Tuning
          </p>

          <p className="mt-4 text-sm text-slate-300">
            Compite contra tu propio fantasma, explora el modo infinito o pon a prueba tus reflejos en trazados de alta velocidad.
          </p>

          <button
            type="button"
            onClick={() => setMode("garage")}
            className="mt-8 flex w-full items-center justify-center gap-3 rounded-xl border border-cyan-300/80 bg-gradient-to-r from-cyan-500/30 via-sky-500/25 to-emerald-500/30 px-6 py-4 text-xs font-black uppercase tracking-[0.25em] text-cyan-100 shadow-[0_0_40px_-5px_rgba(34,211,238,0.7)] transition duration-200 hover:scale-[1.02] hover:from-cyan-400/45 hover:to-emerald-400/40 active:scale-[0.98]"
          >
            <Play size={16} fill="currentColor" /> Entrar al garaje
          </button>

          <div className="mt-5 flex items-center justify-center gap-4 text-[10px] uppercase tracking-widest text-slate-500">
            <span className="flex items-center gap-1.5"><Flag size={11} /> Time Attack</span>
            <span>·</span>
            <span>60 FPS Blindados</span>
            <span>·</span>
            <span>Zero-Allocation</span>
          </div>
        </div>
      </div>
    </div>
  );
}
