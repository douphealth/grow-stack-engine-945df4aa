import { ADDONS, SUPPORT_URL, type Entitlement } from '../shared/catalog';
import type { Env } from './env';

export const mailConfigured = (env: Env) => Boolean(env.BREVO_API_KEY);

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

async function send(env: Env, to: string, subject: string, html: string, text: string, fromName = 'GrowOS by Gear Up to Grow'): Promise<boolean> {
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
      tags: ['growos-transactional'],
    }),
  });
  return res.ok;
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
export function sendAcademyWelcome(env: Env, to: string, origin: string, p: { name?: string; archetypeId?: string }): Promise<boolean> {
  const id = p.archetypeId && ARCHETYPE_TRAITS[p.archetypeId] ? p.archetypeId : 'evolver';
  const t = ARCHETYPE_TRAITS[id];
  const archetypeName = `The ${id === 'flow-seeker' ? 'Flow Seeker' : id.charAt(0).toUpperCase() + id.slice(1)}`;
  const name = esc((p.name || 'Grower').trim().slice(0, 40) || 'Grower');
  const app = `${origin}/`;
  const html = wrap(
    `<p style="font-size:34px;margin:0">${t.emoji}</p>` +
    `<h1 style="font-size:22px;margin:8px 0 4px">${esc(archetypeName)}: ${esc(t.title)}</h1>` +
    `<p>Hi ${name},</p>` +
    `<p>Here is your Growth DNA blueprint. For the next 7 days, a short lesson written for your archetype opens each day in the <b>Academy</b> tab of GrowOS.</p>` +
    `<p><b>Your strengths:</b> ${esc(t.strengths)}<br><b>Where to grow:</b> ${esc(t.growth)}</p>` +
    `<p><a href="${app}" style="display:inline-block;background:#d6ff4b;color:#0b1220;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:700">Open GrowOS</a></p>` +
    `<p style="font-size:13px;color:#5d6779">You get this because you joined the Growth Academy in GrowOS. Don't want Academy e-mails? Reply "unsubscribe" and we will remove you.</p>`,
  );
  const text = `Hi ${p.name || 'Grower'},\n\nYour Growth DNA: ${archetypeName} (${t.title}).\nStrengths: ${t.strengths}\nWhere to grow: ${t.growth}\n\n` +
    `A short lesson opens each day for 7 days in the Academy tab: ${app}\n\nDon't want Academy e-mails? Reply "unsubscribe".\nSupport: ${SUPPORT_URL}\n`;
  return send(env, to, `${t.emoji} Your ${archetypeName.replace(/^The\s+/i, '')} Growth Blueprint`, html, text, 'GrowOS Academy');
}
