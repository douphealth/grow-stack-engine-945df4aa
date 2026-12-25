import { Suspense } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { later } from '@/lib/later';
import { GrowOSProvider } from '@/lib/growos-context';
import WelcomeScreen from '@/components/growos/WelcomeScreen';

const online = (v: boolean) => vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(v);
const Journal = () => <p>journal</p>;

describe('a screen that does not load', () => {
  afterEach(() => vi.restoreAllMocks());

  it('leaves the bottom bar alone and opens when the connection is back', async () => {
    online(false);
    // index.html cancels the error, so the failed import ends as undefined
    const load = vi.fn().mockResolvedValueOnce(undefined).mockResolvedValue({ default: Journal });
    const Screen = later(load);
    render(<><Suspense fallback={<p>loading</p>}><Screen /></Suspense><nav>bottom bar</nav></>);
    expect(screen.getByText('bottom bar')).toBeTruthy();
    await act(async () => { await Promise.resolve(); });
    online(true);
    await act(async () => { window.dispatchEvent(new Event('online')); });
    expect(await screen.findByText('journal')).toBeTruthy();
  });

  it('shows a message when it fails for good', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    online(true);
    const Screen = later(() => Promise.reject(new TypeError('Failed to fetch')));
    render(<><Suspense fallback={null}><Screen /></Suspense><nav>bottom bar</nav></>);
    expect((await screen.findByRole('alert', {}, { timeout: 4000 })).textContent).toContain('could not be loaded');
    expect(screen.getByText('bottom bar')).toBeTruthy();
  });
});

describe('first screen', () => {
  beforeEach(() => localStorage.clear());

  it('lets a buyer with a new phone restore the purchase', async () => {
    render(<GrowOSProvider><WelcomeScreen /></GrowOSProvider>);
    fireEvent.click(screen.getByRole('button', { name: /restore purchase/i }));
    // the form, or (while restore by e-mail is switched off) the contact link
    expect(await screen.findByText(/e-mail you paid with/i)).toBeTruthy();
  });
});
