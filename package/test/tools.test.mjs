// The tools as an AI SDK run uses them: a model that searches, opens a person by the code it was given, and gets answers it
// can explain when a call is refused. The model and the API are stand-ins; the AI SDK is the real one installed.
import assert from "node:assert/strict";
import test from "node:test";
import * as ai from "ai";
import * as mock from "ai/test";
import { PAID_TOOLS, askBeforeSpending, companyTools, peopleSearchTools } from "../index.mjs";

const KEY = "abcdefghijklmnopqrstuv"; // 22 characters, as the API's short codes
const usage = mock.MockLanguageModelV4 || mock.MockLanguageModelV3
  ? { inputTokens: { total: 1 }, outputTokens: { total: 1 } }
  : { inputTokens: 1, outputTokens: 1, totalTokens: 2 };
const reason = (r) => (mock.MockLanguageModelV4 || mock.MockLanguageModelV3 ? { unified: r, raw: r } : r);
const Model = mock.MockLanguageModelV4 ?? mock.MockLanguageModelV3 ?? mock.MockLanguageModelV2;
const steps = ai.isStepCount ?? ai.stepCountIs;

function script(...turns) {
  const prompts = [];
  let offered = null;
  const model = new Model({
    doGenerate: async (options) => {
      prompts.push(options.prompt);
      offered = options.tools;
      const turn = turns.shift();
      return typeof turn === "string"
        ? { content: [{ type: "text", text: turn }], finishReason: reason("stop"), usage, warnings: [] }
        : { content: [{ type: "tool-call", toolCallId: `c${prompts.length}`, toolName: turn[0], input: JSON.stringify(turn[1]) }], finishReason: reason("tool-calls"), usage, warnings: [] };
    },
  });
  return { model, prompts, offered: () => offered };
}

function api(answers) {
  const calls = [];
  return {
    calls,
    fetch: async (url, init) => {
      const path = new URL(url).pathname;
      calls.push({ path, body: init.body ? JSON.parse(init.body) : null, headers: init.headers });
      const [status, body] = answers[path] ?? [404, { ok: false, error: "not_found" }];
      return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    },
  };
}

const search = [200, { ok: true, total: 412, results: [{ key: KEY, token: "s".repeat(4000), maskedName: "Ada W.", title: "Head of Talent", industry: "Robotics", companySize: 420, location: "Rotterdam" }], relaxed: ["location"] }];
const reveal = [200, { ok: true, id: "p1", profile: { name: "Ada Winterbourne", title: "Head of Talent", company: "Northfield", email: "ada@northfield.example", emailStatus: "found" } }];

test("a run searches, then opens the person by the short code", async () => {
  const { calls, fetch } = api({ "/api/v1/search": search, "/api/v1/reveal": reveal });
  const { model, prompts, offered } = script(["searchPeople", { query: "heads of talent in Rotterdam" }], ["openPerson", { person: KEY, withEmail: true }], "Ada Winterbourne fits.");
  const res = await ai.generateText({ model, prompt: "Find one", tools: peopleSearchTools({ apiKey: "sk_sift_k", fetch }), stopWhen: steps(5) });
  assert.equal(res.text, "Ada Winterbourne fits.");
  const spoken = JSON.stringify(prompts.at(-1));
  assert.ok(spoken.includes(KEY) && spoken.includes("Ada Winterbourne") && spoken.includes("412") && spoken.includes("widened"));
  assert.ok(!spoken.includes("ssssssssss"), "the model never carries a long token");
  assert.deepEqual(calls[0].body, { entity: "people", query: "heads of talent in Rotterdam", limit: 10, shortTokens: true });
  assert.equal(calls[0].headers.Authorization, "Bearer sk_sift_k");
  assert.match(calls[0].headers["User-Agent"], /^peoplesearch-ai-sdk\//);
  assert.deepEqual(calls[1].body, { token: "s".repeat(4000), withEmail: true });
  const schema = offered().find((t) => t.name === "searchPeople").inputSchema;
  assert.deepEqual([schema.required, Object.keys(schema.properties)], [["query"], ["query", "limit", "payPastFree"]], "the model is told what to send");
});

test("a code from an earlier request goes to the API as it is", async () => {
  const { calls, fetch } = api({ "/api/v1/reveal": reveal });
  await peopleSearchTools({ apiKey: "k", fetch }).openPerson.execute({ person: KEY }, {});
  assert.deepEqual(calls[0].body, { token: KEY, withEmail: false }, "and no email is bought unasked");
});

test("a work email goes out under the name the API reads, and a miss is no error", async () => {
  const { calls, fetch } = api({ "/api/v1/tools": [200, { ok: true, result: { ok: true, found: false, message: "No email found (credits refunded)." } }] });
  const out = await peopleSearchTools({ apiKey: "k", fetch }).findWorkEmail.execute({ firstName: "Ada", lastName: "W", company: "acme.com" }, {});
  assert.deepEqual(calls[0].body, { tool: "work-email-finder", input: { firstname: "Ada", lastname: "W", domainOrCompany: "acme.com" } });
  assert.deepEqual(out, { ok: true, found: false, message: "No email found (credits refunded)." });
});

test("an address not confirmed as theirs is never handed over", async () => {
  const { fetch } = api({ "/api/v1/reveal": [200, { ok: true, id: "p1", profile: { name: "Ada", email: "info@acme.com", emailStatus: "unconfirmed" } }] });
  const out = await peopleSearchTools({ apiKey: "k", fetch }).openPerson.execute({ person: KEY, withEmail: true }, {});
  assert.equal(out.person.email, null);
});

test("a refusal is an answer the model can explain", async () => {
  for (const [status, error, says] of [[401, "unauthenticated", /API key/], [402, "insufficient", /no credits left/], [429, "spend_limit", /limit has been reached/], [503, "tool_unavailable", /again shortly/]]) {
    const { fetch } = api({ "/api/v1/tools": [status, { ok: false, error, message: status === 429 ? "The people data limit has been reached." : "Try again shortly." }] });
    const out = await peopleSearchTools({ apiKey: "k", fetch }).verifyEmail.execute({ email: "a@b.co" }, {});
    assert.equal(out.ok, false);
    assert.equal(out.error, error);
    assert.match(out.message, says);
  }
});

test("only what spends credits waits for a yes, and only when asked to", async () => {
  const paid = Object.entries({ ...peopleSearchTools({ approvePaid: true }), ...companyTools({ approvePaid: true }) }).filter(([, t]) => t.needsApproval).map(([n]) => n);
  assert.deepEqual(paid.sort(), ["companyIntel", "companyJobs", "findEmailFromLinkedIn", "findPeopleAtCompanies", "findWorkEmail", "lookupLinkedInProfile", "openPerson", "techStack", "verifyEmail", "websiteContacts", "whoOwnsEmail"]);
  assert.ok(Object.values(peopleSearchTools()).every((t) => !("needsApproval" in t)));
  assert.deepEqual([...PAID_TOOLS].sort(), paid, "the list says the same");
  assert.deepEqual(askBeforeSpending({ searchPeople: 1, openPerson: 1, findPeopleAtCompanies: 1 }), { openPerson: "user-approval", findPeopleAtCompanies: "user-approval" });
});

test("findPeopleAtCompanies batches up to 25 companies and findHiringManager previews free", async () => {
  const { calls, fetch } = api({
    "/api/v1/companies/people": [200, { ok: true, results: [{ company: "stripe.com", state: "found", people: [{ id: "p9", profile: { name: "Sam Lee", title: "VP Sales", company: "Stripe", email: "sam@stripe.com", emailStatus: "found" } }] }] }],
    "/api/v1/hiring-manager": [200, { ok: true, found: true, person: { key: KEY, token: "t".repeat(120), maskedName: "Sam L.", title: "VP Engineering", company: "Linear", location: "San Francisco" } }],
  });
  const tools = peopleSearchTools({ apiKey: "k", fetch });
  const batch = await tools.findPeopleAtCompanies.execute({ companies: ["stripe.com"], who: "VP Sales", perCompany: 2, withEmail: true }, {});
  assert.equal(batch.ok, true);
  assert.equal(batch.results[0].people[0].email, "sam@stripe.com");
  assert.deepEqual(calls[0].body, { companies: ["stripe.com"], who: "VP Sales", perCompany: 2, withEmail: true });

  const hm = await tools.findHiringManager.execute({ job: "Staff Engineer", company: "Linear", site: "linear.app" }, {});
  assert.equal(hm.ok, true);
  assert.equal(hm.found, true);
  assert.equal(hm.person.person, KEY);
  assert.deepEqual(calls[1].body, { job: "Staff Engineer", company: "Linear", site: "linear.app" });
});

test("with approval on, a paid call is held until the user answers", { skip: !(mock.MockLanguageModelV4 || mock.MockLanguageModelV3) }, async () => {
  const { calls, fetch } = api({ "/api/v1/reveal": reveal });
  const { model } = script(["openPerson", { person: KEY }], "done");
  const res = await ai.generateText({ model, prompt: "Open", tools: peopleSearchTools({ apiKey: "k", fetch, approvePaid: true }), stopWhen: steps(3) });
  assert.equal(calls.length, 0, "nothing spent");
  assert.ok(res.content.some((c) => c.type === "tool-approval-request"));
});

test("AI SDK 7: toolApproval holds a paid call and lets a search through", { skip: !mock.MockLanguageModelV4 }, async () => {
  const { calls, fetch } = api({ "/api/v1/search": search, "/api/v1/reveal": reveal });
  const { model } = script(["searchPeople", { query: "talent" }], ["openPerson", { person: KEY }], "done");
  const tools = peopleSearchTools({ apiKey: "k", fetch });
  const res = await ai.generateText({ model, prompt: "Open", tools, toolApproval: askBeforeSpending(tools), stopWhen: steps(4) });
  assert.deepEqual(calls.map((c) => c.path), ["/api/v1/search"], "searched, and nothing spent");
  assert.ok(res.content.some((c) => c.type === "tool-approval-request"));
});

test("companies come back as whole records", async () => {
  const { calls, fetch } = api({ "/api/v1/search": [200, { ok: true, total: 2, companies: [{ key: "c", name: "Acme", website: "acme.com", industry: "Software", size: 80, location: "Berlin", linkedinUrl: null, description: "x".repeat(900) }] }], "/api/v1/tools/tech-stack": [200, { ok: true, result: { found: true } }] });
  const tools = companyTools({ apiKey: "k", fetch });
  assert.deepEqual((await tools.searchCompanies.execute({ query: "software in Berlin" }, {})).companies, [{ name: "Acme", website: "acme.com", industry: "Software", size: 80, location: "Berlin", linkedinUrl: null }]);
  assert.equal(calls[0].body.entity, "company");
  assert.equal((await tools.techStack.execute({ domain: "acme.com" }, {})).ok, true);
});
