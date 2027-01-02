/**
 * PeopleSearch.im as AI SDK tools (AI SDK 5, 6 and 7).
 *
 *   tools: peopleSearchTools()                         people: search, open a profile, find and check work emails
 *   tools: { ...peopleSearchTools(), ...companyTools() }  and companies
 *
 * Searching is free. What spends credits says so in its description, never costs anything when it finds nothing, and can
 * wait for the user's yes: `toolApproval: askBeforeSpending(tools)` (AI SDK 7), or `approvePaid: true` (AI SDK 6). A refusal comes back as an answer the model can explain, never as a throw that
 * ends the run.
 */
import { jsonSchema, tool } from "ai";
import { PeopleSearchClient, PeopleSearchError } from "peoplesearch";

const VERSION = "2.2.0";

const object = (properties, required = Object.keys(properties)) =>
  jsonSchema({ type: "object", properties, required, additionalProperties: false });
const text = (description) => ({ type: "string", description });

const SEARCHED = "What to look for in plain words: role, seniority, place, industry, company size, employer. Example: 'Heads of talent at fintech companies in London'.";
const DOMAIN = "The company's website, e.g. acme.com.";

/** What a refused or failed call says, for the model to pass on. */
function refusal(error) {
  if (!(error instanceof PeopleSearchError)) throw error;
  const code = error.payload?.error || (error.statusCode ? `http_${error.statusCode}` : "unavailable");
  const said = error.payload?.message || error.message;
  const message = error.statusCode === 401 ? "The PeopleSearch.im API key is missing or not valid. Keys: https://peoplesearch.im/developers#api-keys"
    : error.statusCode === 402 ? "The PeopleSearch.im account has no credits left for this. Whoever runs this app can add some at https://peoplesearch.im/pricing"
    : said;
  return { ok: false, error: code, message };
}

const person = (p, id) => ({
  id: id ?? null,
  name: p.name ?? null,
  title: p.title ?? null,
  company: p.company ?? null,
  companyWebsite: p.companyWebsite ?? null,
  companyIndustry: p.companyIndustry ?? null,
  companySize: p.companySize ?? null,
  location: p.location ?? null,
  linkedinUrl: p.linkedinUrl ?? null,
  about: p.about ?? null,
  // An address is given as the person's only when it is confirmed as theirs.
  email: p.emailStatus === "found" ? (p.email ?? null) : null,
  emailStatus: p.emailStatus ?? null,
});

function setup(options) {
  const base = options.fetch ?? globalThis.fetch;
  const client = new PeopleSearchClient({
    apiKey: options.apiKey,
    baseUrl: options.baseUrl,
    timeoutMs: options.timeoutMs ?? 60_000,
    fetch: (url, init) => base(url, { ...init, headers: { ...init?.headers, "User-Agent": `peoplesearch-ai-sdk/${VERSION}` } }),
  });
  /** A tool whose call never throws for an answer of ours. `paid` ones wait for approval when asked to. */
  const make = ({ paid = false, description, inputSchema, run }) =>
    tool({
      description,
      inputSchema,
      ...(paid && options.approvePaid ? { needsApproval: options.approvePaid } : {}),
      execute: async (input) => {
        try {
          return await run(input);
        } catch (error) {
          return refusal(error);
        }
      },
    });
  return { client, make };
}

/** One lookup's answer: the person or the record, or that nothing was found and why. */
function lookup(answer, read) {
  const r = answer.result ?? {};
  if (!r.found) return { ok: true, found: false, message: r.message ?? "Nothing was found, and nothing was charged." };
  return { ok: true, found: true, ...read(r) };
}

/**
 * People: search, open one, work emails.
 * @param options apiKey (default PEOPLESEARCH_API_KEY), approvePaid (true, or a function of the input: ask the user before
 *   credits are spent; AI SDK 6 and later), baseUrl, timeoutMs, fetch.
 */
export function peopleSearchTools(options = {}) {
  const { client, make } = setup(options);
  // The person behind a short code, for as long as this set of tools lives. After that the API opens the code itself.
  const seen = new Map();
  const ref = (r) => {
    seen.set(r.key, r.token);
    return r.key;
  };

  return {
    searchPeople: make({
      description: "Search professionals in plain words. Free. Returns how many people match and a page of them with a masked name, title, industry, company size and place. Open one with openPerson. Pass payPastFree: true to spend 1 credit once the daily free search allowance is used up.",
      inputSchema: object(
        {
          query: text(SEARCHED),
          limit: { type: "integer", minimum: 1, maximum: 25, description: "How many to show. 10 when left out." },
          payPastFree: { type: "boolean", description: "Spend 1 credit to run this search once the daily free search allowance is used up." },
        },
        ["query"],
      ),
      run: async ({ query, limit, payPastFree }) => {
        const body = { entity: "people", query, limit: limit ?? 10, shortTokens: true };
        if (typeof payPastFree === "boolean") body.payPastFree = payPastFree;
        const res = await client._request("POST", "/api/v1/search", { body });
        return {
          ok: true,
          total: res.total ?? 0,
          people: (res.results ?? []).map((r) => ({ person: ref(r), name: r.maskedName ?? null, title: r.title ?? null, industry: r.industry ?? null, companySize: r.companySize ?? null, location: r.location ?? null })),
          // What was asked and nobody matched, so it was left out: the user should hear it.
          ...(res.relaxed?.length ? { widened: res.relaxed } : {}),
          ...(res.broadened ? { broadenedRole: res.broadened } : {}),
          ...(res.message ? { message: res.message } : {}),
        };
      },
    }),

    findPeopleAtCompanies: make({
      paid: true,
      description: "Find the same role across up to 25 companies in one call (domains, LinkedIn company URLs, or names), with optional live-verified work emails. Costs 1 credit per person unlocked plus 1 per verified email found; companies with no match cost 0 credits.",
      inputSchema: object(
        {
          companies: {
            type: "array",
            items: { type: "string" },
            minItems: 1,
            maxItems: 25,
            description: "Up to 25 company websites (e.g. 'stripe.com'), LinkedIn company URLs, or company names.",
          },
          who: text("Role to find at each company, in plain words (e.g. 'VP Sales' or 'Head of Engineering')."),
          perCompany: { type: "integer", minimum: 1, maximum: 10, description: "People to unlock per company (default 2)." },
          withEmail: { type: "boolean", description: "Also find each person's live-verified work email (default true)." },
        },
        ["companies"],
      ),
      run: async ({ companies, who, perCompany, withEmail }) => {
        const res = await client.peopleAtCompanies(companies, {
          who,
          perCompany: perCompany ?? 2,
          withEmail: withEmail !== false,
        });
        return {
          ok: true,
          results: (res.results ?? []).map((r) => ({
            company: r.company ?? null,
            state: r.state ?? null,
            ...(r.note ? { note: r.note } : {}),
            people: (r.people ?? []).map((item) => person(item.profile ?? {}, item.id)),
          })),
          ...(res.left?.length ? { left: res.left } : {}),
          ...(res.stopped ? { stopped: res.stopped } : {}),
          ...(res.message ? { message: res.message } : {}),
        };
      },
    }),

    findHiringManager: make({
      description: "Find the likely hiring manager for a job posting URL or role + company. Free preview returning matched hiring manager details and a person code you can unlock with openPerson.",
      inputSchema: object(
        {
          job: text("Job title or role being hired (e.g. 'Staff Backend Engineer')."),
          company: text("Company name (e.g. 'Linear')."),
          site: text("Company website domain (e.g. 'linear.app')."),
          place: text("Job location (e.g. 'San Francisco' or 'Remote')."),
          post: text("Direct URL to the job posting."),
        },
        [],
      ),
      run: async ({ job, company, site, place, post }) => {
        const res = await client.findHiringManager({ job, company, site, place, post });
        const p = res.person;
        if (!res.found || !p) {
          return { ok: true, found: false, message: res.message ?? "No likely hiring manager found, and nothing was charged." };
        }
        const code = p.key && p.token ? ref({ key: p.key, token: p.token }) : (p.token ?? null);
        return {
          ok: true,
          found: true,
          person: {
            ...(code ? { person: code } : {}),
            name: p.maskedName ?? p.name ?? null,
            title: p.title ?? null,
            company: p.company ?? null,
            location: p.location ?? null,
          },
          ...(res.message ? { message: res.message } : {}),
        };
      },
    }),

    openPerson: make({
      paid: true,
      description: "Open one person from searchPeople: full name, title, company, LinkedIn profile and, when asked, their work email. Costs 1 credit, plus 1 when an email is found. Opening the same person again is free.",
      inputSchema: object({ person: text("The `person` code from a searchPeople result, copied exactly."), withEmail: { type: "boolean", description: "Also find their work email. Leave false when only the profile is needed." } }, ["person"]),
      run: async ({ person: code, withEmail }) => {
        const res = await client.revealProfile(seen.get(code) ?? code, { withEmail: withEmail === true });
        return { ok: true, person: person(res.profile ?? {}, res.id) };
      },
    }),

    findWorkEmail: make({
      paid: true,
      description: "Find the work email of a person you can name, from their first name, last name and employer. Costs 2 credits when it is found, nothing when it is not.",
      inputSchema: object({ firstName: text("First name"), lastName: text("Last name"), company: text("Their employer's website (best) or name, e.g. acme.com.") }),
      run: async ({ firstName, lastName, company }) =>
        lookup(await client.findWorkEmail({ firstname: firstName, lastname: lastName, companyOrDomain: company }), (r) => ({ email: r.profile?.email ?? null, certainty: r.profile?.emailCertainty ?? null })),
    }),

    findEmailFromLinkedIn: make({
      paid: true,
      description: "Find a person's work email from their LinkedIn profile address. Costs 3 credits when it is found, nothing when it is not.",
      inputSchema: object({ url: text("LinkedIn profile address, e.g. https://www.linkedin.com/in/name.") }),
      run: async ({ url }) => lookup(await client.findLinkedInEmail(url), (r) => ({ email: r.profile?.email ?? null, certainty: r.profile?.emailCertainty ?? null, person: person(r.profile ?? {}) })),
    }),

    lookupLinkedInProfile: make({
      paid: true,
      description: "Read a person's current role, company, place and background from their LinkedIn profile address. Costs 2 credits when it is found, nothing when it is not.",
      inputSchema: object({ url: text("LinkedIn profile address, e.g. https://www.linkedin.com/in/name.") }),
      run: async ({ url }) => lookup(await client.lookupLinkedInProfile(url), (r) => ({ person: person(r.profile ?? {}) })),
    }),

    whoOwnsEmail: make({
      paid: true,
      description: "Find the person behind a work email address: name, title, company and LinkedIn profile. Costs 13 credits when found, nothing when not, so ask before using it.",
      inputSchema: object({ email: text("A work email address.") }),
      run: async ({ email }) => lookup(await client.reverseEmailLookup(email), (r) => ({ person: person(r.profile ?? {}) })),
    }),

    verifyEmail: make({
      paid: true,
      description: "Check whether an email address can receive mail, without sending any. Costs 1 credit when there is an answer.",
      inputSchema: object({ email: text("The email address to check.") }),
      run: async ({ email }) => {
        const r = (await client.verifyEmail(email)).result ?? {};
        return { ok: true, verdict: r.verdict ?? "unknown", ...(r.message ? { message: r.message } : {}) };
      },
    }),
  };
}

/** Companies: search them, and what a company's own website and records show. */
export function companyTools(options = {}) {
  const { client, make } = setup(options);
  const byDomain = (description, call) => make({ paid: true, description: `${description} Costs 1 credit.`, inputSchema: object({ domain: text(DOMAIN) }), run: ({ domain }) => call(domain) });

  return {
    searchCompanies: make({
      description: "Search companies in plain words: kind of company, place, size. Free. Returns how many match and a page of them.",
      inputSchema: object({ query: text("Kind of company, place, size. Example: 'Software companies in Berlin with 50 to 200 people'."), limit: { type: "integer", minimum: 1, maximum: 25, description: "How many to show. 10 when left out." } }, ["query"]),
      run: async ({ query, limit }) => {
        const res = await client._request("POST", "/api/v1/search", { body: { entity: "company", query, limit: limit ?? 10 } });
        return {
          ok: true,
          total: res.total ?? 0,
          companies: (res.companies ?? []).map((c) => ({ name: c.name ?? null, website: c.website ?? null, industry: c.industry ?? null, size: c.size ?? null, location: c.location ?? null, linkedinUrl: c.linkedinUrl ?? null })),
        };
      },
    }),
    companyIntel: byDomain("Everything a company's website and public records show: contacts, technology, domain age, mail provider, open jobs.", (d) => client.companyIntel(d)),
    websiteContacts: byDomain("The emails, phone numbers and social pages a company publishes on its own website.", (d) => client.websiteContacts(d)),
    techStack: byDomain("The technology a company's website runs on.", (d) => client.techStack(d)),
    companyJobs: byDomain("The jobs a company has open now, from its own careers pages.", (d) => client.companyJobs(d)),
  };
}

/** The tools that spend credits when they find something. */
export const PAID_TOOLS = Object.freeze([
  "openPerson", "findPeopleAtCompanies", "findWorkEmail", "findEmailFromLinkedIn", "lookupLinkedInProfile", "whoOwnsEmail", "verifyEmail",
  "companyIntel", "websiteContacts", "techStack", "companyJobs",
]);

/** AI SDK 7: `toolApproval: askBeforeSpending(tools)` holds every call that spends credits until your user says yes. */
export function askBeforeSpending(tools) {
  return Object.fromEntries(PAID_TOOLS.filter((name) => name in tools).map((name) => [name, "user-approval"]));
}
