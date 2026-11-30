import { createHamsterballMusic } from './createHamsterballMusic';
import type { RemasterEvent } from '../engine/remasterSimulation';

export interface HamsterballAudioController {
  unlock(): void;
  setMuted(muted: boolean): void;
  setMix(music: number, sfx: number): void;
  setMusicEnabled(enabled: boolean): void;
  playTheme(levelNumber: number): void;
  stop(): void;
  updateRolling(speed: number, grounded: boolean): void;
  updateAmbient(wheel: number, glue: number): void;
  handleEvents(events: readonly RemasterEvent[]): void;
  dispose(): void;
}

const HB_OGG_FILES = [
  'DropIn',
  'Popout',
  'Bumper',
  'PipeBump1',
  'PipeBump2',
  'PipeBump3',
  'Collide',
  'Zoopdown',
  'BallBreak',
  'BallBreakSmall',
  'tweet',
  'Bell',
  'Bing',
  'Unlock',
  'BonusPop',
  'Whistle',
  'Snap',
  'Roll',
  'Popup',
  'GearClank',
  'BridgeSlam',
  'PlatformTick',
  'GlueStuck',
  'WheelCreak',
  'bubble1',
  'bubble2',
] as const;

type HbSoundKey = (typeof HB_OGG_FILES)[number];

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Dedicated WebAudio music & SFX controller for Hamsterball courses.
 * - In local dev (`import.meta.env.DEV`), preloads authentic `.ogg` sound
 *   effects from `/__local-roms/hamsterball/Sounds/` when available.
 * - Automatically falls back to cheerful synthesized Hamsterball-style SFX
 *   (also used on browsers without OGG Vorbis decode, such as iOS Safari).
 * - Plays the local original MO3 renders, including their tracker intro/loop points.
 */
export function createHamsterballAudio(): HamsterballAudioController {
  let ctx: AudioContext | undefined;
  let masterGain: GainNode | undefined;
  let musicBus: GainNode | undefined;
  let sfxBus: GainNode | undefined;
  let rollSource: AudioBufferSourceNode | undefined;
  let rollOsc: OscillatorNode | undefined;
  let rollGain: GainNode | undefined;
  let rollFilter: BiquadFilterNode | undefined;

  let muted = false;
  let musicEnabled = true;
  let musicVol = 0.52;
  let sfxVol = 1.25;
  let playingTheme = false;
  let nativeMusic: ReturnType<typeof createHamsterballMusic> | undefined;
  let preloadStarted = false;
  let disposed = false;
  let lastBounceMs = 0;

  const buffers = new Map<HbSoundKey, AudioBuffer>();
  const ambient = new Map<
    'WheelCreak' | 'GlueStuck',
    { source: AudioBufferSourceNode; gain: GainNode }
  >();
  function stopAmbient() {
    for (const voice of ambient.values()) {
      voice.source.stop();
      voice.source.disconnect();
      voice.gain.disconnect();
    }
    ambient.clear();
  }
  function updateAmbient(wheel: number, glue: number) {
    if (!ctx || !sfxBus || disposed) return;
    for (const [name, volume] of [
      ['WheelCreak', wheel],
      ['GlueStuck', glue],
    ] as const) {
      let voice = ambient.get(name);
      const buffer = buffers.get(name);
      if (!voice && volume > 0 && buffer) {
        const source = ctx.createBufferSource(),
          gain = ctx.createGain();
        source.buffer = buffer;
        source.loop = true;
        source.connect(gain);
        gain.connect(sfxBus);
        gain.gain.value = 0;
        source.start();
        voice = { source, gain };
        ambient.set(name, voice);
      }
      voice?.gain.gain.setTargetAtTime(
        Math.max(0, Math.min(1, volume)),
        ctx.currentTime,
        0.03,
      );
    }
  }

  function ensureContext(): AudioContext | undefined {
    if (disposed || typeof AudioContext === 'undefined') return undefined;
    if (!ctx) {
      ctx = new AudioContext();
      masterGain = ctx.createGain();
      musicBus = ctx.createGain();
      sfxBus = ctx.createGain();
      musicBus.connect(masterGain);
      sfxBus.connect(masterGain);
      masterGain.connect(ctx.destination);
      applyGains();
    }
    return ctx;
  }

  function applyGains() {
    if (!ctx || !masterGain || !musicBus || !sfxBus) return;
    const now = ctx.currentTime;
    masterGain.gain.setTargetAtTime(muted ? 0 : 1, now, 0.015);
    musicBus.gain.setTargetAtTime(
      musicEnabled ? musicVol * 0.34 : 0,
      now,
      0.03,
    );
    sfxBus.gain.setTargetAtTime(sfxVol * 0.85, now, 0.015);
  }

  function startPreload() {
    if (preloadStarted || disposed) return;
    preloadStarted = true;
    if (!import.meta.env.DEV) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    for (const key of HB_OGG_FILES) {
      const url = `/__local-roms/hamsterball/Sounds/${key}.ogg`;
      void fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) =>
          buf && !disposed ? audioCtx.decodeAudioData(buf) : null,
        )
        .then((decoded) => {
          if (decoded && !disposed) {
            buffers.set(key, decoded);
          }
        })
        .catch(() => {
          // Graceful fallback to synthesized SFX when OGG is missing or unsupported.
        });
    }
  }

  function playBuffer(key: HbSoundKey, gain = 1, rate = 1): boolean {
    const audioCtx = ctx;
    const buf = buffers.get(key);
    if (!audioCtx || !sfxBus || !buf || muted) return false;
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = audioCtx.createGain();
    g.gain.value = gain;
    src.connect(g);
    g.connect(sfxBus);
    src.start();
    return true;
  }

  function playSynthTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ) {
    const audioCtx = ctx;
    if (!audioCtx || !sfxBus || muted) return;
    const start = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, freqEnd),
        start + duration,
      );
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(sfxBus);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function stopRollingNodes() {
    try {
      rollSource?.stop();
    } catch {
      /* ignore already stopped */
    }
    try {
      rollOsc?.stop();
    } catch {
      /* ignore already stopped */
    }
    rollSource?.disconnect();
    rollOsc?.disconnect();
    rollFilter?.disconnect();
    rollGain?.disconnect();
    rollSource = undefined;
    rollOsc = undefined;
    rollFilter = undefined;
    rollGain = undefined;
  }

  function ensureRollingNode() {
    const audioCtx = ctx;
    if (!audioCtx || !sfxBus || rollGain) return;
    rollGain = audioCtx.createGain();
    rollGain.gain.value = 0;
    const rollBuf = buffers.get('Roll');
    if (rollBuf) {
      rollSource = audioCtx.createBufferSource();
      rollSource.buffer = rollBuf;
      rollSource.loop = true;
      rollSource.connect(rollGain);
      rollGain.connect(sfxBus);
      rollSource.start();
    } else {
      rollOsc = audioCtx.createOscillator();
      rollOsc.type = 'triangle';
      rollOsc.frequency.value = 95;
      rollFilter = audioCtx.createBiquadFilter();
      rollFilter.type = 'bandpass';
      rollFilter.frequency.value = 260;
      rollFilter.Q.value = 2.0;
      rollOsc.connect(rollFilter);
      rollFilter.connect(rollGain);
      rollGain.connect(sfxBus);
      rollOsc.start();
    }
  }

  return {
    unlock() {
      const audioCtx = ensureContext();
      if (audioCtx && audioCtx.state === 'suspended') {
        void audioCtx.resume().catch(() => {});
      }
      startPreload();
    },

    setMuted(nextMuted: boolean) {
      muted = nextMuted;
      applyGains();
    },

    setMix(music: number, sfx: number) {
      musicVol = Math.max(0, Math.min(2, music));
      sfxVol = Math.max(0, Math.min(2.5, sfx));
      applyGains();
    },

    setMusicEnabled(enabled: boolean) {
      musicEnabled = enabled;
      applyGains();
    },

    playTheme(levelNumber: number) {
      playingTheme = true;
      const audioCtx = ensureContext();
      if (audioCtx && audioCtx.state === 'suspended') {
        void audioCtx.resume().catch(() => {});
      }
      startPreload();
      if (audioCtx && musicBus) {
        nativeMusic ??= createHamsterballMusic(audioCtx, musicBus);
        void nativeMusic.play(levelNumber);
      }
    },

    stop() {
      stopAmbient();
      playingTheme = false;
      nativeMusic?.stop();
      stopRollingNodes();
    },

    updateAmbient,
    updateRolling(speed: number, grounded: boolean) {
      if (!playingTheme || !ctx || muted) {
        if (rollGain && ctx) {
          rollGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
        }
        return;
      }
      // Upgrade from synth fallback to authentic Roll.ogg as soon as decoded.
      if (rollOsc && buffers.has('Roll')) {
        stopRollingNodes();
      }
      if (grounded && speed > 0.65) {
        ensureRollingNode();
        const norm = Math.min(1, (speed - 0.65) / 10);
        const now = ctx.currentTime;
        if (rollSource) {
          rollSource.playbackRate.setTargetAtTime(0.75 + norm * 0.9, now, 0.05);
          rollGain?.gain.setTargetAtTime(0.06 + norm * 0.22, now, 0.05);
        } else if (rollOsc && rollFilter) {
          rollOsc.frequency.setTargetAtTime(85 + norm * 140, now, 0.05);
          rollFilter.frequency.setTargetAtTime(220 + norm * 420, now, 0.05);
          rollGain?.gain.setTargetAtTime(0.02 + norm * 0.07, now, 0.05);
        }
      } else if (rollGain) {
        rollGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      }
    },

    handleEvents(events: readonly RemasterEvent[]) {
      if (!ctx || muted || disposed) return;
      for (const ev of events) {
        if (ev.type === 'hamsterballSfx') {
          playBuffer(ev.sound, ev.gain);
        } else if (ev.type === 'wallBounce' || ev.type === 'impact') {
          const nowMs = performance.now();
          if (nowMs - lastBounceMs < 95) continue;
          lastBounceMs = nowMs;
          const intensity = Math.max(0.25, Math.min(1, ev.intensity));
          if (!playBuffer('Collide', 0.45 + intensity * 0.45)) {
            playSynthTone(240 + intensity * 180, 140, 0.11, 'triangle', 0.22);
          }
        } else if (ev.type === 'marbleClack' || ev.type === 'pvpClack') {
          if (!playBuffer('Collide', 0.75, 1.0)) {
            playSynthTone(420, 260, 0.09, 'sine', 0.24);
          }
        } else if (ev.type === 'shatter') {
          if (!playBuffer('BallBreak', 1))
            playSynthTone(160, 45, 0.25, 'sawtooth', 0.22);
        } else if (ev.type === 'fall') {
          if (!playBuffer('Zoopdown', 0.85, 1.0)) {
            playSynthTone(780, 140, 0.55, 'sine', 0.28);
          }
        } else if (ev.type === 'respawn') {
          if (!playBuffer('DropIn', 0.8, 1.0)) {
            playSynthTone(320, 640, 0.18, 'triangle', 0.24);
          }
        } else if (ev.type === 'dizzy') {
          const played =
            playBuffer('tweet', 0.85, 1.0) ||
            playBuffer('BallBreakSmall', 0.7, 1.0);
          if (!played) {
            playSynthTone(1350, 1820, 0.09, 'sine', 0.2, 0);
            playSynthTone(1500, 1980, 0.09, 'sine', 0.2, 0.11);
          }
        } else if (ev.type === 'catapult') {
          if (!playBuffer('Snap', 0.95, 1.0)) {
            playSynthTone(620, 120, 0.08, 'square', 0.32);
          }
        } else if (ev.type === 'countdownTick') {
          if (!playBuffer('Bing', 0.7, 1.0)) {
            playSynthTone(880, 880, 0.1, 'sine', 0.2);
          }
        } else if (ev.type === 'magicWand') {
          const played =
            playBuffer('BonusPop', 0.85, 1.0) ||
            playBuffer('Whistle', 0.7, 1.0);
          if (!played) {
            [84, 88, 91, 96, 103].forEach((m, i) => {
              playSynthTone(
                midiToHz(m),
                midiToHz(m),
                0.22,
                'triangle',
                0.2,
                i * 0.075,
              );
            });
          }
        } else if (ev.type === 'goal') {
          const played =
            playBuffer('Unlock', 0.9, 1.0) && playBuffer('Bell', 0.7, 1.05);
          if (!played) {
            [72, 76, 79, 84].forEach((m, i) => {
              playSynthTone(
                midiToHz(m),
                midiToHz(m),
                0.3,
                'triangle',
                0.26,
                i * 0.09,
              );
            });
          }
        }
      }
    },

    dispose() {
      stopAmbient();
      if (disposed) return;
      disposed = true;
      playingTheme = false;
      nativeMusic?.stop();
      stopRollingNodes();
      nativeMusic?.dispose();
      buffers.clear();
      void ctx?.close();
      ctx = undefined;
    },
  };
}
