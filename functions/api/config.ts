/** GET /api/config → which purchase features this deployment can actually deliver. */
import type { Ctx } from '../../server/env';
import { appOrigin, json } from '../../server/http';
import { addonAvailability } from '../../server/addons';
import { mailConfigured, sendAcademyLesson } from '../../server/mail';
import { ensureSchema } from '../../server/db';
import { runDrip } from '../../server/academy';

export const onRequestGet = async ({ request, env, waitUntil }: Ctx) => {
  const licensing = Boolean(env.DB && env.LICENSE_SECRET);
  // Fallback trigger for the Academy drip if the hourly cron is late; throttled to one run per 9 minutes.
  if (env.DB && mailConfigured(env)) {
    const db = env.DB;
    const origin = appOrigin(env, request);
    waitUntil(ensureSchema(db)
      .then(() => runDrip(db, origin, (to, lesson, unsub, o) => sendAcademyLesson(env, to, origin, lesson, unsub, o), { limit: 20 }))
      .catch(() => undefined));
  }
  return json(
    {
      licensing,
      verifiedCheckout: licensing && Boolean(env.STRIPE_SECRET_KEY || env.STRIPE_WEBHOOK_SECRET),
      restoreByEmail: licensing && mailConfigured(env),
      addons: await addonAvailability(env),
    },
    200,
    { 'cache-control': 'public, max-age=60' },
  );
};
