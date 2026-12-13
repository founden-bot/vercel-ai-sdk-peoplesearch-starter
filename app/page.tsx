"use client";
import { useChat } from "ai/react";

export default function ProspectingChatPage() {
  const { messages, input, handleInputChange, handleSubmit, isLoading } = useChat();
  return (
    <main style={{ maxWidth: 760, margin: "40px auto", padding: "0 16px", fontFamily: "system-ui, sans-serif" }}>
      <h1>PeopleSearch.im AI Prospecting Assistant</h1>
      <p>Powered by Vercel AI SDK and PeopleSearch.im API keys. Top up prepaid credit packs at https://peoplesearch.im/pricing.</p>
      <div style={{ display: "grid", gap: 12, margin: "24px 0" }}>
        {messages.map((m) => (
          <div key={m.id} style={{ padding: 12, border: "1px solid #e2e8f0", borderRadius: 8 }}>
            <strong>{m.role === "user" ? "You" : "Assistant"}</strong>
            <div style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{m.content}</div>
          </div>
        ))}
      </div>
      <form onSubmit={handleSubmit} style={{ display: "flex", gap: 8 }}>
        <input
          value={input}
          onChange={handleInputChange}
          placeholder="e.g. Find 5 Series B fintech CTOs in London with verified work emails"
          style={{ flex: 1, padding: 10, border: "1px solid #cbd5e1", borderRadius: 6 }}
        />
        <button type="submit" disabled={isLoading} style={{ padding: "10px 18px" }}>
          {isLoading ? "Searching..." : "Send"}
        </button>
      </form>
    </main>
  );
}
