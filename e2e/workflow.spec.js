import { expect, test } from '@playwright/test';

test('finder posts an item, claimant submits proof, and finder records its return', async ({ page, browser, baseURL }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Post an item' }).click();
  const post = page.getByRole('dialog');
  await post.getByLabel('Item name').fill('Striped tote bag');
  await post.getByLabel('Category', { exact: true }).selectOption('Accessories');
  await post.getByLabel('Found at').fill('Music Room');
  await post.getByLabel('Description').fill('A canvas bag found at the practice room entrance.');
  await post.getByLabel('Photo').setInputFiles('public/photos/keys.jpg');
  await post.getByRole('button', { name: 'Publish listing' }).click();
  await expect(post.getByRole('heading', { name: 'Your item is on the board' })).toBeVisible();
  await expect(post.getByLabel('Listing access code')).toHaveValue(/^[a-f\d]{48}$/);
  await post.getByRole('button', { name: 'Back to the board' }).click();
  await page.getByRole('link', { name: 'My listings' }).click();
  await expect(page.getByRole('button', { name: 'Striped tote bag' })).toBeVisible();

  const claimant = await browser.newPage({ baseURL });
  try {
    await claimant.goto('/');
    await claimant.getByRole('searchbox').fill('music room');
    await claimant.getByRole('button', { name: 'Striped tote bag' }).click();
    const claimDialog = claimant.getByRole('dialog');
    await claimDialog.getByLabel('Your name').fill('Demo Claimant');
    await claimDialog.getByLabel('Your email').fill('claimant@example.test');
    await claimDialog.getByLabel('How can the finder tell').fill('There is a yellow flower patch inside.');
    await claimDialog.getByRole('button', { name: 'Send claim' }).click();
    await expect(claimDialog.getByRole('status')).toContainText('Claim sent');

    await page.reload();
    await page.getByRole('button', { name: 'Striped tote bag' }).click();
    const manage = page.getByRole('dialog');
    await manage.getByRole('button', { name: 'Review claims' }).click();
    await expect(manage.getByText('There is a yellow flower patch inside.')).toBeVisible();
    await manage.getByRole('button', { name: 'Confirm return to Demo Claimant' }).click();
    await expect(manage.getByRole('status')).toContainText('Return recorded');
    await page.keyboard.press('Escape');
    await page.getByLabel('Filter by status').selectOption('Returned');
    await expect(page.getByRole('button', { name: 'Striped tote bag' })).toBeVisible();

    await claimant.reload();
    await claimant.getByRole('button', { name: 'Striped tote bag' }).click();
    await expect(claimant.getByRole('dialog').getByText('This item has been returned to its owner.')).toBeVisible();
  } finally {
    await claimant.close();
  }
});

test('responsive board, persistent theme, and search feedback', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Black wireless headphones' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('searchbox').fill('zzzz');
  await expect(page.getByRole('heading', { name: 'No matching items' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('button', { name: 'Black wireless headphones' })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 480 });
  const listing = page.getByRole('button', { name: 'Black wireless headphones' });
  await listing.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Close dialog' })).toBeFocused();
  await expect(dialog).toHaveCSS('overscroll-behavior-y', 'contain');
  const send = dialog.getByRole('button', { name: 'Send claim' });
  await send.scrollIntoViewIfNeeded();
  await expect(send).toBeInViewport();
  expect(await dialog.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(listing).toBeFocused();
});

test('capture demo board', async ({ page }) => {
  test.skip(!process.env.FOUNDIT_SCREENSHOTS, 'Optional screenshots for the README.');
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Black wireless headphones' })).toBeVisible();
  await page.locator('img').evaluateAll(images => Promise.all(images.map(image => {
    image.loading = 'eager';
    return image.decode();
  })));
  await page.setViewportSize({ width: 1440, height: 1120 });
  await page.screenshot({ path: 'docs/board.png' });
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await page.screenshot({ path: 'docs/board-dark.png' });
});
