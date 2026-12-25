import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, expect, it, vi } from 'vitest';
import { GrowOSProvider } from '@/lib/growos-context';
import { PROTOCOLS } from '@/lib/growos-data';
import { PENDING_KEY } from '@/lib/license';
import { PROTOCOL_DAYS } from '@/lib/protocol-days';
import UpgradeScreen from './UpgradeScreen';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const mount = () => {
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  act(() => { createRoot(host).render(<GrowOSProvider><UpgradeScreen /></GrowOSProvider>); });
  return host;
};
beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, '', '/');
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } })));
});

it('every number in the offer is counted from the real plan', () => {
  for (const p of PROTOCOLS) expect(PROTOCOL_DAYS[p.id]).toHaveLength(p.days);
  const text = mount().textContent!;
  expect(text).toContain('All 10');
  expect(text).toContain('156');
  expect(text).toContain('28');
});

it('shows one real paid day in full before the buyer pays', () => {
  const day = PROTOCOL_DAYS['confidence-catalyst'][1];
  expect(PROTOCOLS.find((p) => p.id === 'confidence-catalyst')!.isPremium).toBe(true);
  const text = mount().textContent!;
  for (const part of [day.title, day.task, day.question]) expect(text).toContain(part);
});

it('"Reopen checkout" keeps the reference, so both Stripe tabs unlock PRO here', () => {
  const open = vi.fn((_url: string, _target?: string) => ({ opener: null }) as unknown as Window);
  vi.stubGlobal('open', open);
  const host = mount();
  const buy = () => [...host.querySelectorAll('button')].find((b) => /Get PRO|Reopen checkout/.test(b.textContent!))!;
  act(() => buy().click());
  const first = JSON.parse(localStorage.getItem(PENDING_KEY)!).ref;
  expect(buy().textContent).toContain('Reopen checkout');
  act(() => buy().click());
  expect(JSON.parse(localStorage.getItem(PENDING_KEY)!).ref).toBe(first);
  expect(open.mock.calls.map((c) => new URL(c[0]).searchParams.get('client_reference_id'))).toEqual([first, first]);
});

it('tells a waiting buyer not to pay again, above the price table', () => {
  localStorage.setItem(PENDING_KEY, JSON.stringify({ ref: 'gos_' + 'c'.repeat(32), addons: [], startedAt: Date.now() }));
  const text = mount().textContent!;
  expect(text.indexOf('don’t pay again')).toBeGreaterThan(0);
  expect(text.indexOf('don’t pay again')).toBeLessThan(text.indexOf('What each plan includes'));
});
