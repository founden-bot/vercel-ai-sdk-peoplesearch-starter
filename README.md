# Vercel AI SDK + Next.js PeopleSearch.im Starter

Full-stack Next.js App Router + Vercel AI SDK (`ai` v4+) starter template for building a streaming B2B People Search & Verified Email AI Assistant wired directly to `PEOPLESEARCH_API_KEY`.

## Architecture

- `lib/peoplesearch-tools.mjs`: Typed tool handlers (`searchPeople`, `deliverPeople`, `findWorkEmail`, `verifyEmail`, `reverseEmailLookup`, `checkCredits`) with built-in max-count budget guards and clean error handling for `402 insufficient_credits`.
- `app/api/chat/route.ts`: Streaming Next.js Route Handler using `streamText` + PeopleSearch.im tool bindings.
- `app/page.tsx`: Minimal streaming chat UI that shows prospect cards and credit usage.
- `test/tools.test.mjs`: Automated contract tests (`npm test`).

## Quick Start

```bash
npm install
cp .env.example .env.local
# Add PEOPLESEARCH_API_KEY from https://peoplesearch.im/developers
npm test
npm run dev
```

## API Keys and Prepaid Stripe Credit Packs

1. Create a free account and generate an API key (`sk_sift_...`) at [peoplesearch.im/developers](https://peoplesearch.im/developers) (10 free credits included; preview search works keyless).
2. Top up anytime with one-time prepaid Stripe credit packs at [peoplesearch.im/pricing](https://peoplesearch.im/pricing) (credits never expire, zero seat fees, no required subscription):

| Pack | Price (One-Time) | Credits | Cost / Credit | Typical Output |
| :--- | :--- | :--- | :--- | :--- |
| Trial | $5 | 100 | $0.050 | ~50 full profiles with verified work emails |
| Starter | $19 | 500 | $0.038 | ~250 full profiles with verified work emails |
| Scale | $50 | 1,800 | $0.028 | ~900 full profiles with verified work emails |
| Agency | $150 | 5,600 | $0.027 | ~2,800 full profiles with verified work emails |

Optional monthly rollover plans ($19/mo for 600 credits, $49/mo for 1,800 credits, $149/mo for 6,000 credits) and pay-per-call HTTP 402 agent endpoints (x402 USDC on Base and Stripe MPP on Tempo USDC.e) are also available. Credits spent on work email lookups are automatically refunded if no verified address is found.

