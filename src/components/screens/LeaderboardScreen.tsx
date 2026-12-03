"use client";

import { ProgressBar, ScreenHeader } from "@/components/ui";
import { useBunch } from "@/lib/bunch-context";
import { type LiveSquadCard } from "@/lib/types";
import { Globe, Trophy, Users } from "lucide-react";
import { useEffect, useState } from "react";

type Tab = "bunch" | "league" | "global";

export function LeaderboardScreen() {
  const { squad, you, sessionCode, goTo } = useBunch();
  const [tab, setTab] = useState<Tab>("bunch");
  const [leagueSquads, setLeagueSquads] = useState<LiveSquadCard[] | null>(null);
  const [leagueFetching, setLeagueFetching] = useState(false);

  useEffect(() => {
    if (tab !== "league") return;
    setLeagueFetching(true);
    fetch(`/api/live?session=${encodeURIComponent(sessionCode)}`)
      .then((r) => r.json())
      .then((data: { squads?: LiveSquadCard[] }) => {
        setLeagueSquads(data.squads ?? []);
      })
      .catch(() => setLeagueSquads([]))
      .finally(() => setLeagueFetching(false));
  }, [tab, sessionCode]);

  if (!squad || !you) return null;

  const people = squad.members.filter((m) => !m.isBot);
  const rankedMembers = [...people].sort((a, b) => {
    const aRate = a.goalDaysPlanned > 0 ? a.goalDaysDone / a.goalDaysPlanned : 0;
    const bRate = b.goalDaysPlanned > 0 ? b.goalDaysDone / b.goalDaysPlanned : 0;
    if (bRate !== aRate) return bRate - aRate;
    return b.personalProtein - a.personalProtein;
  });

  return (
    <div className="px-4 pb-10 pt-5 animate-rise">
      <ScreenHeader
        title="Leaderboard"
        subtitle={`${squad.name} · session rankings`}
        onBack={() => goTo("home")}
      />

      {/* Tab switcher */}
      <div className="flex gap-1 rounded-[var(--radius-md)] bg-[var(--surface)] p-1">
        {(
          [
            { id: "bunch", label: "Bunch", icon: Users },
            { id: "league", label: "League", icon: Trophy },
            { id: "global", label: "Global", icon: Globe },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-sm)] py-2 text-xs font-bold transition-colors ${
              tab === id
                ? "bg-[var(--card)] text-[var(--ink)]"
                : "text-[var(--ink-faint)]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* ── BUNCH TAB ── */}
      {tab === "bunch" && (
        <div className="mt-4 space-y-2">
          <p className="text-xs font-semibold text-[var(--ink-faint)]">
            Goal-day completion · {squad.name}
          </p>
          {rankedMembers.map((m, i) => {
            const rate =
              m.goalDaysPlanned > 0
                ? Math.round((m.goalDaysDone / m.goalDaysPlanned) * 100)
                : 0;
            const isYou = m.id === you.id;
            return (
              <div
                key={m.id}
                className={`flex items-center gap-3 rounded-[var(--radius-md)] border px-3 py-3 ${
                  isYou
                    ? "border-[var(--ralli)] bg-[var(--surface)]"
                    : "border-[var(--line)] bg-[var(--card-solid)]"
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
                    i === 0
                      ? "bg-[#F5C518] text-[#17151f]"
                      : i === 1
                        ? "bg-[#C0C7D1] text-[#17151f]"
                        : i === 2
                          ? "bg-[#CD7F32] text-white"
                          : "bg-white/10 text-[var(--ink-muted)]"
                  }`}
                >
                  {i + 1}
                </span>
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                  style={{ backgroundColor: m.color }}
                >
                  {m.short}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[var(--ink)]">
                    {isYou ? "You" : m.name}
                    {isYou && (
                      <span className="ml-1.5 text-[10px] font-bold text-[var(--ralli)]">
                        you
                      </span>
                    )}
                  </p>
                  <div className="mt-1">
                    <ProgressBar
                      value={m.goalDaysDone}
                      max={Math.max(1, m.goalDaysPlanned)}
                      tone="amber"
                    />
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-display text-xl leading-none text-[var(--ink)]">
                    {rate}%
                  </p>
                  <p className="mt-0.5 text-[10px] text-[var(--ink-faint)]">
                    {m.goalDaysDone}/{m.goalDaysPlanned}d
                  </p>
                </div>
              </div>
            );
          })}

          {rankedMembers.length === 0 && (
            <div className="mt-6 text-center">
              <p className="text-sm text-[var(--ink-muted)]">
                No teammates yet.
              </p>
              <p className="mt-1 text-xs text-[var(--ink-faint)]">
                Invite friends to fill your bunch.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── LEAGUE TAB ── */}
      {tab === "league" && (
        <div className="mt-4">
          {leagueFetching ? (
            <p className="mt-8 text-center text-xs text-[var(--ink-faint)]">
              Loading…
            </p>
          ) : !leagueSquads || leagueSquads.length === 0 ? (
            <div className="mt-10 flex flex-col items-center text-center px-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--surface)]">
                <Trophy className="h-7 w-7 text-[var(--ink-faint)]" />
              </div>
              <p className="mt-4 font-display text-xl text-[var(--ink)]">
                No other bunches yet
              </p>
              <p className="mt-2 text-sm text-[var(--ink-muted)]">
                League board fills as more people join the session.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--ink-faint)]">
                Bunches in this session · ranked by XP
              </p>
              {leagueSquads.map((s, i) => {
                const isMySquad = s.id === squad.id;
                const weekPct = Math.round(
                  (s.weeklyGoalDays / Math.max(1, s.weeklyGoalTarget)) * 100,
                );
                return (
                  <div
                    key={s.id}
                    className={`flex items-center gap-3 rounded-[var(--radius-md)] border px-3 py-3 ${
                      isMySquad
                        ? "border-[var(--ralli)] bg-[var(--surface)]"
                        : "border-[var(--line)] bg-[var(--card-solid)]"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
                        i === 0
                          ? "bg-[#F5C518] text-[#17151f]"
                          : i === 1
                            ? "bg-[#C0C7D1] text-[#17151f]"
                            : i === 2
                              ? "bg-[#CD7F32] text-white"
                              : "bg-white/10 text-[var(--ink-muted)]"
                      }`}
                    >
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[var(--ink)]">
                        {s.name}
                        {isMySquad && (
                          <span className="ml-1.5 text-[10px] font-bold text-[var(--ralli)]">
                            you
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-[var(--ink-faint)]">
                        {s.rankLabel} · {weekPct}% weekly · {s.memberCount}{" "}
                        {s.memberCount === 1 ? "member" : "members"}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-display text-xl leading-none text-[var(--ink)]">
                        {s.rankPoints}
                      </p>
                      <p className="mt-0.5 text-[10px] text-[var(--ink-faint)]">
                        XP
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── GLOBAL TAB ── */}
      {tab === "global" && (
        <div className="mt-10 flex flex-col items-center px-4 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--surface)]">
            <Globe className="h-8 w-8 text-[var(--ink-faint)]" />
          </div>
          <p className="mt-4 font-display text-2xl text-[var(--ink)]">
            Coming this season
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
            Global rankings open after Week 4. Keep logging to qualify — your
            bunch&apos;s consistency score will count.
          </p>
          <div className="mt-6 w-full rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] px-4 py-4 text-left">
            <p className="text-xs font-semibold text-[var(--ink-faint)]">
              How global scoring works
            </p>
            <ul className="mt-2 space-y-1.5 text-xs text-[var(--ink-muted)]">
              <li>· Goal-days completed ÷ eligible × 100 = consistency score</li>
              <li>· Shared meals add bonus points</li>
              <li>· All 4-week participants qualify</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
