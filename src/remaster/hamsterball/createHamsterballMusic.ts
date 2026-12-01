import {
  HAMSTERBALL_ASSET_BASE,
  HAMSTERBALL_AVAILABLE,
} from './hamsterballAssetPaths';
interface TrackLoop {
  readonly loopStart: number;
  readonly loopEnd: number;
}

/** One owned source; asynchronous course changes can never revive an old song. */
export function createHamsterballMusic(
  context: AudioContext,
  destination: AudioNode,
  load: (
    level: number,
  ) => Promise<{ buffer: AudioBuffer; loop: TrackLoop } | null> = async (
    level,
  ) => {
    if (!HAMSTERBALL_AVAILABLE) return null;
    const base = `${HAMSTERBALL_ASSET_BASE}Music/level${level}`;
    const [audio, metadata] = await Promise.all([
      fetch(`${base}.wav`),
      fetch(`${base}.json`),
    ]);
    if (!audio.ok || !metadata.ok) return null;
    const loop: unknown = await metadata.json();
    const buffer = await context.decodeAudioData(await audio.arrayBuffer());
    if (!isTrackLoop(loop, buffer.duration)) return null;
    return { buffer, loop };
  },
) {
  let source: AudioBufferSourceNode | undefined;
  let generation = 0;
  let disposed = false;
  function stop() {
    generation++;
    source?.stop();
    source?.disconnect();
    source = undefined;
  }
  return {
    async play(level: number): Promise<void> {
      if (disposed) return;
      stop();
      const token = generation;
      try {
        const track = await load(level);
        if (!track || disposed || token !== generation) return;
        source = context.createBufferSource();
        source.buffer = track.buffer;
        source.loop = true;
        source.loopStart = track.loop.loopStart;
        source.loopEnd = track.loop.loopEnd;
        source.connect(destination);
        source.start();
      } catch {
        // Optional local music is absent in production; never invent a replacement.
      }
    },
    stop,
    dispose() {
      disposed = true;
      stop();
    },
  };
}

export function isTrackLoop(
  value: unknown,
  duration: number,
): value is TrackLoop {
  if (typeof value !== 'object' || value === null) return false;
  if (!('loopStart' in value) || !('loopEnd' in value)) return false;
  return (
    typeof value.loopStart === 'number' &&
    typeof value.loopEnd === 'number' &&
    Number.isFinite(value.loopStart) &&
    Number.isFinite(value.loopEnd) &&
    value.loopStart >= 0 &&
    value.loopEnd > value.loopStart &&
    value.loopEnd <= duration + 1 / 44100
  );
}
