import "server-only";
import { safeErrorMessage } from "./client";

// Looking things up on the real web, through Sarvam Managed Agents: a Sarvam
// agent (sarvam-105b) with Sarvam's built-in web_search tool, which searches,
// opens pages and answers with citations. The planner calls this as one of its
// tools (search_web). Tested live Dec 28: ≈16 s and two searches for one
// question.
//
// Managed Agents live on their own host and take a Bearer key, unlike every
// other Sarvam endpoint (api-subscription-key). The key never leaves the server.

const BASE = "https://chat.sarvamclaw.sarvam.ai";
export const WEB_AGENT_MODEL = "sarvam-105b";
const AGENT_NAME = "kharcha-web-lookup";
const INSTRUCTIONS = [
  "You look things up on the web for Kharcha, an expense app for people in India.",
  "Search the web for the question you are given, open the most reliable pages, and answer in at most three short, plain sentences.",
  "Quote prices, fees and rules exactly as the sources write them, with the date the source gives. Prefer official sites (government, the company itself) over blogs.",
  "If the sources disagree or you cannot find it, say so plainly. Never guess a number.",
].join("\n");

export type WebSource = { url: string; title: string; snippet: string; date: string | null };
export type WebAnswer = { answer: string; sources: WebSource[]; queries: string[]; evidence: string; ms: number };

const headers = () => {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error("SARVAM_API_KEY is not set.");
  return { Authorization: `Bearer ${key}`, "X-Panja-Origin": "managed_agents", "content-type": "application/json" };
};

async function call(path: string, init: RequestInit = {}, timeoutMs = 20000) {
  const res = await fetch(`${BASE}${path}`, { ...init, headers: headers(), signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`${init.method ?? "GET"} ${path} → ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res;
}

// The agent is made once per Sarvam account and reused: find it by name, else
// create, version and deploy it.
let agentId: Promise<string> | null = null;
function webAgent(): Promise<string> {
  agentId ??= (async () => {
    const list = (await (await call("/v2/agents")).json()) as { data?: { id: string; name?: string }[] };
    const found = list.data?.find((a) => a.name === AGENT_NAME);
    if (found) return found.id;
    const created = (await (
      await call("/v2/agents", {
        method: "POST",
        body: JSON.stringify({
          name: AGENT_NAME,
          instructions: INSTRUCTIONS,
          settings: {
            version: 1,
            model: "sarvam-105b",
            reasoning: "low",
            limits: { max_turns: 6 },
            builtin_tools: { web_search: true, sandbox: false, code_mode: false, todo: false, schedules: false, clarify: false, subagents: false },
          },
        }),
      })
    ).json()) as { id: string };
    await call(`/v2/agents/${created.id}/versions`, { method: "POST", body: JSON.stringify({ note: "Kharcha web lookup" }) });
    await call(`/v2/agents/${created.id}/deploy`, { method: "POST", body: JSON.stringify({ version: 1 }) });
    return created.id;
  })().catch((err) => {
    agentId = null;
    throw err;
  });
  return agentId;
}

// Ask the web agent one question. Returns its answer, the pages it cited, and
// `evidence`: the text the search tools actually returned, which is what the
// planner's number check trusts (the agent's own sentence is not trusted).
export async function lookUp(question: string, today: string, onQuery?: (q: string) => void): Promise<WebAnswer | null> {
  const t0 = Date.now();
  try {
    const id = await webAgent();
    const session = (await (await call("/v1/conversations", { method: "POST", body: JSON.stringify({ agentId: id }) })).json()) as { id: string };
    const res = await call(
      "/v1/responses",
      {
        method: "POST",
        body: JSON.stringify({
          id: session.id,
          agentId: id,
          message: { id: crypto.randomUUID(), role: "user", parts: [{ type: "text", text: `Today is ${today}. ${question}` }] },
        }),
      },
      40000,
    );
    if (!res.body) return null;

    let answer = "";
    const queries: string[] = [];
    const sources = new Map<string, WebSource>();
    const evidence: string[] = [];
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    let finished = false;
    while (!finished) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        let e: Record<string, unknown>;
        try {
          e = JSON.parse(line.slice(5).trim());
        } catch {
          continue;
        }
        if (e.type === "text-delta" && typeof e.delta === "string") answer += e.delta;
        if (e.type === "tool-input-available") {
          const q = (e.input as { query?: unknown })?.query;
          if (typeof q === "string") {
            queries.push(q);
            onQuery?.(q);
          }
        }
        if (e.type === "tool-output-available") evidence.push(JSON.stringify(e.output).slice(0, 20000));
        if (e.type === "data-citations") {
          const list = ((e.data as { citations?: unknown[] })?.citations ?? []) as Record<string, unknown>[];
          for (const c of list) {
            const url = typeof c.url === "string" ? c.url : null;
            if (!url || !/^https?:\/\//.test(url) || sources.has(url)) continue;
            sources.set(url, {
              url,
              title: String(c.title ?? url).slice(0, 140),
              snippet: String(c.snippet ?? "").replace(/\s+/g, " ").slice(0, 400),
              date: typeof c.publishedDate === "string" ? c.publishedDate.slice(0, 10) : null,
            });
            evidence.push(String(c.snippet ?? ""));
          }
        }
        if (e.type === "finish" || e.type === "error") finished = true;
      }
    }
    reader.cancel().catch(() => {});
    answer = answer.replace(/\s*\[(?:cite:|\^)?[a-z0-9]{6,}\](?:\s*,\s*(?=\[))?/gi, "").replace(/\s+/g, " ").trim();
    if (!answer) return null;
    return { answer: answer.slice(0, 1200), sources: [...sources.values()].slice(0, 5), queries, evidence: evidence.join("\n"), ms: Date.now() - t0 };
  } catch (err) {
    console.error("web lookup failed:", safeErrorMessage(err));
    return null;
  }
}
