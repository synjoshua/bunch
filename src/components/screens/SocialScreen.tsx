"use client";

import { Avatar, Button } from "@/components/ui";
import { useBunch } from "@/lib/bunch-context";
import { TITLES, type ChatMessage, type Member } from "@/lib/types";
import {
  AlertTriangle,
  Camera,
  Globe,
  Heart,
  Send,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

const QUICK_BUNCH = [
  "What are you eating?",
  "Easy high-protein lunch ideas?",
  "I just logged my plate",
  "Who still needs a goal-day?",
];

const QUICK_GLOBAL = [
  "Anyone else hitting their goal today?",
  "What's the best high-protein meal you've had?",
  "How's your bunch doing?",
  "Tips for staying consistent?",
];

const REACTION_EMOJIS = ["🔥", "👏", "😮", "❤️"];

// Persist scroll positions across nav changes
let feedScrollY = 0;
let chatScrollY = 0;

function formatMsgTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60_000) return "just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// ── Feed post card ──────────────────────────────────────────────────────────

function FeedPost({
  msg,
  you,
  onReact,
}: {
  msg: ChatMessage;
  you: Member;
  onReact: (id: string, emoji: string) => Promise<void>;
}) {
  const heartReactors = msg.reactions?.["❤️"] ?? [];
  const hearted = heartReactors.includes(you.id);

  return (
    <div className="overflow-hidden rounded-[24px] bg-[var(--card)]">
      {msg.image && (
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={msg.image}
            alt={msg.mealTitle || "meal"}
            className="aspect-[4/3] w-full object-cover"
          />
          <button
            type="button"
            onClick={() => void onReact(msg.id, "❤️")}
            className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-sm transition-colors ${
              hearted ? "bg-red-500/80" : "bg-black/50"
            }`}
            aria-label="Like"
          >
            <Heart
              className={`h-4 w-4 ${hearted ? "fill-white text-white" : "text-white"}`}
              strokeWidth={2}
            />
          </button>
          <div
            className="absolute bottom-3 left-3 flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold text-white ring-2 ring-white/30"
            style={{ backgroundColor: msg.authorColor }}
          >
            {msg.authorShort}
          </div>
          {msg.verificationState === "flagged" && (
            <div className="absolute left-3 top-3 flex items-center gap-0.5 rounded-full bg-amber-400/90 px-2 py-1">
              <AlertTriangle className="h-3 w-3 text-[#17151f]" strokeWidth={2.5} />
              <span className="text-[9px] font-extrabold text-[#17151f]">Review</span>
            </div>
          )}
          {msg.authorTitle && (
            <div className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2 py-0.5 text-[9px] font-bold text-[var(--lime)] backdrop-blur-sm">
              {TITLES[msg.authorTitle].emoji} {TITLES[msg.authorTitle].name}
            </div>
          )}
        </div>
      )}
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-bold text-[var(--ink)]">
              {msg.authorId === you.id ? "You" : msg.authorName}
            </p>
            <p className="mt-0.5 font-display text-base leading-snug text-[var(--ink)]">
              {msg.mealTitle || "Meal"}
            </p>
          </div>
          <span className="shrink-0 text-[10px] text-[var(--ink-faint)]">{formatMsgTime(msg.createdAt)}</span>
        </div>
        {(msg.protein ?? 0) > 0 && (
          <p className="mt-1 text-xs font-semibold text-[var(--lime)]">
            P {msg.protein}g
            {(msg.carbs ?? 0) > 0 ? ` · C ${msg.carbs}g` : ""}
            {(msg.fat ?? 0) > 0 ? ` · F ${msg.fat}g` : ""}
          </p>
        )}
        <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{msg.text}</p>
        {/* Reactions */}
        <div className="mt-3 flex items-center gap-1.5">
          {REACTION_EMOJIS.map((emoji) => {
            const reactors = msg.reactions?.[emoji] ?? [];
            const reacted = reactors.includes(you.id);
            return (
              <button
                key={emoji}
                type="button"
                onClick={() => void onReact(msg.id, emoji)}
                className={`flex items-center gap-0.5 rounded-full px-2.5 py-1 text-xs transition-colors ${
                  reacted
                    ? "bg-[var(--lime)]/20 text-[var(--lime)]"
                    : "bg-[var(--surface)] text-[var(--ink-muted)]"
                }`}
              >
                {emoji}
                {reactors.length > 0 && (
                  <span className="ml-0.5 text-[10px] font-bold">{reactors.length}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ── Chat message ────────────────────────────────────────────────────────────

function ChatBubble({
  msg,
  you,
  onReact,
}: {
  msg: ChatMessage;
  you: Member;
  onReact: (id: string, emoji: string) => Promise<void>;
}) {
  if (msg.announcementType) {
    return (
      <div className="mx-auto max-w-[94%] rounded-[18px] border border-[var(--lime)]/25 bg-[var(--lime)]/8 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <div
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9px] font-extrabold text-[var(--ink-on-bright)]"
            style={{ background: "var(--lime)" }}
          >
            BB
          </div>
          <p className="text-xs font-semibold text-[var(--lime)]">Bunch Bot</p>
          <span className="ml-auto text-[10px] text-[var(--ink-faint)]">{formatMsgTime(msg.createdAt)}</span>
        </div>
        <p className="mt-1 text-xs text-[var(--ink)]">{msg.text}</p>
      </div>
    );
  }

  if (msg.kind === "system") {
    return (
      <p className="mx-auto max-w-[88%] text-center text-[10px] text-[var(--ink-faint)]">
        {msg.text}
      </p>
    );
  }

  const mine = msg.authorId === you.id;
  const totalReactions = Object.values(msg.reactions ?? {}).reduce(
    (s, arr) => s + arr.length,
    0,
  );

  if (msg.kind === "meal") {
    return (
      <div className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"}`}>
        {!mine && <Avatar short={msg.authorShort} color={msg.authorColor} size="sm" />}
        <div
          className={`max-w-[82%] overflow-hidden rounded-[20px] border border-[var(--lime)]/25 bg-[var(--bubble-them)] ${
            mine ? "rounded-br-md" : "rounded-bl-md"
          }`}
        >
          {msg.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={msg.image}
              alt={msg.mealTitle || "meal"}
              className="aspect-[4/3] w-full object-cover"
            />
          )}
          <div className="px-3 py-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-[11px] font-bold text-[var(--peach)]">
                {mine ? "You" : msg.authorName} · plated
                {msg.authorTitle && (
                  <span className="ml-1.5 font-normal text-[var(--lime)]">
                    {TITLES[msg.authorTitle].emoji} {TITLES[msg.authorTitle].name}
                  </span>
                )}
              </p>
              <span className="shrink-0 text-[10px] text-[var(--ink-faint)]">{formatMsgTime(msg.createdAt)}</span>
            </div>
            <p className="mt-0.5 font-display text-base text-[var(--ink)]">
              {msg.mealTitle || "Meal"}
            </p>
            <p className="mt-1 text-xs font-semibold text-[var(--lime)]">
              {typeof msg.protein === "number" ? `P ${msg.protein}g` : null}
              {typeof msg.carbs === "number" ? ` · C ${msg.carbs}g` : null}
              {typeof msg.fat === "number" ? ` · F ${msg.fat}g` : null}
            </p>
          </div>
          <div className="flex items-center gap-1.5 border-t border-[var(--lime)]/10 px-3 py-2">
            {REACTION_EMOJIS.map((emoji) => {
              const reactors = msg.reactions?.[emoji] ?? [];
              const reacted = reactors.includes(you.id);
              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void onReact(msg.id, emoji)}
                  className={`flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs transition-colors ${
                    reacted
                      ? "bg-[var(--lime)]/20 text-[var(--lime)]"
                      : "bg-[var(--surface)] text-[var(--ink-muted)]"
                  }`}
                >
                  {emoji}
                  {reactors.length > 0 && (
                    <span className="text-[10px] font-bold">{reactors.length}</span>
                  )}
                </button>
              );
            })}
            {totalReactions === 0 && (
              <span className="text-[10px] text-[var(--ink-faint)]">React</span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"}`}>
      {!mine && <Avatar short={msg.authorShort} color={msg.authorColor} size="sm" />}
      <div className="max-w-[78%]">
        <div
          className={`rounded-[18px] px-3.5 py-2.5 ${
            mine
              ? "rounded-br-md bg-[var(--bubble-me)] text-white"
              : "rounded-bl-md bg-[var(--bubble-them)] text-[var(--ink)]"
          }`}
        >
          {!mine && (
            <p className="mb-0.5 text-[11px] font-bold text-[var(--peach)]">
              {msg.authorName}
              {msg.authorTitle && (
                <span className="ml-1 font-normal text-[var(--lime)]">
                  {TITLES[msg.authorTitle].emoji}
                </span>
              )}
            </p>
          )}
          <p className="text-sm leading-snug">{msg.text}</p>
        </div>
        <div className={`mt-0.5 flex items-center gap-1 ${mine ? "justify-end" : "justify-start"}`}>
          <span className="text-[10px] text-[var(--ink-faint)]">{formatMsgTime(msg.createdAt)}</span>
        </div>
        <div className={`mt-1 flex gap-1 ${mine ? "justify-end" : "justify-start"}`}>
          {REACTION_EMOJIS.map((emoji) => {
            const reactors = msg.reactions?.[emoji] ?? [];
            const reacted = reactors.includes(you.id);
            if (reactors.length === 0) return null;
            return (
              <button
                key={emoji}
                type="button"
                onClick={() => void onReact(msg.id, emoji)}
                className={`flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] transition-colors ${
                  reacted
                    ? "bg-[var(--lime)]/20 text-[var(--lime)]"
                    : "bg-[var(--surface)] text-[var(--ink-muted)]"
                }`}
              >
                {emoji}
                <span className="font-bold">{reactors.length}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ── Main screen ─────────────────────────────────────────────────────────────

export function SocialScreen() {
  const {
    squad,
    you,
    sendChat,
    sendGlobalChat,
    globalMessages,
    loading,
    goTo,
    reactToPost,
    sessionStats,
    socialTab,
    setSocialTab,
  } = useBunch();

  const [chatSubTab, setChatSubTab] = useState<"bunch" | "global">("bunch");
  const [draft, setDraft] = useState("");

  // Per-channel unread tracking
  const [bunchLastSeenCount, setBunchLastSeenCount] = useState(squad?.messages.length ?? 0);
  const [globalLastSeenCount, setGlobalLastSeenCount] = useState(globalMessages.length);

  const feedScrollRef = useRef<HTMLDivElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Restore scroll on tab switch
  useEffect(() => {
    if (socialTab === "feed" && feedScrollRef.current) {
      feedScrollRef.current.scrollTop = feedScrollY;
    } else if (socialTab === "chat" && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollY;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socialTab]);

  // Auto-scroll chat to bottom when new messages arrive (only if near bottom)
  const chatMsgCount = chatSubTab === "global" ? globalMessages.length : (squad?.messages.length ?? 0);
  const prevChatCount = useRef(chatMsgCount);
  useEffect(() => {
    const isNew = chatMsgCount > prevChatCount.current;
    prevChatCount.current = chatMsgCount;
    if (!isNew) return;
    const el = chatScrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (nearBottom) {
      chatBottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [chatMsgCount]);

  if (!you) return null;

  const people = squad?.members.filter((m) => !m.isBot) ?? [];
  const mealPosts = [...(squad?.messages ?? [])]
    .filter((m) => m.kind === "meal" && m.image)
    .reverse();

  const giftCode = squad?.giftCode ?? null;
  const rawChatMessages = chatSubTab === "global" ? globalMessages : (squad?.messages ?? []);
  const chatMessages = giftCode
    ? rawChatMessages.filter((msg) => !msg.text?.includes(giftCode))
    : rawChatMessages;

  const bunchUnreadCount = Math.max(0, (squad?.messages.length ?? 0) - bunchLastSeenCount);
  const globalUnreadCount = Math.max(0, globalMessages.length - globalLastSeenCount);
  const totalUnread = bunchUnreadCount + globalUnreadCount;

  const totalInSession = sessionStats?.humanCount ?? people.length;

  const switchTab = (t: "feed" | "chat") => {
    if (feedScrollRef.current) feedScrollY = feedScrollRef.current.scrollTop;
    if (chatScrollRef.current) chatScrollY = chatScrollRef.current.scrollTop;
    setSocialTab(t);
    if (t === "chat") {
      if (chatSubTab === "bunch") setBunchLastSeenCount(squad?.messages.length ?? 0);
      else setGlobalLastSeenCount(globalMessages.length);
    }
  };

  const switchSubTab = (t: "bunch" | "global") => {
    setChatSubTab(t);
    if (t === "bunch") setBunchLastSeenCount(squad?.messages.length ?? 0);
    else setGlobalLastSeenCount(globalMessages.length);
  };

  const onSend = async (text?: string) => {
    const value = (text ?? draft).trim();
    if (!value) return;
    setDraft("");
    if (chatSubTab === "global") {
      await sendGlobalChat(value);
    } else {
      await sendChat(value);
    }
  };

  return (
    <div className="absolute inset-0 z-10 flex flex-col bg-[#12101c] animate-rise">
      {/* Header */}
      <header
        className="shrink-0 border-b border-white/8 px-4 pb-3"
        style={{ paddingTop: "max(1.25rem, env(safe-area-inset-top))" }}
      >
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-display text-xl leading-none text-[var(--ink)]">Social</p>
            <p className="mt-0.5 truncate text-[11px] text-[var(--ink-muted)]">
              {squad?.name ?? "Your bunch"} · {people.length === 1 ? "1 teammate" : `${people.length} teammates`}
            </p>
          </div>
          <div className="flex -space-x-2">
            {people.slice(0, 4).map((m) => (
              <Avatar key={m.id} short={m.short} color={m.color} size="sm" ring />
            ))}
          </div>
        </div>

        {/* Feed | Chat segmented control */}
        <div className="mt-3 flex gap-1 rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-1">
          <button
            type="button"
            onClick={() => switchTab("feed")}
            className={`flex-1 rounded-[14px] py-2 text-xs font-bold transition-colors ${
              socialTab === "feed"
                ? "text-[var(--ink-on-bright)]"
                : "text-[var(--ink-faint)]"
            }`}
            style={socialTab === "feed" ? { background: "var(--lime)" } : {}}
          >
            Feed
          </button>
          <button
            type="button"
            onClick={() => switchTab("chat")}
            className={`relative flex-1 rounded-[14px] py-2 text-xs font-bold transition-colors ${
              socialTab === "chat"
                ? "text-[var(--ink-on-bright)]"
                : "text-[var(--ink-faint)]"
            }`}
            style={socialTab === "chat" ? { background: "var(--lime)" } : {}}
          >
            Chat
            {totalUnread > 0 && socialTab !== "chat" && (
              <span className="absolute right-3 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--peach)] text-[9px] font-bold text-white">
                {totalUnread > 9 ? "9+" : totalUnread}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* ── FEED TAB ────────────────────────────────────────────── */}
      {socialTab === "feed" && (
        <div
          ref={feedScrollRef}
          className="flex-1 overflow-y-auto"
          onScroll={() => { feedScrollY = feedScrollRef.current?.scrollTop ?? 0; }}
        >
          {mealPosts.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-8 py-16 text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--surface)]">
                <Camera className="h-6 w-6 text-[var(--ink-faint)]" />
              </div>
              <p className="text-sm font-semibold text-[var(--ink)]">No plates shared yet</p>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                Log a meal and share it to show your bunch.
              </p>
              <button
                type="button"
                onClick={() => goTo("log")}
                className="mt-5 rounded-full px-5 py-2.5 text-sm font-extrabold"
                style={{ background: "var(--lime)", color: "#17151f" }}
              >
                Log a meal
              </button>
            </div>
          ) : (
            <div className="space-y-5 p-4 pb-[6.25rem]">
              {mealPosts.map((msg) => (
                <FeedPost key={msg.id} msg={msg} you={you} onReact={reactToPost} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── CHAT TAB ────────────────────────────────────────────── */}
      {socialTab === "chat" && (
        <>
          {/* My Bunch / Global underlined tabs */}
          <div className="shrink-0 border-b border-white/5 px-4 pb-0 pt-3">
            <div className="flex gap-5">
              <button
                type="button"
                onClick={() => switchSubTab("bunch")}
                disabled={!squad}
                className={`relative flex items-center gap-1.5 pb-2.5 text-xs font-bold transition-colors disabled:opacity-30 ${
                  chatSubTab === "bunch" ? "text-[var(--ink)]" : "text-[var(--ink-faint)]"
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                My Bunch
                {bunchUnreadCount > 0 && chatSubTab !== "bunch" && (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--peach)] text-[9px] font-bold text-white">
                    {bunchUnreadCount > 9 ? "9+" : bunchUnreadCount}
                  </span>
                )}
                {chatSubTab === "bunch" && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full" style={{ background: "var(--lime)" }} />
                )}
              </button>
              <button
                type="button"
                onClick={() => switchSubTab("global")}
                className={`relative flex items-center gap-1.5 pb-2.5 text-xs font-bold transition-colors ${
                  chatSubTab === "global" ? "text-[var(--ink)]" : "text-[var(--ink-faint)]"
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                Global
                {globalUnreadCount > 0 && chatSubTab !== "global" && (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--peach)] text-[9px] font-bold text-white">
                    {globalUnreadCount > 9 ? "9+" : globalUnreadCount}
                  </span>
                )}
                {chatSubTab === "global" && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full" style={{ background: "var(--lime)" }} />
                )}
              </button>
            </div>
          </div>

          {/* Channel context line */}
          <div className="shrink-0 px-4 py-1.5">
            {chatSubTab === "bunch" ? (
              <p className="text-[11px] text-[var(--ink-faint)]">
                {squad?.name ?? "Your bunch"} · {people.length === 1 ? "1 teammate" : `${people.length} teammates`}
              </p>
            ) : (
              <p className="text-[11px] text-[var(--ink-faint)]">
                Everyone in session · {totalInSession} participant{totalInSession === 1 ? "" : "s"}
              </p>
            )}
          </div>

          {/* Messages */}
          <div
            ref={chatScrollRef}
            className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3"
            onScroll={() => { chatScrollY = chatScrollRef.current?.scrollTop ?? 0; }}
          >
            {chatMessages.length === 0 ? (
              <div className="rounded-[22px] border border-[var(--card-border)] bg-[var(--card)] p-4">
                <p className="text-sm font-semibold text-[var(--ink)]">
                  {chatSubTab === "global" ? "Start the class conversation" : "Start the conversation"}
                </p>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  {chatSubTab === "global"
                    ? "Talk with everyone in the session — across all bunches."
                    : "Tap a quick message below or type your own."}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {(chatSubTab === "global" ? QUICK_GLOBAL : QUICK_BUNCH).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void onSend(q)}
                      className="rounded-full border border-[var(--card-border)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--ink)]"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              chatMessages.map((msg) => (
                <ChatBubble key={msg.id} msg={msg} you={you} onReact={reactToPost} />
              ))
            )}
            <div ref={chatBottomRef} />
          </div>

          {/* Composer */}
          <div className="shrink-0 px-3 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-2">
            <div className="flex items-center gap-2">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void onSend();
                  }
                }}
                placeholder={
                  chatSubTab === "global" ? "Message everyone…" : "Message your bunch…"
                }
                maxLength={280}
                className="min-w-0 flex-1 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-3 text-[15px] text-[var(--ink)] outline-none placeholder:text-[var(--ink-faint)] focus:border-[var(--ralli)]"
              />
              <Button
                size="md"
                disabled={loading || !draft.trim()}
                onClick={() => void onSend()}
                aria-label="Send message"
                className="shrink-0 px-3.5"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
