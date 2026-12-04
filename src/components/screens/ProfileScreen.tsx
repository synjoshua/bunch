"use client";

import { Avatar, Button, ProgressBar, SectionCard } from "@/components/ui";
import { useBunch } from "@/lib/bunch-context";
import { DEFAULT_RANK_RP, TITLES, rankFromRp, type TitleId } from "@/lib/types";
import { Bell, BellOff, CalendarDays, LogOut, Trophy } from "lucide-react";

export function ProfileScreen() {
  const { you, squad, sessionCode, goTo, leaveSession, sessionStats, equipTitle, setAnnouncementsEnabled } =
    useBunch();

  if (!you || !squad) return null;

  const people = squad.members.filter((m) => !m.isBot);
  const rank = rankFromRp(squad.rankRp ?? DEFAULT_RANK_RP);
  const proteinPct = Math.min(
    100,
    Math.round((you.personalProtein / Math.max(1, you.proteinTarget)) * 100),
  );

  const unlockedTitles = squad.myUnlockedTitles ?? [];
  const equippedTitle = squad.myEquippedTitle ?? null;
  const myXp = squad.myXp ?? 0;
  const announcementsEnabled = squad.myAnnouncementsEnabled !== false;

  const ALL_TITLE_IDS = Object.keys(TITLES) as TitleId[];

  return (
    <div className="px-5 pb-8 pt-6 animate-rise">
      <p className="text-sm font-semibold text-[var(--peach)]">
        Your profile
      </p>
      <div className="mt-3 flex items-center gap-3">
        <Avatar short={you.short} color={you.color} size="lg" ring />
        <div className="min-w-0">
          <h1 className="font-display text-3xl leading-none text-[var(--ink)]">
            {you.name}
          </h1>
          {equippedTitle && (
            <p className="mt-0.5 text-sm font-semibold text-[var(--lime)]">
              {TITLES[equippedTitle].emoji} {TITLES[equippedTitle].name}
            </p>
          )}
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            {squad.name} · code {sessionCode}
          </p>
        </div>
      </div>

      <SectionCard className="mt-5 p-4" glass={false}>
        <p className="text-xs font-semibold text-[var(--ink-faint)]">
          Today&apos;s protein
        </p>
        <p className="mt-1 font-display text-3xl text-[var(--ink)]">
          {Math.min(you.personalProtein, you.proteinTarget + 40)}
          <span className="text-lg text-[var(--ink-muted)]">
            /{you.proteinTarget}g
          </span>
        </p>
        <ProgressBar
          className="mt-3"
          value={you.personalProtein}
          max={Math.max(1, you.proteinTarget)}
          tone="amber"
        />
        <p className="mt-2 text-xs text-[var(--ink-muted)]">
          {you.mealLogged
            ? you.goalDayComplete
              ? "Goal-day complete — nice work."
              : `${proteinPct}% of today's target`
            : "Log a meal to start today's goal."}
        </p>
        {!you.mealLogged ? (
          <Button
            className="mt-3 w-full rounded-full"
            variant="lime"
            onClick={() => goTo("log")}
          >
            Log a meal
          </Button>
        ) : null}
      </SectionCard>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <SectionCard className="p-4" glass={false}>
          <Trophy className="h-4 w-4 text-[var(--lime)]" />
          <p className="mt-2 text-xs text-[var(--ink-faint)]">Bunch medal</p>
          <p className="font-display text-xl text-[var(--ink)]">{rank.label}</p>
          <p className="text-[11px] text-[var(--ink-muted)]">
            {squad.rankRp ?? 0} RP
            {rank.reward > 0
              ? " · gift card unlocked"
              : " · earn RP to climb"}
          </p>
        </SectionCard>
        <SectionCard className="p-4" glass={false}>
          <CalendarDays className="h-4 w-4 text-[var(--peach)]" />
          <p className="mt-2 text-xs text-[var(--ink-faint)]">Your week</p>
          <p className="font-display text-xl text-[var(--ink)]">
            {you.goalDaysDone}/{you.goalDaysPlanned}
          </p>
          <p className="text-[11px] text-[var(--ink-muted)]">goal-days done</p>
        </SectionCard>
      </div>

      {/* ── Titles ── */}
      <SectionCard className="mt-3 p-4" glass={false}>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-bold text-[var(--ink)]">Your titles</p>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {unlockedTitles.length}/{ALL_TITLE_IDS.length} unlocked · {myXp} XP
            </p>
          </div>
          <button
            type="button"
            onClick={() => void setAnnouncementsEnabled(!announcementsEnabled)}
            className="flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-[10px] font-semibold text-[var(--ink-muted)]"
            title={announcementsEnabled ? "Disable Bunch Bot announcements" : "Enable Bunch Bot announcements"}
          >
            {announcementsEnabled ? <Bell className="h-3 w-3" /> : <BellOff className="h-3 w-3" />}
            {announcementsEnabled ? "Alerts on" : "Alerts off"}
          </button>
        </div>

        {unlockedTitles.length > 0 && (
          <div className="mt-3 space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-faint)]">Unlocked</p>
            {unlockedTitles.map((tid) => {
              const def = TITLES[tid];
              const isEquipped = equippedTitle === tid;
              return (
                <div
                  key={tid}
                  className={`flex items-center gap-2.5 rounded-[14px] border px-3 py-2 ${
                    isEquipped
                      ? "border-[var(--lime)]/50 bg-[var(--lime)]/10"
                      : "border-[var(--line)] bg-[var(--surface)]"
                  }`}
                >
                  <span className="text-lg">{def.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[var(--ink)]">{def.name}</p>
                    <p className="text-[10px] text-[var(--ink-faint)]">{def.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void equipTitle(isEquipped ? null : tid)}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                      isEquipped
                        ? "bg-[var(--lime)]/20 text-[var(--lime)]"
                        : "bg-[var(--surface)] border border-[var(--line)] text-[var(--ink-muted)]"
                    }`}
                  >
                    {isEquipped ? "Equipped" : "Equip"}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Locked titles */}
        {ALL_TITLE_IDS.filter((t) => !unlockedTitles.includes(t)).length > 0 && (
          <div className="mt-3 space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-faint)]">Locked</p>
            {ALL_TITLE_IDS.filter((t) => !unlockedTitles.includes(t)).map((tid) => {
              const def = TITLES[tid];
              return (
                <div
                  key={tid}
                  className="flex items-center gap-2.5 rounded-[14px] border border-[var(--line)] bg-[var(--surface)] px-3 py-2 opacity-60"
                >
                  <span className="text-lg grayscale">{def.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[var(--ink-muted)]">{def.name}</p>
                    <p className="text-[10px] text-[var(--ink-faint)]">{def.hint}</p>
                  </div>
                  <span className="shrink-0 text-[10px] font-bold text-[var(--ink-faint)]">+{def.xpReward} XP</span>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      <SectionCard className="mt-3 p-4" glass={false}>
        <p className="text-sm font-bold text-[var(--ink)]">Your bunch</p>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          {people.length} classmates
          {sessionStats ? ` · ${sessionStats.humanCount} in the room` : ""}
        </p>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {people.map((m) => (
            <div key={m.id} className="w-14 shrink-0 text-center">
              <Avatar short={m.short} color={m.color} size="md" />
              <p className="mt-1 truncate text-[10px] font-semibold text-[var(--ink)]">
                {m.isYou ? "You" : m.name}
              </p>
              {m.equippedTitle && (
                <p className="text-[9px] text-[var(--ink-faint)]">
                  {TITLES[m.equippedTitle].emoji}
                </p>
              )}
            </div>
          ))}
        </div>
      </SectionCard>

      <Button
        className="mt-4 w-full"
        variant="secondary"
        onClick={() => goTo("recap")}
      >
        Weekly recap
      </Button>
      <Button
        className="mt-2 w-full"
        variant="secondary"
        onClick={() => goTo("rank")}
      >
        Rewards & ranks
      </Button>
      <Button
        className="mt-2 w-full"
        variant="secondary"
        onClick={() => goTo("quest")}
      >
        Shared meals / recipes
      </Button>

      <button
        type="button"
        onClick={leaveSession}
        className="mt-6 flex w-full items-center justify-center gap-2 text-sm font-semibold text-[var(--ink-muted)]"
      >
        <LogOut className="h-4 w-4" />
        Leave bunch / switch name
      </button>
    </div>
  );
}
