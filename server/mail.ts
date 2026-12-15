import { ADDONS, SUPPORT_URL, type Entitlement } from '../shared/catalog';
import type { Env } from './env';
import { cleanName, esc, type Lesson, type SendOpts } from './academy';

export const mailConfigured = (env: Env) => Boolean(env.BREVO_API_KEY);

async function send(
  env: Env, to: string, subject: string, html: string, text: string, fromName = 'GrowOS by Gear Up to Grow',
  extra: { headers?: Record<string, string>; tag?: string; scheduledAt?: number; batchId?: string } = {},
): Promise<boolean> {
  if (!env.BREVO_API_KEY) return false;
  const base = (env.MAIL_API_BASE || 'https://api.brevo.com').replace(/\/$/, '');
  const res = await fetch(`${base}/v3/smtp/email`, {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: fromName, email: env.MAIL_FROM || 'info@gearuptogrow.com' },
      to: [{ email: to }],
      subject,
      htmlContent: html,
      textContent: text,
      tags: [extra.tag || 'growos-transactional'],
      ...(extra.headers ? { headers: extra.headers } : {}),
      ...(extra.scheduledAt ? { scheduledAt: new Date(extra.scheduledAt).toISOString(), batchId: extra.batchId } : {}),
    }),
  });
  return res.ok;
}

/** RFC 8058 one-click unsubscribe headers (Gmail/Yahoo bulk-sender rules). */
const unsubHeaders = (url: string) => ({ 'List-Unsubscribe': `<${url}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' });

/** Academy layout: hidden preheader, content, "Open GrowOS" button, why-you-get-this + unsubscribe footer. */
function academyWrap(body: string, opts: { preheader: string; app: string; unsubUrl: string; lessonLine: string }): string {
  return `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(opts.preheader)}</div>` +
    `<div style="background:#f4f6f8;padding:24px 12px"><div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e3e8ee;border-radius:14px;padding:28px 24px;color:#0b1220;line-height:1.55">` +
    `<p style="margin:0 0 18px;font-size:13px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#0b1220">🌱 GrowOS Academy</p>` +
    body +
    `<p style="margin:26px 0 8px"><a href="${esc(opts.app)}" style="display:inline-block;background:#d6ff4b;color:#0b1220;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:700">Open GrowOS</a></p>` +
    `<p style="font-size:13px;color:#4b5563;margin:22px 0 0;border-top:1px solid #e3e8ee;padding-top:14px">${esc(opts.lessonLine)} You get these because you joined the Growth Academy in GrowOS by <a href="https://gearuptogrow.com/" style="color:#4b5563">Gear Up to Grow</a>. ` +
    `<a href="${esc(opts.unsubUrl)}" style="color:#4b5563">Unsubscribe from Academy e-mails</a> · <a href="${SUPPORT_URL}" style="color:#4b5563">Contact</a></p>` +
    `</div></div>`;
}

const wrap = (body: string) =>
  `<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#0b1220;line-height:1.55">${body}` +
  `<p style="font-size:13px;color:#5d6779;margin-top:28px">Questions or a refund request? <a href="${SUPPORT_URL}">Contact Gear Up to Grow</a>. ` +
  `Your payment receipt comes separately from Stripe.</p></div>`;

export function sendPurchaseConfirmation(env: Env, to: string, origin: string, ent: Entitlement[]): Promise<boolean> {
  const addons = ent.filter((e) => e !== 'pro').map((e) => ADDONS[e as keyof typeof ADDONS].name);
  const app = `${origin}/?purchase=done`;
  const addonLine = addons.length
    ? `<p>Your add-ons (${addons.map(esc).join(', ')}) are listed on the purchase screen in the app. Download them from there.</p>`
    : '';
  const html = wrap(
    `<h1 style="font-size:22px">GrowOS PRO is unlocked</h1>` +
    `<p>Thanks for your purchase. PRO is active for <b>${esc(to)}</b>. It is a one-time purchase with lifetime access, and nothing renews.</p>` +
    addonLine +
    `<p><a href="${app}" style="display:inline-block;background:#d6ff4b;color:#0b1220;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:700">Open GrowOS</a></p>` +
    `<p>On a new phone or browser, open GrowOS, tap <b>Restore purchase</b> and enter this e-mail address. We will send you a sign-in link.</p>`,
  );
  const text = `GrowOS PRO is unlocked for ${to}. One-time purchase, lifetime access.\n` +
    (addons.length ? `Add-ons: ${addons.join(', ')} (download them in the app).\n` : '') +
    `Open GrowOS: ${app}\nNew device: tap "Restore purchase" and enter this e-mail.\nSupport or refunds: ${SUPPORT_URL}\n`;
  return send(env, to, 'Your GrowOS PRO purchase', html, text);
}

export function sendRestoreLink(env: Env, to: string, link: string): Promise<boolean> {
  const html = wrap(
    `<h1 style="font-size:22px">Restore GrowOS PRO</h1>` +
    `<p>Tap the button on the device where you want PRO. The link works for 30 minutes.</p>` +
    `<p><a href="${esc(link)}" style="display:inline-block;background:#d6ff4b;color:#0b1220;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:700">Restore my purchase</a></p>` +
    `<p style="font-size:13px;color:#5d6779">If you did not ask for this, you can ignore this e-mail.</p>`,
  );
  return send(env, to, 'Your GrowOS restore link', html, `Restore GrowOS PRO (valid 30 minutes): ${link}\nSupport: ${SUPPORT_URL}\n`);
}

const ARCHETYPE_TRAITS: Record<string, { title: string; strengths: string; growth: string; emoji: string }> = {
  driver: { title: 'Relentless Achiever', strengths: 'Goal execution, time management, discipline', growth: 'Work-life balance, rest, self-compassion', emoji: '🦁' },
  thinker: { title: 'Deep Analyzer', strengths: 'Critical thinking, strategy, learning', growth: 'Taking action, overthinking, decisiveness', emoji: '🦉' },
  'flow-seeker': { title: 'Harmony Hunter', strengths: 'Mindfulness, creativity, presence', growth: 'Structure, consistency, planning', emoji: '🌊' },
  phoenix: { title: 'Resilient Riser', strengths: 'Resilience, adaptability, empathy', growth: 'Self-doubt, patience, trust', emoji: '🔥' },
  explorer: { title: 'Purpose Seeker', strengths: 'Curiosity, open-mindedness, versatility', growth: 'Focus, commitment, depth', emoji: '🧭' },
  builder: { title: 'System Architect', strengths: 'Habit formation, systems thinking, patience', growth: 'Flexibility, spontaneity, fun', emoji: '🏗️' },
  spark: { title: 'Energy Dynamo', strengths: 'Enthusiasm, initiative, energy', growth: 'Focus, follow-through, rest', emoji: '⚡' },
  seedling: { title: 'Fresh Starter', strengths: "Beginner's mindset, eagerness, potential", growth: 'Consistency, patience, self-belief', emoji: '🌱' },
  sniper: { title: 'Laser Focused', strengths: 'Intense focus, goal clarity, determination', growth: 'Balance, big picture, letting go', emoji: '🎯' },
  evolver: { title: 'Growth Maximalist', strengths: 'Growth mindset, self-awareness, discipline', growth: 'Perfectionism, present moment, self-acceptance', emoji: '🧬' },
  guardian: { title: 'Wellness Protector', strengths: 'Self-care, boundaries, emotional intelligence', growth: 'Risk-taking, ambition, discomfort', emoji: '🛡️' },
  alchemist: { title: 'Chaos Transformer', strengths: 'Adaptability, creativity, vision', growth: 'Stability, routine, grounding', emoji: '🌟' },
};

/** Day 1 of the Growth Academy: the archetype blueprint. Everything user-supplied is escaped. */
export function sendAcademyWelcome(env: Env, to: string, origin: string, p: { name?: string; archetypeId?: string }, unsubUrl: string): Promise<boolean> {
  const id = p.archetypeId && ARCHETYPE_TRAITS[p.archetypeId] ? p.archetypeId : 'evolver';
  const t = ARCHETYPE_TRAITS[id];
  const archetypeName = `The ${id === 'flow-seeker' ? 'Flow Seeker' : id.charAt(0).toUpperCase() + id.slice(1)}`;
  const plainName = cleanName(p.name);
  const name = esc(plainName);
  const app = `${origin}/`;
  const html = academyWrap(
    `<p style="font-size:34px;margin:0">${t.emoji}</p>` +
    `<h1 style="font-size:22px;margin:8px 0 12px">${esc(archetypeName)}: ${esc(t.title)}</h1>` +
    `<p>Hi ${name},</p>` +
    `<p>Here is your Growth DNA blueprint. For the next 6 days, a short lesson written for your archetype arrives by e-mail each morning, and it opens in the <b>Academy</b> tab of GrowOS too.</p>` +
    `<p><b>Your strengths:</b> ${esc(t.strengths)}<br><b>Where to grow:</b> ${esc(t.growth)}</p>`,
    { preheader: `Your Growth DNA: ${archetypeName}, ${t.title}. One short lesson a day for the next 6 days.`, app, unsubUrl, lessonLine: 'Lesson 1 of 7.' },
  );
  const text = `Hi ${plainName},\n\nYour Growth DNA: ${archetypeName} (${t.title}).\nStrengths: ${t.strengths}\nWhere to grow: ${t.growth}\n\n` +
    `For the next 6 days a short lesson arrives each morning, and opens in the Academy tab: ${app}\n\n` +
    `Lesson 1 of 7. Unsubscribe from Academy e-mails: ${unsubUrl}\nContact: ${SUPPORT_URL}\n`;
  return send(env, to, `${t.emoji} Your ${archetypeName.replace(/^The\s+/i, '')} Growth Blueprint`, html, text, 'GrowOS Academy',
    { headers: unsubHeaders(unsubUrl), tag: 'growos-academy' });
}

/** Days 2-7 (rendered by academy.ts renderLesson). */
export function sendAcademyLesson(env: Env, to: string, origin: string, lesson: Lesson, unsubUrl: string, opts: SendOpts = {}): Promise<boolean> {
  const app = `${origin}/`;
  const html = academyWrap(lesson.html, { preheader: lesson.preheader, app, unsubUrl, lessonLine: `Lesson ${lesson.day} of 7.` });
  const text = `${lesson.text}\n\nOpen GrowOS: ${app}\n\nLesson ${lesson.day} of 7. Unsubscribe from Academy e-mails: ${unsubUrl}\nContact: ${SUPPORT_URL}\n`;
  return send(env, to, lesson.subject, html, text, 'GrowOS Academy', { headers: unsubHeaders(unsubUrl), tag: 'growos-academy', scheduledAt: opts.sendAt, batchId: opts.batchId });
}

/** Cancel a lesson Brevo is holding (scheduledAt). True when cancelled or no longer pending. */
export async function cancelScheduled(env: Env, batchId: string): Promise<boolean> {
  if (!env.BREVO_API_KEY) return false;
  const base = (env.MAIL_API_BASE || 'https://api.brevo.com').replace(/\/$/, '');
  try {
    const r = await fetch(`${base}/v3/smtp/email/${encodeURIComponent(batchId)}`, { method: 'DELETE', headers: { 'api-key': env.BREVO_API_KEY, accept: 'application/json' } });
    return r.ok || r.status === 404;
  } catch { return false; }
}
