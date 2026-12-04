"use client";

import { RankBadge } from "@/components/RankBadge";
import { ArrowIcon, Avatar, Button, ProgressBar } from "@/components/ui";
import { useBunch } from "@/lib/bunch-context";
import {
  DEFAULT_RANK_RP,
  FOOD_SHOTS,
  NUTRITION_GOALS,
  SAMPLE_MEALS,
  TITLES,
  rankFromRp,
  type DemoObjective,
  type DemoRoleDef,
  type Member,
  type SimTime,
  type SquadView,
} from "@/lib/types";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Gift,
  Heart,
  MessageCircle,
  Send,
  Trophy,
  Users,
} from "lucide-react";
import { useState } from "react";

function todayLabel() {
  return new Date().toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function timeLeftLabel(endsAt?: number): string | null {
  if (!endsAt) return null;
  const ms = endsAt - Date.now();
  if (ms <= 0) return null;
  const days = Math.ceil(ms / 86_400_000);
  if (days >= 2) return `${days}d left`;
  const hours = Math.ceil(ms / 3_600_000);
  return hours >= 1 ? `${hours}h left` : "< 1h left";
}

// ── Circular protein progress ring ─────────────────────────────────────────

function ProteinRing({ value, max, size = 80 }: { value: number; max: number; size?: number }) {
  const strokeWidth = 5;
  const r = size / 2 - strokeWidth;
  const circumference = 2 * Math.PI * r;
  const pct = Math.min(1, value / Math.max(1, max));
  const offset = circumference * (1 - pct);
  const cx = size / 2;

  return (
    <svg
      width={size}
      height={size}
      className="shrink-0"
      style={{ transform: "rotate(-90deg)" }}
      aria-hidden
    >
      <circle
        cx={cx}
        cy={cx}
        r={r}
        fill="none"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth={strokeWidth}
      />
      <circle
        cx={cx}
        cy={cx}
        r={r}
        fill="none"
        stroke="var(--lime)"
        strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        style={{ transition: "stroke-dashoffset 0.7s ease-out" }}
      />
    </svg>
  );
}

// ── Hero state resolution ──────────────────────────────────────────────────

type HeroStateId =
  | "default"
  | "just-logged"
  | "in-progress"
  | "goal-complete"
  | "reward-unlocked"
  | "weekly-recap"
  | "inactive-bunch";

function resolveHeroState(you: Member, squad: SquadView): HeroStateId {
  if (squad.heroDemo) return squad.heroDemo as HeroStateId;
  if (squad.canRedeemGift && !squad.giftRedeemed) return "reward-unlocked";
  if (you.goalDayComplete) return "goal-complete";
  const lastUserMeal = [...squad.messages]
    .filter((m) => m.kind === "meal" && m.authorId === you.id)
    .at(-1);
  if (lastUserMeal && Date.now() - lastUserMeal.createdAt < 3 * 60 * 1000) {
    return "just-logged";
  }
  if (you.mealLogged) return "in-progress";
  return "default";
}

// ── Hero sub-components ────────────────────────────────────────────────────

function DefaultHero({ you, onLog }: { you: Member; onLog: () => void }) {
  return (
    <div
      className="relative overflow-hidden rounded-[var(--radius-xl)]"
      style={{ minHeight: 148 }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={FOOD_SHOTS[0]}
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
        style={{ filter: "blur(2px) brightness(0.3)", transform: "scale(1.05)" }}
      />
      <div
        className="relative flex flex-col justify-between p-5"
        style={{ minHeight: 148 }}
      >
        <div>
          <h2 className="text-xl font-extrabold leading-snug text-white">
            What&apos;s on your plate?
          </h2>
          <p className="mt-1.5 text-sm text-white/65">
            Homemade, takeout, a snack—share it.
          </p>
        </div>
        <button
          type="button"
          onClick={onLog}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-sm font-extrabold"
          style={{ background: "var(--lime)", color: "#17151f" }}
        >
          <Camera className="h-4 w-4" strokeWidth={2.5} />
          Log a meal
        </button>
      </div>
    </div>
  );
}

function JustLoggedHero({
  you,
  squad,
  onLog,
}: {
  you: Member;
  squad: SquadView;
  onLog: () => void;
}) {
  const lastMeal = [...squad.messages]
    .filter((m) => m.kind === "meal" && m.authorId === you.id)
    .at(-1);
  const proteinAdded = lastMeal?.protein ?? you.personalProtein;
  const remaining = Math.max(0, you.proteinTarget - you.personalProtein);
  const image = lastMeal?.image ?? FOOD_SHOTS[1];

  return (
    <div className="overflow-hidden rounded-[var(--radius-xl)] bg-[var(--card)]">
      <div className="flex items-center gap-3 p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image}
          alt=""
          className="h-16 w-16 shrink-0 rounded-xl object-cover"
        />
        <div className="min-w-0 flex-1">
          <span
            className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold"
            style={{ background: "var(--lime)", color: "#17151f" }}
          >
            +{proteinAdded}g protein
          </span>
          <p className="mt-1.5 truncate text-sm font-bold text-[var(--ink)]">
            {lastMeal?.mealTitle || "Meal logged"}
          </p>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            {remaining > 0
              ? `${remaining}g left to hit your goal`
              : "Goal day — nice work"}
          </p>
        </div>
      </div>
      <div className="border-t border-[var(--line)] px-4 py-3">
        <button
          type="button"
          onClick={onLog}
          className="text-xs font-bold text-[var(--lime)]"
        >
          Log another <ArrowIcon />
        </button>
      </div>
    </div>
  );
}

function InProgressHero({
  you,
  squad,
  onLog,
}: {
  you: Member;
  squad: SquadView;
  onLog: () => void;
}) {
  const remaining = Math.max(0, you.proteinTarget - you.personalProtein);
  const recipe = SAMPLE_MEALS[you.goalDaysDone % SAMPLE_MEALS.length];

  return (
    <div className="overflow-hidden rounded-[var(--radius-xl)] bg-[var(--card)]">
      <div className="flex items-stretch">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={recipe.image}
          alt={recipe.name}
          className="h-28 w-28 shrink-0 object-cover"
        />
        <div className="flex flex-1 flex-col justify-between p-4">
          <div>
            <p className="text-[9px] font-extrabold uppercase tracking-widest text-[var(--ink-faint)]">
              Try this
            </p>
            <p className="mt-1 text-sm font-bold text-[var(--ink)]">{recipe.name}</p>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              +{recipe.protein}g · {recipe.tip}
            </p>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--ink-muted)]">{remaining}g to go</span>
            <button
              type="button"
              onClick={onLog}
              className="rounded-full px-3 py-1.5 text-xs font-extrabold"
              style={{ background: "var(--lime)", color: "#17151f" }}
            >
              Log a meal
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function GoalCompleteHero({
  you,
  squad,
  onLeaderboard,
}: {
  you: Member;
  squad: SquadView;
  onLeaderboard: () => void;
}) {
  const teammates = squad.members.filter(
    (m) => !m.isBot && !m.isYou && m.goalDayComplete,
  );

  return (
    <div
      className="overflow-hidden rounded-[var(--radius-xl)] p-5"
      style={{ background: "linear-gradient(135deg, #1f3010 0%, #17230c 100%)" }}
    >
      <div className="flex items-center gap-3">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
          style={{ background: "var(--lime)" }}
        >
          <CheckCircle2
            className="h-5 w-5"
            style={{ color: "#17151f" }}
            strokeWidth={2.5}
          />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-extrabold" style={{ color: "var(--lime)" }}>
            Goal day complete
          </p>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            {you.personalProtein}g protein today · {you.goalDaysDone}/{you.goalDaysPlanned} days this week
          </p>
        </div>
      </div>
      <p className="mt-3 text-xs text-[var(--ink-faint)]">
        {teammates.length > 0
          ? `${teammates.length} teammate${teammates.length > 1 ? "s" : ""} also hit their goal today.`
          : "Logging more meals won't change your goal — you've got it."}
      </p>
      <button
        type="button"
        onClick={onLeaderboard}
        className="mt-3 text-xs font-bold"
        style={{ color: "var(--lime)" }}
      >
        See how your bunch is doing <ArrowIcon />
      </button>
    </div>
  );
}

function RewardUnlockedHero({
  squad,
  onRank,
}: {
  squad: SquadView;
  onRank: () => void;
}) {
  const rank = rankFromRp(squad.rankRp ?? DEFAULT_RANK_RP);

  return (
    <div
      className="overflow-hidden rounded-[var(--radius-xl)] p-5"
      style={{ background: "linear-gradient(135deg, #2d2510 0%, #201a09 100%)" }}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
            style={{ background: "linear-gradient(135deg,#FFE9A8,#E8A820)" }}
          >
            <Gift className="h-5 w-5 text-[#17151f]" strokeWidth={2} />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#E8A820]">
              Gift card unlocked
            </p>
            <p className="mt-0.5 text-2xl font-bold leading-tight text-[var(--ink)]">
              ${squad.giftAmount}
            </p>
            <p className="text-xs text-[var(--ink-muted)]">
              {rank.label} rank · grocery gift card
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRank}
          className="shrink-0 rounded-full px-4 py-2.5 text-sm font-extrabold"
          style={{ background: "var(--lime)", color: "#17151f" }}
        >
          Redeem <ArrowIcon />
        </button>
      </div>
    </div>
  );
}

function WeeklyRecapHero({
  squad,
  onRecap,
}: {
  squad: SquadView;
  onRecap: () => void;
}) {
  return (
    <div className="overflow-hidden rounded-[var(--radius-xl)] bg-[var(--card)] p-5">
      <div className="flex items-center gap-3">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
          style={{ background: "var(--ralli)" }}
        >
          <Trophy className="h-5 w-5 text-white" strokeWidth={2} />
        </span>
        <div>
          <p className="text-sm font-bold text-[var(--ink)]">
            Week {squad.weekNumber} recap ready
          </p>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            {squad.weeklyGoalDays} goal-days hit · {squad.seasonWeeksHit}/4 season weeks
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onRecap}
        className="mt-3 text-xs font-bold"
        style={{ color: "var(--lime)" }}
      >
        View full recap <ArrowIcon />
      </button>
    </div>
  );
}

function InactiveBunchHero({
  squad,
  onLog,
  onChat,
  onLeaderboard,
}: {
  squad: SquadView;
  onLog: () => void;
  onChat: () => void;
  onLeaderboard: () => void;
}) {
  const inactive = squad.members.filter(
    (m) => !m.isBot && !m.isYou && !m.checkedInToday,
  ).length;

  return (
    <div className="overflow-hidden rounded-[var(--radius-xl)] bg-[var(--card)] p-5">
      <div className="flex items-start gap-3">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
          style={{ background: "var(--peach-soft)" }}
        >
          <Users className="h-5 w-5 text-[#17151f]" strokeWidth={2} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-bold text-[var(--ink)]">
            {inactive > 0
              ? `${inactive} teammate${inactive > 1 ? "s haven't" : " hasn't"} logged this week`
              : "Quiet week in the bunch"}
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Your score only counts active members — your progress is protected.
          </p>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={onLog}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-sm font-extrabold"
          style={{ background: "var(--lime)", color: "#17151f" }}
        >
          <Camera className="h-3.5 w-3.5" strokeWidth={2.5} />
          Log a meal
        </button>
        <button
          type="button"
          onClick={onChat}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] py-2 text-sm font-bold text-[var(--ink-muted)]"
        >
          <MessageCircle className="h-3.5 w-3.5" strokeWidth={2} />
          Hype the bunch
        </button>
      </div>
      <button
        type="button"
        onClick={onLeaderboard}
        className="mt-3 w-full text-center text-xs font-semibold text-[var(--ralli)]"
      >
        See where you stand <ArrowIcon />
      </button>
    </div>
  );
}

function HeroCard({
  you,
  squad,
  onLog,
  onChat,
  onLeaderboard,
  onRank,
  onRecap,
}: {
  you: Member;
  squad: SquadView;
  onLog: () => void;
  onChat: () => void;
  onLeaderboard: () => void;
  onRank: () => void;
  onRecap: () => void;
}) {
  const state = resolveHeroState(you, squad);

  if (state === "just-logged")
    return <JustLoggedHero you={you} squad={squad} onLog={onLog} />;
  if (state === "in-progress")
    return <InProgressHero you={you} squad={squad} onLog={onLog} />;
  if (state === "goal-complete")
    return <GoalCompleteHero you={you} squad={squad} onLeaderboard={onLeaderboard} />;
  if (state === "reward-unlocked")
    return <RewardUnlockedHero squad={squad} onRank={onRank} />;
  if (state === "weekly-recap")
    return <WeeklyRecapHero squad={squad} onRecap={onRecap} />;
  if (state === "inactive-bunch")
    return (
      <InactiveBunchHero
        squad={squad}
        onLog={onLog}
        onChat={onChat}
        onLeaderboard={onLeaderboard}
      />
    );

  return <DefaultHero you={you} onLog={onLog} />;
}

// ── Solo invitation card ───────────────────────────────────────────────────

function SoloFeedCard({
  sessionCode,
  onLog,
}: {
  sessionCode: string;
  onLog: () => void;
}) {
  return (
    <div className="overflow-hidden rounded-[var(--radius-xl)] bg-[var(--card)]">
      <div className="relative" style={{ height: 140 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={FOOD_SHOTS[3]}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          style={{ filter: "brightness(0.3) blur(2px)", transform: "scale(1.05)" }}
        />
        <div className="relative p-5">
          <p className="text-base font-extrabold text-white">Bring your crew.</p>
          <p className="mt-1 text-xs text-white/65">
            Food&apos;s better with friends.
          </p>
          <button
            type="button"
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2 text-xs font-bold text-white backdrop-blur-sm transition-colors active:bg-white/25"
          >
            Invite friends <ArrowIcon />
          </button>
        </div>
      </div>
      <div className="flex border-t border-[var(--line)] px-5 py-3.5">
        <button
          type="button"
          onClick={onLog}
          className="text-xs font-bold text-[var(--lime)]"
        >
          Log your first meal <ArrowIcon />
        </button>
      </div>
    </div>
  );
}

// ── Objectives banner ──────────────────────────────────────────────────────

function ObjectivesBanner({
  role,
  objectives,
  onComplete,
}: {
  role: DemoRoleDef;
  objectives: DemoObjective[];
  onComplete: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const done = objectives.filter((o) => o.done).length;
  const allDone = done === objectives.length;

  return (
    <div className="mb-4 rounded-[20px] border border-[var(--line)] bg-[var(--surface)]">
      <button
        type="button"
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
        onClick={() => setExpanded((e) => !e)}
      >
        <span className="text-xl">{role.emoji}</span>
        <div className="flex-1">
          <p className="text-sm font-bold text-[var(--ink)]">{role.name}</p>
          <p className="text-xs text-[var(--ink-muted)]">
            {allDone ? "All done!" : `${done}/${objectives.length} objectives`}
          </p>
        </div>
        <span className="text-xs text-[var(--ink-faint)]">{expanded ? "▲" : "▼"}</span>
      </button>
      {expanded && (
        <div className="border-t border-[var(--line)] px-4 pb-3 pt-2 space-y-2">
          {objectives.map((obj) => (
            <button
              key={obj.id}
              type="button"
              disabled={obj.done}
              onClick={() => onComplete(obj.id)}
              className="flex w-full items-start gap-2.5 text-left"
            >
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-[10px] font-bold transition-colors ${
                  obj.done
                    ? "border-[var(--lime)] bg-[var(--lime)] text-[var(--ink-on-bright)]"
                    : "border-[var(--line)] text-transparent"
                }`}
              >
                ✓
              </span>
              <p
                className={`text-sm leading-snug ${
                  obj.done ? "line-through text-[var(--ink-faint)]" : "text-[var(--ink)]"
                }`}
              >
                {obj.text}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main screen ────────────────────────────────────────────────────────────

function SimTimerChip({ simTime }: { simTime: SimTime }) {
  const totalSecs = Math.floor(simTime.msToDayEnd / 1000);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  const timeStr = `${mins}:${String(secs).padStart(2, "0")}`;
  return (
    <div className="mb-4 flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2">
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: simTime.paused ? "var(--peach)" : "var(--lime)" }} />
      <span className="text-xs font-semibold text-[var(--ink)]">
        Day {simTime.currentDay} of 7 · {simTime.dayLabel}
      </span>
      <span className="ml-auto text-xs font-bold text-[var(--ink-muted)]">
        {simTime.paused ? "Paused" : `${timeStr} left`}
      </span>
    </div>
  );
}

function WeeklyGoalCard({ you }: { you: Member }) {
  const cfg = NUTRITION_GOALS[you.nutritionGoalType ?? "protein"];
  const weeklyProtein = you.weeklyProtein ?? 0;
  const weeklyFiber = you.weeklyFiber ?? 0;

  const showProtein = cfg.weeklyProteinTarget > 0;
  const showFiber = cfg.weeklyFiberTarget > 0;

  const proteinPct = showProtein
    ? Math.min(100, Math.round((weeklyProtein / cfg.weeklyProteinTarget) * 100))
    : 0;
  const fiberPct = showFiber
    ? Math.min(100, Math.round((weeklyFiber / cfg.weeklyFiberTarget) * 100))
    : 0;

  return (
    <div className="mb-4 rounded-[var(--radius-xl)] bg-[var(--card)] p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--lime)]">
            Weekly goal
          </p>
          <p className="mt-0.5 text-sm font-semibold text-[var(--ink)]">{cfg.label}</p>
        </div>
        <span className="rounded-full bg-[var(--lime)]/15 px-2.5 py-1 text-xs font-bold text-[var(--lime)]">
          {showProtein && showFiber
            ? `${Math.round((proteinPct + fiberPct) / 2)}%`
            : showProtein
              ? `${proteinPct}%`
              : `${fiberPct}%`}
        </span>
      </div>
      {showProtein && (
        <div className="mt-3">
          <div className="flex justify-between text-[11px] text-[var(--ink-muted)]">
            <span>Protein</span>
            <span className="font-semibold text-[var(--ink)]">
              {weeklyProtein}g / {cfg.weeklyProteinTarget}g
            </span>
          </div>
          <ProgressBar className="mt-1.5 h-2" value={weeklyProtein} max={cfg.weeklyProteinTarget} tone="amber" />
        </div>
      )}
      {showFiber && (
        <div className="mt-2.5">
          <div className="flex justify-between text-[11px] text-[var(--ink-muted)]">
            <span>Fiber</span>
            <span className="font-semibold text-[var(--ink)]">
              {weeklyFiber}g / {cfg.weeklyFiberTarget}g
            </span>
          </div>
          <ProgressBar className="mt-1.5 h-2" value={weeklyFiber} max={cfg.weeklyFiberTarget} tone="purple" />
        </div>
      )}
    </div>
  );
}

export function HomeScreen() {
  const {
    squad,
    you,
    sessionCode,
    sessionStats,
    leaderboardPosition,
    leaderboardTotal,
    goTo,
    sendChat,
    loading,
    reactToPost,
    completeObjective,
  } = useBunch();
  const [chatDraft, setChatDraft] = useState("");

  if (!squad || !you) {
    return (
      <div className="px-5 py-10 text-sm text-[var(--ink-muted)]">Loading…</div>
    );
  }

  const rank = rankFromRp(squad.rankRp ?? DEFAULT_RANK_RP);
  const people = squad.members.filter((m) => !m.isBot);
  const firstName = you.name.split(" ")[0];
  const proteinRemaining = Math.max(0, you.proteinTarget - you.personalProtein);
  const proteinPct = Math.round(
    Math.min(100, (you.personalProtein / Math.max(1, you.proteinTarget)) * 100),
  );
  const timeLeft = timeLeftLabel(squad.competitionEndsAt);

  const showLeaderboard =
    sessionStats?.demoStarted &&
    leaderboardTotal !== null &&
    leaderboardTotal > 1 &&
    leaderboardPosition !== null;

  // Social feed state
  const isSolo = people.length <= 1;
  const mealPosts = [...squad.messages]
    .filter((m) => m.kind === "meal" && m.image)
    .slice(-8)
    .reverse();
  const hasMealPosts = mealPosts.length > 0;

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

  return (
    <div className="animate-rise px-5 pb-8">

      {/* ── HEADER ──────────────────────────────────────────────── */}
      <div className="flex items-center justify-between pb-3 pt-5">
        <div>
          <p className="text-xs text-[var(--ink-faint)]">{todayLabel()}</p>
          <h1 className="mt-0.5 text-[1.4rem] font-extrabold leading-tight text-[var(--ink)]">
            Hey, {firstName}! 👋
          </h1>
        </div>
        <button type="button" onClick={() => goTo("profile")} className="shrink-0">
          <Avatar short={you.short} color={you.color} size="md" />
        </button>
      </div>

      {/* ── CONTEXTUAL HERO ─────────────────────────────────────── */}
      <div className="pb-4">
        <HeroCard
          you={you}
          squad={squad}
          onLog={() => goTo("log")}
          onChat={() => goTo("chat")}
          onLeaderboard={() => goTo("leaderboard")}
          onRank={() => goTo("rank")}
          onRecap={() => goTo("recap")}
        />
      </div>

      {/* ── OBJECTIVES BANNER ───────────────────────────────────── */}
      {squad.myDemoRole && squad.myObjectives && squad.myObjectives.length > 0 && (
        <ObjectivesBanner
          role={squad.myDemoRole}
          objectives={squad.myObjectives}
          onComplete={(id) => void completeObjective(id)}
        />
      )}

      {/* ── SIM TIMER CHIP ──────────────────────────────────────── */}
      {sessionStats?.simTime && (
        <SimTimerChip simTime={sessionStats.simTime} />
      )}

      {/* ── WEEKLY NUTRITION GOAL ───────────────────────────────── */}
      {you.nutritionGoalType && (
        <WeeklyGoalCard you={you} />
      )}

      {/* ── PROTEIN CARD ────────────────────────────────────────── */}
      <div className="pb-4">
        <div className="rounded-[var(--radius-xl)] bg-[var(--card)] p-4">
          <div className="flex items-center gap-4">
            {/* Circular ring */}
            <div className="relative shrink-0">
              <ProteinRing
                value={you.personalProtein}
                max={you.proteinTarget}
                size={80}
              />
              <div className="absolute inset-0 flex items-center justify-center">
                {you.goalDayComplete ? (
                  <CheckCircle2
                    className="h-5 w-5"
                    style={{ color: "var(--lime)" }}
                    strokeWidth={2.5}
                  />
                ) : (
                  <span className="text-xs font-bold text-[var(--ink)]">
                    {proteinPct}%
                  </span>
                )}
              </div>
            </div>

            {/* Text */}
            <div className="min-w-0 flex-1">
              <p className="text-xs text-[var(--ink-muted)]">Today&apos;s protein</p>
              <p className="mt-1 text-3xl font-bold leading-none text-[var(--ink)]">
                {you.personalProtein}
                <span className="text-base font-normal text-[var(--ink-faint)]">g</span>
              </p>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                of {you.proteinTarget}g target
              </p>
              <div className="mt-2.5 flex items-center gap-3">
                {you.goalDayComplete ? (
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold"
                    style={{ background: "var(--lime)", color: "#17151f" }}
                  >
                    <CheckCircle2 className="h-2.5 w-2.5" strokeWidth={2.5} />
                    Goal hit!
                  </span>
                ) : (
                  <span className="text-xs text-[var(--ink-muted)]">
                    {proteinRemaining}g to go
                  </span>
                )}
                {you.mealLogged && (
                  <button
                    type="button"
                    onClick={() => goTo("chat")}
                    className="text-xs font-semibold text-[var(--ralli)]"
                  >
                    View meals <ArrowIcon />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── BUNCH CARD ──────────────────────────────────────────── */}
      <div className="pb-4">
        <button
          type="button"
          onClick={() => goTo("leaderboard")}
          className="w-full rounded-[var(--radius-xl)] bg-[var(--card)] p-4 text-left transition-transform active:scale-[0.99]"
        >
          {/* Top row: badge + name + placement */}
          <div className="flex items-start gap-3">
            <RankBadge
              tier={rank.tier}
              division={rank.isMaster ? undefined : rank.division}
              imgWidth={56}
              imgHeight={42}
            />
            <div className="min-w-0 flex-1">
              <p className="text-base font-bold leading-snug text-[var(--ink)]">
                {squad.name}
              </p>
              <p className="text-xs text-[var(--ink-muted)]">{rank.label}</p>
            </div>
            {showLeaderboard && (
              <div className="shrink-0 text-right">
                <p
                  className="text-2xl font-extrabold leading-none"
                  style={{ color: "var(--lime)" }}
                >
                  #{leaderboardPosition}
                </p>
                <p className="mt-0.5 text-[10px] text-[var(--ink-muted)]">
                  of {leaderboardTotal}
                </p>
              </div>
            )}
          </div>

          {/* Score row */}
          <div className="mt-4 flex items-end justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-faint)]">
                Bunch score
              </p>
              <p className="mt-0.5 text-3xl font-extrabold leading-none text-[var(--ink)]">
                {squad.competitiveScore}
                <span className="text-base font-normal text-[var(--ink-faint)]">
                  /100
                </span>
              </p>
            </div>
            {timeLeft && (
              <p className="pb-1 text-xs text-[var(--ink-muted)]">{timeLeft}</p>
            )}
          </div>
          <ProgressBar
            className="mt-2"
            value={squad.competitiveScore}
            max={100}
            tone="purple"
          />

          {/* Bottom row: avatars + standings CTA */}
          <div className="mt-3 flex items-center justify-between border-t border-[var(--line)] pt-3">
            {/* Avatars */}
            {people.length <= 1 ? (
              <div className="flex items-center gap-2">
                <Avatar short={you.short} color={you.color} size="sm" />
                <span className="text-xs text-[var(--ink-faint)]">Just you so far</span>
              </div>
            ) : (
              <div className="flex -space-x-2">
                {people.slice(0, 5).map((m) => (
                  <div
                    key={m.id}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[9px] font-bold text-white ring-2 ring-[var(--card)]"
                    style={{ backgroundColor: m.color }}
                  >
                    {m.short}
                  </div>
                ))}
                {people.length > 5 && (
                  <div className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface)] text-[9px] font-bold text-[var(--ink-muted)] ring-2 ring-[var(--card)]">
                    +{people.length - 5}
                  </div>
                )}
              </div>
            )}
            <span className="text-xs font-semibold text-[var(--ralli)]">
              View standings <ArrowIcon />
            </span>
          </div>
        </button>
      </div>

      {/* ── SOCIAL FEED ─────────────────────────────────────────── */}
      <div className="pb-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-[var(--ink)]">
            What everyone&apos;s eating
          </p>
          {squad.mealIdeas.length > 0 && (
            <button
              type="button"
              onClick={() => goTo("quest")}
              className="text-xs font-semibold text-[var(--ralli)]"
            >
              Cookbook <ArrowIcon />
            </button>
          )}
        </div>

        {/* State 1: solo user, no photos */}
        {isSolo && !hasMealPosts ? (
          <SoloFeedCard sessionCode={sessionCode} onLog={() => goTo("log")} />
        ) : !hasMealPosts ? (
          /* State 2: multi-member, no shared photos */
          <div className="rounded-[var(--radius-xl)] border border-dashed border-[var(--line)] px-5 py-8 text-center">
            <p className="text-sm font-semibold text-[var(--ink-muted)]">
              {you.mealLogged
                ? "Be the first to share a plate."
                : "Nothing on the table yet."}
            </p>
            <p className="mt-1.5 text-xs text-[var(--ink-faint)]">
              {you.mealLogged
                ? "Your meal is logged — tap share to show your bunch."
                : "Log a meal and show your bunch what you're eating."}
            </p>
            {!you.mealLogged && (
              <button
                type="button"
                onClick={() => goTo("log")}
                className="mt-5 inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-extrabold"
                style={{ background: "var(--lime)", color: "#17151f" }}
              >
                <Camera className="h-3 w-3" strokeWidth={2.5} />
                Log first meal
              </button>
            )}
          </div>
        ) : (
          /* State 3: has shared photos — photo-first grid */
          <div className="grid grid-cols-2 gap-3">
            {mealPosts.map((msg) => (
              <div
                key={msg.id}
                className="overflow-hidden rounded-[var(--radius-lg)] bg-[var(--card)]"
              >
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={msg.image}
                    alt={msg.mealTitle || "meal"}
                    className="aspect-square w-full object-cover"
                  />
                  {(() => {
                    const heartReactors = msg.reactions?.["❤️"] ?? [];
                    const hearted = heartReactors.includes(you.id);
                    return (
                      <button
                        type="button"
                        onClick={() => void reactToPost(msg.id, "❤️")}
                        className={`absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full backdrop-blur-sm transition-colors ${
                          hearted ? "bg-red-500/80" : "bg-black/50"
                        }`}
                        aria-label="Like"
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${hearted ? "fill-white text-white" : "text-white"}`}
                          strokeWidth={2}
                        />
                      </button>
                    );
                  })()}
                  <div
                    className="absolute bottom-2 left-2 inline-flex h-7 w-7 items-center justify-center rounded-full text-[9px] font-bold text-white ring-[1.5px] ring-white/40"
                    style={{ backgroundColor: msg.authorColor }}
                  >
                    {msg.authorShort}
                  </div>
                  {msg.verificationState === "flagged" && (
                    <div className="absolute left-2 top-2 flex items-center gap-0.5 rounded-full bg-amber-400/90 px-1.5 py-0.5">
                      <AlertTriangle className="h-2.5 w-2.5 text-[#17151f]" strokeWidth={2.5} />
                      <span className="text-[8px] font-extrabold text-[#17151f]">Review</span>
                    </div>
                  )}
                  {msg.authorTitle && (
                    <div className="absolute bottom-2 right-2 rounded-full bg-black/60 px-1.5 py-0.5 text-[8px] font-bold text-[var(--lime)] backdrop-blur-sm">
                      {TITLES[msg.authorTitle].emoji}
                    </div>
                  )}
                </div>
                <div className="px-3 pb-3 pt-2">
                  <p className="truncate text-xs font-semibold text-[var(--ink)]">
                    {msg.mealTitle || "Meal"}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[var(--ink-muted)]">
                    {msg.authorId === you.id ? "You" : msg.authorName}
                    {msg.authorId === you.id && typeof msg.protein === "number" ? ` · +${msg.protein}g` : ""}
                    {(() => {
                      const total = Object.values(msg.reactions ?? {}).reduce((s, arr) => s + arr.length, 0);
                      return total > 0 ? ` · ❤️ ${total}` : "";
                    })()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── BUNCH CHAT ──────────────────────────────────────────── */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageCircle
              className="h-4 w-4 text-[var(--ink-muted)]"
              strokeWidth={2}
            />
            <p className="text-sm font-semibold text-[var(--ink)]">Bunch chat</p>
          </div>
          <button
            type="button"
            onClick={() => goTo("chat")}
            className="text-xs font-semibold text-[var(--ralli)]"
          >
            View all <ArrowIcon />
          </button>
        </div>

        {lastChatMsg ? (
          <button
            type="button"
            onClick={() => goTo("chat")}
            className="mb-3 flex w-full items-start gap-2.5 text-left"
          >
            <div
              className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[9px] font-bold text-white"
              style={{ backgroundColor: lastChatMsg.authorColor }}
            >
              {lastChatMsg.authorShort}
            </div>
            <div className="min-w-0 flex-1 rounded-[var(--radius-md)] bg-[var(--surface)] px-3 py-2">
              <p className="text-xs font-semibold text-[var(--ink-muted)]">
                {lastChatMsg.authorId === you.id ? "You" : lastChatMsg.authorName}
              </p>
              <p className="line-clamp-1 mt-0.5 text-xs text-[var(--ink-muted)]">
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
          <button
            type="button"
            onClick={() => goTo("chat")}
            className="mb-3 flex w-full items-center gap-3 rounded-[var(--radius-md)] border border-dashed border-[var(--line)] px-4 py-3 text-left"
          >
            <MessageCircle
              className="h-4 w-4 shrink-0 text-[var(--ink-faint)]"
              strokeWidth={1.5}
            />
            <p className="text-sm text-[var(--ink-faint)]">
              Be the first to say something…
            </p>
          </button>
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
            className="min-w-0 flex-1 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--ink)] outline-none placeholder:text-[var(--ink-faint)] focus:border-[var(--ralli)]"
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
