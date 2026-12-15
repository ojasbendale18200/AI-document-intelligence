"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/src/context/AuthContext";
import BannerAlert from "@/src/components/ui/BannerAlert";
import {
  deleteAssistantSession,
  getAssistantSession,
  getAssistantSessions,
  streamAssistantQuery,
} from "@/src/lib/api/assistant";
import { getDocuments, reindexAllDocuments } from "@/src/lib/api/documents";
import type {
  ChatMessageRecord,
  ChatSessionSummary,
} from "@/src/types/assistant";
import type { DocumentRecord } from "@/src/types/document";

const STARTER_PROMPTS = [
  "Show invoices where the invoice amount differs from the purchase order.",
  "Why were any invoices rejected or sent for human review?",
  "Find invoices with overdue payment dates or summarize this month's documents.",
  "What payment terms are mentioned in our uploaded documents?",
];

export default function AssistantPage() {
  const { user, hasPermission } = useAuth();
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [showDocPicker, setShowDocPicker] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingSession, setLoadingSession] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadSessions = useCallback(async () => {
    try {
      const list = await getAssistantSessions();
      setSessions(list);
    } catch {
      // ignore initial sidebar load errors
    }
  }, []);

  useEffect(() => {
    if (hasPermission("ASSISTANT_QUERY")) {
      void loadSessions();
      void getDocuments()
        .then(setDocuments)
        .catch(() => {});
    }
  }, [hasPermission, loadSessions]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  if (!hasPermission("ASSISTANT_QUERY")) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm font-medium text-red-700">
        You do not have permission to use the AI Document Assistant (requires{" "}
        <code>ASSISTANT_QUERY</code>).
      </div>
    );
  }

  async function handleSelectSession(sessionId: string) {
    setBanner(null);
    setLoadingSession(true);
    try {
      const detail = await getAssistantSession(sessionId);
      setActiveSessionId(detail.id);
      setMessages(detail.messages ?? []);
    } catch (err) {
      setBanner({
        type: "error",
        text:
          err instanceof Error ? err.message : "Failed to load conversation.",
      });
    } finally {
      setLoadingSession(false);
    }
  }

  function handleNewChat() {
    setActiveSessionId(null);
    setMessages([]);
    setBanner(null);
  }

  async function handleDeleteSession(sessionId: string) {
    try {
      await deleteAssistantSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (activeSessionId === sessionId) {
        handleNewChat();
      }
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to delete chat.",
      });
    }
  }

  async function handleSyncIndex() {
    setBanner(null);
    setIndexing(true);
    try {
      const res = await reindexAllDocuments(false);
      setBanner({
        type: "success",
        text:
          res.totalCandidates === 0
            ? "All extracted documents are already indexed in pgvector."
            : `Indexed ${res.indexedCount} document(s) (${res.totalChunks} vector chunks) for AI search.`,
      });
    } catch (err) {
      setBanner({
        type: "error",
        text:
          err instanceof Error ? err.message : "Failed to index documents.",
      });
    } finally {
      setIndexing(false);
    }
  }

  async function handleAsk(promptText?: string) {
    const text = (promptText ?? question).trim();
    if (text.length < 2 || sending) return;

    setBanner(null);
    setSending(true);
    if (!promptText) {
      setQuestion("");
    }

    const optimisticUserMsg: ChatMessageRecord = {
      id: `temp-user-${Date.now()}`,
      role: "user",
      content: text,
      createdAt: new Date().toISOString(),
    };
    const streamingMsgId = `temp-ai-${Date.now()}`;
    const placeholderAssistantMsg: ChatMessageRecord = {
      id: streamingMsgId,
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg, placeholderAssistantMsg]);

    try {
      await streamAssistantQuery(
        {
          question: text,
          ...(activeSessionId ? { sessionId: activeSessionId } : {}),
          ...(selectedDocIds.length > 0 ? { documentIds: selectedDocIds } : {}),
        },
        {
          onMeta: (meta) => {
            setActiveSessionId(meta.sessionId);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamingMsgId
                  ? {
                      ...m,
                      retrievalMode: meta.retrievalMode,
                      citations: meta.citations,
                    }
                  : m
              )
            );
          },
          onDelta: (delta) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamingMsgId
                  ? { ...m, content: m.content + delta }
                  : m
              )
            );
          },
          onDone: () => {
            void loadSessions();
          },
        }
      );
    } catch (err) {
      setMessages((prev) =>
        prev.filter((m) => m.id !== streamingMsgId || m.content.trim() !== "")
      );
      setBanner({
        type: "error",
        text:
          err instanceof Error ? err.message : "Failed to get AI response.",
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-4 pb-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            AI Document Assistant
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Ask questions grounded in{" "}
            <span className="font-semibold text-slate-700">
              {user?.organizationName}
            </span>
            &apos;s uploaded PDFs, invoices, and purchase orders.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasPermission("DOCUMENT_PROCESS") && (
            <button
              type="button"
              disabled={indexing}
              onClick={() => void handleSyncIndex()}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors"
            >
              {indexing ? "Indexing PDFs..." : "Sync Vector Index"}
            </button>
          )}
          <button
            type="button"
            onClick={handleNewChat}
            className="rounded-xl bg-[#6d28d9] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#5b21b6] transition-colors"
          >
            + New Chat
          </button>
        </div>
      </div>

      {banner && <BannerAlert type={banner.type} text={banner.text} />}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4 min-h-[600px]">
        {/* Left: Chat History */}
        <aside className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs flex flex-col">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-2 pb-2">
            Recent Conversations
          </div>

          {sessions.length === 0 ? (
            <p className="px-2 py-4 text-xs text-slate-400">
              No previous chats yet. Ask a question to start.
            </p>
          ) : (
            <div className="space-y-1 overflow-y-auto max-h-[540px]">
              {sessions.map((s) => {
                const isActive = s.id === activeSessionId;
                return (
                  <div
                    key={s.id}
                    className={`group flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs transition-colors ${
                      isActive
                        ? "bg-indigo-50 text-indigo-800 font-semibold"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void handleSelectSession(s.id)}
                      className="flex-1 truncate text-left"
                      title={s.title}
                    >
                      {s.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteSession(s.id)}
                      className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-600 px-1 transition-opacity"
                      title="Delete chat"
                    >
                      ✕
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* Right: Chat Thread + Input */}
        <section className="rounded-2xl border border-slate-200/90 bg-white shadow-xs flex flex-col h-[620px]">
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {loadingSession ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                Loading conversation...
              </div>
            ) : messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center max-w-xl mx-auto space-y-5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-[#6d28d9]">
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Ask anything about your documents
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Combines pgvector semantic search with structured invoice
                    and purchase order records — isolated to{" "}
                    {user?.organizationName}.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void handleAsk(prompt)}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/50 transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === "user";
                const citations = Array.isArray(msg.citations)
                  ? msg.citations
                  : [];

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isUser ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                        isUser
                          ? "bg-[#6d28d9] text-white"
                          : "border border-slate-200 bg-slate-50/80 text-slate-800"
                      }`}
                    >
                      {!isUser && msg.retrievalMode && (
                        <div className="mb-1.5 flex items-center gap-2">
                          <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                            {msg.retrievalMode.replace("_", " ")}
                          </span>
                        </div>
                      )}
                      {msg.content}
                    </div>

                    {!isUser && citations.length > 0 && (
                      <div className="mt-2 max-w-[85%] space-y-1.5 w-full">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Sources ({citations.length})
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {citations.map((cit, idx) => (
                            <Link
                              key={`${cit.documentId}-${idx}`}
                              href={`/documents/${cit.documentId}`}
                              className="block rounded-xl border border-slate-200 bg-white p-2.5 hover:border-indigo-300 hover:bg-indigo-50/30 transition-colors"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-indigo-700 truncate">
                                  {cit.filename}
                                </span>
                                <span className="text-[10px] font-semibold text-slate-500 shrink-0">
                                  {cit.pageNumber ? `p.${cit.pageNumber}` : "DB"}
                                  {cit.similarity !== null
                                    ? ` • ${Math.round(cit.similarity * 100)}%`
                                    : ""}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] text-slate-500 line-clamp-2">
                                {cit.snippet}
                              </p>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <span className="h-2 w-2 rounded-full bg-indigo-600 animate-pulse" />
                Searching organization documents &amp; synthesizing grounded
                answer...
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Document Scope / Comparison Selector */}
          <div className="border-t border-slate-100 px-3.5 pt-2.5 pb-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowDocPicker((v) => !v)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-indigo-300 hover:text-indigo-700 transition-colors"
              >
                {selectedDocIds.length > 0
                  ? `Scoped to ${selectedDocIds.length} document(s)`
                  : "+ Scope / Compare Documents"}
              </button>

              {selectedDocIds.map((id) => {
                const doc = documents.find((d) => d.id === id);
                return (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1 rounded-md bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[11px] font-medium text-indigo-700"
                  >
                    <span className="max-w-[140px] truncate">
                      {doc?.filename ?? id}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedDocIds((prev) =>
                          prev.filter((item) => item !== id)
                        )
                      }
                      className="hover:text-red-600"
                    >
                      ✕
                    </button>
                  </span>
                );
              })}

              {selectedDocIds.length >= 2 && (
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => void handleAsk("Compare the selected documents side by side.")}
                  className="rounded-md bg-indigo-600 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  Compare Selected →
                </button>
              )}
            </div>

            {showDocPicker && documents.length > 0 && (
              <div className="mt-2 max-h-36 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 grid grid-cols-1 sm:grid-cols-2 gap-1 shadow-xs">
                {documents.map((d) => {
                  const checked = selectedDocIds.includes(d.id);
                  return (
                    <label
                      key={d.id}
                      className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedDocIds((prev) =>
                            checked
                              ? prev.filter((id) => id !== d.id)
                              : [...prev, d.id]
                          )
                        }
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span className="truncate">{d.filename}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleAsk();
            }}
            className="p-3.5 pt-2 flex items-end gap-2.5"
          >
            <textarea
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleAsk();
                }
              }}
              placeholder="Ask about invoices, POs, payment terms, or discrepancies..."
              className="flex-1 resize-none rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-[#6d28d9] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || question.trim().length < 2}
              className="rounded-xl bg-[#6d28d9] px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#5b21b6] disabled:opacity-50 transition-colors"
            >
              {sending ? "Thinking..." : "Ask AI"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
