/**
 * Progress lives only in this browser. These helpers let people move it to another device, and get
 * a reminder that works when GrowOS is closed (a calendar event).
 */
const KEYS = ['growos-state-v4', 'growos-journal-v1', 'growos-daily-logs-v1', 'growos-academy-read-v1'] as const;

export function createBackup(): string {
  const data: Record<string, unknown> = {};
  for (const k of KEYS) { const raw = localStorage.getItem(k); if (raw) data[k] = JSON.parse(raw); }
  const state = data['growos-state-v4'] as Record<string, unknown> | undefined;
  if (state) delete state.isPro; // PRO moves with "Restore purchase", never with a file
  return JSON.stringify({ app: 'growos', version: 1, savedAt: new Date().toISOString(), data });
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Validates everything before writing anything. Throws on a file that is not a GrowOS backup. */
export function restoreBackup(text: string): void {
  const file: unknown = JSON.parse(text);
  if (!isObject(file) || file.app !== 'growos' || !isObject(file.data)) throw new Error('not a GrowOS backup');
  const state = file.data['growos-state-v4'];
  if (!isObject(state) || typeof state.userName !== 'string') throw new Error('backup has no profile');
  for (const k of ['growos-journal-v1', 'growos-daily-logs-v1'] as const) {
    if (k in file.data && !Array.isArray(file.data[k])) throw new Error(`bad ${k}`);
  }
  let keepPro = false;
  try { keepPro = JSON.parse(localStorage.getItem('growos-state-v4') ?? '{}').isPro === true; } catch { /* unreadable old state */ }
  const next: Record<string, unknown> = { ...file.data, 'growos-state-v4': { ...state, isPro: keepPro, screen: 'home' } };
  for (const k of KEYS) if (next[k] !== undefined) localStorage.setItem(k, JSON.stringify(next[k]));
}

export function downloadFile(name: string, type: string, body: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Daily repeating event at a local ("floating") time, starting at its next occurrence. */
export function reminderIcs(time: string, now: Date = new Date()): string {
  const [h, m] = time.split(':').map(Number);
  const start = new Date(now); start.setHours(h, m, 0, 0);
  if (start <= now) start.setDate(start.getDate() + 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  const local = `${start.getFullYear()}${pad(start.getMonth() + 1)}${pad(start.getDate())}T${pad(h)}${pad(m)}00`;
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gear Up to Grow//GrowOS//EN', 'BEGIN:VEVENT',
    'UID:growos-daily-stack@gearuptogrow.com', `DTSTAMP:${stamp}`, `DTSTART:${local}`, 'DURATION:PT10M', 'RRULE:FREQ=DAILY',
    'SUMMARY:GrowOS: today\'s stack', 'DESCRIPTION:https://grow-plan.gearuptogrow.com/', 'URL:https://grow-plan.gearuptogrow.com/',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Time for your GrowOS stack', 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
