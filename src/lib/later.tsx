import { Component, lazy, type ComponentType, type ReactNode } from 'react';

type Loaded<P> = { default: ComponentType<P> };

/** Resolves when the browser is online again; when it already is, after a short pause. */
const connectionBack = () =>
  new Promise<void>((go) => {
    if (navigator.onLine === false) window.addEventListener('online', () => go(), { once: true });
    else window.setTimeout(go, 1500);
  });

/** Keeps a screen that fails from taking the whole app, bottom bar included, with it. */
class Guard extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div role="alert" className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-sm text-foreground/80">This screen could not be loaded. Your progress is saved on this device.</p>
        <button onClick={() => window.location.reload()} className="min-h-[48px] px-6 rounded-xl gradient-primary text-primary-foreground font-heading font-semibold">
          Reload
        </button>
      </div>
    );
  }
}

/**
 * Like React's lazy(). A screen that does not arrive (lost connection) is asked for again when the connection is back.
 * index.html cancels Vite's preload error, so a failed import ends as `undefined` instead of an error: that counts as failed too.
 */
export function later<P extends object>(load: () => Promise<Loaded<P>>) {
  const get = () => load().then((m?: Loaded<P>) => m ?? Promise.reject(new Error('screen not loaded')));
  const Screen = lazy(() => get().catch(() => connectionBack().then(get))) as unknown as ComponentType<P>;
  return function Later(props: P) {
    return <Guard><Screen {...props} /></Guard>;
  };
}