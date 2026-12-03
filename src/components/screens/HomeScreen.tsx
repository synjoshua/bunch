"use client";

import { Avatar, Button, ProgressBar } from "@/components/ui";
import { useBunch } from "@/lib/bunch-context";
import { nextRank, rankForPoints } from "@/lib/types";
import { Camera, CheckCircle2, MessageCircle, Send } from "lucide-react";
import { useState } from "react";

export function HomeScreen() {
  const {
    squad, you, sessionStats,
    leaderboardPosition, leaderboardTotal,
    goTo, sendChat, loading,
  } = useBunch();
  const [chatDraft, setChatDraft] = useState("");

  if (!squad || !you) {
    return (
      <div className="px-4 py-10 text-sm text-[var(--ink-muted)]">
        Loading…
      </div>
    );
  }

  const rank = rankForPoints(squad.rankPoints);
  const upcoming = nextRank(squad.rankPoints);
  const people = squad.members.filter((m) => !m.isBot);
  const weekPct = Math.round(
    (squad.weeklyGoalDays / Math.max(1, squad.weeklyGoalTarget)) * 100,
  );
  const proteinRemaining = Math.max(0, you.proteinTarget - you.personalProtein);
  const showLeaderboard =
    sessionStats?.demoStarted &&
    leaderboardTotal !== null &&
    leaderboardTotal > 1 &&
    leaderboardPosition !== null;

  // Social feed: meal posts from teammates, most recent first
  const mealPosts = [...squad.messages]
    .filter((m) => m.kind === "meal" && m.authorId !== you.id)
    .slice(-4)
    .reverse();

  // Teammates who hit their goal (not you, deduplicate from feed below)
  const goalCompletions = people.filter((m) => !m.isYou && m.goalDayComplete);

  const handleSend = async () => {
    const text = chatDraft.trim();
    if (!text) return;
    setChatDraft("");
    await sendChat(text);
    goTo("chat");
  };

  const lastChatMsg = [...squad.messages]
    .filter((m) => m.kind !== "system")
    .at(-1);

  return (
    <div className="animate-rise">

      {/* ── HEADER ─────────────────────────────────────────────── */}
      <div className="px-4 pb-4 pt-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-[1.65rem] leading-tight text-[var(--ink)]">
              {squad.name}
            </h1>
            <div className="mt-2 flex items-center gap-2">
              <div className="flex -space-x-1.5">
                {people.slice(0, 4).map((m) => (
                  <div
                    key={m.id}
                    title={m.name}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-bold text-white ring-[1.5px] ring-[#14121f]"
                    style={{ backgroundColor: m.color }}
                  >
                    {m.short}
                  </div>
                ))}
              </div>
              <span className="text-xs text-[var(--ink-faint)]">
                {people.length} {people.length === 1 ? "member" : "members"}
                {showLeaderboard ? (
                  <>
                    {" · "}
                    <button
                      type="button"
                      onClick={() => goTo("leaderboard")}
                      className="font-semibold text-[var(--ralli)]"
                    >
                      #{leaderboardPosition} of {leaderboardTotal}
                    </button>
                  </>
                ) : null}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-2">
            <button
              type="button"
              onClick={() => goTo("rank")}
              className="rounded-[var(--radius-sm)] bg-[var(--surface)] px-2 py-1 text-[11px] font-semibold text-[var(--ink-muted)] leading-none"
            >
              {squad.rankPoints} XP · {rank.label}
            </button>
            <div className="flex items-center gap-1.5">
              <Avatar short={you.short} color={you.color} size="sm" />
              <span className="text-xs text-[var(--ink-faint)]">{you.name}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-[var(--line)]" />

      {/* ── WEEKLY BUNCH PROGRESS ──────────────────────────────── */}
      <div className="px-4 py-4">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm font-semibold text-[var(--ink)]">Weekly goal</p>
          <button
            type="button"
            onClick={() => goTo("leaderboard")}
            className="text-xs text-[var(--ink-faint)]"
          >
            {squad.weeklyGoalDays} of {squad.weeklyGoalTarget}{" "}
            {squad.weeklyGoalTarget === 1 ? "goal" : "goals"} hit
          </button>
        </div>

        <div className="mt-2.5">
          <ProgressBar
            value={squad.weeklyGoalDays}
            max={Math.max(1, squad.weeklyGoalTarget)}
            striped
          />
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--ink-faint)]">
            <span>{weekPct}% complete</span>
            {upcoming && (
              <span>
                {Math.max(0, upcoming.pointsNeeded - squad.rankPoints)} XP to{" "}
                {upcoming.label}
              </span>
            )}
          </div>
        </div>

        {/* Per-member contribution rows */}
        <div className="mt-3 space-y-2.5">
          {people.map((m) => (
            <div key={m.id} className="flex items-center gap-2.5">
              <div className="relative shrink-0">
                <div
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-bold text-white"
                  style={{ backgroundColor: m.color }}
                >
                  {m.short}
                </div>
                {m.goalDayComplete && (
                  <CheckCircle2
                    className="absolute -bottom-0.5 -right-0.5 h-3 w-3 text-[var(--lime)]"
                    strokeWidth={2.5}
                    style={{ background: "#14121f", borderRadius: "50%" }}
                  />
                )}
              </div>
              <span className="w-16 shrink-0 truncate text-xs text-[var(--ink-muted)]">
                {m.isYou ? "You" : m.name}
              </span>
              <div className="min-w-0 flex-1">
                <ProgressBar
                  value={m.personalProtein}
                  max={Math.max(1, m.proteinTarget)}
                  tone="amber"
                />
              </div>
              <span className="w-16 shrink-0 text-right text-[11px] tabular-nums text-[var(--ink-faint)]">
                {m.personalProtein}
                <span className="text-[var(--line)]">/{m.proteinTarget}g</span>
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-[var(--line)]" />

      {/* ── PERSONAL NUTRITION ─────────────────────────────────── */}
      <div className="px-4 py-4">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm font-semibold text-[var(--ink)]">Your protein today</p>
          {you.goalDayComplete ? (
            <span className="flex items-center gap-1 text-xs font-semibold text-[var(--lime)]">
              <CheckCircle2 className="h-3 w-3" strokeWidth={2.5} />
              Goal complete
            </span>
          ) : (
            <span className="text-xs text-[var(--ink-faint)]">
              {proteinRemaining}g to go
            </span>
          )}
        </div>

        <div className="mt-2.5">
          <ProgressBar
            value={you.personalProtein}
            max={Math.max(1, you.proteinTarget)}
            tone="amber"
          />
          <div className="mt-1.5 flex justify-between text-[11px] text-[var(--ink-faint)]">
            <span>{you.personalProtein}g logged</span>
            <span>{you.proteinTarget}g target</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => goTo("log")}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-[var(--radius-md)] py-2.5 text-sm font-bold"
          style={{
            backgroundColor: "var(--lime)",
            color: "#17151f",
          }}
        >
          <Camera className="h-4 w-4" strokeWidth={2.5} />
          {you.mealLogged ? "Log another meal" : "Log a meal"}
        </button>
      </div>

      <div className="border-t border-[var(--line)]" />

      {/* ── BUNCH ACTIVITY ─────────────────────────────────────── */}
      <div className="px-4 py-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-[var(--ink)]">Bunch activity</p>
          {squad.mealIdeas.length > 0 && (
            <button
              type="button"
              onClick={() => goTo("quest")}
              className="text-xs font-semibold text-[var(--ralli)]"
            >
              {squad.mealIdeas.length} shared meals →
            </button>
          )}
        </div>

        {mealPosts.length === 0 && goalCompletions.length === 0 ? (
          <div className="mt-2.5 rounded-[var(--radius-md)] border border-[var(--line)] px-3 py-3">
            <p className="text-xs text-[var(--ink-muted)]">
              No activity yet.{" "}
              <button
                type="button"
                onClick={() => goTo("log")}
                className="font-semibold text-[var(--lime)]"
              >
                Log the first meal.
              </button>
            </p>
          </div>
        ) : (
          <div className="mt-2.5 space-y-3">
            {goalCompletions.map((m) => (
              <div key={`goal-${m.id}`} className="flex items-center gap-2.5">
                <div
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                  style={{ backgroundColor: m.color }}
                >
                  {m.short}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-[var(--ink)]">
                    <span className="font-semibold">{m.name}</span> hit their goal
                  </p>
                  <p className="text-[11px] text-[var(--ink-faint)]">
                    {m.personalProtein}g protein · goal-day complete
                  </p>
                </div>
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-[var(--lime)]"
                  strokeWidth={2}
                />
              </div>
            ))}

            {mealPosts.map((msg) => (
              <div key={msg.id} className="flex items-start gap-2.5">
                <div
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                  style={{ backgroundColor: msg.authorColor }}
                >
                  {msg.authorShort}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-[var(--ink)]">
                    <span className="font-semibold">{msg.authorName}</span> logged a meal
                  </p>
                  <p className="text-[11px] text-[var(--ink-faint)]">
                    {msg.mealTitle || "Meal"}
                    {typeof msg.protein === "number"
                      ? ` · +${msg.protein}g`
                      : ""}
                  </p>
                  {msg.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={msg.image}
                      alt={msg.mealTitle || "meal"}
                      className="mt-1.5 h-24 w-full rounded-[var(--radius-md)] object-cover"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-[var(--line)]" />

      {/* ── BUNCH CHAT ─────────────────────────────────────────── */}
      <div className="px-4 py-4">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <MessageCircle
              className="h-3.5 w-3.5 text-[var(--ink-faint)]"
              strokeWidth={2}
            />
            <p className="text-sm font-semibold text-[var(--ink)]">Bunch chat</p>
          </div>
          <button
            type="button"
            onClick={() => goTo("chat")}
            className="text-xs font-semibold text-[var(--ralli)]"
          >
            View all →
          </button>
        </div>

        {lastChatMsg ? (
          <div className="mb-2.5 flex items-start gap-2">
            <div
              className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9px] font-bold text-white"
              style={{ backgroundColor: lastChatMsg.authorColor }}
            >
              {lastChatMsg.authorShort}
            </div>
            <div className="min-w-0 rounded-[var(--radius-sm)] bg-[var(--surface)] px-2.5 py-1.5">
              <p className="text-[11px] font-semibold text-[var(--ink-faint)]">
                {lastChatMsg.authorId === you.id ? "You" : lastChatMsg.authorName}
              </p>
              <p className="line-clamp-1 text-xs text-[var(--ink-muted)]">
                {lastChatMsg.kind === "meal"
                  ? `${lastChatMsg.mealTitle || "Meal"}${
                      typeof lastChatMsg.protein === "number"
                        ? ` · +${lastChatMsg.protein}g`
                        : ""
                    }`
                  : lastChatMsg.text}
              </p>
            </div>
          </div>
        ) : (
          <p className="mb-2.5 text-xs text-[var(--ink-faint)]">
            No messages yet.
          </p>
        )}

        <div className="flex items-center gap-2">
          <input
            value={chatDraft}
            onChange={(e) => setChatDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && chatDraft.trim()) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder="Message the bunch…"
            maxLength={280}
            className="min-w-0 flex-1 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] outline-none placeholder:text-[var(--ink-faint)] focus:border-[var(--ralli)]"
          />
          <Button
            size="sm"
            disabled={loading || !chatDraft.trim()}
            aria-label="Send"
            onClick={() => void handleSend()}
          >
            <Send className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

    </div>
  );
}
