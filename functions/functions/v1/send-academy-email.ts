/**
 * POST /functions/v1/send-academy-email { email, name, archetypeId }
 * Day 1 of the Growth Academy (the archetype blueprint), sent through Brevo.
 * The app calls this path through supabase-js; the old Supabase project that served it is gone, and the
 * front-door Worker passes /functions/v1/* through to Pages, so this Function now answers it.
 * Guards: same-origin browsers only, valid address, one e-mail per address per 24 h, a daily total cap.
 */
import type { Ctx } from '../../../server/env';
import { EMAIL_RE, appOrigin, json, normEmail, notConfigured, readJson, sameOriginOrNoOrigin } from '../../../server/http';
import { allowAcademyEmail, ensureSchema } from '../../../server/db';
import { mailConfigured, sendAcademyWelcome } from '../../../server/mail';
import { enrolDrip, unsubscribeUrl } from '../../../server/academy';

const CORS = { 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' };

export const onRequestOptions = async () => new Response(null, { status: 204, headers: CORS });

export const onRequestPost = async (ctx: Ctx) => {
  const { request, env } = ctx;
  if (!sameOriginOrNoOrigin(request, env)) return json({ ok: false, error: 'forbidden' }, 403, CORS);
  const body = await readJson<{ email?: string; name?: string; archetypeId?: string; primaryGoal?: string; tzOffset?: number }>(request);
  const email = normEmail(body?.email);
  if (!EMAIL_RE.test(email)) return json({ ok: false, error: 'invalid_email' }, 400, CORS);
  if (!env.DB) return notConfigured('Academy e-mail');
  if (!mailConfigured(env)) return json({ ok: false, error: 'mail_unavailable' }, 503, CORS);
  const origin = appOrigin(env, request);
  let uid: string;
  try {
    await ensureSchema(env.DB);
    if (!(await allowAcademyEmail(env.DB, email))) return json({ ok: true, sent: false, reason: 'already_sent_today' }, 200, CORS);
    // Both callers only get here after the visitor opted in to the Academy; days 2-7 follow by e-mail.
    uid = await enrolDrip(env.DB, email, { name: body?.name, archetypeId: body?.archetypeId, goal: body?.primaryGoal, tz: body?.tzOffset });
  } catch {
    return json({ ok: false, error: 'temporarily_unavailable', retry: true }, 503, { ...CORS, 'retry-after': '60' });
  }
  const sent = await sendAcademyWelcome(env, email, origin, { name: body?.name, archetypeId: body?.archetypeId }, unsubscribeUrl(origin, uid));
  return json({ ok: sent, sent }, sent ? 200 : 502, CORS);
};
