import { useSyncExternalStore } from 'react';

// Minimal hash router. Hash routes survive refreshes and work offline
// without any server rewrites.

export interface Route {
  path: string;
  segments: string[];
  query: URLSearchParams;
}

function parse(): Route {
  const raw = window.location.hash.replace(/^#/, '') || '/home';
  const [p, q = ''] = raw.split('?');
  const path = p.startsWith('/') ? p : `/${p}`;
  return { path, segments: path.split('/').filter(Boolean), query: new URLSearchParams(q) };
}

let current = typeof window !== 'undefined' ? parse() : { path: '/home', segments: ['home'], query: new URLSearchParams() };
const listeners = new Set<() => void>();
/** How many in-app navigations can be undone with history.back(). */
let depth = 0;
let pendingForward = false;

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    if (pendingForward) pendingForward = false;
    else depth = Math.max(0, depth - 1);
    current = parse();
    listeners.forEach((l) => l());
    window.scrollTo(0, 0);
  });
}

export function navigate(to: string, opts: { replace?: boolean } = {}) {
  const hash = `#${to.startsWith('/') ? to : `/${to}`}`;
  if (window.location.hash === hash) return;
  if (opts.replace) {
    history.replaceState(null, '', hash);
    current = parse();
    listeners.forEach((l) => l());
    window.scrollTo(0, 0);
  } else {
    depth++;
    pendingForward = true;
    window.location.hash = hash;
  }
}

export function goBack(fallback = '/home') {
  if (depth > 0) history.back();
  else navigate(fallback, { replace: true });
}

export function useRoute(): Route {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
    () => current,
  );
}
