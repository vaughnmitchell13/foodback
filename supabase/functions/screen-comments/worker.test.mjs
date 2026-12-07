import assert from "node:assert/strict";
import test from "node:test";
import { screenComments } from "./worker.ts";

const secrets = {
  SUPABASE_URL: "https://database.example", SUPABASE_SECRET_KEYS: '{"default":"sb_secret_test"}',
  OPENAI_API_KEY: "moderation-only-test-key", FOODBACK_MODERATION_WORKER_TOKEN: "test-scheduler-token",
};
const categories = {
  harassment: false, "harassment/threatening": false, hate: false, "hate/threatening": false,
  illicit: false, "illicit/violent": false, "self-harm": false, "self-harm/instructions": false,
  "self-harm/intent": false, sexual: false, "sexual/minors": false, violence: false, "violence/graphic": false,
};
const accepted = {
  id: "modr-test", model: "omni-moderation-latest",
  results: [{
    flagged: false, categories,
    category_scores: Object.fromEntries(Object.keys(categories).map(key => [key, 0.001])),
    category_applied_input_types: Object.fromEntries(Object.keys(categories).map(key => [key, ["text"]])),
  }],
};
const rejected = { results: [{ flagged: true, categories: { ...categories, harassment: true } }] };

function request() {
  return new Request("https://worker.example", {
    method: "POST", headers: { "x-foodback-worker-token": secrets.FOODBACK_MODERATION_WORKER_TOKEN },
  });
}

function fixture(bodies, moderate = () => Response.json(accepted)) {
  const calls = [], outcomes = [];
  let claimed = 0;
  async function fetcher(url, init) {
    const path = String(url);
    const payload = JSON.parse(init.body);
    calls.push({ path, payload, headers: init.headers });
    if (path === "https://database.example/rest/v1/rpc/claim_comment_screening") {
      const body = bodies[claimed++];
      return Response.json(body === undefined ? [] : [{
        comment_id: String(claimed), body, lease_token: `lease-${claimed}`,
      }]);
    }
    if (path === "https://database.example/rest/v1/rpc/finish_comment_screening") {
      outcomes.push(payload);
      return new Response(null, { status: 204 });
    }
    assert.equal(path, "https://api.openai.com/v1/moderations");
    return moderate();
  }
  return { fetcher, calls, outcomes };
}
const env = name => secrets[name];

test("only the dedicated scheduler token and POST can trigger network work", async () => {
  const unauthorized = new Request("https://worker.example", {
    method: "POST", headers: { "x-foodback-worker-token": "wrong", Authorization: "Bearer user-token" },
  });
  const { fetcher, calls } = fixture([]);
  assert.equal((await screenComments(unauthorized, env, fetcher)).status, 401);
  assert.equal((await screenComments(new Request("https://worker.example"), env, fetcher)).status, 405);
  assert.equal((await screenComments(request(), () => undefined, fetcher)).status, 401);
  assert.equal((await screenComments(request(), k => k === "OPENAI_API_KEY" ? undefined : env(k), fetcher)).status, 503);
  assert.equal(calls.length, 0);
});

test("unflagged food criticism is published; only body and free model go to moderation", async () => {
  const body = "The pita chips were dry when I got them at 10 pm.";
  const { fetcher, calls, outcomes } = fixture([body]);
  const response = await screenComments(request(), env, fetcher);
  assert.equal(response.status, 204);
  assert.equal(await response.text(), "");
  const external = calls.filter(c => c.path.startsWith("https://api.openai.com/"));
  assert.equal(external.length, 1);
  assert.deepEqual(external[0].payload, { model: "omni-moderation-latest", input: body });
  assert.deepEqual(external[0].headers, {
    Authorization: `Bearer ${secrets.OPENAI_API_KEY}`, "Content-Type": "application/json",
  });
  assert.equal(calls[0].headers.apikey, "sb_secret_test");
  assert.equal(calls[0].headers.Authorization, undefined);
  assert.deepEqual(outcomes, [{ p_comment_id: "1", p_lease_token: "lease-1", p_outcome: "publish" }]);
});

test("obvious emails and phone numbers stop locally; model-flagged content stays private", async () => {
  const { fetcher, calls, outcomes } = fixture([
    "Email me: someone＠example.com", "Call (757) 555-0100", "simulated flagged comment",
  ], () => Response.json(rejected));
  assert.equal((await screenComments(request(), env, fetcher)).status, 204);
  assert.deepEqual(outcomes.map(x => x.p_outcome), ["contact", "contact", "content"]);
  assert.deepEqual(calls.filter(c => c.path.startsWith("https://api.openai.com/")).map(c => c.payload.input),
    ["simulated flagged comment"]);
});

test("allows the two nullable illicit categories on a well-formed clear result", async () => {
  const { fetcher, outcomes } = fixture(["The soup stayed warm."], () => Response.json({
    ...accepted, results: [{
      ...accepted.results[0], categories: { ...categories, illicit: null, "illicit/violent": null },
    }],
  }));
  assert.equal((await screenComments(request(), env, fetcher)).status, 204);
  assert.equal(outcomes[0].p_outcome, "publish");
});

test("network, quota, and malformed moderation results defer the row and stop the batch", async () => {
  for (const moderate of [
    () => { throw new Error("offline"); },
    () => new Response(null, { status: 429 }),
    () => new Response("unreadable"),
    () => Response.json({ results: [] }),
    () => Response.json({ results: [{ flagged: "false" }] }),
    () => Response.json({ results: [{ flagged: false, categories: {} }] }),
    () => Response.json({ results: [{ flagged: false, categories: { ...categories, hate: true } }] }),
    () => Response.json({ results: [{ flagged: true, categories }] }),
    () => Response.json({ results: [{ flagged: false, categories: { ...categories, hate: null } }] }),
  ]) {
    const { fetcher, outcomes } = fixture(["one", "two"], moderate);
    assert.equal((await screenComments(request(), env, fetcher)).status, 503);
    assert.deepEqual(outcomes.map(x => x.p_outcome), ["retry"]);
  }
});

test("each invocation claims a bounded batch and supports legacy service-role JWTs", async () => {
  const legacyEnv = name => name === "SUPABASE_SECRET_KEYS" ? undefined :
    name === "SUPABASE_SERVICE_ROLE_KEY" ? "legacy-test-token" : env(name);
  const { fetcher, calls, outcomes } = fixture(Array(7).fill("Crispy crust."));
  assert.equal((await screenComments(request(), legacyEnv, fetcher)).status, 204);
  assert.equal(outcomes.length, 5);
  assert.equal(calls[0].headers.Authorization, "Bearer legacy-test-token");
  assert.equal(calls[0].headers.apikey, "legacy-test-token");
});
