#!/usr/bin/env node
// Local checks for website plan agreements. Mocks Stripe and email. Does not call production.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { hash } = require('./hash-password');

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

async function signStripe(secret, payload) {
  const t = Math.floor(Date.now() / 1000);
  const mac = crypto.createHmac('sha256', secret).update(t + '.' + payload).digest('hex');
  return 't=' + t + ',v1=' + mac;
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
    const r = await W.fetch(new Request('http://127.0.0.1:' + port + req.url, {
      method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks), redirect: 'manual',
    }), env, { waitUntil() {} });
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
  assert(pageHtml.includes('DRAFT'), 'signing page missing DRAFT template');
  assert(pageHtml.includes('Jordan Lee'), 'signing page missing customer name');
  assert(pageHtml.includes('ESIGN'), 'signing page missing ESIGN consent');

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
    body: 'consent=1&signer_name=Jordan+Lee',
    redirect: 'manual',
  });
  assert(signed.status === 303, 'sign failed: ' + signed.status);
  assert(String(signed.headers.get('location') || '').includes('/pay'), 'sign did not continue to payment');

  const deal = db.prepare('SELECT * FROM agreement_deals WHERE customer_email = ?').get('jordan@example.com');
  assert(deal && deal.rendered_sha256 && deal.rendered_html, 'signed deal missing frozen hash');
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

  server.close();
  console.log('agreements-check passed');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
