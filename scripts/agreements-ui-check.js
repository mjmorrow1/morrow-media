#!/usr/bin/env node
// Browser checks for agreement button contrast, focus, and signer role colors.
// Set AGREEMENTS_UI_BASE to a local server. Does not call production.
const { chromium } = require('playwright-core');

const BASE = process.env.AGREEMENTS_UI_BASE || '';
const EMAIL = process.env.AGREEMENTS_UI_EMAIL || 'matt@sbridgemedia.com';
const PASSWORD = process.env.AGREEMENTS_UI_PASSWORD || '';

function assert(cond, msg) { if (!cond) throw new Error(msg); }

function luminance(rgb) {
  const parts = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2];
}
function contrast(a, b) {
  const l1 = luminance(a);
  const l2 = luminance(b);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}
function parseColor(value) {
  const m = String(value || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

(async () => {
  if (!BASE || !PASSWORD) {
    console.log('agreements-ui-check skipped: set AGREEMENTS_UI_BASE and AGREEMENTS_UI_PASSWORD');
    return;
  }
  const browser = await chromium.launch({ headless: true, executablePath: process.env.AGREEMENTS_UI_CHROME || undefined });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(BASE + '/admin/login');
  await page.fill('input[name="email"]', EMAIL);
  await page.fill('input[name="password"]', PASSWORD);
  await Promise.all([page.waitForNavigation(), page.getByRole('button', { name: 'Sign in' }).click()]);
  await page.goto(BASE + '/admin/sales');
  assert(errors.length === 0, 'sales page script error: ' + errors.join('; '));

  const buttons = page.locator('a.agr-btn, button.agr-btn');
  const count = await buttons.count();
  assert(count > 0, 'no agreement buttons on the sales screen');
  for (let i = 0; i < count; i++) {
    const btn = buttons.nth(i);
    if (!(await btn.isVisible())) continue;
    const box = await btn.boundingBox();
    assert(box && box.width > 8 && box.height > 8, 'button is clipped or off-screen');
    const style = await btn.evaluate((el) => {
      const cs = getComputedStyle(el);
      return { color: cs.color, bg: cs.backgroundColor, outline: cs.outlineStyle };
    });
    const fg = parseColor(style.color);
    const bg = parseColor(style.bg);
    assert(fg && bg, 'button colors could not be read');
    assert(contrast(fg, bg) >= 4.5, 'button text contrast below 4.5:1');
    await btn.focus();
    const focused = await btn.evaluate((el) => {
      const cs = getComputedStyle(el);
      return cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2;
    });
    assert(focused, 'focused button has no visible focus ring');
  }

  const name = page.locator('input[name="customer_name"]');
  const missingBg = await name.evaluate((el) => getComputedStyle(el).backgroundColor);
  if (missingBg !== 'rgb(255, 255, 255)') throw new Error('required empty field is not a white input: ' + missingBg);
  const label = page.locator('label span', { hasText: 'Customer name' }).first();
  const labelColor = parseColor(await label.evaluate((el) => getComputedStyle(el).color));
  const pageBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  assert(labelColor && contrast(labelColor, parseColor(pageBg) || [255, 255, 255]) >= 4.5, 'label contrast below 4.5:1');
  const bg = parseColor(pageBg);
  assert(bg && bg[0] === 245 && bg[1] === 246 && bg[2] === 248, 'sales page background is not the cool neutral');
  assert(await page.locator('.agr-req').count() > 0, 'required fields are missing an asterisk');
  const scripts = await page.$$eval('script:not([type="application/json"])', (nodes) => nodes.map((n) => n.textContent || ''));
  for (const src of scripts) {
    if (!src.trim()) continue;
    try { new Function(src); } catch (err) { throw new Error('sales page script failed to parse: ' + err.message); }
  }

  // The send form no longer offers a Variables section, on desktop or mobile.
  for (const route of ['/admin/sales', '/admin/deals/new']) {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport);
      const res = await page.goto(BASE + route);
      assert(res && res.status() === 200, route + ' did not load');
      const html = await page.content();
      for (const removed of ['Custom variable', 'Search variables', 'Tokens fill from this form.']) {
        assert(!html.includes(removed), route + ' still contains removed variables control: ' + removed);
      }
      assert(await page.locator('#agr-vars-title, #agr-var-count, #agr-var-search, [name="custom_var_name"], [name="custom_var_value"]').count() === 0, route + ' still renders variables controls');
      assert(await page.locator('form.agr-send #agr-delivery-title').count() === 1, route + ' is missing delivery settings');
      assert(errors.length === 0, route + ' script error: ' + errors.join('; '));
    }
  }

  // Send from my email + Copy signing link, on the post-send screen and the deal page, desktop and mobile.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE }).catch(() => {});
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto(BASE + '/admin/sales');
    const stamp = String(Date.now()) + String(viewport.width);
    await page.fill('input[name="customer_name"]', 'Sender Test ' + viewport.width);
    await page.fill('input[name="business_name"]', 'Sender Test Co');
    await page.fill('input[name="customer_email"]', 'sender-' + stamp + '@example.com');
    await Promise.all([page.waitForNavigation(), page.locator('button[data-agr-send]').click()]);
    assert(/[?&]sent=\d+/.test(page.url()), 'post-send redirect is missing the sent deal id: ' + page.url());
    const dealId = (page.url().match(/[?&]sent=(\d+)/) || [])[1];
    for (const [where, route] of [['post-send screen', null], ['deal page', '/admin/deals/' + dealId]]) {
      if (route) await page.goto(BASE + route);
      const panel = page.locator('[data-agr-sender-panel="' + dealId + '"]');
      assert(await panel.count() === 1, where + ' is missing the send-from-email panel');
      const gmail = panel.locator('a[data-agr-sender-via="gmail"]');
      const mailto = panel.locator('a[data-agr-sender-via="mailto"]');
      const copy = panel.locator('button[data-agr-copy-link]');
      assert((await gmail.innerText()).trim() === 'Send from my email', where + ' primary button label');
      assert((await copy.innerText()).trim() === 'Copy signing link', where + ' copy button label');
      assert((await mailto.innerText()).trim() === 'Open in mail app', where + ' mail app fallback label');
      const href = await gmail.getAttribute('href');
      const u = new URL(href);
      assert(u.origin === 'https://mail.google.com' && u.searchParams.get('view') === 'cm', where + ' Gmail compose link is wrong: ' + href);
      assert(u.searchParams.get('to') === 'sender-' + stamp + '@example.com', where + ' Gmail link has the wrong recipient');
      assert(u.searchParams.get('su') === 'Please review and sign your SouthBridge Media agreement', where + ' Gmail link subject: ' + u.searchParams.get('su'));
      const body = u.searchParams.get('body') || '';
      const link = await panel.locator('input[id^="sender-link-"]').inputValue();
      assert(body.startsWith('Hello Sender,') && body.includes('Your SouthBridge Media agreement is ready to review and sign:') && body.includes(link) && body.includes('Best,\nMatt Morrow'), where + ' Gmail body is wrong: ' + body);
      assert(!/countersign/i.test(href + body), where + ' email includes a countersign link');
      const mh = await mailto.getAttribute('href');
      assert(mh.startsWith('mailto:sender-' + stamp + '%40example.com?subject=') && mh.length < 1800, where + ' mailto link is wrong or too long');
      const bg = await gmail.evaluate((el) => getComputedStyle(el).backgroundColor);
      assert(bg === 'rgb(240, 210, 74)', where + ' primary button is not the yellow action: ' + bg);
      const copyBg = await copy.evaluate((el) => getComputedStyle(el).backgroundColor);
      assert(copyBg !== 'rgb(240, 210, 74)', where + ' copy button should not use the primary yellow');
      for (const el of [gmail, copy, mailto]) {
        await el.focus();
        const ring = await el.evaluate((node) => { const cs = getComputedStyle(node); return cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2; });
        assert(ring, where + ' control has no visible focus ring');
        const box = await el.boundingBox();
        assert(box && box.height >= 40, where + ' control is too small to tap');
      }
      await copy.focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction((id) => { const b = document.querySelector('[data-agr-sender-panel="' + id + '"] button[data-agr-copy-link]'); return b && b.textContent === 'Copied'; }, dealId, { timeout: 3000 });
      const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
      if (clip) assert(clip === link, where + ' clipboard does not contain the signing link');
      assert(errors.length === 0, where + ' script error: ' + errors.join('; '));
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  console.log('agreements-ui-check passed');
  await browser.close();
})().catch((err) => {
  console.error(err && err.stack || err);
  process.exit(1);
});
