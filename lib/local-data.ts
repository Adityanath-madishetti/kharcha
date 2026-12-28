// What Kharcha keeps in this browser for the signed-in person: the Plan chat,
// unsaved plan changes, the bill-check arrangement. Keys carry the user id, and
// all of it is cleared on sign-out, so the next person on this phone starts clean.

const PREFIXES = ["kharcha-chat-v1", "kharcha-plan", "kharcha.billcheck.v1"];

export function forgetLocalData() {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && PREFIXES.some((p) => k.startsWith(p))) localStorage.removeItem(k);
    }
  } catch {}
}
