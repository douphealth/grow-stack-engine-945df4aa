/**
 * GA4 events for the gearuptogrow.com property (G-EFBF2HX7F7, loaded deferred in index.html).
 * Safe no-op when the tag is blocked or not loaded yet: gtag() only queues into dataLayer.
 */
type Gtag = (...args: unknown[]) => void;

export function gaEvent(name: string, params: Record<string, string | number | boolean> = {}) {
  try {
    const g = (window as unknown as { gtag?: Gtag }).gtag;
    if (typeof g === 'function') g('event', name, { ...params, app: 'growos' });
  } catch { /* never break the app for analytics */ }
}
