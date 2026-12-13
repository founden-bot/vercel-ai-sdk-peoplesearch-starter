export const BASE_URL = "https://peoplesearch.im";

export function createPeopleSearchExecutors({ apiKey = process.env.PEOPLESEARCH_API_KEY, fetchImpl = fetch } = {}) {
  async function callApi(method, path, body) {
    const headers = { Accept: "application/json", "User-Agent": "vercel-ai-sdk-peoplesearch-starter/1.0" };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetchImpl(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 402) {
      return {
        ok: false,
        error: "insufficient_credits",
        message: "Out of PeopleSearch.im credits. Top up a prepaid credit pack at https://peoplesearch.im/pricing",
      };
    }
    if (!res.ok) {
      return { ok: false, error: data.error || `http_${res.status}`, message: data.message || "Request failed" };
    }
    return data;
  }

  return {
    searchPeople: ({ query, limit = 5 }) => callApi("POST", "/api/v1/search", { entity: "people", query, limit: Math.min(limit, 25) }),
    deliverPeople: ({ query, count = 5, withEmail = true }) => callApi("POST", "/api/v1/deliver", { query, count: Math.min(count, 25), withEmail }),
    findWorkEmail: ({ firstname, lastname, companyOrDomain }) =>
      callApi("POST", "/api/v1/tools", { tool: "work-email-finder", input: { firstname, lastname, companyOrDomain } }),
    verifyEmail: ({ email }) => callApi("POST", "/api/v1/tools", { tool: "email-verifier", input: { email } }),
    reverseEmailLookup: ({ email }) => callApi("POST", "/api/v1/tools", { tool: "reverse-email-lookup", input: { email } }),
    checkCredits: () => callApi("GET", "/api/v1/credits"),
  };
}
