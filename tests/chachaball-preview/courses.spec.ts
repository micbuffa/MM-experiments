import { expect, test } from '@playwright/test';
for (const course of [
  'Beginner Race',
  'Cascade Race',
  'Intermediate Race',
  'Dizzy Race',
  'Tower Race',
  'Up Race',
  'Neon Race',
  'Expert Race',
])
  test(`published ${course} loads geometry, textures, sounds and original music without local routes`, async ({
    page,
  }) => {
    const errors: string[] = [],
      failures: string[] = [],
      requests: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('request', (r) => requests.push(r.url()));
    page.on('response', (r) => {
      if (
        r.url().includes('/chachaball/') &&
        (r.status() >= 400 ||
          (/\.(png|jpg|bmp)$/i.test(r.url()) &&
            !r.headers()['content-type']?.startsWith('image/')))
      )
        failures.push(`${r.status()} ${r.url()}`);
    });
    await page.addInitScript(() => {
      const songs: number[] = [];
      Object.assign(window, { releaseSongs: songs });
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (
        when = 0,
        offset = 0,
        duration?: number,
      ) {
        if (this.loop && this.buffer && this.buffer.duration > 20)
          songs.push(this.buffer.duration);
        if (duration === undefined) start.call(this, when, offset);
        else start.call(this, when, offset, duration);
      };
    });
    await page.goto('./');
    await expect(page.locator('.hb-course-row')).toHaveCount(8);
    await expect(page.locator('#hud-status')).toHaveText('ATTRACT');
    await expect(page.locator('#btn-hamsterball-menu')).toBeVisible();
    await page.locator('#btn-hamsterball-menu').click();
    await page
      .locator('.hb-course-row')
      .filter({ hasText: course })
      .getByRole('button', { name: '1P', exact: true })
      .click();
    await expect(page.locator('#hud-level-label')).toContainText(
      course.toUpperCase(),
      { timeout: 15000 },
    );
    await page.keyboard.press('Space');
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { releaseSongs: number[] }).releaseSongs
              .length,
        ),
      )
      .toBeGreaterThan(0);
    await expect(page.locator('#hud-status')).not.toContainText('ERROR');
    await page.waitForLoadState('networkidle');
    expect(requests.some((r) => r.includes('/__local-roms/'))).toBe(false);
    expect(requests.some((r) => r.includes('/chachaball/Levels/'))).toBe(true);
    expect(requests.some((r) => r.includes('/chachaball/Sounds/'))).toBe(true);
    expect(failures).toEqual([]);
    expect(errors).toEqual([]);
  });

for (const arena of [
  {
    name: 'Dizzy Arena',
    key: 'dizzyArenaUnlocked',
    button: '#btn-hb-dizzy-arena',
  },
  {
    name: 'Tower Arena',
    key: 'towerArenaUnlocked',
    button: '#btn-hb-tower-arena',
  },
  { name: 'Up Arena', key: 'upArenaUnlocked', button: '#btn-hb-up-arena' },
  {
    name: 'Expert Arena',
    key: 'expertArenaUnlocked',
    button: '#btn-hb-expert-arena',
  },
  {
    name: 'Neon Arena',
    key: 'neonArenaUnlocked',
    button: '#btn-hb-neon-arena',
  },
])
  test(`published ${arena.name} opens in two-player mode after an existing unlock`, async ({
    page,
  }) => {
    await page.addInitScript(
      (key) =>
        localStorage.setItem(
          'chachaball.progress.v1',
          JSON.stringify({
            version: 1,
            difficulty: 'normal',
            dizzyArenaUnlocked: false,
            [key]: true,
          }),
        ),
      arena.key,
    );
    const failures: string[] = [];
    page.on('response', (r) => {
      if (
        r.url().includes('/chachaball/') &&
        (r.status() >= 400 ||
          (/\.(png|jpg|bmp)$/i.test(r.url()) &&
            !r.headers()['content-type']?.startsWith('image/')))
      )
        failures.push(r.url());
    });
    await page.goto('./');
    await expect(page.locator('.hb-course-row')).toHaveCount(8);
    await page.locator('#btn-hamsterball-menu').click();
    await page.locator(arena.button).click();
    await expect(page.locator('#hud-level-label')).toContainText(
      arena.name.toUpperCase(),
    );
    await expect(page.locator('#btn-players')).toHaveText('Mode: 2P');
    await page.keyboard.press('Space');
    await page.waitForLoadState('networkidle');
    const scoreBackground = await page
      .locator('#hud-score')
      .evaluate((e) => getComputedStyle(e.parentElement!).backgroundImage);
    expect(scoreBackground).toContain('/chachaball/Textures/ScoreBall.png');
    expect(scoreBackground).not.toContain('/assets/chachaball/');
    expect(failures).toEqual([]);
  });

test('published two-player race starts both views and keeps playing after resize', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto('./');
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
  await expect(page.locator('#hud-status')).toHaveText('ATTRACT');
  await page.locator('#btn-hamsterball-menu').click();
  await page
    .locator('.hb-course-row')
    .filter({ hasText: 'Beginner Race' })
    .getByRole('button', { name: '2P', exact: true })
    .click();
  await expect(page.locator('#btn-players')).toHaveText('Mode: 2P');
  await expect(page.locator('#hud-status')).toHaveText('CHACHA & DÉDÉ', {
    timeout: 15000,
  });
  await page.keyboard.press('Space');
  await expect(page.locator('#hud-status')).toHaveText('PLAYING');
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: '/tmp/chachaball-published-split-screen.png' });
  await page.setViewportSize({ width: 800, height: 900 });
  await expect(page.locator('#hud-status')).toHaveText('PLAYING');
  await expect(page.locator('#hud-p2-block')).toBeVisible();
  expect(errors).toEqual([]);
});
