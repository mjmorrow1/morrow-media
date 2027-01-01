#!/usr/bin/env node
// Local checks for website plan agreements. Mocks Stripe and email. Does not call production.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { hash } = require('./hash-password');
const vm = require('vm');

function assertScriptsParse(html, label) {
  const found = [...String(html).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  for (const match of found) {
    const attrs = match[1] || '';
    const body = match[2] || '';
    if (/type=["']application\/json["']/.test(attrs) || !body.trim()) continue;
    try { new vm.Script(body, { filename: label }); }
    catch (err) { throw new Error(label + ' script failed to parse: ' + err.message); }
  }
}

const ROOT = path.join(__dirname, '..');
const Database = require('better-sqlite3');

function d1(db) {
  const stmt = (sql, args = []) => ({
    sql, args,
    bind: (...a) => stmt(sql, a),
    async all() { const s = db.prepare(sql); return { results: s.reader ? s.all(...args) : (s.run(...args), []) }; },
    async first() { const s = db.prepare(sql); return (s.reader ? s.get(...args) : null) || null; },
    async run() { const r = db.prepare(sql).run(...args); return { meta: { changes: r.changes, last_row_id: Number(r.lastInsertRowid) } }; },
  });
  return {
    prepare: (sql) => stmt(sql),
    batch: (list) => Promise.resolve(db.transaction(() => list.map((s) => {
      const p = db.prepare(s.sql);
      return p.reader ? { results: p.all(...s.args) } : { results: [], meta: { changes: p.run(...s.args).changes } };
    }))()),
  };
}

function assert(cond, msg) { if (!cond) throw new Error(msg); }
const TEST_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
function signBody(name, spots, initials, fields) {
  return new URLSearchParams({
    consent: '1',
    signer_name: name,
    spots: spots || '',
    fields: fields || '',
    initials,
    adopted: '1',
    signature: TEST_PNG,
    initials_image: TEST_PNG,
  }).toString();
}
async function fieldSignBody(base, token, name, initials) {
  const html = await (await fetch(base + '/agreement/' + token)).text();
  const ids = [...html.matchAll(/data-field-id="(\d+)"[^>]*data-required="1"/g)].map((m) => m[1]);
  if (!ids.length) throw new Error('signing page missing required document fields for ' + name);
  return signBody(name, '', initials, ids.join(','));
}

async function signStripe(secret, payload) {
  const t = Math.floor(Date.now() / 1000);
  const mac = crypto.createHmac('sha256', secret).update(t + '.' + payload).digest('hex');
  return 't=' + t + ',v1=' + mac;
}

function pdfBytes(body) {
  if (!body) return Buffer.alloc(0);
  if (Buffer.isBuffer(body)) return body;
  if (body instanceof Uint8Array) return Buffer.from(body);
  if (body instanceof ArrayBuffer) return Buffer.from(body);
  return Buffer.from(body);
}

function pdfInflatedText(body) {
  const buf = pdfBytes(body);
  const text = buf.toString('latin1');
  const zlib = require('zlib');
  let out = text;
  const re = /stream\r?\n([\s\S]*?)endstream/g;
  let match;
  while ((match = re.exec(text))) {
    const raw = Buffer.from(match[1], 'latin1');
    try { out += zlib.inflateSync(raw).toString('latin1'); } catch (_) {
      try { out += zlib.inflateSync(raw.subarray(0, raw.length - 1)).toString('latin1'); } catch (__) { out += match[1]; }
    }
  }
  return out;
}

function assertPdfStructure(body, label) {
  const buf = pdfBytes(body);
  const text = buf.toString('latin1');
  assert(text.startsWith('%PDF-'), label + ' is not a PDF');
  const start = text.lastIndexOf('startxref');
  assert(start >= 0, label + ' missing startxref');
  const xrefPos = Number(String(text.slice(start + 'startxref'.length)).trim().split(/\s+/)[0]);
  assert(Number.isFinite(xrefPos) && text.slice(xrefPos, xrefPos + 4) === 'xref', label + ' startxref does not point at xref');
  const xref = text.slice(xrefPos);
  const lines = xref.split('\n');
  const size = Number((lines[1] || '').trim().split(/\s+/)[1]);
  assert(size > 1, label + ' xref size missing');
  for (let i = 1; i < size; i++) {
    const entry = lines[2 + i] || '';
    const off = Number(entry.slice(0, 10));
    const marker = i + ' 0 obj';
    assert(text.slice(off, off + marker.length) === marker, label + ' xref offset ' + off + ' does not point at ' + marker);
  }
  const lengths = [...text.matchAll(/\/Length (\d+) >>\nstream\n/g)];
  for (const match of lengths) {
    const declared = Number(match[1]);
    const streamStart = match.index + match[0].length;
    const streamEnd = text.indexOf('endstream', streamStart);
    assert(streamEnd >= streamStart, label + ' stream missing endstream');
    let actual = streamEnd - streamStart;
    if (actual > 0 && (buf[streamEnd - 1] === 0x0A || buf[streamEnd - 1] === 0x0D)) actual -= 1;
    if (actual > 0 && buf[streamEnd - 1] === 0x0D && buf[streamEnd - 2] === 0x0A) actual -= 1;
    assert(actual === declared, label + ' stream /Length ' + declared + ' does not match byte length ' + actual);
  }
}

function assertBindingPdf(msg, label) {
  const att = msg && msg.attachments && msg.attachments[0];
  assert(att && att.content instanceof Uint8Array, label + ' attachment was not raw bytes');
  const head = Buffer.from(att.content.subarray(0, 5)).toString('latin1');
  assert(head === '%PDF-', label + ' attachment did not start with %PDF-');
}

function assertBase64Pdf(content, label) {
  assert(typeof content === 'string', label + ' attachment was not a base64 string');
  assert(content.startsWith('JVBERi0'), label + ' attachment was not base64 PDF text');
  const raw = Buffer.from(content, 'base64');
  assert(raw.subarray(0, 5).toString('latin1') === '%PDF-', label + ' base64 attachment did not decode to a PDF');
}

(async () => {
  require('child_process').execSync('node scripts/build-agreements.js', { cwd: ROOT, stdio: 'inherit' });
  const db = new Database(':memory:');
  db.exec(fs.readFileSync(path.join(ROOT, 'cf/crm-schema.sql'), 'utf8'));
  db.exec(fs.readFileSync(path.join(ROOT, 'cf/agreements-schema.sql'), 'utf8'));
  db.exec(`CREATE TABLE IF NOT EXISTS admin_login_fails (id INTEGER PRIMARY KEY AUTOINCREMENT, ip TEXT, at INTEGER);`);

  const emails = [];
  const stripeCalls = [];
  const env = {
    DB: d1(db),
    SITE: { async getWithMetadata() { return { value: null }; } },
    ADMIN_EMAIL: 'matt@sbridgemedia.com',
    ADMIN_PASS_HASH: hash('local-test-password'),
    SESSION_SECRET: 'local-session-secret-for-tests',
    STRIPE_SECRET_KEY: 'sk_test_mock',
    STRIPE_PUBLISHABLE_KEY: 'pk_test_mock',
    STRIPE_WEBHOOK_SECRET: 'whsec_test_mock',
    EMAIL: { async send(msg) { emails.push(msg); return { messageId: 'msg_' + emails.length }; } },
    STRIPE_FETCH: async (url, opts) => {
      stripeCalls.push({ url, opts });
      const u = String(url);
      if (u.includes('/prices?') || u.includes('/prices&') || (u.includes('/prices') && opts.method === 'GET')) {
        return { ok: true, json: async () => ({ data: [] }) };
      }
      if (u.endsWith('/products')) return { ok: true, json: async () => ({ id: 'prod_mock' }) };
      if (u.endsWith('/prices') && opts.method === 'POST') {
        const body = String(opts.body || '');
        const id = body.includes('month') ? 'price_month' : 'price_setup';
        return { ok: true, json: async () => ({ id }) };
      }
      if (u.endsWith('/checkout/sessions')) {
        return { ok: true, json: async () => ({ id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1', customer: 'cus_1' }) };
      }
      return { ok: false, json: async () => ({ error: { message: 'unexpected ' + u } }) };
    },
  };

  globalThis.caches = { default: { match: async () => null, put: async () => {} } };
  const W = (await import(path.join(ROOT, 'cf/worker.mjs') + '?t=' + Date.now())).default;

  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const headers = { ...req.headers, 'cf-connecting-ip': '203.0.113.10' };
    const pending = [];
    const r = await W.fetch(new Request('http://127.0.0.1:' + port + req.url, {
      method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks), redirect: 'manual',
    }), env, { waitUntil(p) { pending.push(Promise.resolve(p)); } });
    await Promise.all(pending);
    const h = {}; r.headers.forEach((v, k) => { if (k !== 'set-cookie') h[k] = v; });
    const cookies = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
    if (cookies.length) h['set-cookie'] = cookies;
    res.writeHead(r.status, h);
    res.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const base = 'http://127.0.0.1:' + port;
  // The request handler closes over port after listen.

  const login = await fetch(base + '/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base },
    body: 'email=matt%40sbridgemedia.com&password=local-test-password',
    redirect: 'manual',
  });
  const loginBody = await login.text();
  const setCookies = login.headers.getSetCookie ? login.headers.getSetCookie() : [login.headers.get('set-cookie')];
  assert(login.status === 303 || login.status === 302, 'owner login failed: ' + login.status + ' ' + loginBody.slice(0, 200));
  const cookie = setCookies.filter(Boolean).map((c) => c.split(';')[0]).filter((c) => !c.endsWith('=')).join('; ');
  assert(cookie.includes('__Host-mm_admin'), 'missing session cookie: ' + JSON.stringify(setCookies) + ' loc=' + login.headers.get('location'));

  const send = await fetch(base + '/admin/deals/new', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base, cookie },
    body: 'customer_name=Jordan+Lee&business_name=Lee+Studio&customer_email=jordan%40example.com&plan_key=base',
    redirect: 'manual',
  });
  const sendText = await send.text();
  assert(send.status === 303, 'send agreement failed: ' + send.status + ' loc=' + send.headers.get('location') + ' cookie=' + cookie + ' ' + sendText.slice(0, 200));
  assert(emails.length >= 1, 'signing email was not sent');
  const link = String(emails[0].text || '').match(/\/agreement\/([a-f0-9]{64})/);
  assert(link, 'signing token missing from email');
  const token = link[1];

  const page = await fetch(base + '/agreement/' + token);
  const pageHtml = await page.text();
  assert(page.status === 200, 'signing page status ' + page.status);
  assert(pageHtml.includes('data-agr-doc') && pageHtml.includes('/page/1'), 'signing page missing the document pages');
  assert(pageHtml.includes('Page 1 of') && pageHtml.includes('Document preview') && pageHtml.includes('More actions'), 'signing page missing the recipient preview chrome');
  assert(pageHtml.includes('Final PDF version will be available once all recipients have signed the document.'), 'signing page missing the final PDF notice');
  const pageImg = await fetch(base + '/agreement/' + token + '/page/1');
  const pageImgBytes = Buffer.from(await pageImg.arrayBuffer());
  assert(pageImg.status === 200 && pageImgBytes[0] === 0xff && pageImgBytes[1] === 0xd8, 'signing page image was not a JPEG');
  assert(pageHtml.includes('Adopt your signature') && pageHtml.includes('data-field-type="signature"') && pageHtml.includes('data-field-type="initials"'), 'plan signing page missing the adopt step or signature and initials fields');
  assert(pageHtml.includes('ESIGN'), 'signing page missing ESIGN consent');
  const docPdf = await fetch(base + '/agreement/' + token + '/document');
  const docPdfBytes = Buffer.from(await docPdf.arrayBuffer());
  assert(docPdf.status === 200 && docPdfBytes.subarray(0, 5).toString('latin1') === '%PDF-', 'signing document route did not return the template PDF');
  assert(pageHtml.includes('id="agr-next"') && pageHtml.includes('header-cta') && pageHtml.includes('--header-cta-bg:#F0D24A') && pageHtml.includes('id="agr-adopt-btn"'), 'signing page missing the yellow Work with us button style');
  assert(pageHtml.includes('id="agr-signing"') && pageHtml.includes('Saving your signed agreement, this can take a few seconds.') && pageHtml.includes('Signing...'), 'signing page missing the Signing progress state');
  assertScriptsParse(pageHtml, 'signing page');
  assert(pageHtml.includes('agr-consent') && pageHtml.includes('agr-legend') && pageHtml.includes('Adopt your signature'), 'signing page missing consent, legend, or adopt structure');

  const noConsent = await fetch(base + '/agreement/' + token + '/sign', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base },
    body: 'signer_name=Jordan+Lee',
    redirect: 'manual',
  });
  assert(noConsent.status === 400, 'consent was not required');

  const signed = await fetch(base + '/agreement/' + token + '/sign', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base, 'user-agent': 'AgreementsCheck/1.0' },
    body: await fieldSignBody(base, token, 'Jordan Lee', 'JL'),
    redirect: 'manual',
  });
  assert(signed.status === 303, 'sign failed: ' + signed.status);
  assert(String(signed.headers.get('location') || '').includes('/pay'), 'sign did not continue to payment');
  const signedBindingMail = emails.find((msg) => msg.attachments && msg.attachments[0] && String(msg.subject || '').includes('signed'));
  assert(signedBindingMail, 'signed agreement email was not sent through the Cloudflare binding');
  assertBindingPdf(signedBindingMail, 'Cloudflare EMAIL binding');

  const deal = db.prepare('SELECT * FROM agreement_deals WHERE customer_email = ?').get('jordan@example.com');
  assert(deal && deal.rendered_sha256 && deal.rendered_html, 'signed deal missing frozen hash');
  const signedPdf = db.prepare('SELECT body FROM agreement_files WHERE key = ?').get(deal.pdf_key);
  assertPdfStructure(signedPdf && signedPdf.body, 'signed agreement PDF');
  const hash1 = deal.rendered_sha256;
  db.prepare(`UPDATE agreement_templates SET body = 'changed after signing' WHERE slug = 'website-plan'`).run();
  const again = db.prepare('SELECT rendered_sha256, rendered_html FROM agreement_deals WHERE id = ?').get(deal.id);
  assert(again.rendered_sha256 === hash1, 'hash changed after template edit');
  const digest = crypto.createHash('sha256').update(again.rendered_html).digest('hex');
  assert(digest === hash1, 'stored hash does not match frozen agreement');

  db.prepare(`UPDATE agreement_deals SET token_expires_at = '2000-01-01T00:00:00.000Z', signed_at = NULL, status = 'sent' WHERE id = ?`).run(deal.id);
  // restore signed state for later webhook tests after expiry check on a fresh deal
  db.prepare(`UPDATE agreement_deals SET signed_at = ?, status = 'signed', token_expires_at = ? WHERE id = ?`).bind
    ? null : null;
  db.prepare(`UPDATE agreement_deals SET signed_at = datetime('now'), status = 'signed', token_expires_at = '2099-01-01T00:00:00.000Z' WHERE id = ?`).run(deal.id);

  const expiredToken = crypto.randomBytes(32).toString('hex');
  const expiredHash = crypto.createHash('sha256').update(expiredToken).digest('hex');
  db.prepare(`INSERT INTO agreement_deals (public_id, customer_name, business_name, customer_email, plan_key, setup_cents, monthly_cents, commission_cents, status, rep_email, token_hash, token_expires_at, created_at, updated_at) VALUES ('expired1', 'Pat', 'Pat Co', 'pat@example.com', 'base', 39900, 9900, 30000, 'sent', 'matt@sbridgemedia.com', ?, '2000-01-01T00:00:00.000Z', datetime('now'), datetime('now'))`).run(expiredHash);
  const expired = await fetch(base + '/agreement/' + expiredToken);
  assert(expired.status === 410, 'expired token was not rejected: ' + expired.status);

  const badHook = await fetch(base + '/api/stripe/webhook', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'stripe-signature': 't=1,v1=deadbeef' },
    body: JSON.stringify({ id: 'evt_bad', type: 'invoice.paid', data: { object: {} } }),
  });
  assert(badHook.status === 400, 'invalid webhook signature was accepted');

  const paidPayload = JSON.stringify({
    id: 'evt_paid_1',
    type: 'invoice.paid',
    data: { object: { id: 'in_1', object: 'invoice', metadata: { deal_id: String(deal.id) }, subscription: 'sub_1' } },
  });
  const goodSig = await signStripe(env.STRIPE_WEBHOOK_SECRET, paidPayload);
  const paid = await fetch(base + '/api/stripe/webhook', {
    method: 'post',
    headers: { 'content-type': 'application/json', 'stripe-signature': goodSig },
    body: paidPayload,
  });
  const paidJson = await paid.json();
  assert(paid.status === 200 && paidJson.ok, 'invoice.paid webhook failed: ' + JSON.stringify(paidJson));
  const comm = db.prepare('SELECT * FROM agreement_commissions WHERE deal_id = ?').get(deal.id);
  assert(comm && comm.amount_cents === 30000 && comm.status === 'owed', 'commission was not created');

  const paid2 = await fetch(base + '/api/stripe/webhook', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'stripe-signature': await signStripe(env.STRIPE_WEBHOOK_SECRET, paidPayload) },
    body: paidPayload,
  });
  assert(paid2.status === 200, 'duplicate webhook failed');
  const commCount = db.prepare('SELECT COUNT(*) AS n FROM agreement_commissions WHERE deal_id = ?').get(deal.id).n;
  assert(commCount === 1, 'commission was duplicated');

  const after = db.prepare('SELECT status FROM agreement_deals WHERE id = ?').get(deal.id);
  assert(after.status === 'active', 'deal status was not active after invoice.paid');

  const dealsPage = await fetch(base + '/admin/deals', { headers: { cookie } });
  const dealsHtml = await dealsPage.text();
  assert(dealsHtml.includes('Stripe connected'), 'admin did not show Stripe connected while secrets were set');
  const ownerNewHtml = await (await fetch(base + '/admin/deals/new', { headers: { cookie } })).text();
  assert(ownerNewHtml.includes('value="premier"') && ownerNewHtml.includes('Premier Suite, $1,999 setup + $499/mo'), 'owner send form missing Premier Suite');
  db.prepare(`DELETE FROM agreement_templates WHERE slug = 'website-plan'`).run();

  const ownerPremierSend = await fetch(base + '/admin/deals/new', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base, cookie },
    body: 'customer_name=Premier+Owner&business_name=Premier+Studio&customer_email=premier-owner%40example.com&plan_key=premier',
    redirect: 'manual',
  });
  assert(ownerPremierSend.status === 303, 'owner Premier Suite send failed: ' + ownerPremierSend.status);
  const ownerPremierDeal = db.prepare('SELECT * FROM agreement_deals WHERE customer_email = ?').get('premier-owner@example.com');
  assert(ownerPremierDeal && ownerPremierDeal.plan_key === 'premier' && ownerPremierDeal.setup_cents === 199900 && ownerPremierDeal.monthly_cents === 49900 && ownerPremierDeal.commission_cents === 100000, 'owner Premier Suite deal was not stored with the $1,000 commission');
  const ownerPremierMail = emails.find((msg) => String(msg.to || '').includes('premier-owner@example.com'));
  const ownerPremierToken = String(ownerPremierMail && ownerPremierMail.text || '').match(/\/agreement\/([a-f0-9]{64})/);
  assert(ownerPremierToken, 'Premier Suite signing email missing token');
  const ownerPremierPage = await (await fetch(base + '/agreement/' + ownerPremierToken[1])).text();
  assert(ownerPremierPage.includes('data-agr-doc') && ownerPremierPage.includes('Page 1 of'), 'Premier Suite signing page missing the document viewer');
  const ownerPremierSigned = await fetch(base + '/agreement/' + ownerPremierToken[1] + '/sign', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base },
    body: await fieldSignBody(base, ownerPremierToken[1], 'Premier Owner', 'PO'),
    redirect: 'manual',
  });
  assert(ownerPremierSigned.status === 303 && String(ownerPremierSigned.headers.get('location') || '').includes('/pay'), 'Premier Suite sign did not continue to payment');
  const premierCallsBefore = stripeCalls.length;
  const ownerPremierPay = await fetch(base + '/agreement/' + ownerPremierToken[1] + '/pay', { redirect: 'manual' });
  assert(ownerPremierPay.status === 303 && String(ownerPremierPay.headers.get('location') || '').includes('checkout.stripe.com'), 'Premier Suite payment did not start Stripe Checkout: ' + ownerPremierPay.status + ' ' + ownerPremierPay.headers.get('location'));
  const premierStripe = stripeCalls.slice(premierCallsBefore).map((call) => String(call.url) + ' ' + String(call.opts && call.opts.body || '')).join('\n');
  assert(premierStripe.includes('sbm_premier_setup') && premierStripe.includes('sbm_premier_monthly'), 'Premier Suite checkout did not use the Premier Stripe prices');
  const ownerPremierPaidPayload = JSON.stringify({
    id: 'evt_paid_premier',
    type: 'invoice.paid',
    data: { object: { id: 'in_premier', object: 'invoice', metadata: { deal_id: String(ownerPremierDeal.id) }, subscription: 'sub_premier' } },
  });
  const ownerPremierPaid = await fetch(base + '/api/stripe/webhook', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'stripe-signature': await signStripe(env.STRIPE_WEBHOOK_SECRET, ownerPremierPaidPayload) },
    body: ownerPremierPaidPayload,
  });
  assert(ownerPremierPaid.status === 200, 'Premier Suite invoice.paid webhook failed');
  const ownerPremierComm = db.prepare('SELECT * FROM agreement_commissions WHERE deal_id = ?').get(ownerPremierDeal.id);
  assert(ownerPremierComm && ownerPremierComm.amount_cents === 100000 && ownerPremierComm.status === 'owed', 'Premier Suite commission was not created as $1,000 owed');

  const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
  const fixture = await PDFDocument.create();
  const fixturePage = fixture.addPage([612, 792]);
  const fixtureFont = await fixture.embedFont(StandardFonts.Helvetica);
  fixturePage.drawText('Printed Name Placeholder', { x: 72, y: 700, size: 12, font: fixtureFont, color: rgb(0, 0, 0) });
  fixturePage.drawText('Synthetic base agreement', { x: 72, y: 740, size: 16, font: fixtureFont });
  const fixtureBytes = await fixture.save();
  const uploadForm = new FormData();
  uploadForm.set('name', 'Synthetic Base');
  uploadForm.set('kind', 'base');
  uploadForm.set('pdf', new Blob([fixtureBytes], { type: 'application/pdf' }), 'synthetic-base.pdf');
  const uploaded = await fetch(base + '/admin/agreements/documents', { method: 'POST', headers: { origin: base, cookie }, body: uploadForm, redirect: 'manual' });
  assert(uploaded.status === 303, 'template upload failed: ' + uploaded.status);
  const uploadedLoc = String(uploaded.headers.get('location') || '');
  const templateId = (uploadedLoc.match(/documents\/(\d+)/) || [])[1];
  assert(templateId, 'template upload did not open the field editor');
  const editorHtml = await (await fetch(base + '/admin/agreements/documents/' + templateId, { headers: { cookie } })).text();
  assert(editorHtml.includes('agr-field-editor') && editorHtml.includes('Add initials to every page') && editorHtml.includes('Cover underlying text'), 'field editor missing placement controls');
  assert(editorHtml.includes('Show all') && editorHtml.includes('Assign to') && editorHtml.includes('Require approval') && editorHtml.includes('Field properties'), 'field editor missing the palette, role assignment, or properties panel');
  const sendPage = await (await fetch(base + '/admin/deals/new', { headers: { cookie } })).text();
  assert(sendPage.includes('Add recipients') && sendPage.includes('Email subject') && sendPage.includes('Allow downloading'), 'send page missing the workflow stepper or delivery settings');
  for (const removed of ['Custom variable', 'Search variables', 'Tokens fill from this form.', 'agr-vars-title', 'agr-var-count', 'custom_var_name', 'custom_var_value']) {
    assert(!sendPage.includes(removed), 'send page still contains removed variables control: ' + removed);
  }
  assertScriptsParse(sendPage, 'send page');
  assertScriptsParse(editorHtml, 'field editor');
  const savedFields = await fetch(base + '/admin/agreements/documents/' + templateId + '/fields', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: base, cookie },
    body: JSON.stringify({ fields: [
      { page: 1, field_type: 'text', role: 'sender', required: false, merge_var: 'customer_name', cover_text: true, x: 72, y: 696, w: 180, h: 16, label: 'Customer name' },
      { page: 1, field_type: 'initials', role: 'customer', required: true, x: 500, y: 28, w: 54, h: 22, label: 'Initials' },
      { page: 1, field_type: 'signature', role: 'customer', required: true, x: 72, y: 120, w: 200, h: 36, label: 'Signature' },
      { page: 1, field_type: 'date', role: 'customer', required: false, x: 300, y: 120, w: 140, h: 16, label: 'Date signed' },
    ] }),
  });
  assert(savedFields.status === 200, 'field save failed: ' + savedFields.status);
  const fieldRows = db.prepare('SELECT * FROM agreement_template_fields WHERE template_id = ?').all(Number(templateId));
  assert(fieldRows.length === 4 && fieldRows.some((f) => f.cover_text === 1 && Number(f.x) === 72), 'saved fields were not stored in PDF points');
  const uploadSend = await fetch(base + '/admin/deals/new', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base, cookie },
    body: 'customer_name=Morgan+Blake&business_name=Blake+Co&customer_email=morgan%40example.com&plan_key=base',
    redirect: 'manual',
  });
  assert(uploadSend.status === 303, 'uploaded template send failed: ' + uploadSend.status + ' ' + uploadSend.headers.get('location'));
  const uploadDeal = db.prepare('SELECT * FROM agreement_deals WHERE customer_email = ?').get('morgan@example.com');
  assert(uploadDeal && uploadDeal.doc_snapshot_json && uploadDeal.doc_snapshot_json.includes('"customer_name":"Morgan Blake"'), 'send did not snapshot the template fields and merge values');
  assert(uploadDeal.document_type && uploadDeal.counterparty_name === 'Blake Co' && uploadDeal.agreement_date, 'deal metadata was not stored');
  const snapBefore = uploadDeal.doc_snapshot_json;
  await fetch(base + '/admin/agreements/documents/' + templateId + '/fields', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: base, cookie },
    body: JSON.stringify({ fields: [{ page: 1, field_type: 'signature', role: 'customer', required: true, x: 10, y: 10, w: 40, h: 20 }] }),
  });
  const snapAfter = db.prepare('SELECT doc_snapshot_json FROM agreement_deals WHERE id = ?').get(uploadDeal.id);
  assert(snapAfter.doc_snapshot_json === snapBefore, 'later template edits changed a sent agreement snapshot');
  const uploadDetail = await (await fetch(base + '/admin/deals/' + uploadDeal.id, { headers: { cookie } })).text();
  const uploadToken = (uploadDetail.match(/\/agreement\/([a-f0-9]{64})/) || [])[1];
  const uploadSigned = await fetch(base + '/agreement/' + uploadToken + '/sign', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base },
    body: await fieldSignBody(base, uploadToken, 'Morgan Blake', 'MB'),
    redirect: 'manual',
  });
  assert(uploadSigned.status === 303, 'uploaded template sign failed: ' + uploadSigned.status);
  const uploadAfter = db.prepare('SELECT pdf_key FROM agreement_deals WHERE id = ?').get(uploadDeal.id);
  const uploadPdf = db.prepare('SELECT body FROM agreement_files WHERE key = ?').get(uploadAfter.pdf_key);
  assertPdfStructure(uploadPdf && uploadPdf.body, 'uploaded template PDF');
  const uploadText = pdfInflatedText(uploadPdf && uploadPdf.body).replace(/<([0-9A-Fa-f]+)>/g, (_, hex) => Buffer.from(hex, 'hex').toString('latin1'));
  assert(uploadText.includes('Morgan Blake') && uploadText.includes('Certificate of completion'), 'stamped PDF missing the merge value or certificate page');
  const uploadMail = emails.find((msg) => msg.attachments && msg.attachments[0] && String(msg.subject || '').includes('signed') && String(msg.to || '').includes('morgan@example.com'));
  if (uploadMail) assertBindingPdf(uploadMail, 'uploaded template email');

  const vendorFixture = await PDFDocument.create();
  const vendorFont = await vendorFixture.embedFont(StandardFonts.Helvetica);
  const drawVendor = (page, text, x, y, size) => page.drawText(text, { x, y, size: size || 11, font: vendorFont });
  for (let n = 1; n <= 3; n++) {
    const page = vendorFixture.addPage([612, 792]);
    if (n === 1) drawVendor(page, 'and Riley Chen ("Creator"), who publishes content under the brand Chen Studio (@chenstudio).', 48, 720, 10);
    drawVendor(page, 'Creator initials:', 48, 48);
    drawVendor(page, '__________', 150, 48);
    drawVendor(page, 'SouthBridge initials:', 250, 48);
    drawVendor(page, 'Matt', 380, 48);
    drawVendor(page, '__________', 410, 48);
    drawVendor(page, 'Adam', 490, 48);
    drawVendor(page, '__________', 524, 48);
    if (n !== 3) continue;
    drawVendor(page, 'SOUTHBRIDGE MEDIA, LLC', 48, 420);
    drawVendor(page, 'By:', 48, 400);
    drawVendor(page, '__________', 78, 400);
    drawVendor(page, 'Date:', 200, 400);
    drawVendor(page, '__________', 240, 400);
    drawVendor(page, 'Name: Matthew Morrow, Member', 48, 382);
    drawVendor(page, 'SOUTHBRIDGE MEDIA, LLC', 48, 320);
    drawVendor(page, 'By:', 48, 300);
    drawVendor(page, '__________', 78, 284);
    drawVendor(page, 'Date:', 200, 300);
    drawVendor(page, '__________', 240, 300);
    drawVendor(page, 'Name: Adam Vanderloop, Member', 48, 266);
    drawVendor(page, 'CREATOR / VENDOR', 48, 210);
    drawVendor(page, 'Signature:', 48, 190);
    drawVendor(page, '__________', 118, 190);
    drawVendor(page, 'Date:', 230, 190);
    drawVendor(page, '__________', 270, 190);
    drawVendor(page, 'Name: Riley Chen', 48, 172);
    drawVendor(page, 'Company / Social Media Brand: Chen Studio (@chenstudio)', 48, 154);
    drawVendor(page, 'Email: riley@example.com', 48, 136);
  }
  const vendorForm = new FormData();
  vendorForm.set('name', 'Synthetic Vendor');
  vendorForm.set('kind', 'vendor');
  vendorForm.set('pdf', new Blob([await vendorFixture.save()], { type: 'application/pdf' }), 'synthetic-vendor.pdf');
  const vendorUpload = await fetch(base + '/admin/agreements/documents', { method: 'POST', headers: { origin: base, cookie }, body: vendorForm, redirect: 'manual' });
  assert(vendorUpload.status === 303, 'vendor template upload failed: ' + vendorUpload.status);
  const vendorTemplateId = (String(vendorUpload.headers.get('location') || '').match(/documents\/(\d+)/) || [])[1];
  const autoFields = db.prepare('SELECT * FROM agreement_template_fields WHERE template_id = ?').all(Number(vendorTemplateId));
  assert(autoFields.filter((f) => f.field_type === 'signature').length === 3, 'auto fields expected 3 signatures');
  assert(autoFields.some((f) => f.field_type === 'signature' && f.role === 'customer'), 'auto fields missing the creator signature');
  assert(autoFields.some((f) => f.field_type === 'signature' && f.role === 'matt'), 'auto fields missing the Matt signature');
  assert(autoFields.some((f) => f.field_type === 'signature' && f.role === 'adam'), 'auto fields missing the Adam signature');
  assert(autoFields.filter((f) => f.field_type === 'initials' && f.role === 'customer').length >= 3, 'auto fields missing creator initials on each page');
  assert(autoFields.filter((f) => f.field_type === 'date' && f.role === 'customer').length === 1, 'auto fields missing the creator date');
  assert(autoFields.filter((f) => f.field_type === 'date' && f.role === 'matt').length === 1, 'auto fields missing the Matt date');
  assert(autoFields.filter((f) => f.field_type === 'date' && f.role === 'adam').length === 1, 'auto fields missing the Adam date');
  assert(!autoFields.some((f) => f.field_type === 'name'), 'auto fields covered a printed signer name');
  assert(!autoFields.some((f) => f.merge_var === 'customer_name'), 'auto fields duplicated the printed customer name');
  assert(autoFields.some((f) => f.merge_var === 'business_name' && f.cover_text === 1), 'auto fields missing the covered brand');
  assert(autoFields.some((f) => f.merge_var === 'social_handle' && f.cover_text === 1), 'auto fields missing the covered handle');
  assert(autoFields.some((f) => f.merge_var === 'email' && f.cover_text === 1), 'auto fields missing the covered email');
  const vendorEditor = await (await fetch(base + '/admin/agreements/documents/' + vendorTemplateId, { headers: { cookie } })).text();
  assert(vendorEditor.includes('Looks good') && vendorEditor.includes('Fields were placed from the document'), 'editor did not show the auto-placed preview');

  await fetch(base + '/admin/agreements/documents/' + templateId + '/fields', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: base, cookie },
    body: JSON.stringify({ require_approval: true, fields: [
      { page: 1, field_type: 'signature', role: 'customer', required: true, x: 72, y: 120, w: 200, h: 36 },
      { page: 1, field_type: 'initials', role: 'customer', required: true, x: 500, y: 28, w: 54, h: 22 },
    ] }),
  });
  const madeApprover = await fetch(base + '/admin/users', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base, cookie }, body: 'email=approver.rep%40example.com', redirect: 'manual' });
  const approverToken = decodeURIComponent(String(madeApprover.headers.get('location') || '').match(/issued=([^&]+)/)[1]);
  await fetch(base + '/admin/setup-account', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base }, body: 'token=' + encodeURIComponent(approverToken) + '&password=rep-password-1&confirm=rep-password-1', redirect: 'manual' });
  await fetch(base + '/admin/users/permissions', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base, cookie }, body: 'email=approver.rep%40example.com&perm=agreements', redirect: 'manual' });
  const approverLogin = await fetch(base + '/admin/login', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base }, body: 'email=approver.rep%40example.com&password=rep-password-1', redirect: 'manual' });
  const approverCookie = (approverLogin.headers.getSetCookie ? approverLogin.headers.getSetCookie() : []).map((c) => c.split(';')[0]).filter((c) => c.includes('__Host-mm_admin')).join('; ');
  const held = await fetch(base + '/admin/deals/new', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base, cookie: approverCookie },
    body: 'customer_name=Hold+Client&business_name=Hold+Co&customer_email=hold%40example.com&plan_key=base',
    redirect: 'manual',
  });
  assert(held.status === 303 && String(held.headers.get('location') || '').includes('Submitted%20for%20approval'), 'rep send did not wait for approval');
  const heldDeal = db.prepare('SELECT * FROM agreement_deals WHERE customer_email = ?').get('hold@example.com');
  assert(heldDeal && heldDeal.status === 'pending_approval' && heldDeal.approval_status === 'to approve', 'approval status was not to approve');
  const heldMail = emails.find((msg) => String(msg.to || '').includes('hold@example.com'));
  assert(!heldMail, 'customer email was sent before approval');
  const approved = await fetch(base + '/admin/deals/' + heldDeal.id + '/approve', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base, cookie },
    body: 'message=Looks+good',
    redirect: 'manual',
  });
  assert(approved.status === 303, 'owner approve failed');
  const approvedDeal = db.prepare('SELECT status, approval_status, approval_note FROM agreement_deals WHERE id = ?').get(heldDeal.id);
  assert(approvedDeal && approvedDeal.status === 'sent' && approvedDeal.approval_status === 'approved' && approvedDeal.approval_note === 'Looks good', 'approval did not mark the agreement approved');

  let assetLimited = false;
  for (let i = 0; i < 250; i++) {
    const hit = await fetch(base + '/agreement/' + token + '/page/1');
    if (hit.status === 429) { assetLimited = true; break; }
  }
  assert(assetLimited, 'page images were not rate limited');
  const downloadLimited = await fetch(base + '/agreement/' + token + '/download');
  assert(downloadLimited.status === 429, 'downloads were not covered by the asset rate limit');

  server.close();

  const db2 = new Database(':memory:');
  db2.exec(fs.readFileSync(path.join(ROOT, 'cf/crm-schema.sql'), 'utf8'));
  db2.exec(fs.readFileSync(path.join(ROOT, 'cf/agreements-schema.sql'), 'utf8'));
  db2.exec(`CREATE TABLE IF NOT EXISTS admin_login_fails (id INTEGER PRIMARY KEY AUTOINCREMENT, ip TEXT, at INTEGER);`);
  const emails2 = [];
  const env2 = {
    DB: d1(db2),
    SITE: { async getWithMetadata() { return { value: null }; } },
    ADMIN_EMAIL: 'matt@sbridgemedia.com',
    ADMIN_PASS_HASH: hash('local-test-password'),
    SESSION_SECRET: 'local-session-secret-for-tests',
    EMAIL: { async send(msg) { emails2.push(msg); return { messageId: 'msg_' + emails2.length }; } },
  };
  let port2 = 0;
  const server2 = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const headers = { ...req.headers, 'cf-connecting-ip': '203.0.113.11' };
    const pending2 = [];
    const r = await W.fetch(new Request('http://127.0.0.1:' + port2 + req.url, {
      method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks), redirect: 'manual',
    }), env2, { waitUntil(p) { pending2.push(Promise.resolve(p)); } });
    await Promise.all(pending2);
    const h = {}; r.headers.forEach((v, k) => { if (k !== 'set-cookie') h[k] = v; });
    const cookies = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
    if (cookies.length) h['set-cookie'] = cookies;
    res.writeHead(r.status, h);
    res.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((resolve) => server2.listen(0, '127.0.0.1', resolve));
  port2 = server2.address().port;
  const base2 = 'http://127.0.0.1:' + port2;
  const login2 = await fetch(base2 + '/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base2 },
    body: 'email=matt%40sbridgemedia.com&password=local-test-password',
    redirect: 'manual',
  });
  const cookie2 = (login2.headers.getSetCookie ? login2.headers.getSetCookie() : []).map((c) => c.split(';')[0]).filter((c) => c.includes('__Host-mm_admin')).join('; ');
  const send2 = await fetch(base2 + '/admin/deals/new', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base2, cookie: cookie2 },
    body: 'customer_name=Riley+Chen&business_name=Chen+Studio&customer_email=riley%40example.com&plan_key=full',
    redirect: 'manual',
  });
  assert(send2.status === 303, 'no-stripe send failed: ' + send2.status);
  const token2 = String(emails2[0].text || '').match(/\/agreement\/([a-f0-9]{64})/)[1];
  const signed2 = await fetch(base2 + '/agreement/' + token2 + '/sign', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base2 },
    body: await fieldSignBody(base2, token2, 'Riley Chen', 'RC'),
    redirect: 'manual',
  });
  assert(signed2.status === 303, 'no-stripe sign failed');
  const pay2 = await fetch(base2 + '/agreement/' + token2 + '/pay');
  const payHtml = await pay2.text();
  assert(pay2.status === 200 && payHtml.includes('Payment link will follow'), 'payment follow-up page missing');
  const deal2 = db2.prepare('SELECT * FROM agreement_deals WHERE customer_email = ?').get('riley@example.com');
  assert(deal2 && deal2.rendered_sha256 && deal2.pdf_key && deal2.status === 'signed', 'no-stripe sign did not freeze the agreement');
  assert(emails2.length >= 3, 'signed copies were not emailed');
  const admin2 = await fetch(base2 + '/admin/deals', { headers: { cookie: cookie2 } });
  assert((await admin2.text()).includes('Stripe not connected'), 'admin did not show Stripe not connected');
  const unsigned = await fetch(base2 + '/api/stripe/webhook', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id: 'evt_unsigned', type: 'invoice.paid', data: { object: {} } }),
  });
  assert(unsigned.status === 400, 'unsigned webhook was not rejected while Stripe was unconfigured: ' + unsigned.status);
  const signedUnconfigured = await fetch(base2 + '/api/stripe/webhook', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'stripe-signature': 't=1,v1=abcd' },
    body: JSON.stringify({ id: 'evt_signed_unconfigured', type: 'invoice.paid', data: { object: {} } }),
  });
  assert(signedUnconfigured.status === 503, 'configured-looking webhook crashed or was accepted without a secret: ' + signedUnconfigured.status);

  server2.close();

  const db3 = new Database(':memory:');
  db3.exec(fs.readFileSync(path.join(ROOT, 'cf/crm-schema.sql'), 'utf8'));
  db3.exec(fs.readFileSync(path.join(ROOT, 'cf/agreements-schema.sql'), 'utf8'));
  db3.exec(`CREATE TABLE IF NOT EXISTS admin_login_fails (id INTEGER PRIMARY KEY AUTOINCREMENT, ip TEXT, at INTEGER);`);
  const emails3 = [];
  const env3 = {
    DB: d1(db3),
    SITE: { async getWithMetadata() { return { value: null }; } },
    ADMIN_EMAIL: 'matt@sbridgemedia.com',
    ADMIN_PASS_HASH: hash('local-test-password'),
    SESSION_SECRET: 'local-session-secret-for-tests',
    STRIPE_SECRET_KEY: 'sk_test_mock',
    STRIPE_PUBLISHABLE_KEY: 'pk_test_mock',
    STRIPE_WEBHOOK_SECRET: 'whsec_test_mock',
    EMAIL: { async send(msg) { emails3.push(msg); return { messageId: 'msg_' + emails3.length }; } },
    STRIPE_FETCH: async () => ({ ok: true, json: async () => ({ data: [], id: 'mock' }) }),
  };
  const W3 = (await import(path.join(ROOT, 'cf/worker.mjs') + '?rep=' + Date.now())).default;
  let port3 = 0;
  const server3 = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const headers = { ...req.headers, 'cf-connecting-ip': '203.0.113.12' };
    const pending3 = [];
    const r = await W3.fetch(new Request('http://127.0.0.1:' + port3 + req.url, {
      method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks), redirect: 'manual',
    }), env3, { waitUntil(p) { pending3.push(Promise.resolve(p)); } });
    await Promise.all(pending3);
    const h = {}; r.headers.forEach((v, k) => { if (k !== 'set-cookie') h[k] = v; });
    const cookies = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
    if (cookies.length) h['set-cookie'] = cookies;
    res.writeHead(r.status, h);
    res.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((resolve) => server3.listen(0, '127.0.0.1', resolve));
  port3 = server3.address().port;
  const base3 = 'http://127.0.0.1:' + port3;
  const cookieFrom = (res) => (res.headers.getSetCookie ? res.headers.getSetCookie() : []).map((c) => c.split(';')[0]).filter((c) => c.includes('__Host-mm_admin')).join('; ');
  const ownerLogin3 = await fetch(base3 + '/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3 },
    body: 'email=matt%40sbridgemedia.com&password=local-test-password',
    redirect: 'manual',
  });
  const ownerCookie3 = cookieFrom(ownerLogin3);
  assert(ownerLogin3.headers.get('location') === '/admin', 'owner login should still land on the dashboard');

  async function makeRep(email) {
    const made = await fetch(base3 + '/admin/users', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3, cookie: ownerCookie3 },
      body: 'email=' + encodeURIComponent(email),
      redirect: 'manual',
    });
    assert(made.status === 303, 'could not provision ' + email + ': ' + made.status);
    const issued = String(made.headers.get('location') || '').match(/issued=([^&]+)/);
    assert(issued, 'setup token missing for ' + email);
    const token = decodeURIComponent(issued[1]);
    const setPass = await fetch(base3 + '/admin/setup-account', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3 },
      body: 'token=' + encodeURIComponent(token) + '&password=rep-password-1&confirm=rep-password-1',
      redirect: 'manual',
    });
    assert(setPass.status === 303, 'could not set password for ' + email);
    const grants = await fetch(base3 + '/admin/users/permissions', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3, cookie: ownerCookie3 },
      body: 'email=' + encodeURIComponent(email) + '&perm=agreements',
      redirect: 'manual',
    });
    assert(grants.status === 303, 'could not grant agreements to ' + email);
  }
  await makeRep('alex@example.com');
  await makeRep('blair@example.com');

  const repLogin = await fetch(base3 + '/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3 },
    body: 'email=alex%40example.com&password=rep-password-1',
    redirect: 'manual',
  });
  assert(repLogin.status === 303, 'rep login failed: ' + repLogin.status);
  assert(repLogin.headers.get('location') === '/admin/deals', 'rep login did not land on the sales screen: ' + repLogin.headers.get('location'));
  const repCookie = cookieFrom(repLogin);
  const home = await fetch(base3 + '/admin', { headers: { cookie: repCookie }, redirect: 'manual' });
  assert(home.status === 302 && home.headers.get('location') === '/admin/deals', 'rep /admin did not redirect to the sales screen');
  const grants = db3.prepare('SELECT perm FROM admin_user_permissions WHERE email = ? ORDER BY perm').all('alex@example.com').map((r) => r.perm);
  assert(grants.length === 1 && grants[0] === 'agreements', 'rep was not limited to the agreements permission: ' + grants.join(','));
  for (const path of ['/admin/users', '/admin/permissions', '/admin/setup', '/admin/crm', '/admin/contacts', '/admin/export/brands.csv', '/admin?t=brands', '/admin/invoices', '/admin/agreements/template']) {
    const hop = await fetch(base3 + path, { headers: { cookie: repCookie }, redirect: 'manual' });
    assert(hop.status === 403, 'agreements-only rep was not forbidden on ' + path + ': ' + hop.status);
  }

  const sales = await fetch(base3 + '/admin/deals', { headers: { cookie: repCookie } });
  const salesHtml = await sales.text();
  assert(sales.status === 200, 'rep sales screen failed: ' + sales.status);
  assert(salesHtml.includes('<h1>Sales</h1>'), 'rep screen missing Sales heading');
  assert(salesHtml.includes('Paid') && salesHtml.includes('Owed') && salesHtml.includes('Pending'), 'rep screen missing commission totals');
  assert(salesHtml.includes('Send an agreement'), 'rep screen missing the send form');
  assert(salesHtml.includes('name="customer_name"') && salesHtml.includes('name="customer_email"') && salesHtml.includes('name="plan_key"'), 'rep send form is missing required fields');
  assert(salesHtml.indexOf('name="contact_id"') < salesHtml.indexOf('name="plan_key"') && salesHtml.indexOf('name="plan_key"') < salesHtml.indexOf('name="customer_name"'), 'rep existing customer select is not above the agreement dropdown');
  db3.prepare(`INSERT INTO contacts (name, company, email, owner_email, created_at, updated_at) VALUES ('Hidden Customer', 'Other Rep Co', 'hidden-customer@example.com', 'blair@example.com', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')`).run();
  db3.prepare(`INSERT INTO contacts (name, company, email, phone, social, owner_email, created_at, updated_at) VALUES ('Visible Customer', 'Visible Co', 'visible-customer@example.com', '555-0100', '@visible', 'alex@example.com', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')`).run();
  const salesAfterContacts = await (await fetch(base3 + '/admin/deals', { headers: { cookie: repCookie } })).text();
  assert(salesAfterContacts.includes('Visible Customer') && salesAfterContacts.includes('data-agr-contacts') && salesAfterContacts.includes('555-0100'), 'rep send form missing an allowed customer');
  assert(!salesAfterContacts.includes('Hidden Customer') && !salesAfterContacts.includes('hidden-customer@example.com'), 'rep send form showed a customer assigned to someone else');
  assert(salesHtml.includes('Vendor Creator Agreement') && salesHtml.includes('name="creator_name"') && salesHtml.includes('name="social_handle"') && salesHtml.includes('name="creator_phone"'), 'rep send form missing Vendor Creator Agreement fields');
  assert(salesHtml.includes('Your agreements'), 'rep screen missing agreement status list');
  assert(salesHtml.includes('href="/admin/deals?tab=password"') && !salesHtml.includes('id="agr-tab-password"'), 'rep screen navigation missing change password');
  assert(salesHtml.includes('>Transactions</a>'), 'rep screen missing Transactions tab');
  assert(salesHtml.includes('Our websites and digital services are sold as three plans, and each plan has its own sales member commission.'), 'rep screen missing the plan commission intro');
  assert(salesHtml.includes('Premier Suite') && salesHtml.includes('Sales member commission: <strong>$1,000</strong>') && salesHtml.includes('Quarterly business strategy and growth call'), 'rep screen missing the Premier Suite card');
  assert(salesHtml.indexOf('Our websites and digital services') < salesHtml.indexOf('Creator Signing Rates'), 'plan cards are not above the creator signing rates');
  assert(salesHtml.includes('Exclusive signing rate') && salesHtml.includes('Vendor signing rate') && !salesHtml.toLowerCase().includes('bonus'), 'creator pay is not labeled as a signing rate');
  assert(salesHtml.includes('value="premier"') && salesHtml.includes('Premier Suite, $1,999 setup + $499/mo'), 'rep send form missing Premier Suite');
  assert(!salesHtml.includes('AE commission') && !salesHtml.includes('Account Executive'), 'rep screen used the wrong commission label');
  const passwordPage = await (await fetch(base3 + '/admin/deals?tab=password', { headers: { cookie: repCookie } })).text();
  assert(passwordPage.includes('action="/admin/deals/password"'), 'rep password screen missing password form');
  assert(!salesHtml.includes('Base Plan commission is $300'), 'rep screen still shows the removed introductory paragraph');
  assert(!salesHtml.includes('>Users<') && !salesHtml.includes('>Permissions<') && !salesHtml.includes('Setup guide') && !salesHtml.includes('>CRM<'), 'rep nav still shows owner sections');
  assert(!salesHtml.includes('Agreement template') && !salesHtml.includes('Commission settings'), 'rep screen still shows owner agreement tools');
  const salesBody = (salesHtml.match(/<div class="agr-rep agr-sales"[\s\S]*<\/div>\s*<\/div>/) || [''])[0];
  assert(salesHtml.includes('role="tablist"') && salesHtml.includes('>Commission Rate</a>') && salesHtml.includes('Creator Signing Rates'), 'rep screen missing Commission Rate tab');
  assert(!salesHtml.slice(salesHtml.indexOf('id="agr-panel-deals"'), salesHtml.indexOf('id="agr-panel-commission-rate"')).includes('/admin/deals/password'), 'password form remains on Deals tab');
  assert(salesBody.includes('Sales') && !salesBody.includes('\u2014'), 'rep screen contains an em dash');

  const send3 = await fetch(base3 + '/admin/deals/new', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3, cookie: repCookie },
    body: 'customer_name=Casey+Ng&customer_email=casey%40example.com&plan_key=base',
    redirect: 'manual',
  });
  assert(send3.status === 303, 'rep send failed: ' + send3.status);
  assert(String(send3.headers.get('location') || '').startsWith('/admin/deals?'), 'rep send did not return to the sales screen: ' + send3.headers.get('location'));
  const afterSend = await fetch(base3 + '/admin/deals', { headers: { cookie: repCookie } });
  const afterHtml = await afterSend.text();
  assert(afterHtml.includes('Casey Ng'), 'rep screen did not list the sent agreement');
  assert(afterHtml.includes('Pending'), 'unpaid deal was not pending');
  assert(afterHtml.includes('$300.00'), 'Base Plan commission amount missing');
  const deal3 = db3.prepare('SELECT * FROM agreement_deals WHERE customer_email = ?').get('casey@example.com');
  assert(deal3 && deal3.rep_email === 'alex@example.com' && deal3.commission_cents === 30000 && deal3.business_name === 'Casey Ng', 'rep deal was not stored with the Base Plan commission');

  const token3 = String(emails3[emails3.length - 1].text || '').match(/\/agreement\/([a-f0-9]{64})/);
  assert(token3, 'rep signing email missing token');
  const signed3 = await fetch(base3 + '/agreement/' + token3[1] + '/sign', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3 },
    body: await fieldSignBody(base3, token3[1], 'Casey Ng', 'CN'),
    redirect: 'manual',
  });
  assert(signed3.status === 303, 'rep customer sign failed');
  const paidPayload3 = JSON.stringify({
    id: 'evt_paid_rep',
    type: 'invoice.paid',
    data: { object: { id: 'in_rep', object: 'invoice', metadata: { deal_id: String(deal3.id) }, subscription: 'sub_rep' } },
  });
  const paid3 = await fetch(base3 + '/api/stripe/webhook', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'stripe-signature': await signStripe(env3.STRIPE_WEBHOOK_SECRET, paidPayload3) },
    body: paidPayload3,
  });
  assert(paid3.status === 200, 'rep invoice.paid webhook failed');
  const payableHtml = await (await fetch(base3 + '/admin/deals', { headers: { cookie: repCookie } })).text();
  assert(payableHtml.includes('Payable'), 'commission did not become payable after money was received');
  assert(payableHtml.includes('$300.00'), 'owed commission total missing after payment');

  db3.prepare(`UPDATE agreement_commissions SET status = 'paid', paid_at = '2026-12-29' WHERE deal_id = ?`).run(deal3.id);
  const paidHtml = await (await fetch(base3 + '/admin/deals', { headers: { cookie: repCookie } })).text();
  assert(paidHtml.includes('Paid'), 'paid commission status missing');

  const badPass = await fetch(base3 + '/admin/deals/password', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3, cookie: repCookie },
    body: 'current=wrong-password&password=rep-password-2&confirm=rep-password-2',
    redirect: 'manual',
  });
  assert(String(badPass.headers.get('location') || '').includes('tab=password'), 'password error did not return to password tab');
  assert(badPass.status === 303 && decodeURIComponent(badPass.headers.get('location') || '').includes('Current password was not correct'), 'wrong current password was accepted');
  const changed = await fetch(base3 + '/admin/deals/password', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3, cookie: repCookie },
    body: 'current=rep-password-1&password=rep-password-2&confirm=rep-password-2',
    redirect: 'manual',
  });
  assert(changed.status === 303, 'password change failed: ' + changed.status);
  const newCookie = cookieFrom(changed) || repCookie;
  const oldLogin = await fetch(base3 + '/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3 },
    body: 'email=alex%40example.com&password=rep-password-1',
    redirect: 'manual',
  });
  assert(oldLogin.status !== 303, 'old password still signed in');
  const newLogin = await fetch(base3 + '/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3 },
    body: 'email=alex%40example.com&password=rep-password-2',
    redirect: 'manual',
  });
  assert(newLogin.status === 303 && newLogin.headers.get('location') === '/admin/deals', 'new password did not sign in to the sales screen');
  const afterPass = await fetch(base3 + '/admin/deals', { headers: { cookie: newCookie } });
  assert(afterPass.status === 200, 'session after password change could not open the sales screen');

  const blairLogin = await fetch(base3 + '/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3 },
    body: 'email=blair%40example.com&password=rep-password-1',
    redirect: 'manual',
  });
  const blairCookie = cookieFrom(blairLogin);
  const blairHtml = await (await fetch(base3 + '/admin/deals', { headers: { cookie: blairCookie } })).text();
  assert(!blairHtml.includes('Casey Ng'), 'another rep could see a deal that is not theirs');
  const blairSend = await fetch(base3 + '/admin/deals/new', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3, cookie: blairCookie },
    body: 'customer_name=Drew+Poe&customer_email=drew%40example.com&plan_key=full',
    redirect: 'manual',
  });
  assert(blairSend.status === 303, 'second rep send failed');

  const fullDeal3 = db3.prepare('SELECT commission_cents FROM agreement_deals WHERE customer_email = ?').get('drew@example.com');
  assert(fullDeal3 && fullDeal3.commission_cents === 60000, 'Full Business Suite commission is not $600');
  const premierSend = await fetch(base3 + '/admin/deals/new', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3, cookie: blairCookie },
    body: 'customer_name=Premier+Client&business_name=Premier+Co&customer_email=premier%40example.com&plan_key=premier',
    redirect: 'manual',
  });
  assert(premierSend.status === 303, 'Premier Suite send failed: ' + premierSend.status);
  const premierDeal = db3.prepare('SELECT * FROM agreement_deals WHERE customer_email = ?').get('premier@example.com');
  assert(premierDeal && premierDeal.plan_key === 'premier' && premierDeal.setup_cents === 199900 && premierDeal.monthly_cents === 49900 && premierDeal.commission_cents === 100000, 'Premier Suite deal was not stored with the $1,000 commission');

  const ownerDeals = await fetch(base3 + '/admin/deals', { headers: { cookie: ownerCookie3 } });
  const ownerHtml = await ownerDeals.text();
  assert(ownerHtml.includes('Commission by Sales Representative'), 'owner deals view missing the all-reps commission summary');
  assert(ownerHtml.includes('alex@example.com') && ownerHtml.includes('blair@example.com'), 'owner summary missing rep rows');
  assert(ownerHtml.includes('>Users<') && ownerHtml.includes('Setup guide'), 'owner nav lost Users or Setup guide');
  assert(ownerHtml.includes('href="/admin/sales"') && ownerHtml.includes('>Sales<'), 'owner nav missing the Sales screen');
  assert(ownerHtml.includes('>Commission Rate</a>') && ownerHtml.includes('Creator Signing Rates'), 'owner screen missing Commission Rate tab');
  const ownerSales = await fetch(base3 + '/admin/sales', { headers: { cookie: ownerCookie3 } });
  const ownerSalesHtml = await ownerSales.text();
  assert(ownerSales.status === 200, 'owner sales screen failed: ' + ownerSales.status);
  assertScriptsParse(ownerSalesHtml, 'owner sales');
  assert(ownerSalesHtml.includes('agr-admin') && ownerSalesHtml.includes('agr-block') && ownerSalesHtml.includes('#143028'), 'owner sales screen missing the redesigned sections');
  assert(ownerSalesHtml.includes('<h1>Sales</h1>'), 'owner sales screen missing Sales heading');
  assert(ownerSalesHtml.includes('Paid') && ownerSalesHtml.includes('Owed') && ownerSalesHtml.includes('Pending'), 'owner sales screen missing commission totals');
  assert(ownerSalesHtml.includes('Send an agreement') && ownerSalesHtml.includes('name="from" value="sales"'), 'owner sales screen missing the send form');
  assert(ownerSalesHtml.includes('name="customer_name"') && ownerSalesHtml.includes('name="customer_email"') && ownerSalesHtml.includes('name="plan_key"'), 'owner sales form is missing required fields');
  assert(ownerSalesHtml.indexOf('name="contact_id"') < ownerSalesHtml.indexOf('name="plan_key"') && ownerSalesHtml.indexOf('name="plan_key"') < ownerSalesHtml.indexOf('name="customer_name"'), 'owner existing customer select is not above the agreement dropdown');
  assert(ownerSalesHtml.includes('Vendor Creator Agreement') && ownerSalesHtml.includes('Creator legal name') && ownerSalesHtml.includes('Company / Social Media Brand name'), 'owner sales form missing Vendor Creator Agreement fields');
  assert(ownerSalesHtml.includes('Your agreements'), 'owner sales screen missing agreement status list');
  assert(ownerSalesHtml.includes('>Transactions</a>') && ownerSalesHtml.includes('href="/admin/sales?tab=commission-rate"'), 'owner sales screen missing Transactions or Commission Rate tabs');
  assert(ownerSalesHtml.includes('Creator Signing Rates') && ownerSalesHtml.includes('Premier Suite') && ownerSalesHtml.indexOf('Our websites and digital services') < ownerSalesHtml.indexOf('Creator Signing Rates'), 'owner sales screen missing Commission Rate content');
  assert(ownerSalesHtml.includes('value="premier"') && ownerSalesHtml.includes('Premier Suite, $1,999 setup + $499/mo'), 'owner sales form missing Premier Suite');
  assert(ownerSalesHtml.includes('>Users<') && ownerSalesHtml.includes('Setup guide') && ownerSalesHtml.includes('>CRM<'), 'owner sales screen lost owner navigation');
  assert(!ownerSalesHtml.includes('Commission by Sales Representative'), 'owner sales screen showed the all-reps summary');
  const ownerSalesDeals = ownerSalesHtml.slice(ownerSalesHtml.indexOf('Your agreements'));
  assert(!ownerSalesDeals.includes('Casey Ng') && !ownerSalesDeals.includes('Drew Poe'), 'owner sales screen listed another rep deal');
  const ownerSalesBody = (ownerSalesHtml.match(/<div class="agr-rep agr-sales"[\s\S]*<\/div>\s*<\/div>/) || [''])[0];
  assert(ownerSalesBody.includes('Sales') && !ownerSalesBody.includes('\u2014'), 'owner sales screen contains an em dash');
  const ownerSend = await fetch(base3 + '/admin/deals/new', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3, cookie: ownerCookie3 },
    body: 'from=sales&customer_name=Morgan+Lee&customer_email=morgan%40example.com&plan_key=base',
    redirect: 'manual',
  });
  assert(ownerSend.status === 303, 'owner sales send failed: ' + ownerSend.status);
  assert(String(ownerSend.headers.get('location') || '').startsWith('/admin/sales?'), 'owner sales send did not return to the sales screen: ' + ownerSend.headers.get('location'));
  const ownerDeal = db3.prepare('SELECT * FROM agreement_deals WHERE customer_email = ?').get('morgan@example.com');
  assert(ownerDeal && ownerDeal.rep_email === 'matt@sbridgemedia.com', 'owner deal was not attributed to the owner');
  const ownerAfter = await (await fetch(base3 + '/admin/sales', { headers: { cookie: ownerCookie3 } })).text();
  assert(ownerAfter.includes('Morgan Lee'), 'owner sales screen did not list the owner agreement');
  const ownerAfterDeals = ownerAfter.slice(ownerAfter.indexOf('Your agreements'));
  assert(!ownerAfterDeals.includes('Casey Ng') && !ownerAfterDeals.includes('Drew Poe'), 'owner sales screen listed another rep deal after send');
  const ownerDealPage = await (await fetch(base3 + '/admin/deals/' + ownerDeal.id, { headers: { cookie: ownerCookie3 } })).text();
  assert(ownerDealPage.includes('href="/admin/sales"') && ownerDealPage.includes('Back to sales'), 'owner deal page missing the sales return link');
  const repSalesHop = await fetch(base3 + '/admin/sales', { headers: { cookie: newCookie }, redirect: 'manual' });
  assert(repSalesHop.status === 403, 'rep was not forbidden on the owner sales screen: ' + repSalesHop.status);
  const ownerUsers = await fetch(base3 + '/admin/users', { headers: { cookie: ownerCookie3 } });
  assert(ownerUsers.status === 200, 'owner lost the users screen');
  const ownerComm = await (await fetch(base3 + '/admin/commissions', { headers: { cookie: ownerCookie3 } })).text();
  assert(ownerComm.includes('Commission by Sales Representative'), 'owner commissions view missing the all-reps summary');

  const vendorMissing = await fetch(base3 + '/admin/deals/new', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3, cookie: ownerCookie3 },
    body: 'from=sales&plan_key=vendor&creator_name=Will+Worthington&creator_email=urbanfloridafishing%40gmail.com',
    redirect: 'manual',
  });
  assert(vendorMissing.status === 303 && decodeURIComponent(vendorMissing.headers.get('location') || '').includes('creator legal name'), 'incomplete vendor agreement was accepted');
  const vendorSend = await fetch(base3 + '/admin/deals/new', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3, cookie: ownerCookie3 },
    body: 'from=sales&plan_key=vendor&creator_name=Will+Worthington&brand_name=Urban+Florida+Fishing&social_handle=urbanfloridafishing&creator_email=urbanfloridafishing%40gmail.com&creator_phone=561-757-9954',
    redirect: 'manual',
  });
  assert(vendorSend.status === 303 && String(vendorSend.headers.get('location') || '').startsWith('/admin/sales?'), 'vendor agreement send failed: ' + vendorSend.headers.get('location'));
  const vendorDeal = db3.prepare('SELECT * FROM agreement_deals WHERE customer_email = ?').get('urbanfloridafishing@gmail.com');
  assert(vendorDeal && vendorDeal.plan_key === 'vendor' && vendorDeal.commission_cents === 0 && vendorDeal.customer_phone === '561-757-9954' && vendorDeal.social_handle === '@urbanfloridafishing' && vendorDeal.rep_email === 'matt@sbridgemedia.com', 'vendor deal was not stored without a plan commission');
  const vendorList = await (await fetch(base3 + '/admin/sales', { headers: { cookie: ownerCookie3 } })).text();
  assert(vendorList.includes('Will Worthington') && vendorList.includes('Vendor Creator Agreement') && vendorList.includes('N/A'), 'owner sales list missing the vendor agreement type or N/A payment');
  const vendorMail = emails3.find((msg) => String(msg.to || '').includes('urbanfloridafishing@gmail.com') && String(msg.subject || '').includes('Vendor Creator Agreement'));
  const vendorToken = String(vendorMail && vendorMail.text || '').match(/\/agreement\/([a-f0-9]{64})/);
  assert(vendorToken, 'vendor signing email missing token');
  const vendorSubject = 'Please Sign a SouthBridge Media Vendor Creator Agreement';
  assert(vendorMail && vendorMail.subject === vendorSubject, 'creator signing email subject was not the requested vendor subject');
  const mattMail = emails3.find((msg) => String(msg.to || '').includes('matt@sbridgemedia.com') && String(msg.subject || '') === vendorSubject);
  const adamMail = emails3.find((msg) => String(msg.to || '').includes('adam@sbridgemedia.com') && String(msg.subject || '') === vendorSubject);
  assert(mattMail && adamMail, 'vendor send did not email both countersign links');
  const mattToken = String(mattMail.text || '').match(/\/agreement\/([a-f0-9]{64})/);
  const adamToken = String(adamMail.text || '').match(/\/agreement\/([a-f0-9]{64})/);
  assert(mattToken && adamToken && mattToken[1] !== adamToken[1] && mattToken[1] !== vendorToken[1], 'countersign tokens were not unique');
  assert(vendorList.includes('Matt signing link') && vendorList.includes('Adam signing link'), 'owner sales page missing countersign links');
  assert(vendorList.includes('Creator pending') && vendorList.includes('Matt pending') && vendorList.includes('Adam pending'), 'owner sales page missing countersign status');
  const ownerDealRows = await (await fetch(base3 + '/admin/deals', { headers: { cookie: ownerCookie3 } })).text();
  assert(ownerDealRows.includes('Matt signing link') && ownerDealRows.includes('Adam signing link'), 'owner deals page missing countersign links');
  const vendorPage = await (await fetch(base3 + '/agreement/' + vendorToken[1])).text();
  assert(vendorPage.includes('Vendor Creator Agreement') || vendorPage.includes('VENDOR CREATOR AGREEMENT'), 'vendor signing page missing the agreement title');
  assert(vendorPage.includes('Page 1 of') && vendorPage.includes('MM') && vendorPage.includes('AV'), 'vendor signing page missing page labels or recipient initials');
  assert(vendorPage.includes('data-agr-doc') && vendorPage.includes('data-field-type="signature"') && vendorPage.includes('data-field-type="initials"'), 'creator signing page missing document fields');
  assert(vendorPage.includes('Adopt your signature') && vendorPage.includes('id="agr-finish"') && vendorPage.includes('disabled'), 'creator signing page missing the adopt step or disabled Sign button');
  assert(vendorPage.includes('header-cta') && vendorPage.includes('id="agr-signing"') && vendorPage.includes('Saving your signed agreement'), 'creator signing page missing yellow actions or Signing progress');
  const mattPage = await (await fetch(base3 + '/agreement/' + mattToken[1])).text();
  assert(mattPage.includes('data-agr-doc') && mattPage.includes('data-field-type="signature"') && mattPage.includes('Matthew Morrow'), 'Matt countersign page missing his document fields');
  assert(mattPage.includes('header-cta') && mattPage.includes('id="agr-signing"') && mattPage.includes('id="agr-adopt-btn"'), 'Matt countersign page missing yellow actions or Signing progress');
  assert(!vendorPage.includes('Continue to payment'), 'unsigned vendor page offered payment');
  const vendorMissingSpots = await fetch(base3 + '/agreement/' + vendorToken[1] + '/sign', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3 },
    body: 'consent=1&signer_name=Will+Worthington',
    redirect: 'manual',
  });
  assert(vendorMissingSpots.status === 400, 'vendor sign was accepted before the initial and sign tags were completed');
  const vendorSigned = await fetch(base3 + '/agreement/' + vendorToken[1] + '/sign', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3 },
    body: await fieldSignBody(base3, vendorToken[1], 'Will Worthington', 'WW'),
    redirect: 'manual',
  });
  assert(vendorSigned.status === 303 && String(vendorSigned.headers.get('location') || '') === '/agreement/' + vendorToken[1], 'vendor sign did not skip the payment step: ' + vendorSigned.headers.get('location'));
  const vendorPartial = db3.prepare('SELECT status, rendered_sha256, signed_at, pdf_key, initials_json FROM agreement_deals WHERE id = ?').get(vendorDeal.id);
  assert(vendorPartial && vendorPartial.signed_at && vendorPartial.status !== 'signed' && !vendorPartial.rendered_sha256 && !vendorPartial.pdf_key, 'creator signature locked the vendor agreement before countersignatures');
  assert(vendorPartial.initials_json && vendorPartial.initials_json.includes('"WW"') && vendorPartial.initials_json.includes('"at"'), 'creator initials were not stored with the signature');
  const partialPage = await (await fetch(base3 + '/agreement/' + vendorToken[1])).text();
  assert(partialPage.includes('fully executed when the creator, Matthew Morrow, and Adam Vanderloop have all signed'), 'partial vendor page missing the countersign note');
  const adamSigned = await fetch(base3 + '/agreement/' + adamToken[1] + '/sign', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3 },
    body: await fieldSignBody(base3, adamToken[1], 'Adam Vanderloop', 'AV'),
    redirect: 'manual',
  });
  assert(adamSigned.status === 303, 'Adam countersign failed');
  const afterAdam = db3.prepare('SELECT status, rendered_sha256 FROM agreement_deals WHERE id = ?').get(vendorDeal.id);
  assert(afterAdam && afterAdam.status !== 'signed' && !afterAdam.rendered_sha256, 'Adam signature locked the agreement before Matt signed');
  const mattSigned = await fetch(base3 + '/agreement/' + mattToken[1] + '/sign', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3 },
    body: await fieldSignBody(base3, mattToken[1], 'Matthew Morrow', 'MM'),
    redirect: 'manual',
  });
  assert(mattSigned.status === 303, 'Matt countersign failed');
  const vendorPay = await fetch(base3 + '/agreement/' + vendorToken[1] + '/pay', { redirect: 'manual' });
  const vendorPayHtml = await vendorPay.text();
  assert(vendorPay.status === 200 && vendorPayHtml.includes('There is no payment step'), 'vendor payment page started checkout');
  const vendorAfter = db3.prepare('SELECT status, rendered_html, rendered_sha256, paid_at, pdf_key FROM agreement_deals WHERE id = ?').get(vendorDeal.id);
  assert(vendorAfter && vendorAfter.status === 'signed' && vendorAfter.rendered_sha256 && vendorAfter.pdf_key && !vendorAfter.paid_at, 'vendor agreement was not signed and locked after all three signatures');
  assert(vendorAfter.rendered_html.includes('By: Matthew Morrow') && vendorAfter.rendered_html.includes('By: Adam Vanderloop') && vendorAfter.rendered_html.includes('Signature: Will Worthington'), 'final vendor agreement missing the three signatures');
  assert(vendorAfter.rendered_html.includes('Creator initials: WW') && vendorAfter.rendered_html.includes('SouthBridge initials: Matt MM Adam AV') && vendorAfter.rendered_html.indexOf('Page 1 of 3') < vendorAfter.rendered_html.indexOf('directly, Creator shall pay'), 'final vendor agreement missing initials at the page breaks');
  const vendorPdf = db3.prepare('SELECT body FROM agreement_files WHERE key = ?').get(vendorAfter.pdf_key);
  const vendorPdfText = Buffer.from(vendorPdf && vendorPdf.body || []).toString('latin1');
  assert(vendorPdfText.includes('%PDF') && vendorPdfText.includes('/Subtype /Image'), 'final vendor PDF missing embedded signature or initials images');
  assertPdfStructure(vendorPdf && vendorPdf.body, 'vendor agreement PDF');
  const vendorComm = db3.prepare('SELECT id FROM agreement_commissions WHERE deal_id = ?').get(vendorDeal.id);
  assert(!vendorComm, 'vendor agreement created a plan commission');
  const vendorSignedList = await (await fetch(base3 + '/admin/sales', { headers: { cookie: ownerCookie3 } })).text();
  assert(vendorSignedList.includes('Signed') && vendorSignedList.includes('N/A'), 'signed vendor agreement missing Signed or N/A');
  const repVendorSend = await fetch(base3 + '/admin/deals/new', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base3, cookie: newCookie },
    body: 'plan_key=vendor&creator_name=Riley+Chen&brand_name=Chen+Outdoors&social_handle=chenoutdoors&creator_email=riley%40example.com&creator_phone=727-555-0148',
    redirect: 'manual',
  });
  assert(repVendorSend.status === 303, 'rep vendor send failed: ' + repVendorSend.status);
  const repVendor = await (await fetch(base3 + '/admin/deals', { headers: { cookie: newCookie } })).text();
  assert(repVendor.includes('Riley Chen') && repVendor.includes('Creator pending') && repVendor.includes('Matt pending') && repVendor.includes('Adam pending'), 'rep screen missing countersign status');
  assert(!repVendor.includes('Matt signing link') && !repVendor.includes('Adam signing link'), 'rep screen exposed countersign links');

  server3.close();

  const db4 = new Database(':memory:');
  db4.exec(fs.readFileSync(path.join(ROOT, 'cf/crm-schema.sql'), 'utf8'));
  db4.exec(fs.readFileSync(path.join(ROOT, 'cf/agreements-schema.sql'), 'utf8'));
  db4.exec(`CREATE TABLE IF NOT EXISTS admin_login_fails (id INTEGER PRIMARY KEY AUTOINCREMENT, ip TEXT, at INTEGER);`);
  const emails4 = [];
  const resendCalls = [];
  const env4 = {
    DB: d1(db4),
    SITE: { async getWithMetadata() { return { value: null }; } },
    ADMIN_EMAIL: 'matt@sbridgemedia.com',
    ADMIN_PASS_HASH: hash('local-test-password'),
    SESSION_SECRET: 'local-session-secret-for-tests',
    EMAIL: {
      async send(msg) {
        if (String(msg.to || '').toLowerCase() !== 'matt@sbridgemedia.com') {
          const err = new Error('destination address not allowed');
          err.code = 'E_RECIPIENT_NOT_ALLOWED';
          throw err;
        }
        emails4.push(msg);
        return { messageId: 'owner_' + emails4.length };
      },
    },
    RESEND_API_KEY: 're_test_mock',
    MAIL_FETCH: async (url, opts) => {
      resendCalls.push({ url, opts });
      return { ok: true, status: 200, json: async () => ({ id: 're_msg_1' }) };
    },
  };
  const W4 = (await import(path.join(ROOT, 'cf/worker.mjs') + '?mail=' + Date.now())).default;
  let port4 = 0;
  const server4 = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const headers = { ...req.headers, 'cf-connecting-ip': '203.0.113.13' };
    const pending4 = [];
    const r = await W4.fetch(new Request('http://127.0.0.1:' + port4 + req.url, {
      method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks), redirect: 'manual',
    }), env4, { waitUntil(p) { pending4.push(Promise.resolve(p)); } });
    await Promise.all(pending4);
    const h = {}; r.headers.forEach((v, k) => { if (k !== 'set-cookie') h[k] = v; });
    const cookies = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
    if (cookies.length) h['set-cookie'] = cookies;
    res.writeHead(r.status, h);
    res.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((resolve) => server4.listen(0, '127.0.0.1', resolve));
  port4 = server4.address().port;
  const base4 = 'http://127.0.0.1:' + port4;
  const login4 = await fetch(base4 + '/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base4 },
    body: 'email=matt%40sbridgemedia.com&password=local-test-password',
    redirect: 'manual',
  });
  const cookie4 = (login4.headers.getSetCookie ? login4.headers.getSetCookie() : []).map((c) => c.split(';')[0]).filter((c) => c.includes('__Host-mm_admin')).join('; ');
  const send4 = await fetch(base4 + '/admin/deals/new', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base4, cookie: cookie4 },
    body: 'customer_name=Avery+Cole&business_name=Cole+Books&customer_email=avery%40example.com&plan_key=base',
    redirect: 'manual',
  });
  assert(send4.status === 303, 'restricted EMAIL send failed: ' + send4.status);
  assert(resendCalls.length === 1, 'customer mail did not fall back to Resend');
  assert(String(resendCalls[0].url).includes('api.resend.com'), 'Resend URL missing');
  const resendBody = JSON.parse(resendCalls[0].opts.body);
  assert(resendBody.to[0] === 'avery@example.com', 'Resend did not target the customer');
  const deal4 = db4.prepare('SELECT * FROM agreement_deals WHERE customer_email = ?').get('avery@example.com');
  assert(deal4 && deal4.sign_token_enc, 'signing token was not stored for copy links');
  const deals4 = await (await fetch(base4 + '/admin/deals', { headers: { cookie: cookie4 } })).text();
  assert(deals4.includes('data-copy="sign-link-' + deal4.id + '"'), 'owner deals page missing Copy button');
  assert(deals4.includes('/agreement/'), 'owner deals page missing signing link');
  const detail4 = await (await fetch(base4 + '/admin/deals/' + deal4.id, { headers: { cookie: cookie4 } })).text();
  assert(detail4.includes('Copy') && detail4.includes('/agreement/'), 'deal page missing copyable signing link');
  const token4 = (detail4.match(/\/agreement\/([a-f0-9]{64})/) || [])[1];
  assert(token4, 'stored signing link missing token');
  const signed4 = await fetch(base4 + '/agreement/' + token4 + '/sign', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base4 },
    body: await fieldSignBody(base4, token4, 'Avery Cole', 'AC'),
    redirect: 'manual',
  });
  assert(signed4.status === 303, 'sign after copied link failed');
  assert(emails4.some((m) => m.to === 'matt@sbridgemedia.com'), 'owner signed copy did not use the restricted EMAIL binding');
  const ownerSigned4 = emails4.find((m) => m.to === 'matt@sbridgemedia.com' && m.attachments && m.attachments[0]);
  assert(ownerSigned4, 'owner signed copy missing the PDF attachment');
  assertBindingPdf(ownerSigned4, 'restricted EMAIL binding');
  assert(resendCalls.length >= 2, 'signed customer copy did not use Resend');
  const signedResend = JSON.parse(resendCalls[resendCalls.length - 1].opts.body);
  assert(signedResend.attachments && signedResend.attachments[0], 'Resend signed copy missing the PDF attachment');
  assertBase64Pdf(signedResend.attachments[0].content, 'Resend');

  const db5 = new Database(':memory:');
  db5.exec(fs.readFileSync(path.join(ROOT, 'cf/crm-schema.sql'), 'utf8'));
  db5.exec(fs.readFileSync(path.join(ROOT, 'cf/agreements-schema.sql'), 'utf8'));
  db5.exec(`CREATE TABLE IF NOT EXISTS admin_login_fails (id INTEGER PRIMARY KEY AUTOINCREMENT, ip TEXT, at INTEGER);`);
  const env5 = {
    DB: d1(db5),
    SITE: { async getWithMetadata() { return { value: null }; } },
    ADMIN_EMAIL: 'matt@sbridgemedia.com',
    ADMIN_PASS_HASH: hash('local-test-password'),
    SESSION_SECRET: 'local-session-secret-for-tests',
    EMAIL: {
      async send(msg) {
        const err = new Error('destination address not allowed');
        err.code = 'E_RECIPIENT_NOT_ALLOWED';
        throw err;
      },
    },
  };
  const W5 = (await import(path.join(ROOT, 'cf/worker.mjs') + '?fail=' + Date.now())).default;
  let port5 = 0;
  const server5 = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const headers = { ...req.headers, 'cf-connecting-ip': '203.0.113.14' };
    const pending5 = [];
    const r = await W5.fetch(new Request('http://127.0.0.1:' + port5 + req.url, {
      method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks), redirect: 'manual',
    }), env5, { waitUntil(p) { pending5.push(Promise.resolve(p)); } });
    await Promise.all(pending5);
    const h = {}; r.headers.forEach((v, k) => { if (k !== 'set-cookie') h[k] = v; });
    const cookies = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
    if (cookies.length) h['set-cookie'] = cookies;
    res.writeHead(r.status, h);
    res.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((resolve) => server5.listen(0, '127.0.0.1', resolve));
  port5 = server5.address().port;
  const base5 = 'http://127.0.0.1:' + port5;
  const login5 = await fetch(base5 + '/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base5 },
    body: 'email=matt%40sbridgemedia.com&password=local-test-password',
    redirect: 'manual',
  });
  const cookie5 = (login5.headers.getSetCookie ? login5.headers.getSetCookie() : []).map((c) => c.split(';')[0]).filter((c) => c.includes('__Host-mm_admin')).join('; ');
  const send5 = await fetch(base5 + '/admin/deals/new', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base5, cookie: cookie5 },
    body: 'customer_name=No+Mail&business_name=No+Mail+Co&customer_email=nomail%40example.com&plan_key=base',
    redirect: 'manual',
  });
  assert(send5.status === 303, 'failed mail should still save the deal');
  const failLocation = decodeURIComponent(send5.headers.get('location') || '');
  assert(failLocation.includes('Copy the signing link'), 'saved send did not tell the sender to copy the signing link');
  assert(failLocation.includes('was NOT sent') && failLocation.includes('nomail@example.com'), 'failed email was not reported to the sender: ' + failLocation);
  const deal5 = db5.prepare('SELECT * FROM agreement_deals WHERE customer_email = ?').get('nomail@example.com');
  assert(deal5, 'deal was not saved after mail failure');
  const failPage = await (await fetch(base5 + '/admin/deals/' + deal5.id, { headers: { cookie: cookie5 } })).text();
  assert(failPage.includes('data-copy="sign-link-' + deal5.id + '"') && failPage.includes('/agreement/'), 'failed mail page missing copyable signing link');
  const failEvent = db5.prepare('SELECT kind FROM agreement_events WHERE deal_id = ? AND kind = ?').get(deal5.id, 'email_failed');
  assert(failEvent, 'mail failure was not logged on the deal');

  server4.close();
  server5.close();

  const db6 = new Database(':memory:');
  db6.exec(fs.readFileSync(path.join(ROOT, 'cf/crm-schema.sql'), 'utf8'));
  db6.exec(fs.readFileSync(path.join(ROOT, 'cf/agreements-schema.sql'), 'utf8'));
  db6.exec(`CREATE TABLE IF NOT EXISTS admin_login_fails (id INTEGER PRIMARY KEY AUTOINCREMENT, ip TEXT, at INTEGER);`);
  db6.prepare(`INSERT INTO contacts (name, company, email, type, stage, source, created_at, updated_at) VALUES ('Existing Adam', 'Adam Brand', 'adam@sbridgemedia.com', 'brand', 'lead', 'manual', '2026-12-30T00:00:00Z', '2026-12-30T00:00:00Z')`).run();
  const emails6 = [];
  let boom = false;
  const allowed = new Set(['matt@sbridgemedia.com', 'adam@sbridgemedia.com']);
  const env6 = {
    DB: {
      prepare(sql) {
        if (boom) throw new Error('forced admin failure');
        return d1(db6).prepare(sql);
      },
      batch(list) { return d1(db6).batch(list); },
    },
    SITE: { async getWithMetadata() { return { value: null }; } },
    ADMIN_EMAIL: 'matt@sbridgemedia.com',
    ADMIN_PASS_HASH: hash('local-test-password'),
    SESSION_SECRET: 'local-session-secret-for-tests',
    EMAIL: {
      async send(msg) {
        const to = String(msg.to || '').toLowerCase();
        if (!allowed.has(to)) {
          const err = new Error('destination address not allowed');
          err.code = 'E_RECIPIENT_NOT_ALLOWED';
          throw err;
        }
        emails6.push(msg);
        return { messageId: 'msg_' + emails6.length };
      },
    },
  };
  const W6 = (await import(path.join(ROOT, 'cf/worker.mjs') + '?crash=' + Date.now())).default;
  let port6 = 0;
  const server6 = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const headers = { ...req.headers, 'cf-connecting-ip': '203.0.113.16' };
    const pending6 = [];
    const r = await W6.fetch(new Request('http://127.0.0.1:' + port6 + req.url, {
      method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks), redirect: 'manual',
    }), env6, { waitUntil(p) { pending6.push(Promise.resolve(p)); } });
    await Promise.all(pending6);
    const h = {}; r.headers.forEach((v, k) => { if (k !== 'set-cookie') h[k] = v; });
    const cookies = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
    if (cookies.length) h['set-cookie'] = cookies;
    res.writeHead(r.status, h);
    res.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((resolve) => server6.listen(0, '127.0.0.1', resolve));
  port6 = server6.address().port;
  const base6 = 'http://127.0.0.1:' + port6;
  const login6 = await fetch(base6 + '/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base6 },
    body: 'email=matt%40sbridgemedia.com&password=local-test-password',
    redirect: 'manual',
  });
  const cookie6 = (login6.headers.getSetCookie ? login6.headers.getSetCookie() : []).map((c) => c.split(';')[0]).filter((c) => c.includes('__Host-mm_admin')).join('; ');
  const form6 = await (await fetch(base6 + '/admin/deals/new', { headers: { cookie: cookie6 } })).text();
  assert(form6.includes('After sending, copy the signing link and share it.'), 'send form still says the customer receives the signing link by email');
  assert(form6.indexOf('name="contact_id"') < form6.indexOf('name="plan_key"'), 'send agreement page existing customer select is not at the top');
  assert(!form6.includes('The customer receives a signing link by email'), 'old send form helper text is still present');
  const dupSend = await fetch(base6 + '/admin/deals/new', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base6, cookie: cookie6 },
    body: 'plan_key=vendor&creator_name=adamCreator&brand_name=adam_Creator&social_handle=adamCreator&creator_email=adam%40sbridgemedia.com&creator_phone=19083435744',
    redirect: 'manual',
  });
  assert(dupSend.status === 303, 'duplicate contact email crashed the send: ' + dupSend.status);
  const dupAgain = await fetch(base6 + '/admin/deals/new', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base6, cookie: cookie6 },
    body: 'plan_key=vendor&creator_name=adamCreator&brand_name=adam_Creator&social_handle=adamCreator&creator_email=adam%40sbridgemedia.com&creator_phone=19083435744',
    redirect: 'manual',
  });
  const dupCount = db6.prepare('SELECT COUNT(*) AS n FROM agreement_deals WHERE customer_email = ? AND plan_key = ?').get('adam@sbridgemedia.com', 'vendor');
  assert(dupAgain.status === 303 && dupCount && dupCount.n === 1, 'repeat send created a second deal for the same customer and plan');
  assert(form6.includes('data-agr-send'), 'send form missing the Send agreement button guard');
  const dupDeal = db6.prepare('SELECT * FROM agreement_deals WHERE customer_email = ?').get('adam@sbridgemedia.com');
  assert(dupDeal && dupDeal.contact_id, 'duplicate contact email did not save the deal');
  assert(emails6.some((msg) => String(msg.to).includes('adam@sbridgemedia.com')), 'allowed destination adam@ did not receive mail');
  assert(emails6.some((msg) => String(msg.to).includes('matt@sbridgemedia.com')), 'allowed destination matt@ did not receive mail');
  const otherSend = await fetch(base6 + '/admin/deals/new', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base6, cookie: cookie6 },
    body: 'from=sales&plan_key=vendor&creator_name=Casey+Ng&brand_name=Ng+Studio&social_handle=ngstudio&creator_email=casey%40example.com&creator_phone=727-555-0199',
    redirect: 'manual',
  });
  assert(otherSend.status === 303, 'customer email failure crashed the send: ' + otherSend.status);
  assert(decodeURIComponent(otherSend.headers.get('location') || '').includes('Copy the signing link'), 'customer email failure did not ask the sender to copy the link');
  const otherDeal = db6.prepare('SELECT id FROM agreement_deals WHERE customer_email = ?').get('casey@example.com');
  const sales6 = await (await fetch(base6 + '/admin/sales', { headers: { cookie: cookie6 } })).text();
  assert(otherDeal && sales6.includes('data-copy="sign-link-' + otherDeal.id + '"'), 'failed customer email did not leave a copyable signing link');
  boom = true;
  const crash = await fetch(base6 + '/admin/deals', { headers: { cookie: cookie6 } });
  const crashHtml = await crash.text();
  assert(crash.status === 500 && crashHtml.includes('This page could not be loaded'), 'admin exception did not return the friendly 500 page: ' + crash.status);
  boom = false;
  server6.close();

  const db7 = new Database(':memory:');
  db7.exec(fs.readFileSync(path.join(ROOT, 'cf/crm-schema.sql'), 'utf8'));
  db7.exec(fs.readFileSync(path.join(ROOT, 'cf/agreements-schema.sql'), 'utf8'));
  db7.exec(`CREATE TABLE IF NOT EXISTS admin_login_fails (id INTEGER PRIMARY KEY AUTOINCREMENT, ip TEXT, at INTEGER);`);
  const postmarkCalls = [];
  const env7 = {
    DB: d1(db7),
    SITE: { async getWithMetadata() { return { value: null }; } },
    ADMIN_EMAIL: 'matt@sbridgemedia.com',
    ADMIN_PASS_HASH: hash('local-test-password'),
    SESSION_SECRET: 'local-session-secret-for-tests',
    EMAIL: {
      async send() {
        const err = new Error('destination address not allowed');
        err.code = 'E_RECIPIENT_NOT_ALLOWED';
        throw err;
      },
    },
    POSTMARK_SERVER_TOKEN: 'pm_test_mock',
    MAIL_FETCH: async (url, opts) => {
      postmarkCalls.push({ url, opts });
      return { ok: true, status: 200, json: async () => ({ ErrorCode: 0, MessageID: 'pm_msg_1' }) };
    },
  };
  const W7 = (await import(path.join(ROOT, 'cf/worker.mjs') + '?postmark=' + Date.now())).default;
  let port7 = 0;
  const server7 = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const headers = { ...req.headers, 'cf-connecting-ip': '203.0.113.17' };
    const pending7 = [];
    const r = await W7.fetch(new Request('http://127.0.0.1:' + port7 + req.url, {
      method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks), redirect: 'manual',
    }), env7, { waitUntil(p) { pending7.push(Promise.resolve(p)); } });
    await Promise.all(pending7);
    const h = {}; r.headers.forEach((v, k) => { if (k !== 'set-cookie') h[k] = v; });
    const cookies = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
    if (cookies.length) h['set-cookie'] = cookies;
    res.writeHead(r.status, h);
    res.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((resolve) => server7.listen(0, '127.0.0.1', resolve));
  port7 = server7.address().port;
  const base7 = 'http://127.0.0.1:' + port7;
  const login7 = await fetch(base7 + '/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base7 },
    body: 'email=matt%40sbridgemedia.com&password=local-test-password',
    redirect: 'manual',
  });
  const cookie7 = (login7.headers.getSetCookie ? login7.headers.getSetCookie() : []).map((c) => c.split(';')[0]).filter((c) => c.includes('__Host-mm_admin')).join('; ');
  const quoteSend = await fetch(base7 + '/admin/deals/new', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base7, cookie: cookie7 },
    body: 'customer_name=Quote+Client&business_name=Quote+Co&customer_email=quote%40example.com&plan_key=base',
    redirect: 'manual',
  });
  assert(quoteSend.status === 303, 'smart quote agreement send failed: ' + quoteSend.status);
  const quoteDeal = db7.prepare('SELECT * FROM agreement_deals WHERE customer_email = ?').get('quote@example.com');
  assert(quoteDeal, 'smart quote deal was not saved');
  db7.prepare(`UPDATE agreement_templates SET body = replace(body, '2. Plan selected', '2. Plan selected' || char(10) || 'Client note: “smart quotes” — dash • bullet ✓ check.') WHERE slug = 'website-plan'`).run();
  const quoteDetail = await (await fetch(base7 + '/admin/deals/' + quoteDeal.id, { headers: { cookie: cookie7 } })).text();
  const quoteToken = (quoteDetail.match(/\/agreement\/([a-f0-9]{64})/) || [])[1];
  assert(quoteToken, 'smart quote signing link missing');
  const quotePage = await (await fetch(base7 + '/agreement/' + quoteToken)).text();
  assert(quotePage.includes('data-agr-doc'), 'signing page missing the document pages');
  const quoteSigned = await fetch(base7 + '/agreement/' + quoteToken + '/sign', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base7 },
    body: await fieldSignBody(base7, quoteToken, 'Quote Client', 'QC'),
    redirect: 'manual',
  });
  assert(quoteSigned.status === 303, 'smart quote sign failed: ' + quoteSigned.status);
  const quoteAfter = db7.prepare('SELECT rendered_html, pdf_key, doc_snapshot_json FROM agreement_deals WHERE id = ?').get(quoteDeal.id);
  assert(quoteAfter && quoteAfter.pdf_key && quoteAfter.doc_snapshot_json, 'document agreement was not frozen into a PDF snapshot');
  const quotePdf = db7.prepare('SELECT body FROM agreement_files WHERE key = ?').get(quoteAfter.pdf_key);
  assertPdfStructure(quotePdf && quotePdf.body, 'smart quote PDF');
  const quotePdfText = pdfInflatedText(quotePdf && quotePdf.body).replace(/<([0-9A-Fa-f]+)>/g, (_, hex) => Buffer.from(hex, 'hex').toString('latin1'));
  assert(quotePdfText.includes('Certificate of completion') && quotePdfText.includes('SHA-256 of the signed document'), 'signed PDF missing the certificate page');
  assert(postmarkCalls.length >= 1, 'Postmark was not used after the EMAIL binding rejected the customer');
  const postmarkBody = JSON.parse(postmarkCalls[postmarkCalls.length - 1].opts.body);
  assert(postmarkBody.Attachments && postmarkBody.Attachments[0], 'Postmark signed copy missing the PDF attachment');
  assertBase64Pdf(postmarkBody.Attachments[0].Content, 'Postmark');
  server7.close();

  const db8 = new Database(':memory:');
  db8.exec(fs.readFileSync(path.join(ROOT, 'cf/crm-schema.sql'), 'utf8'));
  db8.exec(fs.readFileSync(path.join(ROOT, 'cf/agreements-schema.sql'), 'utf8'));
  db8.exec(`CREATE TABLE IF NOT EXISTS admin_login_fails (id INTEGER PRIMARY KEY AUTOINCREMENT, ip TEXT, at INTEGER);`);
  const connectCalls = [];
  let transfersActive = false;
  let availableCents = 1000;
  const env8 = {
    DB: d1(db8),
    SITE: { async getWithMetadata() { return { value: null }; } },
    ADMIN_EMAIL: 'matt@sbridgemedia.com',
    ADMIN_PASS_HASH: hash('local-test-password'),
    SESSION_SECRET: 'local-session-secret-for-tests',
    STRIPE_SECRET_KEY: 'sk_test_mock',
    STRIPE_PUBLISHABLE_KEY: 'pk_test_mock',
    STRIPE_WEBHOOK_SECRET: 'whsec_test_mock',
    EMAIL: { async send() { return { messageId: 'msg_connect' }; } },
    STRIPE_FETCH: async (url, opts) => {
      connectCalls.push({ url: String(url), opts });
      const u = String(url);
      if (u.includes('/v2/core/accounts') && opts.method === 'POST' && !u.includes('account_links')) {
        const body = JSON.parse(String(opts.body || '{}'));
        assert(body.dashboard === 'express' && body.configuration.recipient.capabilities.stripe_balance.stripe_transfers.requested === true, 'Connect account was not created as an Express recipient');
        assert(!body.configuration.merchant, 'Connect account requested card payments');
        return { ok: true, json: async () => ({ id: 'acct_rep_1', configuration: { recipient: { capabilities: { stripe_balance: { stripe_transfers: { status: 'pending' } } } } } }) };
      }
      if (u.includes('/v2/core/account_links')) {
        return { ok: true, json: async () => ({ url: 'https://connect.stripe.com/setup/e/acct_rep_1/test' }) };
      }
      if (u.includes('/v2/core/accounts/acct_rep_1')) {
        return { ok: true, json: async () => ({ id: 'acct_rep_1', configuration: { recipient: { capabilities: { stripe_balance: { stripe_transfers: { status: transfersActive ? 'active' : 'pending' } } } } } }) };
      }
      if (u.endsWith('/login_links')) return { ok: true, json: async () => ({ url: 'https://connect.stripe.com/express/acct_rep_1/test' }) };
      if (u.endsWith('/balance')) return { ok: true, json: async () => ({ available: [{ amount: availableCents, currency: 'usd' }] }) };
      if (u.endsWith('/transfers')) {
        const body = String(opts.body || '');
        assert(String(opts.headers['Idempotency-Key'] || opts.headers['idempotency-key'] || '') === 'commission-pay-1', 'transfer missing the commission idempotency key');
        assert(body.includes('metadata%5Bcommission_id%5D=1') && body.includes('metadata%5Bdeal_id%5D=' + globalThis.__dealConnectId), 'transfer missing commission metadata');
        return { ok: true, json: async () => ({ id: 'tr_test_1' }) };
      }
      return { ok: false, json: async () => ({ error: { message: 'unexpected ' + u } }) };
    },
  };
  const W8 = (await import(path.join(ROOT, 'cf/worker.mjs') + '?connect=' + Date.now())).default;
  let port8 = 0;
  const server8 = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const headers = { ...req.headers, 'cf-connecting-ip': '203.0.113.18' };
    const r = await W8.fetch(new Request('http://127.0.0.1:' + port8 + req.url, {
      method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks), redirect: 'manual',
    }), env8, { waitUntil() {} });
    const h = {}; r.headers.forEach((v, k) => { if (k !== 'set-cookie') h[k] = v; });
    const cookies = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
    if (cookies.length) h['set-cookie'] = cookies;
    res.writeHead(r.status, h);
    res.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((resolve) => server8.listen(0, '127.0.0.1', resolve));
  port8 = server8.address().port;
  const base8 = 'http://127.0.0.1:' + port8;
  const cookie8 = (res) => (res.headers.getSetCookie ? res.headers.getSetCookie() : []).map((c) => c.split(';')[0]).filter((c) => c.includes('__Host-mm_admin')).join('; ');
  const ownerLogin8 = await fetch(base8 + '/admin/login', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base8 }, body: 'email=matt%40sbridgemedia.com&password=local-test-password', redirect: 'manual' });
  const ownerCookie8 = cookie8(ownerLogin8);
  const madeRep = await fetch(base8 + '/admin/users', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base8, cookie: ownerCookie8 }, body: 'email=riley.rep%40example.com', redirect: 'manual' });
  const setupToken = decodeURIComponent(String(madeRep.headers.get('location') || '').match(/issued=([^&]+)/)[1]);
  await fetch(base8 + '/admin/setup-account', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base8 }, body: 'token=' + encodeURIComponent(setupToken) + '&password=rep-password-1&confirm=rep-password-1', redirect: 'manual' });
  await fetch(base8 + '/admin/users/permissions', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base8, cookie: ownerCookie8 }, body: 'email=riley.rep%40example.com&perm=agreements', redirect: 'manual' });
  const repLogin8 = await fetch(base8 + '/admin/login', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base8 }, body: 'email=riley.rep%40example.com&password=rep-password-1', redirect: 'manual' });
  const repCookie8 = cookie8(repLogin8);
  const repHome8 = await (await fetch(base8 + '/admin/deals', { headers: { cookie: repCookie8 } })).text();
  assert(repHome8.includes('Set up payouts') && repHome8.includes('Not set up'), 'rep screen missing payout setup');
  const setupPay = await fetch(base8 + '/admin/payouts/setup', { method: 'POST', headers: { origin: base8, cookie: repCookie8 }, redirect: 'manual' });
  const setupPayText = await setupPay.text();
  assert(setupPay.status === 303 && String(setupPay.headers.get('location') || '').includes('connect.stripe.com/setup'), 'payout setup did not redirect to Stripe onboarding: ' + setupPay.status + ' ' + setupPay.headers.get('location') + ' ' + setupPayText.slice(0, 180) + ' cookie=' + repCookie8.slice(0, 20));
  db8.prepare(`INSERT INTO agreement_deals (public_id, customer_name, business_name, customer_email, plan_key, setup_cents, monthly_cents, commission_cents, status, rep_email, token_hash, token_expires_at, created_at, updated_at) VALUES ('dconnect', 'Pay Client', 'Pay Co', 'pay@example.com', 'base', 0, 0, 30000, 'active', 'riley.rep@example.com', 'hash-connect', '2099-01-01T00:00:00.000Z', datetime('now'), datetime('now'))`).run();
  const dealConnect = db8.prepare('SELECT id FROM agreement_deals WHERE public_id = ?').get('dconnect');
  globalThis.__dealConnectId = dealConnect.id;
  db8.prepare(`INSERT INTO agreement_commissions (id, deal_id, rep_email, amount_cents, status, owed_at, created_at) VALUES (1, ?, 'riley.rep@example.com', 30000, 'owed', datetime('now'), datetime('now'))`).run(dealConnect.id);
  const commissionsBefore = await (await fetch(base8 + '/admin/commissions', { headers: { cookie: ownerCookie8 } })).text();
  assert(commissionsBefore.includes('Pay via Stripe') && commissionsBefore.includes('disabled'), 'Pay via Stripe was enabled before the rep account was ready');
  const repPay = await fetch(base8 + '/admin/commissions/stripe-pay', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base8, cookie: repCookie8 }, body: 'id=1', redirect: 'manual' });
  assert(repPay.status === 403, 'a sales representative was allowed to pay a commission');
  transfersActive = true;
  const repReady = await (await fetch(base8 + '/admin/deals', { headers: { cookie: repCookie8 } })).text();
  assert(repReady.includes('Ready') && repReady.includes('Open Stripe Express dashboard'), 'rep screen did not refresh to Ready');
  availableCents = 1000;
  const lowBalance = await fetch(base8 + '/admin/commissions/stripe-pay', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base8, cookie: ownerCookie8 }, body: 'id=1', redirect: 'manual' });
  assert(String(lowBalance.headers.get('location') || '').includes('Available%20Stripe%20balance%20is%20%2410.00'), 'low balance error did not name the available Stripe balance');
  availableCents = 50000;
  const paid8 = await fetch(base8 + '/admin/commissions/stripe-pay', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base8, cookie: ownerCookie8 }, body: 'id=1', redirect: 'manual' });
  assert(paid8.status === 303 && String(paid8.headers.get('location') || '').includes('Commission%20paid%20via%20Stripe'), 'Stripe commission payment failed');
  const paidRow = db8.prepare('SELECT status, stripe_transfer_id FROM agreement_commissions WHERE id = 1').get();
  assert(paidRow && paidRow.status === 'paid' && paidRow.stripe_transfer_id === 'tr_test_1', 'commission was not marked paid with the transfer id');
  const reversedPayload = JSON.stringify({ id: 'evt_transfer_reversed', type: 'transfer.reversed', data: { object: { id: 'tr_test_1' } } });
  const reversed = await fetch(base8 + '/api/stripe/webhook', { method: 'POST', headers: { 'content-type': 'application/json', 'stripe-signature': await signStripe(env8.STRIPE_WEBHOOK_SECRET, reversedPayload) }, body: reversedPayload });
  assert(reversed.status === 200, 'transfer.reversed webhook failed');
  const reversedRow = db8.prepare('SELECT status, stripe_transfer_id FROM agreement_commissions WHERE id = 1').get();
  assert(reversedRow && reversedRow.status === 'owed' && !reversedRow.stripe_transfer_id, 'reversed transfer did not return the commission to owed');
  server8.close();

  require('child_process').execSync('node scripts/agreements-script-check.js', { cwd: ROOT, stdio: 'inherit' });
  console.log('agreements-check passed');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
