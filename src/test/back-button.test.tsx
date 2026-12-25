import { Suspense } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GrowOSProvider } from '@/lib/growos-context';
import { PENDING_KEY } from '@/lib/license';
import Index from '@/pages/Index';

const STATE = 'growos-state-v4';
const LONG = { timeout: 15000 };
// jsdom has no canvas: without this the confetti of the goal screen throws after the test has ended
vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
vi.setConfig({ testTimeout: 90_000 });
const start = () => render(<GrowOSProvider><Suspense fallback={null}><Index /></Suspense></GrowOSProvider>);
const back = () => act(async () => { window.history.back(); await new Promise((r) => setTimeout(r, 60)); });
const step = () => window.history.state?.growos;
const saved = (more: object = {}) => localStorage.setItem(STATE, JSON.stringify({ userName: 'Sam', archetypeId: 'driver', screen: 'home', primaryGoal: 'focus', activeProtocol: { id: 'focus-forge' }, ...more }));

beforeEach(() => {
  localStorage.clear();
  window.history.pushState(null, '', '/'); // nothing of the test before is left on top
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } })));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('the Back button of the phone', () => {
  it('goes to the screen before and stays in the app', async () => {
    saved();
    start();
    fireEvent.click(await screen.findByRole('button', { name: 'Protocols' }, LONG));
    fireEvent.click(await screen.findByRole('button', { name: /Confidence Catalyst/ }, LONG));
    fireEvent.click(await screen.findByRole('button', { name: /See GrowOS PRO/ }, LONG));
    expect(await screen.findByRole('heading', { name: 'GrowOS PRO' }, LONG)).toBeTruthy();
    await back();
    expect(await screen.findByRole('button', { name: /See GrowOS PRO/ }, LONG)).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Confidence Catalyst/ })).toBeTruthy();
    await back();
    expect(await screen.findByRole('heading', { name: 'Growth Protocols' }, LONG)).toBeTruthy();
    await back();
    expect(await screen.findByText('Today’s Growth Stack', {}, LONG)).toBeTruthy();
    expect(step()).toMatchObject({ view: 'home', depth: 0 });
  });

  it('goes back question by question', async () => {
    start();
    fireEvent.click(await screen.findByRole('button', { name: /Discover Your Growth DNA/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Check my goals/ }, LONG));
    expect(await screen.findByText('2/8', {}, LONG)).toBeTruthy();
    await waitFor(() => expect(step().view).toBe('quiz:1'));
    await back();
    expect(await screen.findByText('1/8', {}, LONG)).toBeTruthy();
    await back();
    expect(await screen.findByRole('button', { name: /Discover Your Growth DNA/ })).toBeTruthy();
  });

  it('never leads from Home into the quiz again', async () => {
    localStorage.setItem(STATE, JSON.stringify({ userName: 'Sam', archetypeId: 'driver', screen: 'archetype-reveal' }));
    start();
    fireEvent.click(await screen.findByRole('button', { name: /Start Growing/ }, LONG));
    fireEvent.click(await screen.findByRole('button', { name: /Build Confidence/ }, LONG));
    expect(step()).toMatchObject({ view: 'goal-select', from: 'archetype-reveal', depth: 1 });
    fireEvent.click(screen.getByRole('button', { name: /Let's Go/ }));
    expect(await screen.findByText('Today’s Growth Stack', {}, LONG)).toBeTruthy();
    await waitFor(() => expect(step()).toMatchObject({ view: 'home', depth: 0 }));
  });

  it('a button to the screen before does not pile up steps', async () => {
    saved();
    start();
    for (let i = 0; i < 3; i++) {
      fireEvent.click(await screen.findByRole('button', { name: 'Journal' }, LONG));
      await waitFor(() => expect(step()).toMatchObject({ view: 'journal', from: 'home', depth: 1 }));
      fireEvent.click(await screen.findByRole('button', { name: 'Home' }));
      await waitFor(() => expect(step()).toMatchObject({ view: 'home', depth: 0 }));
    }
  });
});

describe('the way to PRO', () => {
  it('a goal that is in PRO leads to its free first day', async () => {
    saved({ primaryGoal: 'confidence', activeProtocol: { id: 'anti-procrastination' } });
    start();
    fireEvent.click(await screen.findByRole('button', { name: /Confidence Catalyst fits your goal/ }, LONG));
    expect(await screen.findByText(/This is day 1, free to read/, {}, LONG)).toBeTruthy();
  });

  it('a free goal shows no such line', async () => {
    saved();
    start();
    expect(await screen.findByText('Today’s Growth Stack', {}, LONG)).toBeTruthy();
    expect(screen.queryByText(/fits your goal/)).toBeNull();
  });

  it('without a connection nothing is opened and nothing is said to be waiting', async () => {
    const opened = vi.spyOn(window, 'open').mockReturnValue(null);
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    saved();
    start();
    fireEvent.click(await screen.findByRole('button', { name: 'Profile' }, LONG));
    fireEvent.click(await screen.findByRole('button', { name: /Upgrade to GrowOS PRO/ }, LONG));
    const buy = await screen.findByRole('button', { name: /Get PRO/ }, LONG);
    expect(buy).toHaveProperty('disabled', true);
    fireEvent.click(buy);
    expect(screen.getByText(/You are offline\. The payment page needs a connection\. Nothing was charged\./)).toBeTruthy();
    expect(screen.queryByText(/Waiting for your payment/)).toBeNull();
    expect(opened).not.toHaveBeenCalled();
    expect(localStorage.getItem(PENDING_KEY)).toBeNull();
  });
});
