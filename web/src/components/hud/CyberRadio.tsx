"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Music2, Pause, Play, SkipForward } from "lucide-react";
import { useGameStore } from "@/store/useGameStore";

export function CyberRadio() {
  const assets = useGameStore((state) => state.assets);
  const muted = useGameStore((state) => state.muted);
  const tracks = useMemo(() => assets.filter((asset) => asset.kind === "audio"), [assets]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const element = new Audio();
    element.preload = "none";
    audio.current = element;
    return () => {
      element.pause();
      audio.current = null;
    };
  }, []);

  useEffect(() => {
    if (!audio.current) return;
    audio.current.muted = muted;
  }, [muted]);

  useEffect(() => {
    const element = audio.current;
    const track = tracks[index];
    if (!element || !track) return;
    element.pause();
    element.src = track.url;
    element.load();
    setPlaying(false);
  }, [index, tracks]);

  const toggle = () => {
    const element = audio.current;
    const track = tracks[index];
    if (!element || !track) return;
    if (playing) {
      element.pause();
      setPlaying(false);
      return;
    }
    element.play().then(
      () => setPlaying(true),
      () => setPlaying(false),
    );
  };

  const next = () => {
    if (tracks.length === 0) return;
    setIndex((previous) => (previous + 1) % tracks.length);
  };

  if (tracks.length === 0) {
    return (
      <div className="pointer-events-auto rounded-xl border border-slate-700 bg-slate-950/75 px-3 py-2 text-[9px] uppercase tracking-widest text-slate-500 backdrop-blur-md">
        <span className="flex items-center gap-2">
          <Music2 size={12} /> Cyber-Radio · sin pistas DLC
        </span>
      </div>
    );
  }

  return (
    <div className="pointer-events-auto flex w-56 items-center gap-2 rounded-xl border border-fuchsia-400/25 bg-slate-950/80 px-2 py-2 backdrop-blur-md">
      <button
        type="button"
        onClick={toggle}
        className="rounded-lg border border-fuchsia-300/40 bg-fuchsia-500/15 p-2 text-fuchsia-100 transition hover:bg-fuchsia-400/25"
        aria-label={playing ? "Pausar Cyber-Radio" : "Reproducir Cyber-Radio"}
      >
        {playing ? <Pause size={13} /> : <Play size={13} />}
      </button>
      <div className="min-w-0 flex-1">
        <p className="text-[9px] uppercase tracking-widest text-fuchsia-300">Cyber-Radio</p>
        <p className="truncate text-[10px] text-slate-300" title={tracks[index].name}>
          {tracks[index].name}
        </p>
      </div>
      <button
        type="button"
        onClick={next}
        className="rounded-lg border border-slate-600 p-2 text-slate-300 transition hover:border-slate-400"
        aria-label="Pista siguiente"
      >
        <SkipForward size={13} />
      </button>
    </div>
  );
}
