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

  // Contact dropdown: A -> B -> A refills every time, blank clears, plan stays. Desktop and mobile.
  for (const c of [
    { name: 'Alice UI', company: 'Alice Co', email: 'alice-ui@example.com', phone: '727-555-0101', social: '@aliceui' },
    { name: 'Bob UI', company: 'Bob Co', email: 'bob-ui@example.com', phone: '', social: '' },
  ]) {
    const res = await page.request.post(BASE + '/admin/contacts', { form: { ...c, type: 'brand', stage: 'lead' }, headers: { origin: BASE } });
    assert(res.status() < 400, 'could not create contact ' + c.name + ': ' + res.status());
  }
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto(BASE + '/admin/sales');
    const options = await page.$$eval('select[data-agr-contact] option', (os) => os.map((o) => ({ value: o.value, text: o.textContent })));
    const alice = options.find((o) => o.text.includes('Alice UI'));
    const bob = options.find((o) => o.text.includes('Bob UI'));
    assert(alice && bob, 'contact options missing at ' + viewport.width);
    await page.selectOption('select[name="plan_key"]', 'full');
    const fields = () => page.evaluate(() => {
      const f = document.querySelector('form.agr-send');
      const v = (n) => { const el = f.querySelector('[name="' + n + '"]'); return el ? el.value : null; };
      return { name: v('customer_name'), email: v('customer_email'), business: v('business_name'), plan: v('plan_key') };
    });
    const expectFields = async (id, want, label) => {
      await page.selectOption('select[data-agr-contact]', id);
      await page.waitForTimeout(100);
      const got = await fields();
      assert(got.name === want.name && got.email === want.email && got.business === want.business, label + ' at ' + viewport.width + ': ' + JSON.stringify(got));
      assert(got.plan === 'full', label + ' changed the plan at ' + viewport.width + ': ' + got.plan);
    };
    const A = { name: 'Alice UI', email: 'alice-ui@example.com', business: 'Alice Co' };
    const B = { name: 'Bob UI', email: 'bob-ui@example.com', business: 'Bob Co' };
    await expectFields(alice.value, A, 'first pick A');
    await expectFields(bob.value, B, 'switch A to B');
    await expectFields(alice.value, A, 'switch B to A');
    await expectFields('', { name: '', email: '', business: '' }, 'blank option');
    await expectFields(bob.value, B, 'pick B after blank');
  }

  // Signing page on a mobile viewport: page images, pdf.js fallback when images fail, adopt glow.
  {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(BASE + '/admin/sales');
    await page.selectOption('select[data-agr-contact]', '');
    await page.fill('input[name="customer_name"]', 'Mobile Signer');
    await page.fill('input[name="customer_email"]', 'mobile-signer@example.com');
    await page.fill('input[name="business_name"]', 'Mobile Co');
    await Promise.all([page.waitForNavigation(), page.locator('form.agr-send button[data-agr-send]').click()]);
    const html = await page.content();
    const m = html.match(/\/agreement\/([a-f0-9]{64})/);
    assert(m, 'deal page has no signing link: ' + page.url());
    const signPath = '/agreement/' + m[1];
    const pageState = () => page.evaluate(() => ({
      labels: document.querySelectorAll('.agr-page-label').length,
      pages: [...document.querySelectorAll('.agr-pdf-page')].map((p) => {
        const img = p.querySelector('img[data-agr-page-img]');
        const canvas = p.querySelector('canvas');
        let dark = 0;
        if (canvas && !canvas.hidden) {
          const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
          for (let i = 0; i < d.length; i += 40) if (d[i] < 200) dark++;
        }
        return {
          imgVisible: img ? getComputedStyle(img).display !== 'none' : false,
          imgOk: img ? img.naturalWidth > 0 : false,
          canvasShown: canvas ? !canvas.hidden && getComputedStyle(canvas).display !== 'none' : false,
          dark,
        };
      }),
    }));
    let res = await page.goto(BASE + signPath);
    assert(res && res.status() === 200, 'mobile signing page status');
    await page.waitForTimeout(3000);
    for (const blk of await page.locator('.agr-page-block').all()) { await blk.scrollIntoViewIfNeeded(); await page.waitForTimeout(400); }
    let info = await pageState();
    assert(info.pages.length === 4, 'expected 4 pages, got ' + info.pages.length);
    assert(info.labels === 0, 'duplicate page label above the page is still shown');
    info.pages.forEach((p, i) => assert(p.imgVisible && p.imgOk, 'mobile page ' + (i + 1) + ' image did not load'));
    const pageRoute = /\/page\/\d+(\?|$)/;
    await page.route(pageRoute, (route) => route.fulfill({ status: 404, body: 'Page image is not ready' }));
    await page.goto(BASE + signPath);
    await page.waitForTimeout(4000);
    info = await pageState();
    assert(info.pages.length === 4, 'fallback expected 4 pages');
    info.pages.forEach((p, i) => {
      assert(!p.imgVisible, 'fallback page ' + (i + 1) + ' still shows the broken image');
      assert(p.canvasShown && p.dark > 200, 'fallback page ' + (i + 1) + ' was not drawn from the PDF');
    });
    await page.unroute(pageRoute);
    await page.goto(BASE + signPath);
    await page.waitForTimeout(800);
    const glowState = () => page.evaluate(() => {
      const btn = document.getElementById('agr-adopt-open');
      const tags = [...document.querySelectorAll('.agr-doc-tag[data-required="1"]')].filter((t) => ['signature', 'initials'].includes(t.getAttribute('data-field-type')));
      return { btn: btn.classList.contains('agr-needs-adopt'), shadow: getComputedStyle(btn).boxShadow, fields: tags.length, glowing: tags.filter((t) => t.classList.contains('agr-needs-adopt')).length, glowingAll: document.querySelectorAll('.agr-needs-adopt').length };
    });
    const before = await glowState();
    assert(before.btn && /rgba\(220, 38, 38/.test(before.shadow), 'Adopt signature button has no red glow before adopting: ' + JSON.stringify(before));
    assert(before.fields > 0 && before.glowing === before.fields, 'pending signature/initials fields are not glowing: ' + JSON.stringify(before));
    await page.click('#agr-adopt-open');
    await page.fill('#agr-signer-name', 'Mobile Signer');
    await page.click('#agr-adopt-btn');
    await page.waitForTimeout(400);
    const after = await glowState();
    assert(!after.btn && after.glowingAll === 0, 'glow remained after adopting: ' + JSON.stringify(after));
  }

  console.log('agreements-ui-check passed');
  await browser.close();
})().catch((err) => {
  console.error(err && err.stack || err);
  process.exit(1);
});
