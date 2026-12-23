/**
 * The two Academy calls. The front-door Worker answers them on this same origin
 * (/rest/v1/leads → Brevo list, /functions/v1/send-academy-email → day 1 + schedule).
 * Plain fetch with the same paths, headers and bodies the retired Supabase client sent.
 */
// Public "anon" key of the retired project: not a secret, the Worker only expects the header shape.
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFoZGpicndlenFkZG52eXBvY2JoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU1NjU5NzEsImV4cCI6MjA5MTE0MTk3MX0.4SHVn4iUcp0ZzSZK1t6c6GF-TAcaGOW0cxkC6hnOCJk';

async function post(path: string, body: unknown, extra: Record<string, string> = {}) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: `Bearer ${KEY}`, ...extra },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path} answered ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`);
}

export interface Lead { email: string; name: string; archetype: string; primary_goal: string }

/** Adds the address to the Academy list. Being on it already is fine. */
export async function saveLead(lead: Lead): Promise<void> {
  try {
    await post('/rest/v1/leads', lead, { 'Content-Profile': 'public' });
  } catch (err) {
    if (!/answered 409|duplicate|already exists|unique/i.test(String(err))) console.warn('GrowOS lead storage failed:', err);
  }
}

export interface AcademyEmail { email: string; name: string; archetypeId: string; archetypeName: string; primaryGoal: string; tzOffset: number }

/** Day 1 e-mail plus the schedule for days 2 to 7. Throws when the server refuses. */
export const sendAcademyLesson = (body: AcademyEmail) => post('/functions/v1/send-academy-email', body);
