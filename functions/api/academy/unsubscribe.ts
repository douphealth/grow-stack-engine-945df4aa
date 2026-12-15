/**
 * /api/academy/unsubscribe?u=<id>
 *  GET  → confirmation page with one button (mail scanners that prefetch links do not unsubscribe anyone).
 *  POST → unsubscribe; also the RFC 8058 one-click target (body "List-Unsubscribe=One-Click").
 * The id is a random 128-bit value from the e-mail footer; it reveals nothing about the address.
 */
import type { Ctx, Env } from '../../../server/env';
import { notConfigured } from '../../../server/http';
import { ensureSchema } from '../../../server/db';
import { UID_RE, esc, forgetScheduled, pendingScheduled, unsubscribe } from '../../../server/academy';
import { cancelScheduled } from '../../../server/mail';

const page = (title: string, body: string, status = 200) =>
  new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<meta name="robots" content="noindex"><title>${esc(title)} · GrowOS</title>` +
    `<style>body{margin:0;font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#0b1220;color:#e8edf5;display:grid;place-items:center;min-height:100vh;padding:24px;box-sizing:border-box}` +
    `main{max-width:440px;background:#131b2b;border:1px solid #26324a;border-radius:16px;padding:28px}h1{font-size:22px;margin:0 0 10px}` +
    `p{color:#b8c3d6}button{font:inherit;font-weight:700;background:#d6ff4b;color:#0b1220;border:0;border-radius:10px;padding:12px 20px;cursor:pointer}` +
    `a{color:#d6ff4b}</style></head><body><main>${body}</main></body></html>`,
    { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'referrer-policy': 'no-referrer' } },
  );

const invalid = () => page('Link not recognised', '<h1>Link not recognised</h1><p>This unsubscribe link is incomplete or expired. Reply to any Academy e-mail with “unsubscribe” and we will remove you.</p>', 404);
const done = () => page('Unsubscribed', '<h1>You are unsubscribed</h1><p>You will not get any more Growth Academy e-mails. Your lessons stay in the Academy tab of <a href="/">GrowOS</a>.</p>');

/** Best effort: also mark the contact as unsubscribed in Brevo, so list e-mails stop too. */
async function brevoUnsubscribe(env: Env, email: string) {
  if (!env.BREVO_API_KEY) return;
  const base = (env.MAIL_API_BASE || 'https://api.brevo.com').replace(/\/$/, '');
  try {
    await fetch(`${base}/v3/contacts/${encodeURIComponent(email)}`, {
      method: 'PUT',
      headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ emailBlacklisted: true }),
    });
  } catch { /* contact may not exist there */ }
}

export const onRequestGet = async ({ request, env }: Ctx) => {
  const uid = new URL(request.url).searchParams.get('u') || '';
  if (!UID_RE.test(uid)) return invalid();
  if (!env.DB) return notConfigured('Academy unsubscribe');
  return page('Unsubscribe', `<h1>Stop Growth Academy e-mails?</h1><p>You will stop getting the daily lessons. They stay available in the Academy tab of GrowOS.</p>` +
    `<form method="post" action="?u=${esc(uid)}"><button type="submit">Unsubscribe</button></form>`);
};

export const onRequestPost = async ({ request, env, waitUntil }: Ctx) => {
  const uid = new URL(request.url).searchParams.get('u') || '';
  if (!UID_RE.test(uid)) return invalid();
  if (!env.DB) return notConfigured('Academy unsubscribe');
  await ensureSchema(env.DB);
  const r = await unsubscribe(env.DB, uid);
  if (!r) return invalid();
  if (r.changed) waitUntil(brevoUnsubscribe(env, r.email));
  // Cancel lessons Brevo is holding for later (also retried on a repeat click if a cancel failed).
  const db = env.DB;
  for (const batchId of await pendingScheduled(db, r.email)) {
    if (await cancelScheduled(env, batchId)) await forgetScheduled(db, batchId);
  }
  return done();
};
