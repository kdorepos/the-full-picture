import { expect, test } from '@playwright/test';

test('Wrapped connects the 2026 feed, film lists and episode archive', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('link', { name: 'Wrapped' }).click();
  await expect(page).toHaveURL(/\/wrapped\/2026\/?$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('2026 Wrapped');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://thefullpicture.app/wrapped-2026.jpg');
  await expect(page.locator('.spin').first()).toHaveCSS('animation-name', 'none');
  await page.getByRole('link', { name: 'Start the show' }).click();
  await expect(page.locator('.counter strong')).toHaveText('237:53:20');
  await expect(page.locator('.wave i')).toHaveCount(112);
  await expect(page.locator('.wave .long')).toHaveCount(60);
  const episode = page.locator('.selection a');
  await expect(episode).toContainText('Dune3Day');
  const slider = page.getByRole('slider');
  await slider.press('Home');
  await expect(episode).toContainText('Jan 2');
  await expect(page.getByRole('button', { name: 'Previous episode' })).toBeDisabled();
  await page.getByRole('button', { name: 'Next episode' }).click();
  await expect(episode).toContainText('Jan 6');
  await slider.press('End');
  await expect(episode).toHaveAttribute('href', '/ep/the-2023-movie-draft');

  await page.getByRole('navigation', { name: 'Wrapped chapters' }).getByText('Films').click();
  const films = page.locator('.posters li:visible');
  await expect(films).toHaveCount(5);
  await expect(films.locator('.rank')).toHaveText(['#1', '#2', '#3', '#3', '#5']);
  await expect(films.first()).toContainText('62 episodes');
  await page.getByRole('button', { name: 'In all 12 months' }).click();
  await expect(films).toHaveCount(8);
  await expect(films.filter({hasText:'The Odyssey'})).toHaveCount(0);
  await page.getByRole('button', { name: 'Most mentioned' }).click();
  await expect(films).toHaveCount(5);
  await expect(page.locator('.site-grid .bars li')).toHaveCount(6);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('the finale reveals comparable pageview totals and the six post-credit links', async ({ page, isMobile }) => {
  await page.goto('/wrapped/2026#finale');
  await expect(page.locator('.result')).toBeHidden();
  await page.locator(isMobile ? '[data-pick="list"]' : '[data-pick="drafts"]').click();
  await expect(page.locator('.result h3')).toContainText('The Top Five won by 18 views');
  await expect(page.locator('.score b')).toHaveText(['3,128', '3,110']);
  await page.locator('.result summary').click();
  await expect(page.locator('.result .drafts a')).toHaveCount(13);
  await page.locator('.bonus summary').click();
  await expect(page.locator('.bonus a')).toHaveCount(6);
  await expect(page.locator('.sources').last().getByText('How we counted')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('the third chair preserves ties and reranks guests for each episode selection', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/wrapped/2026#guests');
  const chapter = page.locator('#guests');
  await expect(page.locator('.contents a[href="#guests"]')).toHaveAttribute('aria-current', 'location');
  await expect(page.locator('.wrapped section .rubric')).toHaveText([/^01/, /^02/, /^03/, /^04/, /^05/, /^06/]);
  await expect(chapter.locator('.chair use').first()).toHaveCSS('animation-name', 'none');

  const guests = chapter.locator('.guest-list:visible li');
  await expect(guests.locator('span')).toHaveText(['#1', '#2', '#3', '#3', '#5', '#5', '#5', '#8', '#9', '#9', '#9', '#9']);
  await expect(guests.locator('b')).toHaveText(['35', '7', '6', '6', '5', '5', '5', '3', '2', '2', '2', '2']);
  await expect(guests.first().locator('a')).toHaveAttribute('href', '/host/chris-ryan');

  await chapter.getByRole('button', { name: 'With both hosts' }).click();
  await expect(guests).toHaveCount(11);
  await expect(guests.first().locator('b')).toHaveText('25');
  await chapter.getByRole('button', { name: 'No drafts' }).press('Enter');
  await expect(guests).toHaveCount(10);
  await expect(guests.first().locator('b')).toHaveText('22');
  await expect(guests.nth(2)).toContainText('Tracy Letts');
  await chapter.getByRole('button', { name: 'All episodes' }).click();
  await expect(guests).toHaveCount(12);
  await expect(chapter.locator('aside img')).toHaveCount(2);
  await expect(page.locator('#site .copy')).toContainText('45,594 pageviews');
  await expect(page.locator('#site .copy a').first()).toHaveAttribute('href', '/ep/the-diane-keaton-hall-of-fame');
  await expect(page.locator('#site .copy a').last()).toHaveAttribute('href', /the-invite-is/);
  await expect(page.locator('#site a[href^="/movie/"]')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
