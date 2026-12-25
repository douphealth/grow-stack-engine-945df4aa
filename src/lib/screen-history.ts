import { useEffect, useRef } from 'react';

/** One step in the browser's history. The address stays the same for every screen. */
interface Step { view: string; from?: string; depth: number }

/** Screens somebody passes once. Back does not stop at them again. */
const PASSING = ['lead-capture', 'stack-execution', 'evening-stack', 'purchase-success'];
/** The way to the plan. Once Home is open it is finished, and Back must not lead into the quiz again. */
const START = ['welcome', 'quiz', 'lead-capture', 'archetype-reveal', 'goal-select'];
const name = (view: string) => view.split(':')[0];

const read = (): Step | null => {
  const step = (window.history.state as { growos?: Step } | null)?.growos;
  return step && typeof step.view === 'string' ? step : null;
};
const write = (how: 'pushState' | 'replaceState', step: Step) =>
  window.history[how]({ ...(window.history.state as object | null), growos: step }, '');

/**
 * Makes the Back button (and the back swipe) of a phone go to the screen before, instead of out of the app.
 * `view` is the open screen, `show` opens the one that Back or Forward asks for.
 */
export function useScreenHistory(ready: boolean, view: string, show: (view: string) => void) {
  const current = useRef(view);
  const open = useRef(show);
  const started = useRef(false);
  const travelling = useRef<'back' | 'finish' | null>(null);
  current.current = view;
  open.current = show;

  const record = useRef(() => {
    const now = read();
    const to = current.current;
    if (!started.current || !now) {
      started.current = true;
      if (now?.view !== to) write('replaceState', { view: to, depth: now?.depth ?? 0 });
      return;
    }
    if (now.view === to) return;
    if (name(to) === 'home' && START.includes(name(now.view)) && now.depth > 0) {
      travelling.current = 'finish';
      window.history.go(-now.depth);
    } else if (now.from === to) {
      travelling.current = 'back';
      window.history.back();
    } else if (PASSING.includes(name(now.view))) {
      write('replaceState', { view: to, from: now.from, depth: now.depth });
    } else {
      write('pushState', { view: to, from: now.view, depth: now.depth + 1 });
    }
  });

  useEffect(() => {
    if (ready && !travelling.current) record.current();
  }, [ready, view]);

  useEffect(() => {
    const onPop = () => {
      const now = read();
      const trip = travelling.current;
      travelling.current = null;
      if (trip === 'finish') write('replaceState', { view: current.current, depth: 0 });
      else if (trip === 'back') record.current();
      else if (now && now.view !== current.current) open.current(now.view);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
}
