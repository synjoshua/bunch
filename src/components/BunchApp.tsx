"use client";

import { ChatScreen } from "@/components/screens/ChatScreen";
import { HomeScreen } from "@/components/screens/HomeScreen";
import { JoinScreen } from "@/components/screens/JoinScreen";
import { LeaderboardScreen } from "@/components/screens/LeaderboardScreen";
import { LogMealScreen } from "@/components/screens/LogMealScreen";
import { ProfileScreen } from "@/components/screens/ProfileScreen";
import { QuestScreen } from "@/components/screens/QuestScreen";
import { RankScreen } from "@/components/screens/RankScreen";
import { RecapScreen } from "@/components/screens/RecapScreen";
import { RevealScreen } from "@/components/screens/RevealScreen";
import { SocialScreen } from "@/components/screens/SocialScreen";
import { WaitingRoomScreen } from "@/components/screens/WaitingRoomScreen";
import { RankBadge } from "@/components/RankBadge";
import { BunchProvider, useBunch } from "@/lib/bunch-context";
import { rankFromRp } from "@/lib/types";
import { Camera, CheckCircle, Gift, Home, MessageCircle, Trophy, UserRound } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

function RankUpOverlay() {
  const { rankUpTo, clearRankUp, squad, goTo } = useBunch();

  useEffect(() => {
    if (!rankUpTo) return;
    const t = window.setTimeout(clearRankUp, 5500);
    return () => window.clearTimeout(t);
  }, [rankUpTo, clearRankUp]);

  if (!rankUpTo || !squad) return null;

  const hasReward = rankUpTo.reward > 0;
  const isNewTier = rankUpTo.isNewTier;
  const headlineVerb = isNewTier ? "Tier up" : "Rank up";

  return (
    <div
      className="absolute inset-0 z-50 flex flex-col items-center justify-center px-5"
      style={{ background: "rgba(10, 9, 20, 0.82)", backdropFilter: "blur(6px)" }}
      onClick={clearRankUp}
    >
      <div
        className="animate-rank-up w-full rounded-[32px] p-6 text-center"
        style={{
          background: "linear-gradient(160deg, #2a2544 0%, #1a1830 100%)",
          border: "1px solid rgba(255, 255, 255, 0.12)",
          boxShadow: "0 24px 60px rgba(0, 0, 0, 0.6)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center">
          <RankBadge tier={rankUpTo.tier} division={rankUpTo.isMaster ? undefined : rankUpTo.division} size="xl" />
        </div>

        <p className="mt-4 text-xs font-semibold text-[var(--ink-faint)]">
          {headlineVerb}
        </p>
        <h2 className="mt-1 font-display text-5xl leading-none text-[var(--ink)]">
          {rankUpTo.label}
        </h2>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">
          {squad.name}
        </p>

        {hasReward ? (
          <p className="mt-4 rounded-2xl bg-[var(--lime)]/15 px-4 py-2.5 text-sm font-semibold leading-snug text-[var(--lime)]">
            ${rankUpTo.reward} gift card unlocked — tap Redeem to claim it
          </p>
        ) : (
          <p className="mt-4 text-sm leading-relaxed text-[var(--ink-muted)]">
            Share plates and hit protein goals together to keep climbing.
          </p>
        )}

        <div className="mt-5 flex gap-2">
          {hasReward && (
            <button
              type="button"
              className="flex-1 rounded-2xl bg-[var(--lime)] py-3.5 text-sm font-extrabold text-[var(--ink-on-bright)]"
              onClick={() => {
                clearRankUp();
                goTo("rank");
              }}
            >
              Redeem gift card
            </button>
          )}
          <button
            type="button"
            className={`${hasReward ? "" : "flex-1 "}rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-5 py-3.5 text-sm font-bold text-[var(--ink-muted)]`}
            onClick={clearRankUp}
          >
            {hasReward ? "Later" : "Nice!"}
          </button>
        </div>
      </div>
    </div>
  );
}

function CompetitionResultOverlay() {
  const { squad, goTo } = useBunch();
  const result = squad?.lastResult ?? null;
  const competitionId = result?.competitionId;
  const [visible, setVisible] = useState(false);
  const shownIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!competitionId) return;
    if (shownIdRef.current === competitionId) return;
    if (localStorage.getItem(`bunch-result-seen-${competitionId}`)) return;
    setVisible(true);
    shownIdRef.current = competitionId;
  }, [competitionId]);

  if (!visible || !result) return null;

  const dismiss = () => {
    if (competitionId) localStorage.setItem(`bunch-result-seen-${competitionId}`, "1");
    setVisible(false);
  };

  const rankBefore = rankFromRp(result.rankRpBefore);
  const rankAfter = rankFromRp(result.rankRpAfter);
  const promoted = rankAfter.rpStart > rankBefore.rpStart;
  const ordinal = (["1st", "2nd", "3rd"] as const)[result.placement - 1] ?? `${result.placement}th`;
  const hasLootCTA = result.isFirstPlace && result.prizePerMember > 0;

  return (
    <div
      className="absolute inset-0 z-50 flex flex-col items-center justify-center px-5"
      style={{ background: "rgba(10, 9, 20, 0.85)", backdropFilter: "blur(6px)" }}
      onClick={dismiss}
    >
      <div
        className="animate-rank-up w-full rounded-[32px] p-6 text-center"
        style={{
          background: "linear-gradient(160deg, #1e1c30 0%, #17151f 100%)",
          border: "1px solid rgba(255,255,255,0.1)",
          boxShadow: "0 24px 60px rgba(0,0,0,0.6)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-xs font-semibold text-[var(--ink-faint)]">Competition over</p>
        <p className="mt-1 font-display text-5xl leading-none text-[var(--ink)]">{ordinal}</p>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">of {result.totalSquads} bunches</p>

        <div className="mt-5 flex items-center justify-center gap-4">
          <div className="flex flex-col items-center gap-1.5">
            <RankBadge tier={rankBefore.tier} division={rankBefore.isMaster ? undefined : rankBefore.division} size="md" />
            <p className="text-[10px] text-[var(--ink-faint)]">{rankBefore.label}</p>
          </div>
          <div className="flex flex-col items-center">
            <span className={`font-display text-2xl leading-none ${result.rpDelta >= 0 ? "text-[var(--lime)]" : "text-[var(--peach)]"}`}>
              {result.rpDelta >= 0 ? "+" : ""}{result.rpDelta}
            </span>
            <span className="text-[10px] text-[var(--ink-faint)]">RP</span>
          </div>
          <div className="flex flex-col items-center gap-1.5">
            <RankBadge tier={rankAfter.tier} division={rankAfter.isMaster ? undefined : rankAfter.division} size="md" />
            <p className="text-[10px] text-[var(--ink-faint)]">{rankAfter.label}</p>
          </div>
        </div>

        {promoted && (
          <p className="mt-3 text-sm font-semibold text-[var(--lime)]">Rank up — {rankAfter.label}!</p>
        )}

        {hasLootCTA && (
          <div className="mt-4 rounded-2xl bg-[var(--lime)]/15 px-4 py-3">
            <div className="flex items-center justify-center gap-2">
              <Trophy className="h-4 w-4 text-[var(--lime)]" />
              <p className="text-sm font-extrabold text-[var(--lime)]">
                1st place — ${result.prizePerMember}/member prize
              </p>
            </div>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">Tap Rewards to claim your prize</p>
          </div>
        )}

        <div className="mt-5 flex gap-2">
          {hasLootCTA && (
            <button
              type="button"
              className="flex-1 rounded-2xl bg-[var(--lime)] py-3.5 text-sm font-extrabold text-[var(--ink-on-bright)]"
              onClick={() => { dismiss(); goTo("rank"); }}
            >
              View rewards
            </button>
          )}
          <button
            type="button"
            className={`${hasLootCTA ? "" : "flex-1 "}rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-5 py-3.5 text-sm font-bold text-[var(--ink-muted)]`}
            onClick={dismiss}
          >
            {hasLootCTA ? "Later" : "Nice!"}
          </button>
        </div>
      </div>
    </div>
  );
}

function NewDayOverlay() {
  const { newDayInfo, clearNewDay } = useBunch();

  useEffect(() => {
    if (!newDayInfo) return;
    const t = setTimeout(clearNewDay, 2800);
    return () => clearTimeout(t);
  }, [newDayInfo, clearNewDay]);

  if (!newDayInfo) return null;

  return (
    <div
      className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-2 animate-day-in"
      style={{ background: "var(--mist-deep)" }}
      onClick={clearNewDay}
    >
      <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--lime)" }}>
        Day {newDayInfo.dayNumber} of 7
      </p>
      <p className="font-display text-7xl font-black" style={{ color: "var(--ink)" }}>
        {newDayInfo.dayLabel}
      </p>
      <p className="mt-1 text-sm" style={{ color: "var(--ink-muted)" }}>
        Goals reset · Keep logging
      </p>
      <p className="mt-8 text-xs" style={{ color: "var(--ink-faint)" }}>
        Tap to continue
      </p>
    </div>
  );
}

function QuestToast() {
  const { you } = useBunch();
  const prevDoneIdsRef = useRef<Set<string>>(new Set());
  const [toastText, setToastText] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const objs = you?.objectives ?? [];
    const nowDone = new Set(objs.filter((o) => o.done).map((o) => o.id));
    const prev = prevDoneIdsRef.current;

    // Find newly completed objectives this poll cycle
    for (const id of nowDone) {
      if (!prev.has(id)) {
        const obj = objs.find((o) => o.id === id);
        const label = obj?.text ? obj.text.slice(0, 40) : "Quest";
        setToastText(label);
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => setToastText(null), 3500);
        break; // show one at a time
      }
    }
    prevDoneIdsRef.current = nowDone;
  }, [you?.objectives]);

  if (!toastText) return null;

  return (
    <div className="absolute left-4 right-4 top-4 z-50 animate-rise">
      <div
        className="flex items-center gap-2.5 rounded-2xl px-4 py-3"
        style={{
          background: "var(--surface)",
          border: "1.5px solid var(--lime)",
          boxShadow: "0 8px 24px rgba(0,0,0,0.5)",
        }}
      >
        <CheckCircle className="h-4 w-4 shrink-0 text-[var(--lime)]" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--lime)]">
            Quest completed
          </p>
          <p className="truncate text-sm font-bold text-[var(--ink)]">
            {toastText}
          </p>
        </div>
      </div>
    </div>
  );
}

function Shell() {
  const { screen, goTo, memberId, squad } = useBunch();
  const scrollRef = useRef<HTMLDivElement>(null);

  // Unread message tracking for Social nav badge
  const lastSeenMsgCountRef = useRef<number>(squad?.messages.length ?? 0);
  const [hasUnread, setHasUnread] = useState(false);

  useEffect(() => {
    const count = squad?.messages.length ?? 0;
    if (screen === "social") {
      lastSeenMsgCountRef.current = count;
      setHasUnread(false);
    } else if (count > lastSeenMsgCountRef.current) {
      setHasUnread(true);
    }
  }, [screen, squad?.messages.length]);

  useEffect(() => {
    // Don't scroll to top on social — it manages its own scroll
    if (screen === "social" || screen === "chat") return;
    scrollRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [screen]);

  const showNav =
    Boolean(memberId) && screen !== "join" && screen !== "waiting" && screen !== "reveal";

  const items: Array<{
    id: string;
    label: string;
    active: boolean;
    onClick: () => void;
    icon: ReactNode;
    center?: boolean;
    badge?: boolean;
  }> = [
    {
      id: "home",
      label: "Bunch",
      active: screen === "home" || screen === "recap" || screen === "leaderboard",
      onClick: () => goTo("home"),
      icon: <Home className="h-5 w-5" />,
    },
    {
      id: "social",
      label: "Social",
      active: screen === "social" || screen === "chat",
      onClick: () => goTo("social"),
      icon: <MessageCircle className="h-5 w-5" />,
      badge: hasUnread,
    },
    {
      id: "log",
      label: "Log meal",
      active: screen === "log",
      onClick: () => goTo("log"),
      icon: <Camera className="h-5 w-5" />,
      center: true,
    },
    {
      id: "rank",
      label: "Rewards",
      active: screen === "rank",
      onClick: () => goTo("rank"),
      icon: <Gift className="h-5 w-5" />,
    },
    {
      id: "profile",
      label: "Profile",
      active: screen === "profile",
      onClick: () => goTo("profile"),
      icon: <UserRound className="h-5 w-5" />,
    },
  ];

  return (
    <div className="phone-shell">
      <div ref={scrollRef} className="phone-scroll">
        {screen === "join" && <JoinScreen />}
        {screen === "waiting" && <WaitingRoomScreen />}
        {screen === "reveal" && <RevealScreen />}
        {screen === "home" && <HomeScreen />}
        {screen === "log" && <LogMealScreen />}
        {screen === "quest" && <QuestScreen />}
        {screen === "rank" && <RankScreen />}
        {screen === "recap" && <RecapScreen />}
        {screen === "chat" && <ChatScreen />}
        {screen === "social" && <SocialScreen />}
        {screen === "profile" && <ProfileScreen />}
        {screen === "leaderboard" && <LeaderboardScreen />}
      </div>

      {showNav ? (
        <nav className="phone-nav" aria-label="Main">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? "page" : undefined}
              className={`nav-tab${item.active ? " is-active" : ""}${item.center ? " is-center" : ""}`}
            >
              <span className="nav-tab-icon relative">
                {item.icon}
                {item.badge && (
                  <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-[var(--peach)]" />
                )}
              </span>
              <span className="nav-tab-label">{item.label}</span>
            </button>
          ))}
        </nav>
      ) : null}
      <NewDayOverlay />
      <QuestToast />
      <CompetitionResultOverlay />
      <RankUpOverlay />
    </div>
  );
}

export function BunchApp() {
  return (
    <BunchProvider>
      <main className="app-stage">
        <div className="stage-copy">
          <p className="font-display text-4xl text-[var(--lime)]">bunch</p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-[var(--ink-muted)]">
            A co-op food game: log real plates, share recipes, chat with your
            bunch, and climb ranks together.
          </p>
          <ol className="mt-5 hidden space-y-2 text-sm text-[var(--ink-muted)] md:block">
            <li>1. Everyone joins a bunch in the waiting room</li>
            <li>2. Host starts the demo from /live</li>
            <li>3. Log meals, share, climb to Gold</li>
            <li>4. Watch bunches on the projector</li>
          </ol>
        </div>
        <Shell />
      </main>
    </BunchProvider>
  );
}
