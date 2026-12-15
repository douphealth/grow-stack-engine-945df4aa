/**
 * Growth Academy e-mail drip: Day 1 is the welcome (mail.ts); days 2-7 go out one per day at 08:00 in
 * the visitor's own time zone, matching the in-app unlock (one lesson per local calendar day).
 *
 * Sending is driven by runDrip(), called hourly by .github/workflows/academy-drip.yml (POST
 * /api/academy/drip) and, as a fallback, opportunistically from GET /api/config. It only ever sends
 * lessons that are due, each at most once (an atomic claim on last_day), so the endpoint needs no secret.
 */
import { EMAIL_TEMPLATES, ARCHETYPE_SHADOWS } from '../src/lib/growos-emails';
import { ARCHETYPES } from '../src/lib/growos-data';
import { randomId } from './crypto';
import type { D1Database } from './env';

export const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const SEND_HOUR = 8; // local time
export const DRIP_DAILY_CAP = 250;
const RUN_THROTTLE_MS = 9 * 60_000;
const MAX_FAILS = 5;

const GOAL_LABELS: Record<string, string> = {
  focus: 'Sharpen My Focus', stress: 'Reduce Stress', productivity: 'Boost Productivity',
  confidence: 'Build Confidence', habits: 'Build Better Habits', mindset: 'Growth Mindset',
};

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const changes = (r: unknown) => Number((r as { meta?: { changes?: number }; changes?: number })?.meta?.changes ?? (r as { changes?: number })?.changes ?? 0);
const utcDay = (t: number) => new Date(t).toISOString().slice(0, 10);

/** Clean a visitor-supplied first name for subjects and bodies (escaping happens at render time). */
export const cleanName = (n: unknown) => (typeof n === 'string' ? n.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 40) : '') || 'Grower';
export const knownArchetype = (id: unknown) => (typeof id === 'string' && ARCHETYPES.some((a) => a.id === id) ? id : 'evolver');
const knownGoal = (g: unknown) => (typeof g === 'string' && GOAL_LABELS[g] ? g : 'mindset');
/** getTimezoneOffset() minutes (UTC - local), clamped to real zones; unknown → 0 (UTC). */
export const cleanTz = (tz: unknown) => (typeof tz === 'number' && Number.isInteger(tz) && Math.abs(tz) <= 840 ? tz : 0);

/** UTC ms of local midnight on the day `now` falls on, for a getTimezoneOffset() value. */
export const localMidnightUtc = (now: number, tz: number) => Math.floor((now - tz * 60_000) / DAY_MS) * DAY_MS + tz * 60_000;
export const dueAt = (startUtc: number, day: number) => startUtc + (day - 1) * DAY_MS + SEND_HOUR * HOUR_MS;

// ---------- lesson rendering ----------

const SECTION_STYLE: Record<string, { bg: string; bar: string; ink: string; label: string }> = {
  BOTTLENECK: { bg: '#fffbeb', bar: '#f59e0b', ink: '#78350f', label: 'The bottleneck' },
  'MICRO-ACTION': { bg: '#f0fdf4', bar: '#10b981', ink: '#14532d', label: 'Today’s micro-action' },
  SCIENCE: { bg: '#f0f9ff', bar: '#0284c7', ink: '#0c4a6e', label: 'Why it works' },
  CHALLENGE: { bg: '#f5f3ff', bar: '#7c3aed', ink: '#3b0764', label: 'Your GrowOS challenge' },
};
const sectionKey = (heading: string) => Object.keys(SECTION_STYLE).find((k) => heading.toUpperCase().includes(k));

const inline = (line: string) =>
  esc(line.replace(/^\*\s+/, '• ').replace(/\\"/g, '"'))
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
const plainLine = (line: string) => line.replace(/^\*\s+/, '• ').replace(/\\"/g, '"').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1');

export interface LessonInput { name: string; archetypeId: string; goal: string }
export interface Lesson { day: number; subject: string; preheader: string; badge: string; html: string; text: string }

/** Days 2-7 from the same templates the app shows, personalised and fully escaped. */
export function renderLesson(day: number, p: LessonInput): Lesson {
  const t = EMAIL_TEMPLATES.find((x) => x.day === day);
  if (!t) throw new Error(`no lesson for day ${day}`);
  const arch = ARCHETYPES.find((a) => a.id === p.archetypeId) || ARCHETYPES.find((a) => a.id === 'evolver')!;
  const bare = arch.name.replace(/^The\s+/i, '');
  const sh = ARCHETYPE_SHADOWS[arch.id] || ARCHETYPE_SHADOWS.evolver;
  const fill = (s: string) =>
    s.replaceAll('{archetype}s', `${bare}s`)
      .replaceAll('{archetype}', arch.name)
      .replaceAll('{archetype_title}', arch.title)
      .replaceAll('{strengths}', arch.strengths.join(', '))
      .replaceAll('{growth_areas}', arch.growthAreas.join(', '))
      .replaceAll('{primary_goal}', GOAL_LABELS[p.goal] || GOAL_LABELS.mindset)
      .replaceAll('{shadow}', sh?.shadow || '')
      .replaceAll('{struggle}', sh?.struggle || '')
      .replaceAll('{recommended_action}', sh?.recommendedAction || '')
      .replaceAll('{action_emoji}', sh?.actionEmoji || '')
      .replaceAll('{rationale}', sh?.rationale || '')
      .replaceAll('{name}', p.name);
  // Subject: bare archetype name reads better ("holding Drivers back"); no line breaks.
  const subject = fill(t.subject.replaceAll('{archetype}s', `${bare}s`).replaceAll('{archetype}', bare)).replace(/[\r\n]+/g, ' ');
  const preheader = fill(t.preheader);
  const blocks = fill(t.rawBody).split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);

  const htmlParts: string[] = [];
  const textParts: string[] = [];
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const head = lines[0].startsWith('### ') ? lines.shift()!.slice(4) : null;
    const key = head ? sectionKey(head) : undefined;
    const body = lines.map(inline).join('<br>');
    if (key) {
      const s = SECTION_STYLE[key];
      htmlParts.push(
        `<div style="background:${s.bg};border-left:4px solid ${s.bar};border-radius:8px;padding:14px 16px;margin:18px 0">` +
        `<p style="margin:0 0 6px;font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:${s.ink}">${esc(s.label)}</p>` +
        `<p style="margin:0;font-size:15px;line-height:1.6;color:${s.ink}">${body}</p></div>`,
      );
      textParts.push(`${s.label.toUpperCase()}\n${lines.map(plainLine).join('\n')}`);
    } else {
      if (head) lines.unshift(head);
      htmlParts.push(`<p style="margin:0 0 14px;font-size:15px;line-height:1.65;color:#1f2937">${lines.map(inline).join('<br>')}</p>`);
      textParts.push(lines.map(plainLine).join('\n'));
    }
  }
  return {
    day, subject, preheader, badge: t.badge,
    html: `<p style="margin:0 0 6px;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#047857">${esc(t.badge.replace(/^\S+\s+/, ''))} · Lesson ${day} of 7</p>` +
      `<h1 style="font-size:22px;line-height:1.3;margin:0 0 16px;color:#0b1220">${esc(subject)}</h1>` +
      `<p style="margin:0 0 14px;font-size:15px;color:#1f2937">Hi ${esc(p.name)},</p>` + htmlParts.join(''),
    text: `Hi ${p.name},\n\n${textParts.join('\n\n')}`,
  };
}

// ---------- enrolment, sending, unsubscribe ----------

export interface DripRow { email: string; uid: string; name: string; archetype: string; goal: string; start_utc: number; last_day: number; next_due: number }

/** Enrol (or re-enrol after an unsubscribe) and return the row's unsubscribe id. Existing active rows are kept. */
export async function enrolDrip(db: D1Database, email: string, p: { name?: unknown; archetypeId?: unknown; goal?: unknown; tz?: unknown }, now = Date.now()): Promise<string> {
  const start = localMidnightUtc(now, cleanTz(p.tz));
  await db.prepare(
    `INSERT INTO academy_drip (email,uid,name,archetype,goal,start_utc,last_day,next_due,fails,unsub,created_at)
     VALUES (?,?,?,?,?,?,1,?,0,0,?)
     ON CONFLICT(email) DO UPDATE SET name=excluded.name, archetype=excluded.archetype, goal=excluded.goal,
       start_utc=excluded.start_utc, last_day=1, next_due=excluded.next_due, fails=0, unsub=0
     WHERE academy_drip.unsub=1`,
  ).bind(email, randomId('u', 16), cleanName(p.name), knownArchetype(p.archetypeId), knownGoal(p.goal), start, dueAt(start, 2), now).run();
  const row = await db.prepare('SELECT uid FROM academy_drip WHERE email=?').bind(email).first<{ uid: string }>();
  return row!.uid;
}

export const unsubscribeUrl = (origin: string, uid: string) => `${origin}/api/academy/unsubscribe?u=${encodeURIComponent(uid)}`;
export const UID_RE = /^u[0-9a-f]{32}$/;

export async function unsubscribe(db: D1Database, uid: string): Promise<{ email: string; changed: boolean } | null> {
  const row = await db.prepare('SELECT email, unsub FROM academy_drip WHERE uid=?').bind(uid).first<{ email: string; unsub: number }>();
  if (!row) return null;
  if (row.unsub) return { email: row.email, changed: false };
  await db.prepare('UPDATE academy_drip SET unsub=1 WHERE uid=?').bind(uid).run();
  return { email: row.email, changed: true };
}

/** One run slot per RUN_THROTTLE_MS across all callers. */
async function takeRunSlot(db: D1Database, now: number): Promise<boolean> {
  const r = await db.prepare(
    `INSERT INTO app_kv (k,v) VALUES ('academy_drip_run',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v WHERE app_kv.v <= ?`,
  ).bind(now, now - RUN_THROTTLE_MS).run();
  return changes(r) === 1;
}

export interface DripResult { ran: boolean; due: number; sent: number; scheduled: number; failed: number; capped: boolean }
/** sendAt/batchId are set when the lesson is due later: the mail provider holds it until then. */
export interface SendOpts { sendAt?: number; batchId?: string }
export type LessonSender = (to: string, lesson: Lesson, unsubUrl: string, opts?: SendOpts) => Promise<boolean>;

/**
 * Lessons due within LOOKAHEAD are handed to Brevo now with `scheduledAt` (Brevo holds them up to 72 h),
 * so they arrive at 08:00 local even though GitHub's "hourly" cron in practice runs about once a day.
 * Each scheduled lesson gets our own batchId (UUIDv4), stored in academy_scheduled so an unsubscribe can
 * cancel it. If Brevo refuses to schedule, scheduling pauses for SCHEDULE_BACKOFF and lessons are sent
 * when due, as before.
 */
export const LOOKAHEAD_MS = 48 * HOUR_MS;
const SEND_NOW_MS = 2 * 60_000; // due within 2 min: send immediately
const SCHEDULE_BACKOFF_MS = 24 * HOUR_MS;

async function schedulingPaused(db: D1Database, now: number) {
  const r = await db.prepare("SELECT v FROM app_kv WHERE k='academy_sched_off_until'").first<{ v: number }>();
  return (r?.v ?? 0) > now;
}

export async function runDrip(db: D1Database, origin: string, sendLesson: LessonSender, opts: { now?: number; limit?: number; force?: boolean } = {}): Promise<DripResult> {
  const now = opts.now ?? Date.now();
  const res: DripResult = { ran: false, due: 0, sent: 0, scheduled: 0, failed: 0, capped: false };
  if (!opts.force && !(await takeRunSlot(db, now))) return res;
  res.ran = true;
  let canSchedule = !(await schedulingPaused(db, now));
  const horizon = () => now + (canSchedule ? LOOKAHEAD_MS : 0);
  const day = utcDay(now);
  const c = await db.prepare("SELECT count FROM event_counts WHERE day=? AND name='academy_drip'").bind(day).first<{ count: number }>();
  let room = DRIP_DAILY_CAP - (c?.count ?? 0);
  await db.prepare('DELETE FROM academy_scheduled WHERE send_at < ?').bind(now - 7 * DAY_MS).run();
  const { results } = await db.prepare(
    `SELECT email,uid,name,archetype,goal,start_utc,last_day,next_due FROM academy_drip
     WHERE unsub=0 AND next_due>0 AND next_due<=? AND fails<? AND last_day<7 ORDER BY next_due LIMIT ?`,
  ).bind(horizon(), MAX_FAILS, opts.limit ?? 50).all<DripRow>();
  res.due = results.length;
  const queue = [...results];
  while (queue.length) {
    const r = queue.shift()!;
    if (r.next_due > horizon()) continue; // scheduling was paused during this run
    if (room <= 0) { res.capped = true; break; }
    const lessonDay = r.last_day + 1;
    const sendAt = Math.max(r.next_due, now);
    const later = sendAt > now + SEND_NOW_MS;
    // Next lesson at 08:00 local, at least 20 h after this one (after an outage: the next 08:00 that
    // is far enough away). Finished rows get next_due 0.
    let next = lessonDay >= 7 ? 0 : dueAt(r.start_utc, lessonDay + 1);
    while (next && next < sendAt + 20 * HOUR_MS) next += DAY_MS;
    const claim = await db.prepare('UPDATE academy_drip SET last_day=?, next_due=? WHERE email=? AND last_day=? AND unsub=0')
      .bind(lessonDay, next, r.email, r.last_day).run();
    if (changes(claim) !== 1) continue; // another run took it
    const batchId = later ? crypto.randomUUID() : undefined;
    let ok = false;
    try {
      ok = await sendLesson(r.email, renderLesson(lessonDay, { name: r.name, archetypeId: r.archetype, goal: r.goal }), unsubscribeUrl(origin, r.uid),
        later ? { sendAt, batchId } : undefined);
    } catch { ok = false; }
    if (ok) {
      room--;
      if (later) {
        res.scheduled++;
        await db.prepare('INSERT INTO academy_scheduled (batch_id,email,day,send_at) VALUES (?,?,?,?)').bind(batchId, r.email, lessonDay, sendAt).run();
      } else res.sent++;
      await db.prepare("INSERT INTO event_counts (day,name,count) VALUES (?,'academy_drip',1) ON CONFLICT(day,name) DO UPDATE SET count=count+1").bind(day).run();
      if (next && next <= horizon()) queue.push({ ...r, last_day: lessonDay, next_due: next });
    } else if (later) {
      // Brevo refused to schedule: undo the claim without counting a failure, stop scheduling for a while.
      res.failed++;
      canSchedule = false;
      await db.prepare('UPDATE academy_drip SET last_day=?, next_due=? WHERE email=?').bind(r.last_day, r.next_due, r.email).run();
      await db.prepare("INSERT INTO app_kv (k,v) VALUES ('academy_sched_off_until',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(now + SCHEDULE_BACKOFF_MS).run();
    } else {
      res.failed++;
      await db.prepare('UPDATE academy_drip SET last_day=?, next_due=?, fails=fails+1 WHERE email=?').bind(r.last_day, now + HOUR_MS, r.email).run();
    }
  }
  return res;
}

/** Lessons Brevo still holds for this address (to cancel after an unsubscribe). */
export async function pendingScheduled(db: D1Database, email: string, now = Date.now()): Promise<string[]> {
  const { results } = await db.prepare('SELECT batch_id FROM academy_scheduled WHERE email=? AND send_at > ?').bind(email, now - 10 * 60_000).all<{ batch_id: string }>();
  return results.map((x) => x.batch_id);
}
export const forgetScheduled = (db: D1Database, batchId: string) => db.prepare('DELETE FROM academy_scheduled WHERE batch_id=?').bind(batchId).run();
