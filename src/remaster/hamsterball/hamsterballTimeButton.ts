/** TIMEBUTTON:0x44ae60 lowers its owner by20 source units, once per level. */
export const UP_TIME_BUTTON_OFFSET = -0.5;

export interface HamsterballTimeBonus {
  pending: number;
  delay: number;
  notice: number;
}

export function initialHamsterballTimeBonus(): HamsterballTimeBonus {
  return { pending: 0, delay: 0, notice: 0 };
}

/** 0x41ebcc:500 centiseconds, label counter100, transfer threshold200. */
export function awardHamsterballTimeBonus(bonus: HamsterballTimeBonus): void {
  bonus.pending = 500;
  bonus.delay = 100;
  bonus.notice = 300;
}

/** Native0x458e20 credits5 centiseconds/update after100 updates of delay.
 * Keep the signed clock while a bonus is pending:0x40ffcb defers timeout.
 */
export function stepHamsterballTimeBonus(
  remainingSeconds: number,
  bonus: HamsterballTimeBonus,
  updates: number,
  frozen: boolean,
): number {
  let clock = Math.round(remainingSeconds * 100);
  for (let n = 0; n < updates; n++) {
    if (!frozen) clock--;
    if (bonus.notice > 0) bonus.notice--;
    if (bonus.delay > 0) bonus.delay--;
    else if (bonus.pending > 0) {
      const credit = Math.min(5, bonus.pending);
      bonus.pending -= credit;
      clock += credit;
    }
    if (bonus.pending === 0) clock = Math.max(0, clock);
  }
  return clock / 100;
}
