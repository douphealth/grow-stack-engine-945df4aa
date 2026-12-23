import { beforeEach, describe, expect, it } from 'vitest';
import { dayKey, shiftDay, streakFrom } from './dates';
import { PROTOCOLS } from './growos-data';
import { PROTOCOL_DAYS } from './protocol-days';
import { protocolState, startableProtocol } from './protocols';
import { buildStack, DEFAULT_CHECKIN, stackMinutes } from './stack';
import { createBackup, reminderIcs, restoreBackup } from './backup';

describe('protocol content', () => {
  it.each(PROTOCOLS.map((p) => [p.id, p.days] as const))('%s has a complete task for each of its %i days', (id, days) => {
    expect(PROTOCOL_DAYS[id]).toHaveLength(days);
    for (const d of PROTOCOL_DAYS[id]) {
      expect(d.title.length).toBeGreaterThan(3);
      expect(d.task.length).toBeGreaterThan(40);
      expect(d.question.length).toBeGreaterThan(8);
      expect(d.minutes).toBeGreaterThan(0);
    }
  });
});

describe('protocol progress', () => {
  const st = (dates: string[], today: string) => protocolState('focus-forge', { 'focus-forge': dates }, today)!;
  it('starts on day 1, opens the next day only on the next date', () => {
    expect(st([], '2026-12-22')).toMatchObject({ day: 1, doneToday: false });
    expect(st(['2026-12-22'], '2026-12-22')).toMatchObject({ day: 1, doneToday: true });
    expect(st(['2026-12-22'], '2026-12-23')).toMatchObject({ day: 2, doneToday: false });
  });
  it('keeps the place after missed days and finishes on the last one', () => {
    expect(st(['2026-12-01', '2026-12-02'], '2026-12-22').day).toBe(3);
    const all = Array.from({ length: 7 }, (_, i) => `2026-12-0${i + 1}`);
    expect(st(all, '2026-12-22')).toMatchObject({ finished: true, day: 7, doneCount: 7 });
  });
  it('never hands a PRO protocol to a free user', () => {
    for (const p of PROTOCOLS) expect(startableProtocol(p.id, false).isPremium).toBe(false);
    expect(startableProtocol('growth-mindset', true).id).toBe('growth-mindset');
  });
});

describe('dates and streaks', () => {
  it('uses the local calendar day', () => {
    expect(dayKey(new Date(2026, 11, 21, 23, 30))).toBe('2026-12-21');
    expect(shiftDay(-1, new Date(2026, 2, 1, 0, 5))).toBe('2026-02-28');
  });
  it('counts back from today or yesterday and stops at a gap', () => {
    const now = new Date(2026, 11, 22, 9);
    expect(streakFrom(['2026-12-22', '2026-12-21', '2026-12-19'], now)).toBe(2);
    expect(streakFrom(['2026-12-21', '2026-12-20', '2026-12-21'], now)).toBe(2);
    expect(streakFrom(['2026-12-19'], now)).toBe(0);
  });
});

describe('daily stack', () => {
  it.each([5, 10, 15, 20])('fits %i minutes and uses most of them', (t) => {
    const s = buildStack({ ...DEFAULT_CHECKIN, timeAvailable: t, goal: 'focus' });
    const secs = s.reduce((n, a) => n + a.durationSeconds, 0);
    expect(secs).toBeLessThanOrEqual(t * 60);
    expect(secs).toBeGreaterThan(t * 60 * 0.7);
    expect(stackMinutes(s)).toBeLessThanOrEqual(t);
  });
  it('reflects the goal', () => {
    for (const [goal, dim] of [['confidence', 'confidence'], ['habits', 'habits'], ['stress', 'wellness'], ['mindset', 'mindset']])
      expect(buildStack({ ...DEFAULT_CHECKIN, timeAvailable: 5, goal }).some((a) => a.dimension === dim)).toBe(true);
  });
});

describe('backup and reminder', () => {
  beforeEach(() => localStorage.clear());
  it('moves progress but never PRO', () => {
    localStorage.setItem('growos-state-v4', JSON.stringify({ userName: 'A', isPro: true, growthScore: 5 }));
    const file = createBackup();
    expect(file).not.toContain('isPro');
    localStorage.clear();
    restoreBackup(file.replace('"userName":"A"', '"userName":"A","isPro":true'));
    expect(JSON.parse(localStorage.getItem('growos-state-v4')!)).toMatchObject({ userName: 'A', growthScore: 5, isPro: false });
  });
  it('rejects other files without touching stored data', () => {
    localStorage.setItem('growos-state-v4', '{"userName":"B"}');
    for (const bad of ['nope', '{}', '{"app":"growos","data":{}}', '{"app":"growos","data":{"growos-state-v4":{"userName":"x"},"growos-journal-v1":{}}}'])
      expect(() => restoreBackup(bad)).toThrow();
    expect(localStorage.getItem('growos-state-v4')).toBe('{"userName":"B"}');
  });
  it('writes a daily local-time event', () => {
    const ics = reminderIcs('08:00', new Date(2026, 11, 22, 9));
    expect(ics).toContain('DTSTART:20261223T080000');
    expect(ics).toContain('RRULE:FREQ=DAILY');
  });
});
