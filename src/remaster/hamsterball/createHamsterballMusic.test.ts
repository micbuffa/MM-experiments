import { describe, expect, it, vi } from 'vitest';
import { createHamsterballMusic, isTrackLoop } from './createHamsterballMusic';

function fixture() {
  const nodes: Array<AudioBufferSourceNode> = [];
  const context = {
    createBufferSource() {
      const node = {
        start: vi.fn(),
        stop: vi.fn(),
        disconnect: vi.fn(),
        connect: vi.fn(),
        loop: false,
        loopStart: 0,
        loopEnd: 0,
        buffer: null,
      } as unknown as AudioBufferSourceNode;
      nodes.push(node);
      return node;
    },
  } as unknown as AudioContext;
  const track = {
    buffer: { duration: 53.312 } as AudioBuffer,
    loop: { loopStart: 13.32244897959185, loopEnd: 53.312 },
  };
  return { nodes, context, track, destination: {} as AudioNode };
}

describe('original Hamsterball music', () => {
  it('plays the original intro once and loops only the tracker loop region', async () => {
    const f = fixture();
    const music = createHamsterballMusic(
      f.context,
      f.destination,
      async () => f.track,
    );
    await music.play(2);
    expect(f.nodes[0]).toMatchObject({
      loop: true,
      loopStart: f.track.loop.loopStart,
      loopEnd: 53.312,
    });
    expect(f.nodes[0]!.start).toHaveBeenCalledOnce();
    music.stop();
    expect(f.nodes[0]!.stop).toHaveBeenCalledOnce();
    expect(f.nodes[0]!.disconnect).toHaveBeenCalledOnce();
    music.dispose();
    music.dispose();
  });

  it('invalidates pending loads on course change, stop, and disposal', async () => {
    const f = fixture();
    const pending: Array<(track: typeof f.track) => void> = [];
    const music = createHamsterballMusic(
      f.context,
      f.destination,
      () => new Promise((resolve) => pending.push(resolve)),
    );
    const first = music.play(1);
    const second = music.play(2);
    pending[1]!(f.track);
    await second;
    pending[0]!(f.track);
    await first;
    expect(f.nodes).toHaveLength(1);
    const third = music.play(1);
    music.stop();
    pending[2]!(f.track);
    await third;
    const fourth = music.play(1);
    music.dispose();
    pending[3]!(f.track);
    await fourth;
    await music.play(1);
    expect(f.nodes).toHaveLength(1);
  });

  it('handles missing music and loader failures without an unhandled rejection', async () => {
    const f = fixture();
    await createHamsterballMusic(
      f.context,
      f.destination,
      async () => null,
    ).play(1);
    await createHamsterballMusic(f.context, f.destination, async () => {
      throw new Error('decode');
    }).play(1);
    expect(f.nodes).toHaveLength(0);
    expect(isTrackLoop(f.track.loop, f.track.buffer.duration)).toBe(true);
    for (const value of [
      null,
      {},
      { loopStart: -1, loopEnd: 2 },
      { loopStart: 2, loopEnd: 1 },
      { loopStart: 0, loopEnd: Infinity },
      { loopStart: 0, loopEnd: 90 },
    ]) {
      expect(isTrackLoop(value, 54)).toBe(false);
    }
  });
});
