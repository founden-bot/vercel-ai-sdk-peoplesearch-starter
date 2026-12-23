// app/api/chat/route.ts (AI SDK 7)
import { convertToModelMessages, createUIMessageStreamResponse, isStepCount, streamText, toUIMessageStream, type UIMessage } from "ai";
import { askBeforeSpending, companyTools, peopleSearchTools } from "peoplesearch-ai-sdk";

export const maxDuration = 60;

export async function POST(request: Request) {
  // Your own sign-in goes here: whoever reaches this route uses your credits.
  const { messages }: { messages: UIMessage[] } = await request.json();
  const tools = { ...peopleSearchTools(), ...companyTools() };
  const result = streamText({
    model: "anthropic/claude-sonnet-5.6",
    instructions: "Search first, it is free. Open only the people the user picks.",
    messages: await convertToModelMessages(messages, { tools }),
    tools,
    toolApproval: askBeforeSpending(tools), // searching runs, spending waits for the user's yes
    stopWhen: isStepCount(8),
  });
  return createUIMessageStreamResponse({ stream: toUIMessageStream({ stream: result.stream }) });
}