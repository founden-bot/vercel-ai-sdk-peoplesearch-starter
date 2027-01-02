# peoplesearch-ai-sdk

People search, 25-domain batch enrichment, hiring-manager lookup, and live-verified work emails as [Vercel AI SDK](https://ai-sdk.dev) tools for **Claude (`@ai-sdk/anthropic`), Gemini (`@ai-sdk/google`), Perplexity (`@ai-sdk/perplexity`), and OpenAI**.

Works with AI SDK 5, 6, and 7. Every tool ships with typed JSON schemas and safe error handling (refusals and 402 refill links return cleanly so the model never crashes mid-run).

```bash
npm install ai peoplesearch-ai-sdk
```

Set `PEOPLESEARCH_API_KEY` on your server. A free key includes 10 starter credits (no card required): https://peoplesearch.im/developers#api-keys

## Claude, Gemini & Perplexity Quickstarts

### Claude (`@ai-sdk/anthropic`)

```ts
import { generateText, isStepCount } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { peopleSearchTools } from "peoplesearch-ai-sdk";

const { text } = await generateText({
  model: anthropic("claude-sonnet-4-5"),
  prompt: "Find 3 Heads of Talent at Series B fintech companies in London and include their verified work emails.",
  tools: peopleSearchTools(),
  stopWhen: isStepCount(5),
});
```

### Google Gemini (`@ai-sdk/google`)

```ts
import { generateText, isStepCount } from "ai";
import { google } from "@ai-sdk/google";
import { peopleSearchTools } from "peoplesearch-ai-sdk";

const { text } = await generateText({
  model: google("gemini-2.5-pro"),
  prompt: "Use findPeopleAtCompanies to find 2 VP Sales contacts each at stripe.com, linear.app, and vercel.com.",
  tools: peopleSearchTools(),
  stopWhen: isStepCount(5),
});
```

### Perplexity Sonar Research + PeopleSearch Enrichment

```ts
import { generateText } from "ai";
import { perplexity } from "@ai-sdk/perplexity";
import { anthropic } from "@ai-sdk/anthropic";
import { peopleSearchTools } from "peoplesearch-ai-sdk";

// 1. Discover fresh Q1 target domains with Perplexity Sonar
const research = await generateText({
  model: perplexity("sonar-pro"),
  prompt: "List 5 US developer-tools startups that announced Series A or B funding recently. Return only their domains.",
});

// 2. Enrich decision makers & live-verified work emails in one batch call
const enriched = await generateText({
  model: anthropic("claude-sonnet-4-5"),
  prompt: `For these domains, find 2 Heads of Engineering or CTOs with verified work emails:\n${research.text}`,
  tools: peopleSearchTools(),
});
```

## The Tools

`peopleSearchTools()`

| Tool | What it does | Credits |
| --- | --- | --- |
| `searchPeople` | Finds professionals in plain words (`payPastFree: true` spends 1 credit past free daily cap) | free |
| `findPeopleAtCompanies` | Finds the same role across up to 25 companies in one call, with optional verified work emails (0 credits for empty companies) | 1 per person, plus 1 per email |
| `findHiringManager` | Finds the likely hiring manager from a job posting URL or role + company, returning a preview code for `openPerson` | free |
| `openPerson` | Full name, company, LinkedIn profile, and verified work email when asked | 1, plus 1 for an email |
| `findWorkEmail` | Verified work email from a name and employer | 2 (refunded on miss) |
| `findEmailFromLinkedIn` | Verified work email from a LinkedIn profile URL | 3 (refunded on miss) |
| `lookupLinkedInProfile` | Current role, company, and background from a LinkedIn URL | 2 |
| `whoOwnsEmail` | The person behind a work email | 13 |
| `verifyEmail` | Live mail-server deliverability check | 1 |

`companyTools()`

| Tool | What it does | Credits |
| --- | --- | --- |
| `searchCompanies` | Finds companies in plain words | free |
| `companyIntel` | Company website and public-record profile | 1 |
| `websiteContacts` | Published emails, phones, and social links | 1 |
| `techStack` | Technologies running on the domain | 1 |
| `companyJobs` | Open roles at the company | 1 |

A lookup that finds nothing is not charged (100% automatic 1-credit refund on email misses).

## Q1 2027 Verified Production Accuracy

Published open benchmark dataset: [doi.org/10.5281/zenodo.25889070](https://doi.org/10.5281/zenodo.25889070)

- **85.7%** plain-English search match rate (`89.0%` industry+geo+role, `88.0%` company+role)
- **61.1%** verified work-email hit rate on Recruiting/HR roles, **60.0%** on C-Suite/Founders, **55.0%** on Finance/Ops/Legal (`53.4%` overall)
- **100% automatic 1-credit refund** on every email miss

## Ask Before Spending

On AI SDK 7, hold every call that spends credits until your user approves:

```ts
import { askBeforeSpending, peopleSearchTools } from "peoplesearch-ai-sdk";

const tools = peopleSearchTools();
streamText({ model, messages, tools, toolApproval: askBeforeSpending(tools) });
```

On AI SDK 6, pass `peopleSearchTools({ approvePaid: true })`.

## Pricing & Procurement

- **One-time packs** (valid 12 months): **$5 Trial** (100 cr; 150 cr with +50% new-account bonus in first 7 days), **$19 Starter** (500 cr), **$50 Scale** (1,800 cr)
- **Monthly Rollover** (20% off Month 1, unused credits roll over 12 months): **$19/mo Starter** ($15.20 mo 1, 600 cr/mo), **$49/mo Growth** ($39.20 mo 1, 1,800 cr/mo)
- **AWS Marketplace** (pay-as-you-go on AWS bill, $0.04/cr): https://peoplesearch.im/developers/aws-marketplace
- **Remote MCP** (Claude Desktop, Claude Code, Gemini CLI, Perplexity, Cursor): `https://peoplesearch.im/api/mcp`
- **1-Click Colab Playbooks**: https://github.com/founden-bot/peoplesearch-python/tree/main/examples/notebooks
- **Claude, Perplexity & Gemini Starter Kit**: https://github.com/founden-bot/peoplesearch-claude-gemini-perplexity-kit

## In a Product You Sell

You may embed this inside a commercial product after accepting the [partner terms](https://peoplesearch.im/legal/partner-terms) online. Use `syncRemovals` from [`peoplesearch`](https://www.npmjs.com/package/peoplesearch) (free) to honor opt-outs automatically.

## License

MIT
