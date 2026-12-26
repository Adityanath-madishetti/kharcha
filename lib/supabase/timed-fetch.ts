// Supabase calls get a time limit. supabase-js sets none, so one stuck request
// could hold a page for as long as the platform allows; this fails it after
// 10 s and the page's error screen offers a retry.
const LIMIT_MS = 10_000;

export const timedFetch: typeof fetch = (input, init) => {
  const timeout = AbortSignal.timeout(LIMIT_MS);
  const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  return fetch(input, { ...init, signal });
};
