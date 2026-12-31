// Stripe Connect commission payouts. Reps onboard their own Express recipient
// account. Only the owner can pay an owed commission.

async function agrEnsureConnect(env) {
  try { await env.DB.prepare('ALTER TABLE admin_users ADD COLUMN stripe_connect_account_id TEXT').run(); } catch (_) {}
  try { await env.DB.prepare('ALTER TABLE admin_users ADD COLUMN stripe_payout_status TEXT').run(); } catch (_) {}
  try { await env.DB.prepare('ALTER TABLE agreement_commissions ADD COLUMN stripe_transfer_id TEXT').run(); } catch (_) {}
}

function agrPayoutLabel(status) {
  if (status === 'ready') return 'Ready';
  if (status === 'pending') return 'Pending verification';
  return 'Not set up';
}

async function agrStripeV2(env, method, path, payload, idempotency) {
  const key = String(env.STRIPE_SECRET_KEY || '').trim();
  if (!key) return { ok: false, error: 'Stripe is not connected' };
  const headers = {
    authorization: 'Bearer ' + key,
    'Stripe-Version': '2026-12-16.endive',
    'content-type': 'application/json',
  };
  if (idempotency) headers['Idempotency-Key'] = idempotency;
  const fetchFn = typeof env.STRIPE_FETCH === 'function' ? env.STRIPE_FETCH : fetch;
  const res = await fetchFn('https://api.stripe.com' + path, {
    method,
    headers,
    body: method === 'GET' ? undefined : JSON.stringify(payload || {}),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, error: (json.error && json.error.message) || 'Stripe request failed', json };
  return { ok: true, json };
}

function agrTransfersActive(account) {
  const status = account
    && account.configuration
    && account.configuration.recipient
    && account.configuration.recipient.capabilities
    && account.configuration.recipient.capabilities.stripe_balance
    && account.configuration.recipient.capabilities.stripe_balance.stripe_transfers
    && account.configuration.recipient.capabilities.stripe_balance.stripe_transfers.status;
  return status === 'active';
}

async function agrConnectUser(env, email) {
  try {
    return await env.DB.prepare('SELECT email, stripe_connect_account_id, stripe_payout_status FROM admin_users WHERE email = ?').bind(String(email || '').toLowerCase()).first();
  } catch (_) {
    return null;
  }
}

async function agrRefreshConnect(env, email) {
  const row = await agrConnectUser(env, email);
  if (!row || !row.stripe_connect_account_id || !agrStripeReady(env)) {
    return { accountId: row && row.stripe_connect_account_id || '', status: row && row.stripe_connect_account_id ? (row.stripe_payout_status || 'pending') : 'not_set_up' };
  }
  const got = await agrStripeV2(env, 'GET', '/v2/core/accounts/' + encodeURIComponent(row.stripe_connect_account_id) + '?include=configuration.recipient&include=requirements');
  if (!got.ok) return { accountId: row.stripe_connect_account_id, status: row.stripe_payout_status || 'pending' };
  const status = agrTransfersActive(got.json) ? 'ready' : 'pending';
  await env.DB.prepare('UPDATE admin_users SET stripe_payout_status = ?, updated_at = datetime(\'now\') WHERE email = ?').bind(status, String(email).toLowerCase()).run();
  return { accountId: row.stripe_connect_account_id, status };
}

async function agrPayoutPanel(env, who) {
  const fresh = await agrRefreshConnect(env, who.email);
  const ready = fresh.status === 'ready';
  return `<section class="agr-block" aria-labelledby="agr-payout-title">
    <h2 id="agr-payout-title">Payouts</h2>
    <div class="agr-block-body">
    <p>Status: <strong>${agrEsc(agrPayoutLabel(fresh.status))}</strong>. Stripe collects identity, bank, and tax details.</p>
    <form method="post" action="/admin/payouts/setup"><button class="agr-btn" type="submit">Set up payouts</button></form>
    ${ready ? `<p><a class="agr-btn sec" href="/admin/payouts/dashboard">Open Stripe Express dashboard</a></p>` : ''}
    </div>
  </section>`;
}

async function agrCreateConnectAccount(env, who) {
  const existing = await agrConnectUser(env, who.email);
  if (existing && existing.stripe_connect_account_id) return { ok: true, id: existing.stripe_connect_account_id };
  const created = await agrStripeV2(env, 'POST', '/v2/core/accounts', {
    contact_email: String(who.email || '').toLowerCase(),
    display_name: String(who.email || '').toLowerCase(),
    dashboard: 'express',
    identity: { country: 'us' },
    defaults: { responsibilities: { fees_collector: 'application', losses_collector: 'application' } },
    configuration: { recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } } },
    include: ['configuration.recipient', 'identity', 'requirements'],
    metadata: { rep_email: String(who.email || '').toLowerCase() },
  }, 'connect-account-' + String(who.email || '').toLowerCase());
  if (!created.ok || !created.json.id) return { ok: false, error: created.error || 'Could not create the payout account.' };
  await env.DB.prepare('UPDATE admin_users SET stripe_connect_account_id = ?, stripe_payout_status = ?, updated_at = datetime(\'now\') WHERE email = ?')
    .bind(created.json.id, agrTransfersActive(created.json) ? 'ready' : 'pending', String(who.email).toLowerCase()).run();
  return { ok: true, id: created.json.id };
}

async function agrOnboardingLink(env, accountId, origin) {
  return agrStripeV2(env, 'POST', '/v2/core/account_links', {
    account: accountId,
    use_case: {
      type: 'account_onboarding',
      account_onboarding: {
        return_url: origin + '/admin',
        refresh_url: origin + '/admin/payouts/refresh',
      },
    },
  });
}

async function agrAvailableUsd(env) {
  const bal = await agrStripe(env, 'GET', '/balance');
  if (!bal.ok) return { ok: false, error: bal.error, cents: 0 };
  const row = ((bal.json && bal.json.available) || []).find((item) => item.currency === 'usd');
  return { ok: true, cents: row ? Number(row.amount || 0) : 0 };
}

async function agrPayCommission(env, who, commissionId) {
  const row = await env.DB.prepare('SELECT * FROM agreement_commissions WHERE id = ?').bind(commissionId).first();
  if (!row) return { ok: false, error: 'Commission not found.' };
  if (row.status === 'paid') return { ok: false, error: 'That commission is already paid.' };
  if (row.status !== 'owed') return { ok: false, error: 'Only an owed commission can be paid.' };
  const rep = await agrRefreshConnect(env, row.rep_email);
  if (rep.status !== 'ready' || !rep.accountId) return { ok: false, error: 'Pay via Stripe stays off until this sales representative finishes payout setup.' };
  const available = await agrAvailableUsd(env);
  if (!available.ok) return { ok: false, error: available.error };
  if (available.cents < Number(row.amount_cents || 0)) {
    return { ok: false, error: 'Available Stripe balance is ' + agrMoney(available.cents) + '.' };
  }
  const key = String(env.STRIPE_SECRET_KEY || '').trim();
  const fetchFn = typeof env.STRIPE_FETCH === 'function' ? env.STRIPE_FETCH : fetch;
  const body = new URLSearchParams({
    amount: String(row.amount_cents),
    currency: 'usd',
    destination: rep.accountId,
    'metadata[commission_id]': String(row.id),
    'metadata[deal_id]': String(row.deal_id),
  });
  const res = await fetchFn('https://api.stripe.com/v1/transfers', {
    method: 'POST',
    headers: {
      authorization: 'Bearer ' + key,
      'content-type': 'application/x-www-form-urlencoded',
      'Idempotency-Key': 'commission-pay-' + row.id,
    },
    body: body.toString(),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = (json.error && json.error.message) || 'Stripe transfer failed';
    if (/insufficient/i.test(message)) {
      const again = await agrAvailableUsd(env);
      return { ok: false, error: 'Available Stripe balance is ' + agrMoney(again.cents || 0) + '.' };
    }
    return { ok: false, error: message };
  }
  const paidAt = agrNow().slice(0, 10);
  await env.DB.prepare(`UPDATE agreement_commissions SET status = 'paid', paid_at = ?, paid_note = ?, paid_by = ?, stripe_transfer_id = ? WHERE id = ? AND status = 'owed'`)
    .bind(paidAt, 'Paid via Stripe transfer ' + json.id, who.email, json.id, row.id).run();
  await agrEvent(env, row.deal_id, 'commission_paid', 'Paid via Stripe transfer ' + json.id + '.', who.email);
  return { ok: true, transferId: json.id };
}

async function agrConnectWebhook(env, event) {
  const type = event && event.type;
  const obj = event && event.data && event.data.object || {};
  if (type === 'account.updated' || type === 'v2.core.account.updated' || type === 'v2.core.account[configuration.recipient].capability_status_updated') {
    const accountId = obj.id || obj.account || (event.related_object && event.related_object.id) || '';
    if (!accountId) return { handled: false };
    const row = await env.DB.prepare('SELECT email FROM admin_users WHERE stripe_connect_account_id = ?').bind(accountId).first();
    if (!row) return { handled: true };
    await agrRefreshConnect(env, row.email);
    return { handled: true };
  }
  if (type === 'transfer.created') {
    const commissionId = Number(obj.metadata && obj.metadata.commission_id || 0);
    if (!commissionId || !obj.id) return { handled: true };
    await env.DB.prepare(`UPDATE agreement_commissions SET status = 'paid', paid_at = COALESCE(paid_at, ?), paid_note = COALESCE(paid_note, ?), stripe_transfer_id = COALESCE(stripe_transfer_id, ?) WHERE id = ?`)
      .bind(agrNow().slice(0, 10), 'Paid via Stripe transfer ' + obj.id, obj.id, commissionId).run();
    return { handled: true };
  }
  if (type === 'transfer.reversed') {
    const transferId = obj.id || (obj.transfer && (typeof obj.transfer === 'string' ? obj.transfer : obj.transfer.id)) || '';
    if (!transferId) return { handled: true };
    const row = await env.DB.prepare('SELECT id, deal_id FROM agreement_commissions WHERE stripe_transfer_id = ?').bind(transferId).first();
    if (!row) return { handled: true };
    await env.DB.prepare(`UPDATE agreement_commissions SET status = 'owed', paid_at = NULL, paid_note = ?, stripe_transfer_id = NULL WHERE id = ?`)
      .bind('Stripe transfer ' + transferId + ' was reversed.', row.id).run();
    await agrEvent(env, row.deal_id, 'commission_reversed', 'Stripe transfer ' + transferId + ' was reversed.', 'stripe');
    return { handled: true };
  }
  return { handled: false };
}

async function agrConnectAdmin(req, env, url, p, who) {
  if (p !== '/admin/payouts/setup' && p !== '/admin/payouts/refresh' && p !== '/admin/payouts/dashboard' && p !== '/admin/commissions/stripe-pay') return null;
  if (!(await agrCanUse(who, env))) return new Response('Not allowed', { status: 403, headers: adminHeaders() });
  const origin = usersOrigin(url);
  if (p === '/admin/payouts/setup' && req.method === 'POST') {
    if (!agrStripeReady(env)) return new Response(null, { status: 303, headers: { location: '/admin/deals?msg=' + encodeURIComponent('Stripe is not connected.') } });
    const account = await agrCreateConnectAccount(env, who);
    if (!account.ok) return new Response(null, { status: 303, headers: { location: '/admin/deals?msg=' + encodeURIComponent(account.error) } });
    const link = await agrOnboardingLink(env, account.id, origin);
    if (!link.ok || !link.json.url) return new Response(null, { status: 303, headers: { location: '/admin/deals?msg=' + encodeURIComponent(link.error || 'Could not start Stripe onboarding.') } });
    return new Response(null, { status: 303, headers: { location: link.json.url, 'cache-control': 'no-store' } });
  }
  if (p === '/admin/payouts/refresh' && req.method === 'GET') {
    const row = await agrConnectUser(env, who.email);
    if (!row || !row.stripe_connect_account_id) return new Response(null, { status: 303, headers: { location: '/admin' } });
    const link = await agrOnboardingLink(env, row.stripe_connect_account_id, origin);
    if (!link.ok || !link.json.url) return new Response(null, { status: 303, headers: { location: '/admin?msg=' + encodeURIComponent(link.error || 'Could not refresh Stripe onboarding.') } });
    return new Response(null, { status: 303, headers: { location: link.json.url, 'cache-control': 'no-store' } });
  }
  if (p === '/admin/payouts/dashboard' && req.method === 'GET') {
    const fresh = await agrRefreshConnect(env, who.email);
    if (fresh.status !== 'ready' || !fresh.accountId) return new Response(null, { status: 303, headers: { location: '/admin/deals?msg=' + encodeURIComponent('Finish payout setup before opening the Stripe Express dashboard.') } });
    const login = await agrStripe(env, 'POST', '/accounts/' + encodeURIComponent(fresh.accountId) + '/login_links', {});
    if (!login.ok || !login.json.url) return new Response(null, { status: 303, headers: { location: '/admin/deals?msg=' + encodeURIComponent(login.error || 'Could not open the Stripe Express dashboard.') } });
    return new Response(null, { status: 303, headers: { location: login.json.url, 'cache-control': 'no-store' } });
  }
  if (p === '/admin/commissions/stripe-pay' && req.method === 'POST') {
    if (!agrIsOwner(who, env)) return new Response('Not allowed', { status: 403, headers: adminHeaders() });
    const b = await readBody(req);
    const paid = await agrPayCommission(env, who, Number(b.id));
    return new Response(null, { status: 303, headers: { location: '/admin/commissions?msg=' + encodeURIComponent(paid.ok ? 'Commission paid via Stripe.' : paid.error) } });
  }
  return new Response('Not found', { status: 404, headers: adminHeaders() });
}

async function agrCommissionPayButtons(env, rows) {
  const bits = [];
  for (const row of rows.filter((item) => item.status === 'owed')) {
    const rep = await agrConnectUser(env, row.rep_email);
    const ready = rep && rep.stripe_payout_status === 'ready' && rep.stripe_connect_account_id;
    bits.push(`<form method="post" action="/admin/commissions/stripe-pay"><input type="hidden" name="id" value="${row.id}"><button class="agr-btn" type="submit"${ready ? '' : ' disabled'}>Pay via Stripe</button> <span>${agrEsc(row.rep_email)}, ${agrEsc(agrMoney(row.amount_cents))}</span></form>`);
  }
  return bits.length ? `<section class="agr-block"><h2>Pay via Stripe</h2><div class="agr-block-body"><p class="agr-lead">Pay via Stripe is available when that sales representative's payout account is Ready. Manual mark paid stays available for Zelle or ACH.</p>${bits.join('')}</div></section>` : '';
}
