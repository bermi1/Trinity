import { useEffect, useRef } from 'react';

// Moves focus to a screen's heading when the screen changes, so screen readers announce the new content.
// Skipped on the first screen of the visit (focus stays where the browser put it, at the top of the page).
let first = true;
export function useHeading(active = true) {
  const ref = useRef(null);
  useEffect(() => {
    if (!active) return;
    if (first) { first = false; return; }
    if (ref.current) ref.current.focus({ preventScroll: true });
  }, [active]);
  return ref;
}
