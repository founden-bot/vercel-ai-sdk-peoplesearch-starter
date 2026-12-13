import { streamText, tool } from "ai";
import { openai } from "@ai-sdk/openai";
import { z } from "zod";
import { createPeopleSearchExecutors } from "@/lib/peoplesearch-tools.mjs";

export const maxDuration = 60;

export async function POST(req: Request) {
  const { messages } = await req.json();
  const exec = createPeopleSearchExecutors();

  const result = streamText({
    model: openai("gpt-4o-mini"),
    system:
      "You are a B2B prospecting assistant backed by PeopleSearch.im. Run searchPeople (free) before spending credits, then deliverPeople or findWorkEmail for verified work emails.",
    messages,
    maxSteps: 5,
    tools: {
      searchPeople: tool({
        description: "Free plain-English B2B people search returning match count and masked previews.",
        parameters: z.object({ query: z.string(), limit: z.number().int().min(1).max(25).default(5) }),
        execute: exec.searchPeople,
      }),
      deliverPeople: tool({
        description: "Unlock full B2B profiles and live SMTP-verified work emails (1 cr/profile + 1 cr/email found).",
        parameters: z.object({ query: z.string(), count: z.number().int().min(1).max(25).default(5), withEmail: z.boolean().default(true) }),
        execute: exec.deliverPeople,
      }),
      findWorkEmail: tool({
        description: "Find and live-verify a person's work email by name and company/domain.",
        parameters: z.object({ firstname: z.string(), lastname: z.string(), companyOrDomain: z.string() }),
        execute: exec.findWorkEmail,
      }),
      verifyEmail: tool({
        description: "Verify whether an email address is deliverable via live SMTP check.",
        parameters: z.object({ email: z.string().email() }),
        execute: exec.verifyEmail,
      }),
      checkCredits: tool({
        description: "Check remaining PeopleSearch.im API credits.",
        parameters: z.object({}),
        execute: exec.checkCredits,
      }),
    },
  });

  return result.toDataStreamResponse();
}
