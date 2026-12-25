import "server-only";
import { SarvamAIClient } from "sarvamai";

// One shared client for every Sarvam call. Server-side only: the "server-only"
// import makes the build fail if this module is ever pulled into the browser,
// so the API key cannot leak there.

let client: SarvamAIClient | undefined;

export function sarvam(): SarvamAIClient {
  if (!client) {
    const apiSubscriptionKey = process.env.SARVAM_API_KEY;
    if (!apiSubscriptionKey) {
      throw new Error(
        "SARVAM_API_KEY is not set. Add it to .env.local locally, or to the Vercel project's environment variables.",
      );
    }
    client = new SarvamAIClient({ apiSubscriptionKey });
  }
  return client;
}

// Remove anything key-shaped from an error message before it can reach a
// response body or a log line that a browser might see.
export function safeErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const key = process.env.SARVAM_API_KEY;
  return key ? raw.split(key).join("[redacted]") : raw;
}
