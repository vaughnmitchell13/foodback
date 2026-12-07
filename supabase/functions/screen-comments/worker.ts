import { createHash, timingSafeEqual } from "node:crypto";

type GetEnv = (name: string) => string | undefined;
type Outcome = "publish" | "content" | "contact" | "retry";
type Claim = { comment_id: string; body: string; lease_token: string };

function authorized(expected: string | undefined, supplied: string | null) {
  if (!expected || !supplied) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(expected), digest(supplied));
}

function hasContactInfo(body: string) {
  const normalized = body.normalize("NFKC").replace(/[\u200b-\u200d\ufeff]/g, "");
  const email = /[\w.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/i;
  const phone = /(?:^|[^\d])(?:\+?1[ .-]?)?(?:\([2-9]\d{2}\)[ .-]?|[2-9]\d{2}[ .-]?)[2-9]\d{2}[ .-]?\d{4}(?!\d)|\b[2-9]\d{2}[-.]\d{4}\b/;
  return email.test(normalized) || phone.test(normalized);
}

async function screenBody(body: string, apiKey: string, fetcher: typeof fetch): Promise<Outcome> {
  if (hasContactInfo(body)) return "contact";

  const response = await fetcher("https://api.openai.com/v1/moderations", {
    method: "POST",
    redirect: "error",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "omni-moderation-latest", input: body }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return "retry";
  const payload = await response.json();
  const results = payload?.results;
  if (!Array.isArray(results) || results.length !== 1) return "retry";
  const result = results[0];
  if (typeof result?.flagged !== "boolean") return "retry";
  const categories = result.categories;
  const required = ["harassment", "harassment/threatening", "hate", "hate/threatening",
    "self-harm", "self-harm/instructions", "self-harm/intent", "sexual", "sexual/minors", "violence", "violence/graphic"];
  if (!categories || !required.every(key => typeof categories[key] === "boolean")) return "retry";
  // The Moderations API explicitly permits null for the two illicit categories.
  const nullable = ["illicit", "illicit/violent"];
  if (!nullable.every(key => Object.hasOwn(categories, key))) return "retry";
  const flags = Object.entries(categories);
  // Treat malformed or contradictory responses as a service failure in either direction.
  if (!flags.every(([key, v]) => typeof v === "boolean" || (v === null && nullable.includes(key)))) return "retry";
  if (flags.some(([, value]) => value === true) !== result.flagged) return "retry";
  return result.flagged ? "content" : "publish";
}

export async function screenComments(request: Request, env: GetEnv, fetcher: typeof fetch = fetch): Promise<Response> {
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
  if (!authorized(env("FOODBACK_MODERATION_WORKER_TOKEN"), request.headers.get("x-foodback-worker-token"))) {
    return new Response(null, { status: 401 });
  }

  try {
    const apiKey = env("OPENAI_API_KEY");
    const baseUrl = env("SUPABASE_URL");
    const modernKey = JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}")?.default;
    const legacyKey = env("SUPABASE_SERVICE_ROLE_KEY");
    const dbKey = modernKey || legacyKey;
    if (!apiKey || !baseUrl || typeof dbKey !== "string" || !dbKey) return new Response(null, { status: 503 });

    const headers: Record<string, string> = { apikey: dbKey, "Content-Type": "application/json" };
    if (!modernKey) headers.Authorization = `Bearer ${legacyKey}`;
    async function rpc(name: string, args: Record<string, string>) {
      const response = await fetcher(new URL(`/rest/v1/rpc/${name}`, baseUrl), {
        method: "POST", headers, body: JSON.stringify(args),
        redirect: "error", signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error("Database request failed");
      return response;
    }

    const deadline = Date.now() + 40000;
    for (let i = 0; i < 5 && Date.now() < deadline; i++) {
      const response = await rpc("claim_comment_screening", {});
      const claims = await response.json();
      if (!Array.isArray(claims) || claims.length > 1) throw new Error("Invalid claim result");
      if (!claims.length) break;
      const claim: Claim = claims[0];
      if (typeof claim?.comment_id !== "string" || typeof claim.lease_token !== "string" ||
          typeof claim.body !== "string" || !claim.body.trim()) throw new Error("Invalid claim");

      let outcome: Outcome;
      try {
        outcome = await screenBody(claim.body, apiKey, fetcher);
      } catch {
        outcome = "retry";
      }
      await rpc("finish_comment_screening", {
        p_comment_id: claim.comment_id, p_lease_token: claim.lease_token, p_outcome: outcome,
      });
      if (outcome === "retry") return new Response(null, { status: 503 });
    }
    return new Response(null, { status: 204 });
  } catch {
    // A failed write leaves the claim recoverable when its database lease expires.
    return new Response(null, { status: 503 });
  }
}
