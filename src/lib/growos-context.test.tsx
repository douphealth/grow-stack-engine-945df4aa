import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GrowOSProvider, useGrowOS } from './growos-context';
import { LICENSE_KEY, PENDING_KEY, checkoutUrl } from './license';

function Probe() {
  const { isPro, licenseSource, screen: s } = useGrowOS();
  return <p data-testid="probe">{`${isPro ? 'pro' : 'free'}|${licenseSource ?? 'none'}|${s}`}</p>;
}
// @testing-library/dom is not installed (peer dep), so render with react-dom directly.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
const mount = () => {
  host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => { root.render(<GrowOSProvider><Probe /></GrowOSProvider>); });
  return () => act(() => root.unmount());
};
const probe = () => host.querySelector('[data-testid="probe"]')!.textContent;
async function waitFor(check: () => void, timeout = 2000) {
  const start = Date.now();
  for (;;) {
    try { check(); return; } catch (e) {
      if (Date.now() - start > timeout) throw e;
      await act(async () => { await new Promise((r) => setTimeout(r, 15)); });
    }
  }
}

let api: Record<string, unknown>;
beforeEach(() => {
  localStorage.clear();
  api = {};
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const hit = api[url];
    if (!hit) return new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } });
    return new Response(JSON.stringify(hit), { status: 200, headers: { 'content-type': 'application/json' } });
  }));
  window.history.replaceState({}, '', '/');
});
afterEach(() => vi.unstubAllGlobals());

describe('PRO entitlement in the app', () => {
  it('?payment=success alone no longer unlocks PRO, and the parameter is stripped', async () => {
    window.history.replaceState({}, '', '/?payment=success');
    mount();
    await waitFor(() => expect(window.location.search).toBe(''));
    expect(probe()).toMatch(/^free\|none/);
  });

  it('keeps buyers from before licensing unlocked (grandfathered legacy flag)', async () => {
    localStorage.setItem('growos-state-v4', JSON.stringify({ userName: 'A', archetypeId: 'driver', isPro: true, screen: 'home' }));
    mount();
    await waitFor(() => expect(probe()).toBe('pro|legacy|home'));
  });

  it('unlocks from a verified Stripe return (session_id) and shows the success screen', async () => {
    api['/api/license/claim'] = { ok: true, token: 'v1.license.x.y', entitlements: ['pro'], email: 'b•••@example.com' };
    window.history.replaceState({}, '', '/?payment=success&session_id=cs_test_abcdefghijk');
    mount();
    await waitFor(() => expect(probe()).toBe('pro|license|purchase-success'));
    expect(JSON.parse(localStorage.getItem(LICENSE_KEY)!).token).toBe('v1.license.x.y');
    expect(window.location.search).toBe('');
  });

  const SID = 'cs_test_abcdefghijk';
  const claims = () => vi.mocked(fetch).mock.calls.filter((c) => c[0] === '/api/license/claim').map((c) => JSON.parse(String((c[1] as RequestInit).body)));

  it('Stripe return that cannot be confirmed yet: shows it, keeps the session id, and unlocks on a later visit', async () => {
    api['/api/license/claim'] = { ok: false, pending: true };
    window.history.replaceState({}, '', `/?payment=success&session_id=${SID}`);
    const closeTab = mount();
    await waitFor(() => expect(probe()).toBe('free|none|upgrade'));
    expect(JSON.parse(localStorage.getItem(PENDING_KEY)!).sessionId).toBe(SID);
    closeTab();
    api['/api/license/claim'] = { ok: true, token: 'v1.license.x.y', entitlements: ['pro'] };
    mount(); // back at the plain address
    await waitFor(() => expect(probe()).toBe('pro|license|purchase-success'), 7000);
    expect(claims().every((c) => c.session_id === SID)).toBe(true);
    expect(localStorage.getItem(PENDING_KEY)).toBeNull();
  }, 10000);

  it('paid in the first of two checkout tabs: the session id alone is sent, never with another ref', async () => {
    localStorage.setItem(PENDING_KEY, JSON.stringify({ ref: 'gos_' + 'b'.repeat(32), addons: [], startedAt: Date.now() }));
    api['/api/license/claim'] = { ok: true, token: 'v1.license.x.y', entitlements: ['pro'] };
    window.history.replaceState({}, '', `/?payment=success&session_id=${SID}`);
    mount();
    await waitFor(() => expect(probe()).toBe('pro|license|purchase-success'));
    expect(claims()).toEqual([{ session_id: SID }]);
  });

  it('a made-up session id is refused once, shown, and not asked again', async () => {
    api['/api/license/claim'] = { ok: false, error: 'unknown_session' };
    window.history.replaceState({}, '', '/?payment=success&session_id=cs_test_madeup000000');
    mount();
    await waitFor(() => expect(probe()).toBe('free|none|upgrade'));
    await waitFor(() => expect(localStorage.getItem(PENDING_KEY)).toBeNull()); // the screen opens before the server answers
    expect(claims()).toHaveLength(1);
  });

  it('drops a stored license that the server says was refunded', async () => {
    localStorage.setItem(LICENSE_KEY, JSON.stringify({ token: 't', entitlements: ['pro'], verifiedAt: 1 }));
    api['/api/license/verify'] = { ok: true, valid: false, entitlements: [] };
    mount();
    await waitFor(() => expect(probe()).toMatch(/^free/));
    expect(localStorage.getItem(LICENSE_KEY)).toBeNull();
  });

  it('keeps a cached license when the server cannot be reached (offline)', async () => {
    localStorage.setItem(LICENSE_KEY, JSON.stringify({ token: 't', entitlements: ['pro'], verifiedAt: 1 }));
    mount();
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect(probe()).toMatch(/^pro\|license/);
  });

  it('checkout URL carries the claim reference and the e-mail, on the right Payment Link', () => {
    const u = new URL(checkoutUrl(['audio'], 'gos_' + 'a'.repeat(32), 'me@example.com'));
    expect(u.origin + u.pathname).toBe('https://buy.stripe.com/00weVddu03yE4slezkejK06');
    expect(u.searchParams.get('client_reference_id')).toBe('gos_' + 'a'.repeat(32));
    expect(u.searchParams.get('prefilled_email')).toBe('me@example.com');
    expect(localStorage.getItem(PENDING_KEY)).toBeNull();
  });
});
