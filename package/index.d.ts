import type { Tool } from "ai";

export interface PeopleSearchToolsOptions {
  /** Your PeopleSearch.im API key. Default: the PEOPLESEARCH_API_KEY environment variable. */
  apiKey?: string;
  /** AI SDK 6: ask the user before a call that spends credits. On AI SDK 7 use `toolApproval: askBeforeSpending(tools)`. */
  approvePaid?: boolean | ((input: unknown, ...rest: unknown[]) => boolean | PromiseLike<boolean>);
  baseUrl?: string;
  timeoutMs?: number;
  fetch?: typeof globalThis.fetch;
}

/** What a call answers when it could not be done: no key, no credits, a limit, a lookup that is down. */
export interface Refused {
  ok: false;
  error: string;
  message: string;
}

export interface FoundPerson {
  id: string | null;
  name: string | null;
  title: string | null;
  company: string | null;
  companyWebsite: string | null;
  companyIndustry: string | null;
  companySize: number | null;
  location: string | null;
  linkedinUrl: string | null;
  about: string | null;
  /** Only an address confirmed as theirs. */
  email: string | null;
  emailStatus: string | null;
}

export interface PeoplePage {
  ok: true;
  total: number;
  /** `person` is the code openPerson takes. Names are masked until a person is opened. */
  people: { person: string; name: string | null; title: string | null; industry: string | null; companySize: number | null; location: string | null }[];
  /** Filters nobody matched, left out so the search still finds people. */
  widened?: string[];
  broadenedRole?: unknown;
  message?: string;
}

export interface NotFound {
  ok: true;
  found: false;
  message: string;
}

export interface CompaniesPage {
  ok: true;
  total: number;
  companies: { name: string | null; website: string | null; industry: string | null; size: number | null; location: string | null; linkedinUrl: string | null }[];
}

type Found<T> = ({ ok: true; found: true } & T) | NotFound | Refused;

export interface CompanyPeopleBatch {
  ok: true;
  results: { company: string | null; state: string | null; note?: string; people: FoundPerson[] }[];
  left?: string[];
  stopped?: string;
  message?: string;
}

export interface HiringManagerPreview {
  person?: string;
  name: string | null;
  title: string | null;
  company: string | null;
  location: string | null;
}

export interface PeopleSearchTools {
  [name: string]: Tool<any, any>;
  searchPeople: Tool<{ query: string; limit?: number; payPastFree?: boolean }, PeoplePage | Refused>;
  findPeopleAtCompanies: Tool<{ companies: string[]; who?: string; perCompany?: number; withEmail?: boolean }, CompanyPeopleBatch | Refused>;
  findHiringManager: Tool<{ job?: string; company?: string; site?: string; place?: string; post?: string }, Found<{ person: HiringManagerPreview; message?: string }>>;
  openPerson: Tool<{ person: string; withEmail?: boolean }, { ok: true; person: FoundPerson } | Refused>;
  findWorkEmail: Tool<{ firstName: string; lastName: string; company: string }, Found<{ email: string | null; certainty: string | null }>>;
  findEmailFromLinkedIn: Tool<{ url: string }, Found<{ email: string | null; certainty: string | null; person: FoundPerson }>>;
  lookupLinkedInProfile: Tool<{ url: string }, Found<{ person: FoundPerson }>>;
  whoOwnsEmail: Tool<{ email: string }, Found<{ person: FoundPerson }>>;
  verifyEmail: Tool<{ email: string }, { ok: true; verdict: string; message?: string } | Refused>;
}

export interface CompanyTools {
  [name: string]: Tool<any, any>;
  searchCompanies: Tool<{ query: string; limit?: number }, CompaniesPage | Refused>;
  companyIntel: Tool<{ domain: string }, Record<string, unknown>>;
  websiteContacts: Tool<{ domain: string }, Record<string, unknown>>;
  techStack: Tool<{ domain: string }, Record<string, unknown>>;
  companyJobs: Tool<{ domain: string }, Record<string, unknown>>;
}

/** People: search, open one, work emails. */
export declare function peopleSearchTools(options?: PeopleSearchToolsOptions): PeopleSearchTools;
/** Companies: search them, and what a company's own website and records show. */
export declare function companyTools(options?: PeopleSearchToolsOptions): CompanyTools;
/** The tools that spend credits when they find something. */
export declare const PAID_TOOLS: readonly string[];
/** AI SDK 7: `toolApproval: askBeforeSpending(tools)` holds every call that spends credits until your user says yes. */
export declare function askBeforeSpending<T extends Record<string, unknown>>(tools: T): { [K in keyof T]?: "user-approval" };
