import { test, expect } from '@playwright/test';

// Runs on both the desktop and mobile projects (see playwright.config.ts),
// so every assertion is a usability check across both form factors.

test('home lists the newest episode and links through to its page', async ({ page }) => {
  // Drift-proof: target the first (newest) card rather than a hardcoded episode, since the
  // catalog grows and the homepage only renders the newest few cards visible.
  await page.goto('/');
  const firstCard = page.locator('#catalog > .sale-card').first();
  await expect(firstCard).toBeVisible();
  const href = await firstCard.getAttribute('href');
  expect(href).toMatch(/^\/ep\//);
  await firstCard.click();
  await expect(page).toHaveURL(new RegExp(href!.replace(/\//g, '\\/')));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('episode page shows the top lot and ledger prices', async ({ page }) => {
  await page.goto('/ep/the-2026-movie-auction-returns');
  // Top lot (Behemoth! $715) appears in both the hero summary and the ledger — scope to the ledger row.
  const topLot = page.locator('.lot--top');
  await expect(topLot.locator('.lot__title')).toContainText('Behemoth!');
  await expect(topLot.locator('.lot__price')).toHaveText('$715');
  await expect(page.getByText('Whalefall')).toBeVisible();
  await expect(page.getByText(/at the hammer/)).toBeVisible();
});

test('episode embeds Spotify, TMDb links, and posters', async ({ page }) => {
  await page.goto('/ep/the-2026-movie-auction-returns');
  await expect(page.locator('iframe[src*="open.spotify.com/embed/episode"]')).toHaveCount(1);
  await expect(page.locator('.lot__title a[href*="themoviedb.org/movie"]').first()).toBeVisible();
  await expect(page.locator('.lot__poster img').first()).toBeVisible();
});

test('roundtable episode renders its segments (picks, interview, top five)', async ({ page }) => {
  await page.goto('/ep/the-10-best-movies-of-2026-so-far');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('10 Best Movies');
  // list segment: per-critic picks with a "Picked by" byline
  await expect(page.locator('.pick-card__by').filter({ hasText: 'Picked by' }).first()).toBeVisible();
  // interview segment: the guest byline surfaces as a card
  await expect(page.getByText(/John Early/).first()).toBeVisible();
  // top-five segment: its heading and ranked bylines ("No. 1")
  await expect(page.getByText("Sean's running top five")).toBeVisible();
  await expect(page.locator('.pick-card__by').filter({ hasText: 'No. 1' }).first()).toBeVisible();
  await expect(page.locator('iframe[src*="open.spotify.com/embed/episode"]')).toHaveCount(1);
  // no auction furniture leaked into a non-auction episode
  await expect(page.locator('.board')).toHaveCount(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('episode credits preserve guest appearances without labeling them as hosts (#627)', async ({ page }) => {
  const episode = '/ep/best-picture-power-rankings-and-the-winners-and-losers-of-th';
  await page.goto(episode);
  const credits = page.locator('.cover .credits');
  await expect(credits.locator('a')).toHaveText([
    'Sean Fennessey', 'Amanda Dobbins', 'Mike Leigh', 'Yasi Salek', 'Jack Sanders',
  ]);
  await expect(page.getByText('In conversation with Mike Leigh', { exact: true })).toBeVisible();
  await expect(page.getByText('Picked by Yasi Salek', { exact: true })).toHaveCount(5);

  for (const name of ['Mike Leigh', 'Yasi Salek']) {
    await page.goto(episode);
    await credits.getByRole('link', { name, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    await expect(page.locator('.cover .eyebrow')).toHaveText(/^Participant · \d+ episodes?$/);
    await expect(page.locator(`a[href="${episode}"]`)).toBeVisible();
    await expect(page.getByRole('link', { name: 'All hosts & guests' })).toBeVisible();
  }
});

test('no horizontal overflow (responsive fits the viewport)', async ({ page }) => {
  await page.goto('/ep/the-2026-movie-auction-returns');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

test('tap targets: episode links are large enough to tap', async ({ page }) => {
  // Drift-proof: target the first (newest) card, not a hardcoded episode — the catalog grows
  // and the homepage only renders the newest few cards.
  await page.goto('/');
  const box = await page.locator('#catalog > .sale-card').first().boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44); // iOS min tap target
});

test('most-mentioned page ranks films by episode count, ties sharing a rank', async ({ page }) => {
  await page.goto('/movies');
  await page.getByRole('link', { name: 'most mentioned' }).click();
  await expect(page).toHaveURL(/\/movies\/most-mentioned/);
  const counts = (await page.locator('.movie__count').allTextContents()).map((t) => parseInt(t, 10));
  const ranks = (await page.locator('.movie__rank').allTextContents()).map(Number);
  expect(counts.length).toBeGreaterThan(100);
  expect(counts).toEqual([...counts].sort((a, b) => b - a));
  ranks.forEach((r, i) => expect(r).toBe(i && counts[i] === counts[i - 1] ? ranks[i - 1] : i + 1));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
