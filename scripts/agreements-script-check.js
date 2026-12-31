#!/usr/bin/env node
// Parse every inline browser script rendered by the agreements pages.
// Catches template-literal escaping bugs before they ship.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const http = require('http');
const { hash } = require('./hash-password');

const ROOT = path.join(__dirname, '..');
const Database = require('better-sqlite3');

function assert(cond, msg) { if (!cond) throw new Error(msg); }

function scriptsFrom(html, label) {
  const found = [...String(html).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  let parsed = 0;
  for (const match of found) {
    const attrs = match[1] || '';
    const body = match[2] || '';
    if (/type=["']application\/json["']/.test(attrs) || !body.trim()) continue;
    try { new vm.Script(body, { filename: label }); }
    catch (err) { throw new Error(label + ' script failed to parse: ' + err.message); }
    parsed += 1;
  }
  return parsed;
}

function loadAgrJs() {
  const src = fs.readFileSync(path.join(ROOT, 'cf/agreements-src.js'), 'utf8');
  const start = src.indexOf('const AGR_JS = `');
  assert(start >= 0, 'AGR_JS missing');
  const from = start + 'const AGR_JS = `'.length;
  const end = src.indexOf('\n`;', from);
  assert(end > from, 'AGR_JS terminator missing');
  const literal = src.slice(from, end);
  return Function('return `' + literal + '`')();
}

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

async function renderPages() {
  require('child_process').execSync('node scripts/build-agreements.js', { cwd: ROOT, stdio: 'inherit' });
  const db = new Database(':memory:');
  db.exec(fs.readFileSync(path.join(ROOT, 'cf/crm-schema.sql'), 'utf8'));
  db.exec(fs.readFileSync(path.join(ROOT, 'cf/agreements-schema.sql'), 'utf8'));
  db.exec('CREATE TABLE IF NOT EXISTS admin_login_fails (id INTEGER PRIMARY KEY AUTOINCREMENT, ip TEXT, at INTEGER);');
  const env = {
    DB: d1(db),
    SITE: { async getWithMetadata() { return { value: null }; } },
    ADMIN_EMAIL: 'matt@sbridgemedia.com',
    ADMIN_PASS_HASH: hash('local-test-password'),
    SESSION_SECRET: 'local-session-secret-for-tests',
    EMAIL: { async send() { return { messageId: 'msg_script' }; } },
  };
  globalThis.caches = { default: { match: async () => null, put: async () => {} } };
  const W = (await import(path.join(ROOT, 'cf/worker.mjs') + '?script=' + Date.now())).default;
  let port = 0;
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const headers = { ...req.headers, 'cf-connecting-ip': '203.0.113.40' };
    const r = await W.fetch(new Request('http://127.0.0.1:' + port + req.url, {
      method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks), redirect: 'manual',
    }), env, { waitUntil() {} });
    const h = {};
    r.headers.forEach((v, k) => { if (k !== 'set-cookie') h[k] = v; });
    const cookies = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
    if (cookies.length) h['set-cookie'] = cookies;
    res.writeHead(r.status, h);
    res.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = server.address().port;
  const base = 'http://127.0.0.1:' + port;
  let pages = 0;
  let scripts = 0;
  try {
    const login = await fetch(base + '/admin/login');
    scripts += scriptsFrom(await login.text(), 'login');
    pages += 1;
    const signedIn = await fetch(base + '/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base },
      body: 'email=matt%40sbridgemedia.com&password=local-test-password',
      redirect: 'manual',
    });
    const cookie = (signedIn.headers.getSetCookie ? signedIn.headers.getSetCookie() : []).map((c) => c.split(';')[0]).join('; ');
    assert(cookie, 'script check could not sign in');
    const paths = [
      '/admin/sales',
      '/admin/sales?tab=commission-rate',
      '/admin/deals',
      '/admin/deals/new',
      '/admin/agreements/documents',
      '/admin/commissions',
      '/admin/agreements/settings',
    ];
    for (const p of paths) {
      const res = await fetch(base + p, { headers: { cookie } });
      const html = await res.text();
      assert(res.status === 200, p + ' returned ' + res.status);
      scripts += scriptsFrom(html, p);
      pages += 1;
    }
  } finally {
    server.close();
  }
  return { pages, scripts };
}

(async () => {
  const rendered = loadAgrJs();
  new vm.Script(rendered, { filename: 'AGR_JS' });
  assert(!/match\(\/deals\/\(d\+\)\/\)/.test(rendered), 'deal id regex lost its escapes');
  assert(/split\(\/\\s\+\//.test(rendered), 'whitespace split regex lost its escapes');

  const base = process.env.AGREEMENTS_UI_BASE || '';
  let pages = 0;
  let scripts = 0;
  if (base) {
    const login = await fetch(base + '/admin/login');
    scripts += scriptsFrom(await login.text(), 'login');
    pages += 1;
  } else {
    const renderedPages = await renderPages();
    pages = renderedPages.pages;
    scripts = renderedPages.scripts;
  }
  assert(pages > 0 && scripts > 0, 'no rendered browser scripts were parsed');
  console.log('agreements-script-check ok', { parsedSource: true, pages, scripts });
})().catch((err) => {
  console.error(err && err.stack || err);
  process.exit(1);
});
