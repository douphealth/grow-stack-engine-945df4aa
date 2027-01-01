import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GrowOSProvider, useGrowOS } from '@/lib/growos-context';
import LeadCapture from '@/components/growos/LeadCapture';

const Where = () => { const g = useGrowOS(); return <output>{`${g.screen}|${g.userEmail || '-'}|${g.subscribedToAcademy}`}</output>; };
const where = () => screen.getByRole('status').textContent;
const calls = () => vi.mocked(fetch).mock.calls.map((c) => String(c[0])).filter((u) => /leads|academy/.test(u));
const start = async () => { await act(async () => { render(<GrowOSProvider><LeadCapture /><Where /></GrowOSProvider>); }); };
const type = (v: string) => fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: v } });
const tick = () => fireEvent.click(screen.getByRole('checkbox'));
// "submit" like the green button; jsdom itself would stop a wrong address before the form sees it
const submit = () => act(async () => { fireEvent.submit(screen.getByRole('button', { name: /Show my result/ }).closest('form')!); });

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('growos-state-v4', JSON.stringify({ userName: 'Sam', archetypeId: 'driver', primaryGoal: 'focus', screen: 'lead-capture', leadCaptureStage: 'results' }));
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } })));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('"Show my result" with the optional e-mail', () => {
  it('an empty field and no tick shows the result and sends nothing', async () => {
    await start();
    await submit();
    expect(where()).toBe('archetype-reveal|-|false');
    expect(calls()).toEqual([]);
  });

  it('does the same as the skip link', async () => {
    await start();
    fireEvent.click(screen.getByRole('button', { name: 'Skip email and just show my results' }));
    expect(where()).toBe('archetype-reveal|-|false');
    expect(calls()).toEqual([]);
  });

  it('asks for the address when the course is ticked', async () => {
    await start();
    tick();
    await submit();
    expect(screen.getByText('Email address is required.')).toBeTruthy();
    expect(where()).toMatch(/^lead-capture/);
    expect(calls()).toEqual([]);
  });

  it('still refuses a wrong address, ticked or not', async () => {
    await start();
    type('sam@wrong');
    await submit();
    expect(screen.getByText('Please enter a valid email address.')).toBeTruthy();
    tick();
    await submit();
    expect(where()).toMatch(/^lead-capture/);
    expect(calls()).toEqual([]);
  });

  it('a right address is sent only with the tick', async () => {
    await start();
    type('Sam@Example.com');
    await submit();
    expect(where()).toBe('archetype-reveal|sam@example.com|false');
    expect(calls()).toEqual([]);
    cleanup();
    await start();
    type('sam@example.com');
    tick();
    await submit();
    expect(where()).toBe('archetype-reveal|sam@example.com|true');
    expect(calls()).toEqual(['/rest/v1/leads', '/functions/v1/send-academy-email']);
  });
});
