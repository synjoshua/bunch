"use client";

import { Avatar, Button, ProgressBar } from "@/components/ui";
import { useBunch } from "@/lib/bunch-context";
import { FOOD_SHOTS, nextRank, rankForPoints, type RankId } from "@/lib/types";
import { Camera, CheckCircle2, ChevronRight, Dumbbell, Heart, MessageCircle, Send } from "lucide-react";
import { useState } from "react";

const RANK_BADGE: Record<RankId, { bg: string; color: string }> = {
  bronze:   { bg: "linear-gradient(135deg,#F0C08A,#CD7F32)", color: "#17151f" },
  silver:   { bg: "linear-gradient(135deg,#E8ECF0,#9BA8B4)", color: "#17151f" },
  gold:     { bg: "linear-gradient(135deg,#FFE9A8,#E8A820)", color: "#17151f" },
  platinum: { bg: "linear-gradient(135deg,#E8F4FF,#7CB5D8)", color: "#17151f" },
  diamond:  { bg: "linear-gradient(135deg,#DDEFFF,#4AADE0)", color: "#17151f" },
  master:   { bg: "linear-gradient(135deg,#E9D5FF,#8B5CF6)", color: "#fff" },
};

function todayLabel() {
  return new Date().toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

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
  const firstName = you.name.split(" ")[0];
  const proteinRemaining = Math.max(0, you.proteinTarget - you.personalProtein);
  const weekPct = Math.round(
    (squad.weeklyGoalDays / Math.max(1, squad.weeklyGoalTarget)) * 100,
  );
  const showLeaderboard =
    sessionStats?.demoStarted &&
    leaderboardTotal !== null &&
    leaderboardTotal > 1 &&
    leaderboardPosition !== null;

  // Show all meal posts with images (including user's own)
  const mealPosts = [...squad.messages]
    .filter((m) => m.kind === "meal" && m.image)
    .slice(-8)
    .reverse();

  const lastChatMsg = [...squad.messages]
    .filter((m) => m.kind !== "system")
    .at(-1);

  const handleSend = async () => {
    const text = chatDraft.trim();
    if (!text) return;
    setChatDraft("");
    await sendChat(text);
    goTo("chat");
  };

  const badge = RANK_BADGE[rank.id];

  return (
    <div className="animate-rise pb-6">

      {/* ── HEADER ─────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-4 pb-3 pt-5">
        <div>
          <p className="text-xs text-[var(--ink-faint)]">{todayLabel()}</p>
          <h1 className="font-display text-[1.65rem] leading-tight text-[var(--ink)]">
            Hey, {firstName}! 👋
          </h1>
        </div>
        <button type="button" onClick={() => goTo("profile")} className="shrink-0">
          <Avatar short={you.short} color={you.color} size="md" />
        </button>
      </div>

      {/* ── MEAL HERO ──────────────────────────────────────────── */}
      <div className="px-4 pb-4">
        <div
          className="overflow-hidden rounded-[var(--radius-xl)]"
          style={{ background: "var(--lavender-soft)" }}
        >
          <div className="flex min-h-[148px] items-stretch">
            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <h2
                  className="font-display text-[1.5rem] leading-[1.1]"
                  style={{ color: "#17151f" }}
                >
                  What&apos;s on<br />your plate?
                </h2>
                <p className="mt-1.5 text-xs" style={{ color: "#5a4f72" }}>
                  Anything goes. Homemade,<br />takeout, a snack—share it!
                </p>
              </div>
              <button
                type="button"
                onClick={() => goTo("log")}
                className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-full py-2 text-sm font-extrabold"
                style={{ background: "var(--lime)", color: "#17151f" }}
              >
                <Camera className="h-3.5 w-3.5" strokeWidth={2.5} />
                {you.mealLogged ? "Log another" : "Log a meal"}
              </button>
            </div>
            {/* Food photo collage */}
            <div className="flex w-[118px] flex-col gap-0.5 p-0.5 pl-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={FOOD_SHOTS[0]}
                alt=""
                className="w-full flex-1 object-cover"
                style={{ borderRadius: "0 20px 0 0" }}
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={FOOD_SHOTS[2]}
                alt=""
                className="w-full flex-1 object-cover"
                style={{ borderRadius: "0 0 20px 0" }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── PERSONAL PROGRESS ──────────────────────────────────── */}
      <div className="px-4 pb-4">
        <div className="rounded-[var(--radius-xl)] bg-[var(--card)] p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#17151f]">
              <Dumbbell className="h-5 w-5" style={{ color: "var(--lime)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] text-[var(--ink-faint)]">Today&apos;s protein</p>
              <p className="font-display text-2xl leading-tight text-[var(--ink)]">
                {you.personalProtein}
                <span className="text-sm text-[var(--ink-muted)]">
                  &thinsp;/&thinsp;{you.proteinTarget}g
                </span>
              </p>
            </div>
            {you.goalDayComplete ? (
              <span
                className="flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold"
                style={{ background: "var(--lime)", color: "#17151f" }}
              >
                <CheckCircle2 className="h-3 w-3" strokeWidth={2.5} />
                Done!
              </span>
            ) : (
              <span
                className="shrink-0 rounded-full px-3 py-1 text-xs font-extrabold"
                style={{ background: "var(--lime)", color: "#17151f" }}
              >
                {proteinRemaining}g to go
              </span>
            )}
          </div>
          <ProgressBar
            className="mt-3"
            value={you.personalProtein}
            max={Math.max(1, you.proteinTarget)}
            tone="amber"
          />
        </div>
      </div>

      {/* ── BUNCH CARD ─────────────────────────────────────────── */}
      <div className="px-4 pb-4">
        <button
          type="button"
          onClick={() => goTo("leaderboard")}
          className="w-full rounded-[var(--radius-xl)] bg-[var(--card)] p-4 text-left"
        >
          {/* Top row: rank badge + name + position */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold"
                style={{ background: badge.bg, color: badge.color }}
              >
                {rank.label.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="font-display text-lg leading-tight text-[var(--ink)]">
                  {squad.name}
                </p>
                <p className="text-xs text-[var(--ink-faint)]">
                  {rank.label}
                  {upcoming
                    ? ` · ${Math.max(0, upcoming.pointsNeeded - squad.rankPoints)} XP to ${upcoming.label}`
                    : " · Max rank"}
                </p>
              </div>
            </div>
            {showLeaderboard ? (
              <div className="shrink-0 text-right">
                <p
                  className="font-display text-xl leading-none"
                  style={{ color: "var(--lime)" }}
                >
                  #{leaderboardPosition}
                </p>
                <p className="text-[10px] text-[var(--ink-faint)]">
                  of {leaderboardTotal}
                </p>
              </div>
            ) : (
              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--ink-faint)]" />
            )}
          </div>

          {/* Member avatars + goal count */}
          <div className="mt-3 flex items-center justify-between">
            <div className="flex -space-x-1.5">
              {people.slice(0, 5).map((m) => (
                <div
                  key={m.id}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-bold text-white ring-[1.5px] ring-[var(--card)]"
                  style={{ backgroundColor: m.color }}
                >
                  {m.short}
                </div>
              ))}
            </div>
            <span className="text-xs text-[var(--ink-faint)]">
              <span className="font-bold text-[var(--ink)]">{squad.weeklyGoalDays}</span>
              /{squad.weeklyGoalTarget} goals · {weekPct}%
            </span>
          </div>

          {/* Weekly progress - purple tone */}
          <ProgressBar
            className="mt-3"
            value={squad.weeklyGoalDays}
            max={Math.max(1, squad.weeklyGoalTarget)}
            tone="purple"
          />

          <p className="mt-3 text-right text-xs font-semibold text-[var(--ralli)]">
            View leaderboards →
          </p>
        </button>
      </div>

      {/* ── SOCIAL FEED ────────────────────────────────────────── */}
      <div className="px-4 pb-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-[var(--ink)]">What everyone&apos;s eating</p>
          {squad.mealIdeas.length > 0 && (
            <button
              type="button"
              onClick={() => goTo("quest")}
              className="text-xs font-semibold text-[var(--ralli)]"
            >
              Cookbook →
            </button>
          )}
        </div>

        {mealPosts.length === 0 ? (
          <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--line)] px-4 py-8 text-center">
            <p className="text-sm font-semibold text-[var(--ink-muted)]">
              Nothing on the table yet.
            </p>
            <p className="mt-1 text-xs text-[var(--ink-faint)]">
              Food&apos;s better with friends — share what you&apos;re eating.
            </p>
            <button
              type="button"
              onClick={() => goTo("log")}
              className="mt-4 text-xs font-bold text-[var(--lime)]"
            >
              Log the first meal →
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {mealPosts.map((msg) => (
              <div
                key={msg.id}
                className="overflow-hidden rounded-[var(--radius-lg)] bg-[var(--card)]"
              >
                {/* Photo with overlays */}
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={msg.image}
                    alt={msg.mealTitle || "meal"}
                    className="aspect-square w-full object-cover"
                  />
                  {/* Heart button top-right */}
                  <button
                    type="button"
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/50 backdrop-blur-sm"
                    aria-label="Like"
                  >
                    <Heart className="h-3.5 w-3.5 text-white" strokeWidth={2} />
                  </button>
                  {/* Avatar bottom-left overlaying photo */}
                  <div
                    className="absolute bottom-2 left-2 inline-flex h-7 w-7 items-center justify-center rounded-full text-[9px] font-bold text-white ring-[1.5px] ring-white/40"
                    style={{ backgroundColor: msg.authorColor }}
                  >
                    {msg.authorShort}
                  </div>
                </div>
                {/* Info below */}
                <div className="px-2.5 pb-2.5 pt-2">
                  <p className="truncate text-[11px] font-semibold text-[var(--ink)]">
                    {msg.mealTitle || "Meal"}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[var(--ink-faint)]">
                    {msg.authorId === you.id ? "You" : msg.authorName}
                    {typeof msg.protein === "number" ? ` · +${msg.protein}g` : ""}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── BUNCH CHAT PREVIEW ─────────────────────────────────── */}
      <div className="px-4">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <MessageCircle className="h-3.5 w-3.5 text-[var(--ink-faint)]" strokeWidth={2} />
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
          <button
            type="button"
            onClick={() => goTo("chat")}
            className="mb-2.5 flex w-full items-start gap-2 text-left"
          >
            <div
              className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9px] font-bold text-white"
              style={{ backgroundColor: lastChatMsg.authorColor }}
            >
              {lastChatMsg.authorShort}
            </div>
            <div className="min-w-0 flex-1 rounded-[var(--radius-sm)] bg-[var(--surface)] px-2.5 py-1.5">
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
          </button>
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
