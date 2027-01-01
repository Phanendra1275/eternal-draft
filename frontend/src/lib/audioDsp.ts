import { AudioEffectsConfig } from "./types";

/**
 * Shared 7-stage WebAudio DSP graph builder used identically by:
 * - Live playback preview (LiveAudioDspController attached to <video>)
 * - Offline MP4 export (OfflineAudioContext inside clientExporter.ts)
 */
export interface DspNodes {
  cleanHp: BiquadFilterNode;
  cleanShelf: BiquadFilterNode;
  denoiseLp: BiquadFilterNode;
  denoiseHp: BiquadFilterNode;
  dereverbMud: BiquadFilterNode;
  speechLow: BiquadFilterNode;
  speechMid: BiquadFilterNode;
  speechAir: BiquadFilterNode;
  deesser: BiquadFilterNode;
  dehum50: BiquadFilterNode;
  dehum100: BiquadFilterNode;
  compressor: DynamicsCompressorNode;
  makeupGain: GainNode;
}

export function createDspNodes(ctx: BaseAudioContext): DspNodes {
  const cleanHp = ctx.createBiquadFilter();
  cleanHp.type = "highpass";
  cleanHp.frequency.value = 10;
  cleanHp.Q.value = 0.707;

  const cleanShelf = ctx.createBiquadFilter();
  cleanShelf.type = "highshelf";
  cleanShelf.frequency.value = 3500;
  cleanShelf.gain.value = 0;

  const denoiseLp = ctx.createBiquadFilter();
  denoiseLp.type = "lowpass";
  denoiseLp.frequency.value = 20000;
  denoiseLp.Q.value = 0.7;

  const denoiseHp = ctx.createBiquadFilter();
  denoiseHp.type = "highpass";
  denoiseHp.frequency.value = 10;
  denoiseHp.Q.value = 0.7;

  const dereverbMud = ctx.createBiquadFilter();
  dereverbMud.type = "peaking";
  dereverbMud.frequency.value = 320;
  dereverbMud.Q.value = 1.4;
  dereverbMud.gain.value = 0;

  const speechLow = ctx.createBiquadFilter();
  speechLow.type = "peaking";
  speechLow.frequency.value = 220;
  speechLow.Q.value = 1.1;
  speechLow.gain.value = 0;

  const speechMid = ctx.createBiquadFilter();
  speechMid.type = "peaking";
  speechMid.frequency.value = 2800;
  speechMid.Q.value = 1.2;
  speechMid.gain.value = 0;

  const speechAir = ctx.createBiquadFilter();
  speechAir.type = "highshelf";
  speechAir.frequency.value = 5500;
  speechAir.gain.value = 0;

  const deesser = ctx.createBiquadFilter();
  deesser.type = "peaking";
  deesser.frequency.value = 6800;
  deesser.Q.value = 3.2;
  deesser.gain.value = 0;

  // Indian 50Hz AC mains hum + 100Hz harmonic notches
  const dehum50 = ctx.createBiquadFilter();
  dehum50.type = "notch";
  dehum50.frequency.value = 50;
  dehum50.Q.value = 0.001;

  const dehum100 = ctx.createBiquadFilter();
  dehum100.type = "notch";
  dehum100.frequency.value = 100;
  dehum100.Q.value = 0.001;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = 0;
  compressor.knee.value = 12;
  compressor.ratio.value = 1;
  compressor.attack.value = 0.005;
  compressor.release.value = 0.14;

  const makeupGain = ctx.createGain();
  makeupGain.gain.value = 1;

  // Wire chain in exact signal order
  cleanHp.connect(cleanShelf);
  cleanShelf.connect(denoiseHp);
  denoiseHp.connect(denoiseLp);
  denoiseLp.connect(dereverbMud);
  dereverbMud.connect(speechLow);
  speechLow.connect(speechMid);
  speechMid.connect(speechAir);
  speechAir.connect(deesser);
  deesser.connect(dehum50);
  dehum50.connect(dehum100);
  dehum100.connect(compressor);
  compressor.connect(makeupGain);

  return {
    cleanHp,
    cleanShelf,
    denoiseLp,
    denoiseHp,
    dereverbMud,
    speechLow,
    speechMid,
    speechAir,
    deesser,
    dehum50,
    dehum100,
    compressor,
    makeupGain,
  };
}

export function applyDspSettings(
  nodes: DspNodes,
  fx: AudioEffectsConfig,
  now?: number
): void {
  const t = now;
  const setParam = (param: AudioParam, value: number) => {
    if (typeof t === "number") {
      try {
        param.setTargetAtTime(value, t, 0.025);
        return;
      } catch {
        // fallback for OfflineAudioContext before start
      }
    }
    param.value = value;
  };

  // 1. Audio Clean: 85Hz HPF + gentle 3.5kHz presence shelf
  setParam(nodes.cleanHp.frequency, fx.audioClean ? 85 : 10);
  setParam(nodes.cleanShelf.gain, fx.audioClean ? 2.5 : 0);

  // 2. Denoise: sub rumble cut + 11kHz hiss roll-off
  setParam(nodes.denoiseHp.frequency, fx.denoise ? 70 : 10);
  setParam(nodes.denoiseLp.frequency, fx.denoise ? 11000 : 20000);

  // 3. De-reverb: reduce boxy room mud @ 320Hz
  setParam(nodes.dereverbMud.gain, fx.dereverb ? -3.5 : 0);

  // 4. Enhance Speech: clear vocal EQ sculpt
  setParam(nodes.speechLow.gain, fx.enhanceSpeech ? -2.5 : 0);
  setParam(nodes.speechMid.gain, fx.enhanceSpeech ? 3.5 : 0);
  setParam(nodes.speechAir.gain, fx.enhanceSpeech ? 2.0 : 0);

  // 5. De-esser: narrow sibilance cut @ 6.8kHz
  setParam(nodes.deesser.gain, fx.deesser ? -5.0 : 0);

  // 6. De-hum: steep 50Hz & 100Hz notch filters
  setParam(nodes.dehum50.Q, fx.dehum ? 12 : 0.001);
  setParam(nodes.dehum100.Q, fx.dehum ? 12 : 0.001);

  // 7. Loudness / Speech leveling
  if (fx.loudness) {
    setParam(nodes.compressor.threshold, -14);
    setParam(nodes.compressor.ratio, 4);
    setParam(nodes.compressor.knee, 6);
    setParam(nodes.makeupGain.gain, 1.58); // +4 dB makeup
  } else if (fx.enhanceSpeech) {
    setParam(nodes.compressor.threshold, -20);
    setParam(nodes.compressor.ratio, 3);
    setParam(nodes.compressor.knee, 10);
    setParam(nodes.makeupGain.gain, 1.18);
  } else {
    setParam(nodes.compressor.threshold, 0);
    setParam(nodes.compressor.ratio, 1);
    setParam(nodes.makeupGain.gain, 1);
  }
}

export function attachAudioDspChain(
  ctx: BaseAudioContext,
  source: AudioNode,
  destination: AudioNode,
  fx: AudioEffectsConfig
): DspNodes {
  const nodes = createDspNodes(ctx);
  source.connect(nodes.cleanHp);
  nodes.makeupGain.connect(destination);
  applyDspSettings(nodes, fx);
  return nodes;
}

// Guard WeakMap so each HTMLMediaElement is only wrapped once with createMediaElementSource
const attachedElements = new WeakMap<
  HTMLMediaElement,
  { ctx: AudioContext; nodes: DspNodes }
>();

export function syncLiveElementDsp(
  el: HTMLMediaElement | null | undefined,
  fx: AudioEffectsConfig
): void {
  if (!el || typeof window === "undefined") return;
  const anyActive = Boolean(
    fx.audioClean ||
      fx.denoise ||
      fx.dereverb ||
      fx.enhanceSpeech ||
      fx.deesser ||
      fx.dehum ||
      fx.loudness
  );

  const existing = attachedElements.get(el);
  if (existing) {
    if (existing.ctx.state === "suspended") {
      existing.ctx.resume().catch(() => {});
    }
    applyDspSettings(existing.nodes, fx, existing.ctx.currentTime);
    return;
  }
  if (!anyActive) return;

  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const source = ctx.createMediaElementSource(el);
    const nodes = attachAudioDspChain(ctx, source, ctx.destination, fx);
    attachedElements.set(el, { ctx, nodes });
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  } catch {
    // CORS-restricted remote video cannot be tapped live; export OfflineAudioContext still processes Blob cleanly!
  }
}
