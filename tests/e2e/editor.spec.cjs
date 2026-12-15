const { test, expect } = require('@playwright/test');
test.beforeAll(async ({ request }) => {
  await expect.poll(async () => {
    try { return (await (await request.get('/wp-login.php')).text()).includes('id=\"user_login\"'); } catch { return false; }
  }, { timeout: 120000, intervals: [1000, 2000] }).toBe(true);
});
test.beforeEach(async ({ page }) => {
  await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
});
async function login(page) {
  await page.goto('/wp-admin/');
  if (await page.locator('#user_login').count()) {
    await page.locator('#user_login').fill('admin');
    await page.locator('#user_pass').fill('password');
    await page.locator('#wp-submit').click();
  }
  await expect(page.locator('#wpadminbar')).toBeVisible();
}
async function blockPanel(page) {
  await page.waitForFunction(() => window.wp?.data?.select('core/editor')?.getCurrentPostId());
  const close = page.getByRole('button', { name: 'Close', exact: true });
  if (await close.count()) await close.first().click();
  await page.evaluate(() => wp.data.dispatch('core/edit-post').openGeneralSidebar('wordpress-formatter/wpf-sidebar'));
  await expect(page.locator('.wpf-panel')).toBeVisible();
  return page.locator('.wpf-panel');
}
const title = 'ABC(3) １２';
const correctedTitle = 'ＡＢＣ（３） 12';
const text = '予め ABC!? 3 １２ ３．１４ ユーザ ユーザー <a href="https://example.com/a?x=12">Link</a> <code>abc(12)</code>';
const corrected = 'あらかじめ ＡＢＣ！？ ３ 12 3.14 ユーザー ユーザー <a href="https://example.com/a?x=12">Ｌｉｎｋ</a> <code>abc(12)</code>';
test('HTMLの保護と装飾をまたぐ変換', async ({ page }) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/wp-content/plugins/wordpress-formatter/tests/html.html');
  await expect(page.locator('#result')).toContainText('PASS URL');
  expect(errors).toEqual([]);
});
test('ブロック: 校正・取り消し・競合防止・保存・再読込', async ({ page }) => {
  await login(page); await page.goto('/wp-admin/post-new.php');
  const panel = await blockPanel(page);
  await page.evaluate(({ title, text }) => {
    const b = wp.blocks.createBlock;
    wp.data.dispatch('core/editor').editPost({ title });
    wp.data.dispatch('core/block-editor').resetBlocks([
      b('core/paragraph', { content: text }),
      b('core/heading', { content: 'Heading 3' }),
      b('core/image', { url: 'https://example.com/test.jpg', alt: 'image', caption: 'Caption １２' }),
      b('core/group', {}, [b('core/paragraph', { content: 'Nested 3' })]),
      b('core/table', { body: [{ cells: [{ content: 'Table 3', tag: 'td' }, { content: '予め', tag: 'td' }] }] }),
      b('core/code', { content: 'ABC(12)' })
    ]);
  }, { title, text });
  const get = () => page.evaluate(() => ({ title: wp.data.select('core/editor').getEditedPostAttribute('title'), blocks: wp.data.select('core/block-editor').getBlocks() }));
  const before = await get();
  await panel.getByRole('button', { name: 'チェック', exact: true }).click();
  await expect(panel.locator('[role=status]')).toContainText('core/code');
  await panel.getByRole('button', { name: '一括適用', exact: true }).click();
  let after = await get();
  expect(after.title).toBe(correctedTitle);
  expect(after.blocks[0].attributes.content).toBe(corrected);
  expect(after.blocks[1].attributes.content).toBe('Ｈｅａｄｉｎｇ ３');
  expect(after.blocks[2].attributes.caption).toBe('Ｃａｐｔｉｏｎ 12');
  expect(after.blocks[2].attributes.url).toBe('https://example.com/test.jpg');
  expect(after.blocks[3].innerBlocks[0].attributes.content).toBe('Ｎｅｓｔｅｄ ３');
  expect(after.blocks[4].attributes.body[0].cells[1].content).toBe('あらかじめ');
  expect(after.blocks[5].attributes.content).toBe('ABC(12)');
  await expect(panel.locator('[role=status]')).toContainText('0 件');
  await panel.getByRole('button', { name: '直前の修正を戻す' }).click();
  expect((await get()).title).toBe(title);
  expect((await get()).blocks[0].attributes.content).toBe(before.blocks[0].attributes.content);
  await page.evaluate(() => wp.data.dispatch('core/editor').editPost({ title: '手動編集 ABC' }));
  await panel.getByRole('button', { name: '一括適用', exact: true }).click();
  await expect(panel.locator('[role=status]')).toContainText('再チェック');
  expect((await get()).title).toBe('手動編集 ABC');
  await panel.getByRole('button', { name: '一括適用', exact: true }).click();
  await page.evaluate(() => wp.data.dispatch('core/editor').savePost());
  await page.waitForFunction(() => !wp.data.select('core/editor').isSavingPost());
  const id = await page.evaluate(() => wp.data.select('core/editor').getCurrentPostId());
  await page.goto('/wp-admin/post.php?post=' + id + '&action=edit');
  await blockPanel(page);
  after = await get();
  expect(after.title).toBe('手動編集 ＡＢＣ');
  expect(after.blocks[0].attributes.content).toBe(corrected);
  expect(after.blocks.every(b => b.isValid !== false)).toBe(true);
  await expect(page.frameLocator('iframe[name="editor-canvas"]').locator('[data-type="core/paragraph"]').first()).toBeVisible({ timeout: 20000 });
  await page.locator('.wpf-panel').getByRole('button', { name: 'チェック', exact: true }).click();
  await page.screenshot({ path: '.local/block-editor.png' });
});
for (const mode of ['html', 'tmce']) {
  test('クラシック ' + mode + ': 個別・一括・取り消し・保存', async ({ page }) => {
    await login(page); await page.goto('/wp-admin/post-new.php?classic-editor=1&classic-editor__forget=1');
    await expect(page.locator('#wpf-classic')).toBeVisible();
    await page.waitForFunction(() => window.switchEditors && window.tinymce);
    await page.evaluate(mode => switchEditors.go('content', mode), mode);
    if (mode === 'tmce') await page.waitForFunction(() => tinymce.get('content')?.initialized && !tinymce.get('content').isHidden());
    await page.locator('#title').fill(title);
    await page.evaluate(({ mode, text }) => { if (mode === 'html') document.getElementById('content').value = '<p>' + text + '</p>'; else tinymce.get('content').setContent('<p>' + text + '</p>'); }, { mode, text });
    const get = () => page.evaluate(mode => mode === 'html' ? document.getElementById('content').value : tinymce.get('content').getContent(), mode);
    const panel = page.locator('#wpf-classic');
    await panel.getByRole('button', { name: 'チェック', exact: true }).click();
    await panel.getByRole('button', { name: '適用', exact: true }).first().click();
    await expect(page.locator('#title')).toHaveValue('ＡBC(3) １２');
    await panel.getByRole('button', { name: '直前の修正を戻す' }).click();
    await expect(page.locator('#title')).toHaveValue(title);
    await panel.getByRole('button', { name: '一括適用', exact: true }).click();
    await expect(page.locator('#title')).toHaveValue(correctedTitle);
    expect(await get()).toBe('<p>' + corrected + '</p>');
    await expect(panel.locator('[role=status]')).toContainText('0 件');
    await expect(page.locator('#save-post')).not.toHaveClass(/\bdisabled\b/, { timeout: 30000 });
    await page.locator('#save-post').click();
    await page.waitForURL(/post\.php/);
    await expect(page.locator('#title')).toHaveValue(correctedTitle);
    expect(await get()).toContain('あらかじめ');
    expect(await get()).toContain('href="https://example.com/a?x=12"');
    await page.screenshot({ path: '.local/classic-' + mode + '.png' });
  });
}
test('JSON設定: 正常保存・優先表記・不正辞書拒否', async ({ page }) => {
  await login(page); await page.goto('/wp-admin/options-general.php?page=wpf-dictionary');
  const original = await page.locator('#wpf-json').inputValue();
  const rows = JSON.parse(original).filter(row => row.variant !== 'wordpress'); rows.push({ variant: 'wordpress', preferred: 'WordPress' });
  try {
    await page.locator('#wpf-json').fill(JSON.stringify(rows)); await page.locator('#submit').click();
    await expect(page.locator('.wrap')).toContainText('辞書を保存しました');
    await page.goto('/wp-admin/post-new.php?classic-editor=1&classic-editor__forget=1');
    await page.locator('#title').fill('wordpress WordPress');
    const panel = page.locator('#wpf-classic');
    await panel.getByRole('button', { name: 'チェック', exact: true }).click();
    await panel.getByRole('button', { name: '一括適用', exact: true }).click();
    await expect(page.locator('#title')).toHaveValue('WordPress WordPress');
    page.on('dialog', d => d.accept());
    await page.goto('/wp-admin/options-general.php?page=wpf-dictionary');
    await page.locator('#wpf-json').fill('{broken'); await page.locator('#submit').click();
    await expect(page.locator('.wrap')).toContainText('保存できません');
    expect(JSON.parse(await page.locator('#wpf-json').inputValue())).toEqual(rows);
  } finally {
    await page.goto('/wp-admin/options-general.php?page=wpf-dictionary');
    await page.locator('#wpf-json').fill(original); await page.locator('#submit').click();
  }
});
