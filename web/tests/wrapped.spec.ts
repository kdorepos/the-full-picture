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

test('the two Top Fives align by film, the chair opens and the archive rewinds', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/wrapped/2026#agreement');
  const pair = page.locator('#agreement');
  await expect(pair.locator('.round:visible .match')).toHaveCount(6);
  await pair.getByRole('button', { name:'Align matches' }).click();
  const aligned = await pair.locator('.round:visible .match').evaluateAll(links =>
    links.every(a => links.some(b => b!==a && b.getAttribute('href')===a.getAttribute('href') &&
      Math.abs(b.getBoundingClientRect().left-a.getBoundingClientRect().left)<1)));
  expect(aligned).toBe(true);
  await pair.getByRole('button', { name:'December' }).click();
  await expect(pair.locator('.round:visible .match')).toHaveCount(2);
  await expect(pair.locator('.round:visible .fine')).toContainText('You Can See Everything');
  await expect(page.locator('#double-bill')).toBeHidden();
  await page.locator('.chair-button').click();
  await expect(page.locator('#double-bill')).toBeVisible();
  await expect(page.locator('#double-bill a')).toHaveCount(2);
  await expect(page.locator('#double-bill img').first()).toHaveAttribute('alt','28 Years Later');
  await page.locator('.chair-button').click();
  await expect(page.locator('#double-bill')).toBeHidden();
  await expect(page.locator('#rewind li strong')).toHaveText(['977','4','5','2','2','3','3','2']);
  await page.locator('#rewind summary').click();
  await expect(page.locator('#rewind .leader')).toHaveCount(5);
  await expect(page.locator('#rewind .leader').filter({hasText:'With Chris Ryan'})).toHaveCount(4);
});

test('auction receipts and five purchases stay within the reader budget', async ({ page }) => {
  await page.emulateMedia({ reducedMotion:'reduce' });
  await page.goto('/wrapped/2026#auction');
  const receipt = page.locator('.receipt:visible');
  await expect(receipt.locator('td:last-child')).toHaveText(['$5','$72','$926','$715']);
  for (const [i, amount] of ['$0','$0','$926','$1,718','$110'].entries()) {
    await page.locator('.auction-story button').nth(i).click();
    await expect(receipt.locator('.receipt-foot')).toContainText(amount);
  }
  const game = page.locator('#challenge');
  const lot = (name:string) => game.locator('.lots button').filter({hasText:name});
  await game.locator('summary').click();
  await expect(game.locator('.lots button')).toHaveCount(30);
  await lot('The Odyssey').click();
  await expect(lot('Behemoth')).toBeDisabled();
  await expect(game.locator('.tally')).toContainText('$74 left');
  await lot('The Odyssey').click();
  for (const name of ['Behemoth','Wild Horse Nine','Resident Evil','Paper Tiger','Toy Story 5']) await lot(name).click();
  await expect(game.locator('.points')).toContainText('4 out of 5');
  await expect(game.locator('.tally')).toContainText('$97 left');
  await expect(game.locator('.lots button:enabled')).toHaveCount(5);
  await lot('Toy Story 5').click();
  await expect(game.locator('.points')).toBeEmpty();
  await game.locator('.reset').click();
  await expect(game.locator('.tally')).toContainText('$1,000 left');
  await expect(game.locator('.lots button:enabled')).toHaveCount(30);
  expect(await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('watchlists export and five unique films make a ranked, downloadable poster', async ({ page }) => {
  await page.emulateMedia({ reducedMotion:'reduce' });
  await page.goto('/wrapped/2026#watchlist');
  const list = page.locator('#watchlist');
  await list.locator('summary').click();
  for (let i=0;i<5;i++) {
    await list.locator('select').selectOption({index:i});
    const ids = await list.locator('ol:visible a').evaluateAll(as => as.map(a => a.getAttribute('href')!.split('/').pop()));
    expect(new Set(ids).size).toBe(i===0?18:5);
    const href = await list.locator('[download]:visible').getAttribute('href');
    const rows = decodeURIComponent(href!.split(',')[1]).trimEnd().split('\r\n');
    expect(rows.shift()).toBe('Title,Year,tmdbID');
    expect(rows.map(row=>row.split(',').pop())).toEqual(ids);
  }
  const maker = page.locator('#your-five');
  await maker.locator('summary').click();
  await expect(maker.locator('#film-count')).toContainText('From the panel');
  const add = async (title:string) => {
    await maker.locator('input').fill(title);
    await maker.locator('.matches button').first().click();
  };
  await add('The Godfather 1972');
  await maker.locator('input').fill('The Godfather 1972');
  await expect(maker.locator('.matches button')).toHaveCount(0);
  for (const name of ['The Odyssey 2026','Club Kid','Paper Tiger 2026','Resident Evil 2026']) await add(name);
  await expect(maker.locator('.order li')).toHaveCount(5);
  await maker.getByRole('button',{name:'Move Club Kid up'}).click();
  await expect(maker.locator('.order li').nth(1)).toContainText('Club Kid');
  await maker.getByRole('button',{name:'Remove Club Kid'}).click();
  await expect(maker.locator('[download]')).toBeHidden();
  await add('Wild Horse Nine');
  const file = page.waitForEvent('download');
  await maker.locator('[download]').click();
  expect((await file).suggestedFilename()).toBe('my-top-five-2026.png');
  expect(await maker.locator('[download]').evaluate(async el => {
    const img = new Image();
    img.src = el.getAttribute('href')!;
    await img.decode();
    return [img.naturalWidth,img.naturalHeight];
  })).toEqual([1080,1350]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('closing credits support pause, skip and a reduced motion screening', async ({ page }) => {
  await page.goto('/wrapped/2026#end-credits');
  const roll = page.locator('#end-credits');
  await expect(roll.locator('.cast li')).toHaveCount(76);
  const start = roll.locator('[data-roll]');
  await start.click();
  await expect(start).toHaveText('Pause credits');
  await start.click();
  await expect(start).toHaveText('Resume credits');
  await start.click();
  await roll.locator('[data-skip]').click();
  const urls = await page.locator('.bonus a').evaluateAll(links => links.map(a=>(a as HTMLAnchorElement).href));
  await expect(roll.locator('.screening a')).toBeVisible();
  expect(urls).toContain(await roll.locator('.screening a').getAttribute('href'));
  await page.emulateMedia({reducedMotion:'reduce'});
  await start.click();
  await expect(roll.locator('details li:visible')).toHaveCount(77);
  await expect(roll.locator('.screening a')).toBeVisible();
});

test('a direct poster link opens the editor and the auction shortcut opens the game', async ({ page }) => {
  await page.emulateMedia({ reducedMotion:'reduce' });
  await page.goto('/wrapped/2026#your-five');
  await expect(page.locator('#film-query')).toBeVisible();
  await expect(page.locator('#film-count')).toContainText('From the panel');
  await page.locator('#film-query').fill('Jaws 1975');
  await expect(page.locator('.matches button').first()).toContainText('Jaws (1975)');
  await page.locator('.intro a[href="#challenge"]').click();
  await expect(page.locator('.lots button').first()).toBeVisible();
});
