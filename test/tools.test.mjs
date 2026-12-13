import test from "node:test";
import assert from "node:assert/strict";
import { createPeopleSearchExecutors } from "../lib/peoplesearch-tools.mjs";

test("executors enforce count cap and gracefully surface 402 pricing link", async () => {
  const seen = [];
  const mockFetch = async (url, init) => {
    seen.push({ url, body: init.body ? JSON.parse(init.body) : null });
    if (url.endsWith("/deliver")) return { ok: false, status: 402, json: async () => ({ error: "insufficient_credits" }) };
    return { ok: true, status: 200, json: async () => ({ ok: true, total: 99 }) };
  };
  const exec = createPeopleSearchExecutors({ apiKey: "sk_sift_demo", fetchImpl: mockFetch });
  const prev = await exec.searchPeople({ query: "Fintech CFOs", limit: 100 });
  assert.equal(prev.total, 99);
  assert.equal(seen[0].body.limit, 25);

  const low = await exec.deliverPeople({ query: "Fintech CFOs", count: 50, withEmail: true });
  assert.equal(low.ok, false);
  assert.equal(low.error, "insufficient_credits");
  assert.match(low.message, /peoplesearch\.im\/pricing/);
  assert.equal(seen[1].body.count, 25);
});
