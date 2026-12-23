"use client";

import { useState } from "react";
import { useChat } from "@ai-sdk/react";
import { isToolUIPart, getToolName, lastAssistantMessageIsCompleteWithApprovalResponses } from "ai";

/** What the user is asked before a call that spends credits. */
const ASKS: Record<string, string> = {
  openPerson: "Open this person's profile?",
  findWorkEmail: "Look up this work email?",
  findEmailFromLinkedIn: "Look up this person's work email?",
};

export default function Page() {
  const [input, setInput] = useState("");
  // After a yes or a no, the run goes on by itself.
  const { messages, sendMessage, addToolApprovalResponse, status } = useChat({ sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses });
  const busy = status === "submitted" || status === "streaming";

  return (
    <main style={{ maxWidth: 720, margin: "0 auto", padding: "32px 16px" }}>
      <h1 style={{ fontSize: 22 }}>Find people</h1>
      {messages.map((message) => (
        <div key={message.id} style={{ margin: "16px 0", lineHeight: 1.5 }}>
          <strong>{message.role === "user" ? "You" : "Assistant"}</strong>
          {message.parts.map((part, i) => {
            if (part.type === "text") return <p key={i} style={{ margin: "4px 0", whiteSpace: "pre-wrap" }}>{part.text}</p>;
            if (isToolUIPart(part) && part.state === "approval-requested") {
              const answer = (approved: boolean) => addToolApprovalResponse({ id: part.approval.id, approved });
              return (
                <p key={i} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  {ASKS[getToolName(part)] ?? "This spends credits. Go ahead?"}
                  <button onClick={() => answer(true)}>Yes</button>
                  <button onClick={() => answer(false)}>No</button>
                </p>
              );
            }
            return null;
          })}
        </div>
      ))}
      <form
        style={{ display: "flex", gap: 8 }}
        onSubmit={(event) => {
          event.preventDefault();
          if (!input.trim() || busy) return;
          void sendMessage({ text: input });
          setInput("");
        }}
      >
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Heads of talent at fintech companies in London" aria-label="Who are you looking for?" style={{ flex: 1, minWidth: 0, padding: 10, fontSize: 16 }} />
        <button type="submit" disabled={busy}>{busy ? "Working" : "Send"}</button>
      </form>
    </main>
  );
}
