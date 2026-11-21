"use client";

import { ChatTeardropDots, Robot } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useRef, useState } from "react";
import { ChatbotPanel, type ChatEntry } from "./chatbot-panel";
import type { CardOpportunity } from "./opportunity-card";

type SaveStatus = "saved" | "applied" | null;

type OpenOpportunityOptions = {
  autoAnalyze?: boolean;
  status?: SaveStatus;
  onStatusChange?: (next: SaveStatus) => void;
};

type ChatbotContextValue = {
  isOpen: boolean;
  activeOpportunity: CardOpportunity | null;
  openGeneralChat: () => void;
  openWithOpportunity: (opp: CardOpportunity, options?: OpenOpportunityOptions) => void;
  closeChat: () => void;
  clearOpportunity: () => void;
};

const ChatbotContext = createContext<ChatbotContextValue | null>(null);

const AUTO_FIT_PROMPT =
  "Give me a concise fit check for this opportunity based on my profile and its details, and ask one relevant follow-up question.";

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useChatbot() {
  const ctx = useContext(ChatbotContext);
  if (!ctx) throw new Error("useChatbot must be used within ChatbotProvider");
  return ctx;
}

export function ChatbotProvider({
  firstName,
  children,
}: {
  firstName: string;
  children: React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeOpportunity, setActiveOpportunity] = useState<CardOpportunity | null>(null);
  const [threads, setThreads] = useState<Record<string, ChatEntry[]>>({});
  const [loadingByKey, setLoadingByKey] = useState<Record<string, boolean>>({});
  const [streamingByKey, setStreamingByKey] = useState<Record<string, string | null>>({});
  const [errors, setErrors] = useState<Record<string, string | null>>({});

  const threadsRef = useRef<Record<string, ChatEntry[]>>({});
  const abortRef = useRef<Record<string, AbortController>>({});

  const updateThread = useCallback((key: string, updater: (prev: ChatEntry[]) => ChatEntry[]) => {
    setThreads((prev) => {
      const nextList = updater(prev[key] ?? []);
      const next = { ...prev, [key]: nextList };
      threadsRef.current = next;
      return next;
    });
  }, []);

  const runStreamingRequest = useCallback(
    async (key: string, opp: CardOpportunity | null, history: ChatEntry[]) => {
      abortRef.current[key]?.abort();
      const controller = new AbortController();
      abortRef.current[key] = controller;

      setLoadingByKey((prev) => ({ ...prev, [key]: true }));
      setStreamingByKey((prev) => ({ ...prev, [key]: null }));
      setErrors((prev) => ({ ...prev, [key]: null }));

      const assistantId = makeId();
      let insertedAssistant = false;
      let pendingBuffer = "";
      let streamFinished = false;
      let rafId = 0;

      const appendToAssistant = (delta: string) => {
        if (!delta) return;
        if (!insertedAssistant) {
          insertedAssistant = true;
          setStreamingByKey((prev) => ({ ...prev, [key]: assistantId }));
          updateThread(key, (prev) => [...prev, { id: assistantId, role: "assistant", content: delta }]);
        } else {
          updateThread(key, (prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + delta } : m)),
          );
        }
      };

      // Smooth token-by-token reveal as chunks stream in from Gemini (zero wait for full response)
      const drainFrame = () => {
        if (controller.signal.aborted) return;
        if (pendingBuffer.length > 0) {
          // Adaptive step: smooth word/character pacing that automatically speeds up on large bursts
          const step = pendingBuffer.length > 160 ? 18 : pendingBuffer.length > 60 ? 8 : 3;
          let cut = Math.min(step, pendingBuffer.length);
          // Avoid splitting mid-word when close to a space
          if (cut < pendingBuffer.length) {
            const nextSpace = pendingBuffer.indexOf(" ", cut);
            if (nextSpace !== -1 && nextSpace - cut <= 6) cut = nextSpace + 1;
          }
          const slice = pendingBuffer.slice(0, cut);
          pendingBuffer = pendingBuffer.slice(cut);
          appendToAssistant(slice);
        }

        if (!streamFinished || pendingBuffer.length > 0) {
          rafId = requestAnimationFrame(drainFrame);
        } else {
          setStreamingByKey((prev) => ({ ...prev, [key]: null }));
          setLoadingByKey((prev) => ({ ...prev, [key]: false }));
        }
      };

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            opportunityId: opp?.id ?? null,
            score: typeof opp?.score === "number" ? opp.score : undefined,
            reasons: opp?.reasons?.length ? opp.reasons : undefined,
            messages: history.map((m) => ({ role: m.role, content: m.content })),
          }),
        });

        if (controller.signal.aborted) return;

        if (!res.ok || !res.body) {
          const json = await res.json().catch(() => ({}));
          setErrors((prev) => ({ ...prev, [key]: json.error ?? "Could not reach AI Coach. Try again." }));
          setLoadingByKey((prev) => ({ ...prev, [key]: false }));
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        rafId = requestAnimationFrame(drainFrame);

        while (true) {
          const { value, done } = await reader.read();
          if (controller.signal.aborted) {
            await reader.cancel().catch(() => {});
            break;
          }
          if (done) {
            const tail = decoder.decode();
            if (tail) pendingBuffer += tail;
            streamFinished = true;
            break;
          }
          const chunk = decoder.decode(value, { stream: true });
          if (chunk) pendingBuffer += chunk;
        }

        if (!controller.signal.aborted && !insertedAssistant && !pendingBuffer) {
          setErrors((prev) => ({ ...prev, [key]: "Empty response from AI Coach. Please retry." }));
          setLoadingByKey((prev) => ({ ...prev, [key]: false }));
        }
      } catch (err) {
        cancelAnimationFrame(rafId);
        if (controller.signal.aborted) return;
        console.error("chat stream failed", err);
        setErrors((prev) => ({ ...prev, [key]: "Network error. Please try again." }));
        setStreamingByKey((prev) => ({ ...prev, [key]: null }));
        setLoadingByKey((prev) => ({ ...prev, [key]: false }));
      }
    },
    [updateThread],
  );

  const openGeneralChat = useCallback(() => {
    setIsOpen(true);
  }, []);

  const openWithOpportunity = useCallback(
    (opp: CardOpportunity, options?: OpenOpportunityOptions) => {
      setActiveOpportunity(opp);
      setIsOpen(true);

      const key = opp.id;
      const existing = threadsRef.current[key] ?? [];
      if (existing.length === 0 && options?.autoAnalyze !== false) {
        const seed: ChatEntry = {
          id: makeId(),
          role: "user",
          content: AUTO_FIT_PROMPT,
          hidden: true,
        };
        const nextHistory = [seed];
        updateThread(key, () => nextHistory);
        void runStreamingRequest(key, opp, nextHistory);
      }
    },
    [runStreamingRequest, updateThread],
  );

  const closeChat = useCallback(() => {
    setIsOpen(false);
  }, []);

  const clearOpportunity = useCallback(() => {
    setActiveOpportunity(null);
  }, []);

  const currentKey = activeOpportunity?.id ?? "general";
  const currentMessages = threads[currentKey] ?? [];
  const isLoading = !!loadingByKey[currentKey];
  const currentStreamingId = streamingByKey[currentKey] ?? null;
  const currentError = errors[currentKey] ?? null;

  const handleSend = useCallback(
    (text: string) => {
      const key = activeOpportunity?.id ?? "general";
      const userEntry: ChatEntry = { id: makeId(), role: "user", content: text };
      const nextHistory = [...(threadsRef.current[key] ?? []), userEntry];
      updateThread(key, () => nextHistory);
      void runStreamingRequest(key, activeOpportunity, nextHistory);
    },
    [activeOpportunity, runStreamingRequest, updateThread],
  );

  const handleStop = useCallback(() => {
    const key = activeOpportunity?.id ?? "general";
    abortRef.current[key]?.abort();
    setStreamingByKey((prev) => ({ ...prev, [key]: null }));
    setLoadingByKey((prev) => ({ ...prev, [key]: false }));
  }, [activeOpportunity]);

  const handleRetry = useCallback(() => {
    const key = activeOpportunity?.id ?? "general";
    const history = threadsRef.current[key] ?? [];
    if (!history.length) return;
    // Retry from last user message
    const lastUserIdx = history.findLastIndex((m) => m.role === "user");
    const retryHistory = lastUserIdx >= 0 ? history.slice(0, lastUserIdx + 1) : history;
    updateThread(key, () => retryHistory);
    void runStreamingRequest(key, activeOpportunity, retryHistory);
  }, [activeOpportunity, runStreamingRequest, updateThread]);

  const handleReset = useCallback(() => {
    const key = activeOpportunity?.id ?? "general";
    abortRef.current[key]?.abort();
    setStreamingByKey((prev) => ({ ...prev, [key]: null }));
    setLoadingByKey((prev) => ({ ...prev, [key]: false }));
    setErrors((prev) => ({ ...prev, [key]: null }));
    updateThread(key, () => []);
  }, [activeOpportunity, updateThread]);

  return (
    <ChatbotContext.Provider
      value={{
        isOpen,
        activeOpportunity,
        openGeneralChat,
        openWithOpportunity,
        closeChat,
        clearOpportunity,
      }}
    >
      {children}

      {/* Sleek floating right-side trigger button */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.9, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 12 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            onClick={openGeneralChat}
            aria-label="Open Wayfind Assistant"
            className="group fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-fg py-2.5 pl-3.5 pr-4 text-[13px] font-medium text-bg shadow-[0_12px_32px_-8px_rgba(0,0,0,0.35)] transition-transform hover:scale-[1.03] active:scale-[0.97]"
          >
            <span className="relative grid size-6 place-items-center rounded-full bg-emerald-600 text-white">
              <Robot size={13} weight="fill" />
              {activeOpportunity && (
                <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-warn ring-2 ring-fg" />
              )}
            </span>
            <span>Wayfind Assistant</span>
          </motion.button>
        )}
      </AnimatePresence>

      <ChatbotPanel
        open={isOpen}
        onClose={closeChat}
        firstName={firstName}
        opportunity={activeOpportunity}
        onClearOpportunity={clearOpportunity}
        messages={currentMessages}
        loading={isLoading}
        streamingId={currentStreamingId}
        error={currentError}
        onSend={handleSend}
        onStop={handleStop}
        onRetry={handleRetry}
        onReset={handleReset}
      />
    </ChatbotContext.Provider>
  );
}

/** Compact header button in the top-right bar for one-click access to Wayfind Assistant. */
export function ChatbotHeaderButton() {
  const { openGeneralChat, activeOpportunity } = useChatbot();
  return (
    <button
      type="button"
      onClick={openGeneralChat}
      aria-label="Open Wayfind Assistant"
      className="relative inline-flex h-9 items-center gap-1.5 rounded-xl bg-surface-2/80 px-3 text-xs font-medium text-fg transition-colors hover:bg-surface-2 active:scale-[0.98]"
    >
      <ChatTeardropDots size={15} weight="duotone" className="text-emerald-600 dark:text-emerald-400" />
      <span className="hidden sm:inline">Assistant</span>
      {activeOpportunity && <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />}
    </button>
  );
}
