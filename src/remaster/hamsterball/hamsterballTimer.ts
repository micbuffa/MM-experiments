/** Native TIME is centiseconds;0x40ffcb removes one per11ms logic update. */
export function hamsterballCountdown(
  remainingSeconds: number,
  nativeUpdates: number,
): number {
  return (
    Math.max(
      0,
      Math.round(remainingSeconds * 100) - Math.max(0, nativeUpdates),
    ) / 100
  );
}
/** Native0x42d542: first two races reset the pool; subsequent races add to it. */
export function hamsterballTimeCarry(
  nextRaceNumber: number,
  remainingSeconds: number,
): number {
  return nextRaceNumber <= 2
    ? 0
    : Math.max(0, Math.round(remainingSeconds * 100)) / 100;
}
