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
import { WaitingRoomScreen } from "@/components/screens/WaitingRoomScreen";
import { BunchProvider, useBunch } from "@/lib/bunch-context";
import { type RankId } from "@/lib/types";
import { Camera, ChefHat, Gift, Home, Medal, UserRound } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

const RANK_UP_STYLE: Record<RankId, { face: string; glow: string }> = {
  bronze: {
    face: "linear-gradient(145deg, #F0C08A 0%, #CD7F32 50%, #8B5A2B 100%)",
    glow: "rgba(205, 127, 50, 0.45)",
  },
  silver: {
    face: "linear-gradient(145deg, #F5F7FA 0%, #C0C7D1 50%, #8A93A0 100%)",
    glow: "rgba(192, 199, 209, 0.5)",
  },
  gold: {
    face: "linear-gradient(145deg, #FFE9A8 0%, #F5C518 45%, #C99700 100%)",
    glow: "rgba(245, 197, 24, 0.55)",
  },
  platinum: {
    face: "linear-gradient(145deg, #E8F4FF 0%, #A8C5E8 48%, #6E8FB8 100%)",
    glow: "rgba(168, 197, 232, 0.5)",
  },
  diamond: {
    face: "linear-gradient(145deg, #DDEFFF 0%, #7EC8E3 45%, #2A9FD8 100%)",
    glow: "rgba(74, 173, 224, 0.55)",
  },
  master: {
    face: "linear-gradient(145deg, #F3E8FF 0%, #A78BFA 45%, #7C3AED 100%)",
    glow: "rgba(167, 139, 250, 0.55)",
  },
};

function RankUpOverlay() {
  const { rankUpTo, clearRankUp, squad, goTo } = useBunch();

  useEffect(() => {
    if (!rankUpTo) return;
    const t = window.setTimeout(clearRankUp, 5500);
    return () => window.clearTimeout(t);
  }, [rankUpTo, clearRankUp]);

  if (!rankUpTo || !squad) return null;

  const style = RANK_UP_STYLE[rankUpTo];
  const label = rankUpTo.charAt(0).toUpperCase() + rankUpTo.slice(1);
  const isGoldPlus = rankUpTo === "gold" || rankUpTo === "platinum";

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
        <div
          className="mx-auto flex h-24 w-24 items-center justify-center rounded-full"
          style={{
            background: style.face,
            boxShadow: "0 0 0 3px rgba(255, 255, 255, 0.15), 0 12px 24px rgba(0,0,0,0.4)",
          }}
        >
          <Medal className="h-10 w-10 text-[var(--ink-on-bright)]/80" strokeWidth={2} />
        </div>

        <p className="mt-4 text-xs font-semibold text-[var(--ink-faint)]">
          Rank up
        </p>
        <h2 className="mt-1 font-display text-5xl leading-none text-[var(--ink)]">
          {label}
        </h2>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">
          {squad.rankPoints} XP · {squad.name}
        </p>

        {isGoldPlus ? (
          <p className="mt-4 rounded-2xl bg-[var(--lime)]/15 px-4 py-2.5 text-sm font-semibold leading-snug text-[var(--lime)]">
            Gift card unlocked — tap Redeem to claim it
          </p>
        ) : (
          <p className="mt-4 text-sm leading-relaxed text-[var(--ink-muted)]">
            Share plates and hit protein goals together to keep climbing.
          </p>
        )}

        <div className="mt-5 flex gap-2">
          {isGoldPlus && (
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
            className={`${isGoldPlus ? "" : "flex-1 "}rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-5 py-3.5 text-sm font-bold text-[var(--ink-muted)]`}
            onClick={clearRankUp}
          >
            {isGoldPlus ? "Later" : "Nice!"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Shell() {
  const { screen, goTo, memberId } = useBunch();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [screen]);
  const showNav =
    Boolean(memberId) && screen !== "join" && screen !== "waiting";

  const items: Array<{
    id: string;
    label: string;
    active: boolean;
    onClick: () => void;
    icon: ReactNode;
    center?: boolean;
  }> = [
    {
      id: "home",
      label: "Bunch",
      active: screen === "home" || screen === "chat" || screen === "recap" || screen === "leaderboard",
      onClick: () => goTo("home"),
      icon: <Home className="h-5 w-5" />,
    },
    {
      id: "quest",
      label: "Cook",
      active: screen === "quest",
      onClick: () => goTo("quest"),
      icon: <ChefHat className="h-5 w-5" />,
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
      label: "Loot",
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
        {screen === "home" && <HomeScreen />}
        {screen === "log" && <LogMealScreen />}
        {screen === "quest" && <QuestScreen />}
        {screen === "rank" && <RankScreen />}
        {screen === "recap" && <RecapScreen />}
        {screen === "chat" && <ChatScreen />}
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
              <span className="nav-tab-icon">{item.icon}</span>
              <span className="nav-tab-label">{item.label}</span>
            </button>
          ))}
        </nav>
      ) : null}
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
