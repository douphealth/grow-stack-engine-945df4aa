// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createD1 } from './test/d1-shim';
import { hmacHex, sign, verify, verifyStripeSignature } from './crypto';
import { _resetSchemaCacheForTests, refundPurchase } from './db';
import { entitlementsFor, type CheckoutSession } from './stripe';
import type { Ctx, Env } from './env';
import { onRequestPost as claim } from '../functions/api/license/claim';
import { onRequestPost as verifyEp } from '../functions/api/license/verify';
import { onRequestPost as restore } from '../functions/api/license/restore';
import { onRequestPost as redeem } from '../functions/api/license/redeem';
import { onRequestPost as webhook } from '../functions/api/stripe/webhook';
import { onRequestPost as event } from '../functions/api/event';
import { onRequestGet as config } from '../functions/api/config';
import { onRequestPost as academy } from '../functions/functions/v1/send-academy-email';
import { onRequestPost as dlPost, onRequestGet as dlGet } from '../functions/api/download/[addon]';
import { paymentLinkFor, totalCents } from '../shared/catalog';

const SECRET = 'test-license-secret-0123456789abcdef';
const WHSEC = 'whsec_test_secret';
const ORIGIN = 'https://grow-plan.gearuptogrow.com';

const session = (over: Partial<CheckoutSession> = {}): CheckoutSession => ({
  id: 'cs_test_a1B2c3D4e5F6g7H8i9J0', object: 'checkout.session', status: 'complete', payment_status: 'paid',
  mode: 'payment', amount_total: 799, currency: 'usd', client_reference_id: 'gos_' + 'a'.repeat(32),
  customer_details: { email: 'Buyer@Example.com' }, payment_link: 'plink_x', payment_intent: 'pi_1', livemode: false,
  created: Math.floor(Date.now() / 1000),
  line_items: { data: [{ description: 'GrowOS PRO — Lifetime Access' }] },
  ...over,
});

let env: Env;
let sessions: Record<string, CheckoutSession>;
let mails: { to: string; subject: string; html: string; scheduledAt?: string; batchId?: string }[];
let cancels: string[];
let schedFail: boolean;
let sessionsOnlyKey: boolean;
let waits: Promise<unknown>[];

function ctx(path: string, body?: unknown, init: RequestInit = {}, params: Record<string, string> = {}): Ctx {
  const request = new Request(`${ORIGIN}${path}`, {
    method: body === undefined && !init.method ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN, ...(init.headers as Record<string, string>) },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    ...init,
  });
  return { request, env, params, waitUntil: (p) => { waits.push(p); } };
}
const settle = () => Promise.all(waits.splice(0));

beforeEach(() => {
  _resetSchemaCacheForTests();
  sessions = {};
  mails = [];
  cancels = [];
  schedFail = false;
  sessionsOnlyKey = false;
  waits = [];
  env = {
    DB: createD1(), LICENSE_SECRET: SECRET, STRIPE_SECRET_KEY: 'rk_test_fake', STRIPE_WEBHOOK_SECRET: WHSEC,
    STRIPE_API_BASE: 'https://stripe.test', BREVO_API_KEY: 'brevo-test', MAIL_API_BASE: 'https://mail.test',
  };
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    if (url.host === 'mail.test') {
      if (init?.method === 'DELETE') { cancels.push(decodeURIComponent(url.pathname.split('/').pop()!)); return new Response(null, { status: 204 }); }
      const b = JSON.parse(String(init?.body));
      if (b.scheduledAt && schedFail) return new Response('{"code":"permission_denied"}', { status: 400 });
      mails.push({ to: b.to[0].email, subject: b.subject, html: b.htmlContent, scheduledAt: b.scheduledAt, batchId: b.batchId });
      return new Response('{"messageId":"m"}', { status: b.scheduledAt ? 202 : 201 });
    }
    if (url.host === 'stripe.test') {
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer rk_test_fake');
      const m = url.pathname.match(/^\/v1\/checkout\/sessions\/([^/]+)$/);
      if (m && sessionsOnlyKey && url.search.includes('latest_charge')) return new Response('{"error":{}}', { status: 403 });
      if (m) return sessions[m[1]] ? Response.json(sessions[m[1]]) : new Response('{}', { status: 404 });
      if (url.pathname === '/v1/checkout/sessions') {
        const email = url.searchParams.get('customer_details[email]');
        const data = Object.values(sessions).filter((s) => s.status === 'complete' && (!email || s.customer_details?.email?.toLowerCase() === email));
        return Response.json({ data: data.map(({ line_items, ...rest }) => rest) });
      }
    }
    return new Response('not found', { status: 404 });
  }));
});
afterEach(() => vi.unstubAllGlobals());

describe('catalog', () => {
  it('maps every add-on combination to the right Payment Link and total', () => {
    expect([paymentLinkFor([]), totalCents([])]).toEqual(['https://buy.stripe.com/eVq8wP9dK2uA9MF0IuejK00', 799]);
    expect([paymentLinkFor(['audio']), totalCents(['audio'])]).toEqual(['https://buy.stripe.com/00weVddu03yE4slezkejK06', 1298]);
    expect([paymentLinkFor(['blueprint']), totalCents(['blueprint'])]).toEqual(['https://buy.stripe.com/8x2eVd3Tq1qw3ohgHsejK07', 1798]);
    expect([paymentLinkFor(['audio', 'blueprint']), totalCents(['blueprint', 'audio'])]).toEqual(['https://buy.stripe.com/bJeaEX2Pm3yEcYR76SejK08', 2297]);
  });
});

describe('tokens and signatures', () => {
  it('signs and verifies, and rejects tampering, wrong purpose and expiry', async () => {
    const t = await sign(SECRET, 'license', { lid: 'lic_1' });
    expect(await verify(SECRET, 'license', t)).toMatchObject({ lid: 'lic_1' });
    expect(await verify(SECRET, 'restore', t)).toBeNull();
    expect(await verify('other-secret', 'license', t)).toBeNull();
    const [v, p, , s] = t.split('.');
    const forged = [v, p, Buffer.from('{"lid":"lic_2"}').toString('base64url'), s].join('.');
    expect(await verify(SECRET, 'license', forged)).toBeNull();
    const expired = await sign(SECRET, 'restore', { lid: 'lic_1', exp: Math.floor(Date.now() / 1000) - 1 });
    expect(await verify(SECRET, 'restore', expired)).toBeNull();
  });

  it('checks Stripe webhook signatures with a time tolerance', async () => {
    const payload = '{"id":"evt_1"}';
    const t = Math.floor(Date.now() / 1000);
    const good = `t=${t},v1=${await hmacHex(WHSEC, `${t}.${payload}`)}`;
    expect(await verifyStripeSignature(payload, good, WHSEC)).toBe(true);
    expect(await verifyStripeSignature(payload + ' ', good, WHSEC)).toBe(false);
    const old = `t=${t - 3600},v1=${await hmacHex(WHSEC, `${t - 3600}.${payload}`)}`;
    expect(await verifyStripeSignature(payload, old, WHSEC)).toBe(false);
  });
});

describe('entitlementsFor', () => {
  it('derives PRO and add-ons from GrowOS line items only', () => {
    expect(entitlementsFor(session(), env)).toEqual(['pro']);
    expect(entitlementsFor(session({ line_items: { data: [
      { description: 'GrowOS PRO — Lifetime Access' }, { description: 'Growth Accelerator Audio Pack' }, { description: '90-Day Transformation Blueprint' },
    ] } }), env)).toEqual(['pro', 'audio', 'blueprint']);
    expect(entitlementsFor(session({ line_items: { data: [{ description: 'French Bulldog Care Plan' }] } }), env)).toBeNull();
    expect(entitlementsFor(session({ payment_status: 'unpaid' }), env)).toBeNull();
    expect(entitlementsFor(session({ status: 'open' }), env)).toBeNull();
  });
  it('trusts amount-only sessions just for allow-listed Payment Links', () => {
    const s = session({ line_items: undefined, amount_total: 1798, payment_link: 'plink_growos' });
    expect(entitlementsFor(s, env)).toBeNull();
    expect(entitlementsFor(s, { ...env, GROWOS_PAYMENT_LINK_IDS: 'plink_growos' })).toEqual(['pro', 'blueprint']);
  });
});

describe('purchase flow', () => {
  it('the old URL grant is gone: a claim with no payment behind it unlocks nothing', async () => {
    const r = await claim(ctx('/api/license/claim', { ref: 'gos_' + 'b'.repeat(32) }));
    expect(await r.json()).toEqual({ ok: false, pending: true });
    const bad = await claim(ctx('/api/license/claim', { session_id: 'cs_test_doesnotexist000' }));
    expect(bad.status).toBe(404);
  });

  it('claim by ref (client_reference_id) issues a token once Stripe shows the payment, and sends one e-mail', async () => {
    const s = session();
    sessions[s.id] = s;
    const r = await claim(ctx('/api/license/claim', { ref: s.client_reference_id }));
    const body = await r.json();
    expect(body).toMatchObject({ ok: true, entitlements: ['pro'], email: 'b•••@example.com' });
    await settle();
    expect(mails).toHaveLength(1);
    expect(mails[0]).toMatchObject({ to: 'buyer@example.com', subject: 'Your GrowOS PRO purchase' });

    const v = await (await verifyEp(ctx('/api/license/verify', { token: body.token }))).json();
    expect(v).toMatchObject({ ok: true, valid: true, entitlements: ['pro'] });

    // Second claim (other tab / webhook) is idempotent: same license, no second e-mail.
    await claim(ctx('/api/license/claim', { session_id: s.id }));
    await settle();
    expect(mails).toHaveLength(1);
  });

  it('a buyer is not locked out when the database fails between storing the purchase and switching PRO on', async () => {
    const s = session({ id: 'cs_test_halfWritten00000001' });
    sessions[s.id] = s;
    const db = env.DB!;
    let fail = true;
    env.DB = { ...db, prepare: (sql: string) => {
      if (fail && /^UPDATE licenses SET entitlements/.test(sql)) throw new Error('D1_ERROR: daily write limit exceeded');
      return db.prepare(sql);
    } } as typeof db;
    const first = await claim(ctx('/api/license/claim', { ref: s.client_reference_id })).then((r) => r.status, () => 500);
    expect(first >= 500).toBe(true);
    await settle();
    expect(mails).toHaveLength(0);
    fail = false;
    const body = await (await claim(ctx('/api/license/claim', { ref: s.client_reference_id }))).json();
    expect(body).toMatchObject({ ok: true, entitlements: ['pro'] });
    await settle();
    expect(mails.filter((m) => m.subject === 'Your GrowOS PRO purchase')).toHaveLength(1);
    await claim(ctx('/api/license/claim', { session_id: s.id }));
    await settle();
    expect(mails).toHaveLength(1);
  });

  it('the same half-written purchase is also repaired by "Restore purchase"', async () => {
    const s = session({ id: 'cs_test_halfWritten00000002', client_reference_id: null });
    sessions[s.id] = s;
    await claim(ctx('/api/license/claim', { session_id: s.id }));
    await settle();
    (env.DB as ReturnType<typeof createD1>).raw.exec("UPDATE licenses SET status='revoked', entitlements='[]'");
    mails = [];
    await restore(ctx('/api/license/restore', { email: 'buyer@example.com' }));
    await settle();
    expect(mails.map((m) => m.subject)).toContain('Your GrowOS restore link');
  });

  it('a refunded purchase cannot be claimed or restored again', async () => {
    const s = session({ id: 'cs_test_refundedAgain000001' });
    sessions[s.id] = s;
    await claim(ctx('/api/license/claim', { session_id: s.id }));
    await refundPurchase(env.DB!, 'pi_1');
    const r = await claim(ctx('/api/license/claim', { session_id: s.id }));
    expect(r.status).toBe(404);
    await settle();
    mails = [];
    await restore(ctx('/api/license/restore', { email: 'buyer@example.com' }));
    await settle();
    expect(mails).toHaveLength(0);
  });

  describe('refunded in Stripe, and no refund message ever reached us', () => {
    const intent = (amount_refunded: number) => ({ id: 'pi_1', latest_charge: { amount: 799, amount_refunded, refunded: amount_refunded === 799 } }) as unknown as string;
    const old = (amount_refunded: number) => session({ id: 'cs_test_refundNotStored0001', client_reference_id: null, payment_intent: intent(amount_refunded) });

    it('a buyer from before licensing who was refunded gets no restore link and no token', async () => {
      const s = (sessions[old(799).id] = old(799));
      expect(await (await restore(ctx('/api/license/restore', { email: 'buyer@example.com' }))).json()).toMatchObject({ ok: true });
      await settle();
      expect(mails).toHaveLength(0);
      expect((await claim(ctx('/api/license/claim', { session_id: s.id }))).status).toBe(404);
    });

    it('a stored purchase is switched off as soon as its session is read again', async () => {
      const s = (sessions[old(0).id] = old(0));
      const { token } = await (await claim(ctx('/api/license/claim', { session_id: s.id }))).json();
      sessions[s.id] = old(799);
      expect((await claim(ctx('/api/license/claim', { session_id: s.id }))).status).toBe(404);
      expect(await (await verifyEp(ctx('/api/license/verify', { token }))).json()).toMatchObject({ valid: false });
    });

    it('part of the money back keeps PRO', async () => {
      sessions[old(300).id] = old(300);
      expect(await (await claim(ctx('/api/license/claim', { session_id: old(300).id }))).json()).toMatchObject({ ok: true, entitlements: ['pro'] });
    });

    it('a key that may read Checkout Sessions only still unlocks a paid purchase', async () => {
      sessionsOnlyKey = true;
      const s = (sessions['cs_test_sessionsOnlyKey001'] = session({ id: 'cs_test_sessionsOnlyKey001' }));
      expect(await (await claim(ctx('/api/license/claim', { session_id: s.id }))).json()).toMatchObject({ ok: true, entitlements: ['pro'] });
    });
  });

  it('rejects a session_id that belongs to a different checkout ref', async () => {
    const s = session();
    sessions[s.id] = s;
    const r = await claim(ctx('/api/license/claim', { session_id: s.id, ref: 'gos_' + 'c'.repeat(32) }));
    expect(r.status).toBe(409);
  });

  it('does not unlock for another product sold on the same Stripe account', async () => {
    const s = session({ line_items: { data: [{ description: 'Frenchie Care Plan' }] } });
    sessions[s.id] = s;
    const r = await claim(ctx('/api/license/claim', { session_id: s.id }));
    expect(r.status).toBe(404);
  });

  it('webhook grants, and a full refund revokes', async () => {
    const s = session({ id: 'cs_test_webhookSession0001', client_reference_id: null });
    sessions[s.id] = s;
    const send = async (evt: unknown) => {
      const payload = JSON.stringify(evt);
      const t = Math.floor(Date.now() / 1000);
      return webhook(ctx('/api/stripe/webhook', payload, { headers: { 'stripe-signature': `t=${t},v1=${await hmacHex(WHSEC, `${t}.${payload}`)}` } }));
    };
    expect(await (await send({ type: 'checkout.session.completed', data: { object: { id: s.id } } })).json()).toMatchObject({ ok: true, granted: true });
    const forged = await webhook(ctx('/api/stripe/webhook', '{"type":"checkout.session.completed"}', { headers: { 'stripe-signature': 't=1,v1=00' } }));
    expect(forged.status).toBe(400);

    // Restore on a new device → e-mailed code → token
    await settle();
    mails = [];
    expect(await (await restore(ctx('/api/license/restore', { email: 'BUYER@example.com' }))).json()).toMatchObject({ ok: true });
    await settle();
    expect(mails).toHaveLength(1);
    const code = decodeURIComponent(mails[0].html.match(/\?restore=([^"&]+)/)![1].replace(/&amp;/g, '&'));
    const red = await (await redeem(ctx('/api/license/redeem', { code }))).json();
    expect(red).toMatchObject({ ok: true, entitlements: ['pro'] });

    expect(await (await send({ type: 'charge.refunded', data: { object: { payment_intent: 'pi_1', refunded: true, amount: 799, amount_refunded: 799 } } })).json()).toMatchObject({ refunded: true });
    const v = await (await verifyEp(ctx('/api/license/verify', { token: red.token }))).json();
    expect(v).toMatchObject({ ok: true, valid: false });
  });

  it('restore backfills buyers from before licensing by looking them up in Stripe, and never says who bought', async () => {
    const s = session({ id: 'cs_test_oldBuyerBeforeLicense', client_reference_id: null, customer_details: { email: 'old@example.com' } });
    sessions[s.id] = s;
    const a = await (await restore(ctx('/api/license/restore', { email: 'old@example.com' }))).json();
    const b = await (await restore(ctx('/api/license/restore', { email: 'nobody@example.com' }))).json();
    expect(a).toEqual(b);
    await settle();
    expect(mails.map((m) => m.subject)).toContain('Your GrowOS restore link');
    expect(mails.every((m) => m.to !== 'nobody@example.com')).toBe(true);
  });

  it('rate-limits restore e-mails per address', async () => {
    sessions['cs_test_rateLimitedBuyer01'] = session({ id: 'cs_test_rateLimitedBuyer01', customer_details: { email: 'r@example.com' } });
    await restore(ctx('/api/license/restore', { email: 'r@example.com' }));
    await restore(ctx('/api/license/restore', { email: 'r@example.com' }));
    await settle();
    expect(mails.filter((m) => m.subject === 'Your GrowOS restore link')).toHaveLength(1);
  });

  it('rejects cross-site POSTs', async () => {
    const r = await claim(ctx('/api/license/claim', { ref: 'gos_' + 'a'.repeat(32) }, { headers: { origin: 'https://evil.example' } }));
    expect(r.status).toBe(403);
  });

  it('answers 503 (not a crash) when licensing is not configured', async () => {
    env = {};
    expect((await claim(ctx('/api/license/claim', { ref: 'gos_' + 'a'.repeat(32) }))).status).toBe(503);
    expect(await (await config(ctx('/api/config'))).json()).toMatchObject({ licensing: false, addons: { audio: false, blueprint: false } });
  });
});

describe('add-on delivery and events', () => {
  it('serves an add-on only to its owner and only when the file exists', async () => {
    const files: Record<string, string> = { 'growos/90-day-transformation-blueprint.pdf': '%PDF-1.7 test' };
    env.ADDON_FILES = {
      head: async (k) => (files[k] ? { size: files[k].length } : null),
      get: async (k) => (files[k] ? { body: new Response(files[k]).body!, size: files[k].length, httpMetadata: { contentType: 'application/pdf' } } : null),
    };
    expect(await (await config(ctx('/api/config'))).json()).toMatchObject({ addons: { audio: false, blueprint: true } });

    const s = session({ line_items: { data: [{ description: 'GrowOS PRO — Lifetime Access' }, { description: '90-Day Transformation Blueprint' }] } });
    sessions[s.id] = s;
    const { token } = await (await claim(ctx('/api/license/claim', { session_id: s.id }))).json();

    expect((await dlPost(ctx('/api/download/audio', { token }, {}, { addon: 'audio' }))).status).toBe(403);
    const { url } = await (await dlPost(ctx('/api/download/blueprint', { token }, {}, { addon: 'blueprint' }))).json();
    const file = await dlGet(ctx(url, undefined, {}, { addon: 'blueprint' }));
    expect(file.headers.get('content-disposition')).toContain('Blueprint.pdf');
    expect(await file.text()).toBe('%PDF-1.7 test');
    expect((await dlGet(ctx('/api/download/blueprint?c=forged', undefined, {}, { addon: 'blueprint' }))).status).toBe(403);
  });

  it('counts funnel events without identifiers and refuses client-side "purchase"', async () => {
    expect((await event(ctx('/api/event', { name: 'plan_generated' }))).status).toBe(204);
    expect((await event(ctx('/api/event', { name: 'purchase' }))).status).toBe(400);
    await settle();
    const rows = (env.DB as ReturnType<typeof createD1>).raw.prepare('SELECT * FROM event_counts').all();
    expect(rows).toEqual([{ day: new Date().toISOString().slice(0, 10), name: 'plan_generated', count: 1 }]);
  });
});

describe('api middleware', () => {
  it('turns an exception (e.g. D1 read limit) into a JSON 503 with retry', async () => {
    const { onRequest } = await import('../functions/api/_middleware');
    const res = await onRequest({ next: async () => { throw new Error('D1_ERROR: daily read limit exceeded'); } });
    expect(res.status).toBe(503);
    expect(res.headers.get('retry-after')).toBe('60');
    expect(await res.json()).toEqual({ ok: false, error: 'temporarily_unavailable', retry: true });
  });
  it('passes normal responses through untouched', async () => {
    const { onRequest } = await import('../functions/api/_middleware');
    const res = await onRequest({ next: async () => new Response(null, { status: 204 }) });
    expect(res.status).toBe(204);
  });
});

describe('behind the Worker proxy (request on *.pages.dev, browser Origin = APP_ORIGIN)', () => {
  const UP = 'https://grow-stack-engine-945df4aa.pages.dev';
  const proxied = (path: string, body: unknown, origin: string): Ctx => ({
    request: new Request(`${UP}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify(body) }),
    env, params: {}, waitUntil: (p) => { waits.push(p); },
  });

  it('accepts the public origin when APP_ORIGIN is set, rejects others', async () => {
    const ref = 'gos_' + 'b'.repeat(32);
    expect((await claim(proxied('/api/license/claim', { ref }, ORIGIN))).status).toBe(403);
    env.APP_ORIGIN = ORIGIN;
    expect((await claim(proxied('/api/license/claim', { ref }, ORIGIN))).status).toBe(200);
    expect((await claim(proxied('/api/license/claim', { ref }, 'https://evil.example'))).status).toBe(403);
  });

  it('restore links point at APP_ORIGIN, not the pages.dev host', async () => {
    env.APP_ORIGIN = ORIGIN;
    const s = session({ id: 'cs_test_proxyRestore0001' });
    sessions[s.id] = s;
    await claim(proxied('/api/license/claim', { session_id: s.id }, ORIGIN));
    await settle();
    mails = [];
    await restore(proxied('/api/license/restore', { email: 'buyer@example.com' }, ORIGIN));
    await settle();
    const link = mails.find((m) => m.subject === 'Your GrowOS restore link')!.html;
    expect(link).toContain(`${ORIGIN}/?restore=`);
    expect(link).not.toContain('pages.dev');
  });
});

describe('academy welcome e-mail (/functions/v1/send-academy-email)', () => {
  it('sends Day 1 once per address per day, with escaped content', async () => {
    const r1 = await academy(ctx('/functions/v1/send-academy-email', { email: 'New@Example.com', name: '<b>Ann</b>', archetypeId: 'alchemist' }));
    expect(r1.status).toBe(200);
    expect(await r1.json()).toMatchObject({ ok: true, sent: true });
    expect(mails).toHaveLength(1);
    expect(mails[0].to).toBe('new@example.com');
    expect(mails[0].subject).toContain('Your Alchemist Growth Blueprint');
    expect(mails[0].html).toContain('&lt;b&gt;Ann&lt;/b&gt;');
    expect(mails[0].html).not.toContain('<b>Ann</b>');
    expect(mails[0].html).toContain(ORIGIN + '/');
    const r2 = await academy(ctx('/functions/v1/send-academy-email', { email: 'new@example.com', archetypeId: 'alchemist' }));
    expect(await r2.json()).toMatchObject({ ok: true, sent: false });
    expect(mails).toHaveLength(1);
  });
  it('falls back to a known archetype and rejects bad input and cross-site calls', async () => {
    await academy(ctx('/functions/v1/send-academy-email', { email: 'a@example.com', archetypeId: '"><script>' }));
    expect(mails[0].subject).toContain('Your Evolver Growth Blueprint');
    expect((await academy(ctx('/functions/v1/send-academy-email', { email: 'not-an-email' }))).status).toBe(400);
    expect((await academy(ctx('/functions/v1/send-academy-email', { email: 'b@example.com' }, { headers: { origin: 'https://evil.test' } }))).status).toBe(403);
    expect(mails).toHaveLength(1);
  });
  it('answers 503 when mail is not configured', async () => {
    env.BREVO_API_KEY = undefined;
    expect((await academy(ctx('/functions/v1/send-academy-email', { email: 'c@example.com' }))).status).toBe(503);
  });
});

describe('academy drip (days 2-7)', () => {
  const H = 3_600_000;
  const db = () => (env.DB as ReturnType<typeof createD1>).raw;
  const row = (email: string) => db().prepare('SELECT * FROM academy_drip WHERE email=?').get(email) as Record<string, number | string>;
  const lessonMails = () => mails.filter((m) => /Lesson [2-7] of 7/.test(m.html));
  // Athens in winter: getTimezoneOffset() = -120. Join at 2026-12-12 21:30 local (19:30 UTC).
  const JOIN = Date.UTC(2026, 11, 12, 19, 30);
  const join = async (email = 'ann@example.com', extra: Record<string, unknown> = {}) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(JOIN);
    const r = await academy(ctx('/functions/v1/send-academy-email', { email, name: 'Ann', archetypeId: 'driver', primaryGoal: 'stress', tzOffset: -120, ...extra }));
    expect(r.status).toBe(200);
    vi.useRealTimers();
  };
  afterEach(() => { vi.useRealTimers(); });

  it('enrols on Day 1 with an unsubscribe link and one-click headers', async () => {
    const sent: { headers?: Record<string, string> }[] = [];
    const f = globalThis.fetch as ReturnType<typeof vi.fn>;
    const orig = f.getMockImplementation()!;
    f.mockImplementation(async (i: RequestInfo | URL, init?: RequestInit) => { sent.push(JSON.parse(String(init?.body))); return orig(i, init); });
    await join();
    const r = row('ann@example.com');
    expect(r).toMatchObject({ last_day: 1, unsub: 0, archetype: 'driver', goal: 'stress', name: 'Ann' });
    // Day 2 due at 08:00 Athens on 13 Dec = 06:00 UTC.
    expect(r.next_due).toBe(Date.UTC(2026, 11, 13, 6, 0));
    expect(mails[0].html).toContain(`${ORIGIN}/api/academy/unsubscribe?u=${r.uid}`);
    expect(mails[0].html).not.toContain('Stripe');
    expect(sent[0].headers).toEqual({ 'List-Unsubscribe': `<${ORIGIN}/api/academy/unsubscribe?u=${r.uid}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' });
  });

  it('schedules lessons ahead so they arrive at 08:00 local even with a once-a-day cron', async () => {
    await join();
    const { runDrip } = await import('./academy');
    const { sendAcademyLesson } = await import('./mail');
    const run = (t: number) => runDrip(env.DB!, ORIGIN, (to, l, u, o) => sendAcademyLesson(env, to, ORIGIN, l, u, o), { now: t });
    // Cron at 05:00 UTC on 13 Dec: lessons 2 and 3 (due within 48 h) are handed to Brevo with scheduledAt.
    expect(await run(Date.UTC(2026, 11, 13, 5, 0))).toMatchObject({ ran: true, sent: 0, scheduled: 2, failed: 0 });
    expect((await run(Date.UTC(2026, 11, 13, 5, 5))).ran).toBe(false); // throttled
    expect(await run(Date.UTC(2026, 11, 14, 20, 0))).toMatchObject({ scheduled: 2 }); // lessons 4, 5
    expect(await run(Date.UTC(2026, 11, 16, 10, 0))).toMatchObject({ scheduled: 2 }); // lessons 6, 7
    expect((await run(Date.UTC(2026, 11, 20, 6, 5))).due).toBe(0);
    const lm = lessonMails();
    expect(lm.map((x) => /Lesson (\d) of 7/.exec(x.html)![1])).toEqual(['2', '3', '4', '5', '6', '7']);
    // 08:00 Athens = 06:00 UTC, one per day.
    expect(lm.map((x) => x.scheduledAt)).toEqual([13, 14, 15, 16, 17, 18].map((d) => new Date(Date.UTC(2026, 11, d, 6, 0)).toISOString()));
    for (const x of lm) expect(x.batchId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(new Set(lm.map((x) => x.batchId)).size).toBe(6);
    expect(lm[0].subject).toBe('The hidden trap holding Drivers back...');
    expect(lm[0].html).toContain('For <strong>Drivers</strong>');
    expect(lm[0].html).not.toMatch(/\{[a-z_]+\}|\*\*/);
    expect(lm[1].html).toContain('Reduce Stress'); // goal label in Day 3
    expect(row('ann@example.com')).toMatchObject({ last_day: 7, next_due: 0 });
    // The last run (20 Dec) dropped bookkeeping older than 7 days: lesson 2's row (13 Dec).
    expect(db().prepare('SELECT COUNT(*) n FROM academy_scheduled').get()).toMatchObject({ n: 5 });
  });

  it('sends when due if Brevo refuses to schedule; retries failed sends; keeps 08:00 after an outage', async () => {
    await join();
    const { runDrip } = await import('./academy');
    const { sendAcademyLesson } = await import('./mail');
    let down = false;
    schedFail = true;
    const run = (t: number) => runDrip(env.DB!, ORIGIN, async (to, l, u, o) => (down ? false : sendAcademyLesson(env, to, ORIGIN, l, u, o)), { now: t, force: true });
    expect(await run(Date.UTC(2026, 11, 13, 5, 0))).toMatchObject({ scheduled: 0, failed: 1 });
    expect(row('ann@example.com')).toMatchObject({ last_day: 1, fails: 0, next_due: Date.UTC(2026, 11, 13, 6, 0) });
    // Scheduling paused for 24 h: the lesson goes out when due, without scheduledAt.
    expect(await run(Date.UTC(2026, 11, 13, 6, 5))).toMatchObject({ sent: 1, scheduled: 0 });
    expect(lessonMails()[0].scheduledAt).toBeUndefined();
    down = true;
    expect(await run(Date.UTC(2026, 11, 14, 6, 5))).toMatchObject({ sent: 0, failed: 1 }); // lesson 3 fails
    expect(row('ann@example.com')).toMatchObject({ last_day: 2, fails: 1 });
    down = false; schedFail = false;
    // Two days late: lesson 3 now, then lesson 4 at the next 08:00 local at least 20 h later.
    expect(await run(Date.UTC(2026, 11, 16, 6, 5))).toMatchObject({ sent: 1, scheduled: 2 });
    expect(lessonMails().slice(1).map((x) => x.scheduledAt)).toEqual([undefined, new Date(Date.UTC(2026, 11, 17, 6, 0)).toISOString(), new Date(Date.UTC(2026, 11, 18, 6, 0)).toISOString()]);
  });

  it('unsubscribe: GET asks, POST (incl. one-click) stops the drip; rejoining restarts it', async () => {
    await join();
    const { runDrip } = await import('./academy');
    const { sendAcademyLesson } = await import('./mail');
    await runDrip(env.DB!, ORIGIN, (to, l, u, o) => sendAcademyLesson(env, to, ORIGIN, l, u, o), { now: Date.UTC(2026, 11, 13, 5, 0) });
    const held = lessonMails().map((x) => x.batchId);
    expect(held).toHaveLength(2);
    const { onRequestGet, onRequestPost } = await import('../functions/api/academy/unsubscribe');
    const uid = row('ann@example.com').uid as string;
    const g = await onRequestGet(ctx(`/api/academy/unsubscribe?u=${uid}`));
    expect(g.status).toBe(200);
    expect(await g.text()).toContain('<form method="post"');
    expect(row('ann@example.com').unsub).toBe(0);
    expect((await onRequestGet(ctx('/api/academy/unsubscribe?u=bad'))).status).toBe(404);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.UTC(2026, 11, 13, 5, 10)); // lessons 2 and 3 still held by Brevo
    const p = await onRequestPost(ctx(`/api/academy/unsubscribe?u=${uid}`, 'List-Unsubscribe=One-Click', { headers: { 'content-type': 'application/x-www-form-urlencoded' } }));
    expect(p.status).toBe(200);
    expect(await p.text()).toContain('You are unsubscribed');
    expect(cancels.sort()).toEqual([...held].sort()); // Brevo told to drop both held lessons
    expect(db().prepare('SELECT COUNT(*) n FROM academy_scheduled').get()).toMatchObject({ n: 0 });
    await settle();
    expect(row('ann@example.com').unsub).toBe(1);
    expect((await runDrip(env.DB!, ORIGIN, async () => true, { now: Date.UTC(2026, 11, 13, 6, 5) })).due).toBe(0);
    // Joining again (explicit opt-in) a day later restarts the course.
    db().prepare('UPDATE academy_sends SET last_sent=0').run();
    await join('ann@example.com');
    expect(row('ann@example.com')).toMatchObject({ unsub: 0, last_day: 1 });
  });

  it('escapes names and keeps subjects on one line; unknown tz falls back to UTC', async () => {
    await join('x@example.com', { name: '<img src=x>\r\nBcc: a@b.c', tzOffset: 'nope' });
    expect(row('x@example.com').next_due).toBe(Date.UTC(2026, 11, 13, 8, 0));
    const { renderLesson } = await import('./academy');
    const l = renderLesson(5, { name: row('x@example.com').name as string, archetypeId: 'driver', goal: 'stress' });
    expect(l.subject).not.toMatch(/[\r\n]/);
    expect(l.html).toContain('&lt;img src=x&gt;');
    expect(l.html).not.toContain('<img');
  });

  it('drip endpoint and /api/config trigger runs', async () => {
    const { onRequestPost: drip } = await import('../functions/api/academy/drip');
    const r = await drip(ctx('/api/academy/drip', {}));
    expect(await r.json()).toMatchObject({ ok: true, ran: true, due: 0 });
    const r2 = await drip(ctx('/api/academy/drip', {}));
    expect(await r2.json()).toMatchObject({ ok: true, ran: false });
    await config(ctx('/api/config'));
    expect(waits.length).toBe(1);
    await settle();
  });
});
