"use client";

import { useCallback, useEffect, useRef } from "react";
import { liveTelemetry, keys } from "@/lib/raceState";
import { useGameStore, type DamageSource } from "@/store/useGameStore";

type AudioRefs = {
  ctx: AudioContext | null;
  master: GainNode | null;
  compressor: DynamicsCompressorNode | null;
  engineGain: GainNode | null;
  filter: BiquadFilterNode | null;
  bodyFilter: BiquadFilterNode | null;
  saw: OscillatorNode | null;
  triangle: OscillatorNode | null;
  triangleGain: GainNode | null;
  noiseBuffer: AudioBuffer | null;
};

const clamp01 = (value: number): number => Math.max(0, Math.min(value, 1));

export function AudioEngine({ countdown }: { countdown: number | null }) {
  const mode = useGameStore((state) => state.mode);
  const muted = useGameStore((state) => state.muted);
  const lastImpact = useGameStore((state) => state.lastImpact);
  const reward = useGameStore((state) => state.reward);
  const healEffect = useGameStore((state) => state.healEffect);
  const audio = useRef<AudioRefs>({
    ctx: null,
    master: null,
    compressor: null,
    engineGain: null,
    filter: null,
    bodyFilter: null,
    saw: null,
    triangle: null,
    triangleGain: null,
    noiseBuffer: null,
  });
  const lastImpactId = useRef(0);
  const rewardId = useRef(0);
  const healEffectId = useRef(0);
  const lastThrottle = useRef(false);

  useEffect(() => {
    const init = () => {
      if (audio.current.ctx) {
        void audio.current.ctx.resume();
        return;
      }
      const Ctor =
        window.AudioContext ??
        (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = useGameStore.getState().muted ? 0 : 0.5;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 14;
      compressor.ratio.value = 4.5;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.22;
      master.connect(compressor);
      compressor.connect(ctx.destination);

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 260;
      filter.Q.value = 0.65;
      const bodyFilter = ctx.createBiquadFilter();
      bodyFilter.type = "lowpass";
      bodyFilter.frequency.value = 520;
      bodyFilter.Q.value = 0.7;
      const engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      filter.connect(bodyFilter);
      bodyFilter.connect(engineGain);
      engineGain.connect(master);

      const saw = ctx.createOscillator();
      saw.type = "sawtooth";
      saw.frequency.value = 55;
      const sawGain = ctx.createGain();
      sawGain.gain.value = 0.55;
      saw.connect(sawGain);
      sawGain.connect(filter);
      const triangle = ctx.createOscillator();
      triangle.type = "triangle";
      triangle.frequency.value = 55.45;
      const triangleGain = ctx.createGain();
      triangleGain.gain.value = 0.42;
      triangle.connect(triangleGain);
      triangleGain.connect(filter);
      saw.start();
      triangle.start();

      const length = Math.floor(ctx.sampleRate * 0.4);
      const noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) {
        const decay = 1 - index / length;
        data[index] = (Math.random() * 2 - 1) * decay * decay;
      }

      audio.current = {
        ctx,
        master,
        compressor,
        engineGain,
        filter,
        bodyFilter,
        saw,
        triangle,
        triangleGain,
        noiseBuffer,
      };
    };
    window.addEventListener("pointerdown", init);
    window.addEventListener("keydown", init);
    return () => {
      window.removeEventListener("pointerdown", init);
      window.removeEventListener("keydown", init);
    };
  }, []);

  const triggerOverrun = useCallback((intensity: number) => {
    const { ctx, master, noiseBuffer } = audio.current;
    if (!ctx || !master || !noiseBuffer || useGameStore.getState().muted) return;
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    source.playbackRate.value = 0.75 + intensity * 0.35;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(260 + intensity * 360, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.28);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.02 + 0.035 * intensity, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25 + intensity * 0.08);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
    source.stop(now + 0.36);
  }, []);

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const throttle = Boolean(keys.KeyW || keys.ArrowUp);
      const boosting = Boolean(keys.ShiftLeft || keys.ShiftRight || keys.KeyE);
      const released = lastThrottle.current && !throttle;
      lastThrottle.current = throttle;
      if (released && liveTelemetry.speedKmh > 45) {
        triggerOverrun(boosting ? 1 : clamp01(liveTelemetry.speedKmh / 220));
      }

      const { ctx, master, saw, triangle, filter, bodyFilter, engineGain } = audio.current;
      if (ctx && master && saw && triangle && filter && bodyFilter && engineGain) {
        const state = useGameStore.getState();
        const now = ctx.currentTime;
        const running = state.mode === "race" || state.mode === "free" || state.mode === "countdown";
        const boost = boosting && running;
        const rpmNorm = clamp01(liveTelemetry.rpm / 9800);
        const speedNorm = clamp01(liveTelemetry.speedKmh / 320);
        const frequency = 55 + rpmNorm * 155;
        const cutoff = 260 + rpmNorm * 900 + (throttle ? 220 : 0) + (boost ? 380 : 0);
        const resonance = 0.65 + rpmNorm * 0.45 + (throttle ? 0.25 : 0) + (boost ? 0.9 : 0);
        const bodyCutoff = 520 + rpmNorm * 420 + (throttle ? 120 : 0);

        saw.frequency.setTargetAtTime(frequency, now, 0.06);
        triangle.frequency.setTargetAtTime(frequency * 1.008, now, 0.06);
        filter.frequency.setTargetAtTime(Math.min(cutoff, 1800), now, 0.07);
        filter.Q.setTargetAtTime(Math.min(resonance, 2.4), now, 0.08);
        bodyFilter.frequency.setTargetAtTime(Math.min(bodyCutoff, 1100), now, 0.12);
        engineGain.gain.setTargetAtTime(
          running && !state.muted
            ? 0.015 + speedNorm * 0.028 + (throttle ? 0.007 : 0) + (boost ? 0.005 : 0)
            : 0,
          now,
          0.12,
        );
        master.gain.setTargetAtTime(state.muted ? 0 : 0.5, now, 0.08);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [triggerOverrun]);

  const beep = useCallback(
    (frequency: number, duration: number) => {
      const { ctx, master } = audio.current;
      if (!ctx || !master || muted) return;
      const now = ctx.currentTime;
      const oscillator = ctx.createOscillator();
      oscillator.type = "triangle";
      oscillator.frequency.value = frequency;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 1600;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.05, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      oscillator.start(now);
      oscillator.stop(now + duration);
    },
    [muted],
  );

  const playImpact = useCallback(
    (intensity: number, source: DamageSource) => {
      const { ctx, master } = audio.current;
      if (!ctx || !master || muted) return;
      const now = ctx.currentTime;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = source === "cono" || source === "dron" ? "triangle" : "sawtooth";
      oscillator.frequency.setValueAtTime(
        source === "cono" ? 280 : source === "dron" ? 190 : source === "caida" ? 96 : 140,
        now,
      );
      oscillator.frequency.exponentialRampToValueAtTime(source === "cono" ? 72 : source === "dron" ? 60 : 40, now + 0.22);
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 1200;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.min(0.18, 0.06 + intensity * 0.1), now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      oscillator.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      oscillator.start(now);
      oscillator.stop(now + 0.25);
    },
    [muted],
  );

  const playHeal = useCallback(() => {
    const { ctx, master } = audio.current;
    if (!ctx || !master || muted) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((frequency, index) => {
      const start = now + index * 0.085;
      const oscillator = ctx.createOscillator();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, start);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.045, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(start);
      oscillator.stop(start + 0.3);
    });
  }, [muted]);

  useEffect(() => {
    if (!lastImpact || lastImpact.id === lastImpactId.current) return;
    lastImpactId.current = lastImpact.id;
    playImpact(lastImpact.intensity, lastImpact.source);
  }, [lastImpact, playImpact]);

  useEffect(() => {
    if (!healEffect || healEffect.id === healEffectId.current) return;
    healEffectId.current = healEffect.id;
    playHeal();
  }, [healEffect, playHeal]);

  useEffect(() => {
    if (!reward || reward.id === rewardId.current) return;
    rewardId.current = reward.id;
    const frequency =
      reward.tone === "green" ? 520 : reward.tone === "amber" ? 680 : reward.tone === "red" ? 220 : 760;
    beep(frequency, 0.12);
  }, [reward, beep]);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown > 0) beep(420, 0.12);
    else beep(660, 0.3);
  }, [countdown, beep]);

  useEffect(() => {
    if (mode === "finished") beep(720, 0.45);
  }, [mode, beep]);

  useEffect(
    () => () => {
      const { ctx, saw, triangle } = audio.current;
      if (saw) saw.stop();
      if (triangle) triangle.stop();
      if (ctx) void ctx.close();
    },
    [],
  );

  return null;
}
