# peoplesearch-ai-sdk

People search and work emails as [AI SDK](https://ai-sdk.dev) tools. Your agent finds people from a plain description, opens the ones you want, and finds and checks their work emails.

Works with AI SDK 5, 6 and 7. The tools come with their input schemas, so there is nothing to describe yourself.

```bash
npm install ai peoplesearch-ai-sdk
```

Set `PEOPLESEARCH_API_KEY` on your server. A key is free and comes with 10 credits: https://peoplesearch.im/developers#api-keys

```ts
import { generateText, isStepCount } from "ai";
import { peopleSearchTools } from "peoplesearch-ai-sdk";

const { text } = await generateText({
  model: "anthropic/claude-sonnet-5.6",
  prompt: "Find three heads of talent at fintech companies in London and say who fits a 50-person startup best.",
  tools: peopleSearchTools(),
  stopWhen: isStepCount(5), // stepCountIs on AI SDK 5
});
```

## The tools

`peopleSearchTools()`

| Tool | What it does | Credits |
| --- | --- | --- |
| `searchPeople` | Finds professionals in plain words: the total, and a page with masked names (`payPastFree: true` spends 1 credit past the free daily cap) | free |
| `findPeopleAtCompanies` | Finds the same role across up to 25 companies in one call, with optional verified work emails (0 credits for empty companies) | 1 per person, plus 1 per email |
| `findHiringManager` | Finds the likely hiring manager from a job posting URL or role + company, returning a preview code for `openPerson` | free |
| `openPerson` | Full name, company, LinkedIn profile, and the work email when asked | 1, plus 1 for an email |
| `findWorkEmail` | A work email from a name and employer | 2 |
| `findEmailFromLinkedIn` | A work email from a LinkedIn profile address | 3 |
| `lookupLinkedInProfile` | Current role, company and background from a profile address | 2 |
| `whoOwnsEmail` | The person behind a work email | 13 |
| `verifyEmail` | Whether an address can receive mail | 1 |

`companyTools()`

| Tool | What it does | Credits |
| --- | --- | --- |
| `searchCompanies` | Finds companies in plain words | free |
| `companyIntel` | What a company's website and public records show | 1 |
| `websiteContacts` | The emails, phones and social pages it publishes | 1 |
| `techStack` | What its website runs on | 1 |
| `companyJobs` | The jobs it has open | 1 |

A lookup that finds nothing is not charged. Take only what you need: `const { searchPeople, openPerson } = peopleSearchTools()`.

## Ask before spending

On AI SDK 7, hold every call that spends credits until your user says yes:

```ts
import { askBeforeSpending, peopleSearchTools } from "peoplesearch-ai-sdk";

const tools = peopleSearchTools();
streamText({ model, messages, tools, toolApproval: askBeforeSpending(tools) });
```

On AI SDK 6, pass `peopleSearchTools({ approvePaid: true })`.

## When something is refused

No key, no credits, a limit or a lookup that is down comes back as `{ ok: false, error, message }`. The model can explain it and go on, and your run does not end.

## In a product you sell

You may sell a product built on this once you accept the [partner terms](https://peoplesearch.im/legal/partner-terms) online. People who opt out disappear from every search. If you store people, `syncRemovals` from the [`peoplesearch`](https://www.npmjs.com/package/peoplesearch) package names the ones to delete, free.

- Guide: https://peoplesearch.im/developers/cookbooks/vercel-ai-sdk
- A people search with its own screen, for your users: https://peoplesearch.im/developers/embed
- Prices: https://peoplesearch.im/pricing

## Moving from 1.x

`createPeopleSearchTools()` returned descriptions and functions to wrap in `tool()` yourself, and its work email lookup never found anybody. Replace it with `peopleSearchTools()` and `companyTools()`, and pass them as `tools` directly. `deliverPeople` is now `searchPeople` followed by `openPerson`.

## License

MIT
