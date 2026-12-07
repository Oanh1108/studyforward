/**
 * Minimal, vendor-neutral conversion tracking.
 *
 * track() always dispatches a DOM event ("sf:track") that any script can listen to, and forwards to Plausible
 * or Google Analytics if one of them has been added to the page. With neither present it does nothing, so no
 * data leaves the browser until an analytics provider is chosen (and then the privacy policy must name it).
 */
type Props = Record<string, string | number | boolean>;

declare global {
  interface Window {
    plausible?: (event: string, options?: { props?: Props }) => void;
    gtag?: (command: 'event', event: string, params?: Props) => void;
  }
}

export function track(event: string, props?: Props): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent('sf:track', { detail: { event, props } }));
    window.plausible?.(event, props ? { props } : undefined);
    window.gtag?.('event', event, props);
  } catch {
    // Tracking must never break the page.
  }
}
