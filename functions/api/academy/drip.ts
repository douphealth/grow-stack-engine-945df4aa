/**
 * POST /api/academy/drip → send the Growth Academy lessons (days 2-7) that are due now.
 * Called hourly by .github/workflows/academy-drip.yml. Safe without a secret: it only sends lessons that
 * are due, each once (atomic claim), at most one run per 9 minutes and DRIP_DAILY_CAP e-mails per day.
 */
import type { Ctx } from '../../../server/env';
import { appOrigin, json, notConfigured } from '../../../server/http';
import { ensureSchema } from '../../../server/db';
import { mailConfigured, sendAcademyLesson } from '../../../server/mail';
import { runDrip } from '../../../server/academy';

export const onRequestPost = async ({ request, env }: Ctx) => {
  if (!env.DB) return notConfigured('Academy drip');
  if (!mailConfigured(env)) return json({ ok: false, error: 'mail_unavailable' }, 503);
  const db = env.DB;
  const origin = appOrigin(env, request);
  await ensureSchema(db);
  const r = await runDrip(db, origin, (to, lesson, unsub, o) => sendAcademyLesson(env, to, origin, lesson, unsub, o));
  return json({ ok: true, ...r });
};
