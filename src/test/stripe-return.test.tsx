import { Suspense } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GrowOSProvider } from '@/lib/growos-context';
import { LICENSE_KEY, PENDING_KEY } from '@/lib/license';
import Index from '@/pages/Index';

const SID = 'cs_test_abcdefghijk';
const CONFIG = { licensing: true, verifiedCheckout: true, restoreByEmail: true, addons: { audio: false, blueprint: false } };
let claim: () => unknown;
const calls = () => vi.mocked(fetch).mock.calls.filter((c) => c[0] === '/api/license/claim');
const visit = (address: string) => {
  window.history.replaceState({}, '', address);
  return render(<GrowOSProvider><Suspense fallback={null}><Index /></Suspense></GrowOSProvider>);
};
const buyButton = () => screen.queryByRole('button', { name: /get pro|reopen checkout/i });

beforeEach(() => {
  localStorage.clear();
  claim = () => ({ ok: false, pending: true });
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const body = url === '/api/config' ? CONFIG : url === '/api/license/claim' ? await claim() : { ok: true, valid: false, entitlements: [] };
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('the page after the payment', () => {
  it('congratulates nobody who only opens the address, and says what a buyer can do', async () => {
    visit('/?payment=success');
    expect(await screen.findByText('There is no payment to confirm here', {}, { timeout: 4000 })).toBeTruthy();
    expect(await screen.findByLabelText(/e-mail you paid with/i)).toBeTruthy();
    expect(screen.queryByText(/PRO is unlocked|thanks for your purchase|payment successful/i)).toBeNull();
    expect(calls()).toHaveLength(0);
    expect(buyButton()).toBeTruthy();
  });

  it('says so to somebody who already uses the app, instead of silently opening Home', async () => {
    localStorage.setItem('growos-state-v4', JSON.stringify({ userName: 'A', archetypeId: 'driver', screen: 'home' }));
    visit('/?payment=success');
    expect(await screen.findByText('There is no payment to confirm here', {}, { timeout: 4000 })).toBeTruthy();
  });

  it('says "checking" while the server is asked, and shows no buy button', async () => {
    let answer: (v: unknown) => void = () => undefined;
    claim = () => new Promise((r) => { answer = r; });
    visit(`/?payment=success&session_id=${SID}`);
    expect(await screen.findByText(/checking your payment with stripe/i, {}, { timeout: 4000 })).toBeTruthy();
    expect(buyButton()).toBeNull();
    expect(screen.queryByText('PRO is unlocked')).toBeNull();
    await act(async () => { answer({ ok: true, token: 'v1.license.x.y', entitlements: ['pro'], email: 'b•••@example.com' }); });
    expect(await screen.findByText('PRO is unlocked', {}, { timeout: 4000 })).toBeTruthy();
  });

  it('not confirmed yet: no buy button, no congratulation, "Check again" asks again and unlocks', async () => {
    visit(`/?payment=success&session_id=${SID}`);
    expect(await screen.findByText('Your payment is not confirmed yet', {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.getByText(/please don’t pay again/i)).toBeTruthy();
    expect(buyButton()).toBeNull();
    expect(screen.queryByText('PRO is unlocked')).toBeNull();
    claim = () => ({ ok: true, token: 'v1.license.x.y', entitlements: ['pro'] });
    fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
    expect(await screen.findByText('PRO is unlocked', {}, { timeout: 4000 })).toBeTruthy();
  });

  it('a session that Stripe does not know: no congratulation, the restore form and the offer', async () => {
    claim = () => ({ ok: false, error: 'unknown_session' });
    visit('/?payment=success&session_id=cs_test_madeup000000');
    expect((await screen.findByRole('alert', {}, { timeout: 4000 })).textContent).toContain('could not confirm');
    expect(await screen.findByLabelText(/e-mail you paid with/i)).toBeTruthy();
    expect(screen.queryByText('PRO is unlocked')).toBeNull();
    expect(buyButton()).toBeTruthy();
  });

  it('a buyer who comes back two days later is asked about at once', async () => {
    localStorage.setItem(PENDING_KEY, JSON.stringify({ ref: 'gos_' + 'd'.repeat(32), addons: [], startedAt: Date.now() - 2 * 86_400_000, sessionId: SID }));
    claim = () => ({ ok: true, token: 'v1.license.x.y', entitlements: ['pro'] });
    visit('/');
    expect(await screen.findByText('PRO is unlocked', {}, { timeout: 4000 })).toBeTruthy();
    expect(calls()).toHaveLength(1);
  });

  it('forgets an abandoned checkout after 6 hours', async () => {
    localStorage.setItem(PENDING_KEY, JSON.stringify({ ref: 'gos_' + 'd'.repeat(32), addons: [], startedAt: Date.now() - 7 * 3600_000 }));
    visit('/');
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(calls()).toHaveLength(0);
  });
});

describe('the purchase e-mail (?purchase=done)', () => {
  it('on a new device it offers the restore form, not a congratulation', async () => {
    visit('/?purchase=done');
    expect(await screen.findByText('PRO is not open on this device', {}, { timeout: 4000 })).toBeTruthy();
    expect(await screen.findByLabelText(/e-mail you paid with/i)).toBeTruthy();
    expect(screen.queryByText('PRO is unlocked')).toBeNull();
  });

  it('after a full refund the congratulation goes away', async () => {
    localStorage.setItem(LICENSE_KEY, JSON.stringify({ token: 't', entitlements: ['pro'], verifiedAt: 1 }));
    visit('/?purchase=done');
    await waitFor(() => expect(screen.getByText('PRO is not open on this device')).toBeTruthy(), { timeout: 4000 });
    expect(localStorage.getItem(LICENSE_KEY)).toBeNull();
  });
});

describe('what the offer says about the price', () => {
  it('does not promise that the payment is in US dollars, and links terms next to privacy', async () => {
    visit('/?payment=success');
    await screen.findByText('There is no payment to confirm here', {}, { timeout: 4000 });
    const all = document.body.textContent!.replace(/\s+/g, ' ');
    expect(all).not.toMatch(/payment in USD/i);
    expect(all).toContain('may show it in your own currency. You see the exact amount before you pay');
    expect(screen.getByRole('link', { name: 'Terms' }).getAttribute('href')).toBe('/terms');
    expect(screen.getByRole('link', { name: 'Privacy' }).getAttribute('href')).toContain('privacy-policy');
  });
});
