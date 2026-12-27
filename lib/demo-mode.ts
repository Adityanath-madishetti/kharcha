import "server-only";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./supabase/env";

// Demo mode needs Supabase's anonymous sign-ins. Ask Supabase whether they are
// on (checked at most once a minute), so the "Try with sample data" button only
// shows when tapping it can work.
export async function demoModeAvailable(): Promise<boolean> {
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return false;
    const s = (await res.json()) as { external?: { anonymous_users?: boolean } };
    return s.external?.anonymous_users === true;
  } catch {
    return false;
  }
}
