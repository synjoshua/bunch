"use client";

import { RankBadge } from "@/components/RankBadge";
import { ProgressBar, ScreenHeader } from "@/components/ui";
import { useBunch } from "@/lib/bunch-context";
import { rankFromRp, type LiveSquadCard } from "@/lib/types";
import { Globe, Trophy, Users } from "lucide-react";
import { useEffect, useState } from "react";

type Tab = "bunch" | "global";

function PlacementBadge({ place }: { place: number }) {
  const cls =
    place === 1
      ? "bg-[#F5C518] text-[#17151f]"
      : place === 2
        ? "bg-[#C0C7D1] text-[#17151f]"
        : place === 3
          ? "bg-[#CD7F32] text-white"
          : "bg-white/10 text-[var(--ink-muted)]";
  return (
    <span
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${cls}`}
    >
      {place}
    </span>
  );
}

export function LeaderboardScreen() {
  const { squad, you, sessionCode, goTo } = useBunch();
  const [tab, setTab] = useState<Tab>("bunch");
  const [globalSquads, setGlobalSquads] = useState<LiveSquadCard[] | null>(null);

  useEffect(() => {
    if (tab !== "global") return;
    const load = () => {
      fetch(`/api/live?session=${encodeURIComponent(sessionCode)}`)
        .then((r) => r.json())
        .then((data: { squads?: LiveSquadCard[] }) =>
          setGlobalSquads(data.squads ?? []),
        )
        .catch(() => setGlobalSquads([]));
    };
    load();
    const id = window.setInterval(load, 2000);
    return () => window.clearInterval(id);
  }, [tab, sessionCode]);

  if (!squad || !you) return null;

  const allMembers = [...squad.members].sort(
    (a, b) => b.individualScore - a.individualScore,
  );
  const withPlacement = allMembers.map((m) => ({
    ...m,
    placement:
      allMembers.filter((o) => o.individualScore > m.individualScore).length + 1,
  }));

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
            { id: "bunch" as const, label: "My Bunch", icon: Users },
            { id: "global" as const, label: "Global", icon: Globe },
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

      {/* ── MY BUNCH TAB ── */}
      {tab === "bunch" && (
        <div className="mt-4 space-y-2">
          {/* Collective score */}
          <div className="rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--card-solid)] px-3 py-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[var(--ink-faint)]">
                Bunch score
              </p>
              <p className="font-display text-2xl leading-none text-[var(--ink)]">
                {squad.competitiveScore}
                <span className="text-sm text-[var(--ink-muted)]">/100</span>
              </p>
            </div>
            <ProgressBar
              className="mt-2"
              value={squad.competitiveScore}
              max={100}
              tone="purple"
            />
          </div>

          <p className="pt-1 text-xs font-semibold text-[var(--ink-faint)]">
            Individual progress · {squad.name}
          </p>

          {withPlacement.map((m) => {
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
                <PlacementBadge place={m.placement} />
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
                    {m.isBot && !isYou && (
                      <span className="ml-1.5 text-[10px] text-[var(--ink-faint)]">
                        demo
                      </span>
                    )}
                    {m.competitiveOptOut && (
                      <span className="ml-1.5 text-[10px] text-[var(--peach)]">
                        opted out
                      </span>
                    )}
                  </p>
                  <div className="mt-1">
                    <ProgressBar value={m.individualScore} max={100} tone="amber" />
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-display text-xl leading-none text-[var(--ink)]">
                    {Math.round(m.individualScore)}%
                  </p>
                  <p className="mt-0.5 text-[10px] text-[var(--ink-faint)]">
                    {m.personalProtein}g
                  </p>
                </div>
              </div>
            );
          })}

          {withPlacement.length === 0 && (
            <div className="mt-6 text-center">
              <p className="text-sm text-[var(--ink-muted)]">No teammates yet.</p>
              <p className="mt-1 text-xs text-[var(--ink-faint)]">
                Invite friends to fill your bunch.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── GLOBAL TAB ── */}
      {tab === "global" && (
        <div className="mt-4 space-y-2">
          <p className="text-xs font-semibold text-[var(--ink-faint)]">
            Ranked by nutrition progress · this session
          </p>

          {globalSquads === null ? (
            <p className="mt-8 text-center text-xs text-[var(--ink-faint)]">
              Loading…
            </p>
          ) : globalSquads.length === 0 ? (
            <div className="mt-10 flex flex-col items-center px-4 text-center">
              <Globe className="h-10 w-10 text-[var(--ink-faint)]" />
              <p className="mt-4 font-display text-xl text-[var(--ink)]">
                No other bunches yet
              </p>
              <p className="mt-2 text-sm text-[var(--ink-muted)]">
                Global board fills as more people join.
              </p>
            </div>
          ) : (
            [...globalSquads]
              .sort((a, b) => b.competitiveScore - a.competitiveScore)
              .map((s, i) => {
                const isMySquad = s.id === squad.id;
                const squadRank = rankFromRp(s.rankRp);
                return (
                  <div
                    key={s.id}
                    className={`flex items-center gap-3 rounded-[var(--radius-md)] border px-3 py-3 ${
                      isMySquad
                        ? "border-[var(--ralli)] bg-[var(--surface)]"
                        : "border-[var(--line)] bg-[var(--card-solid)]"
                    }`}
                  >
                    <PlacementBadge place={i + 1} />
                    <RankBadge
                      tier={squadRank.tier}
                      division={squadRank.isMaster ? undefined : squadRank.division}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[var(--ink)]">
                        {s.name}
                        {isMySquad && (
                          <span className="ml-1.5 text-[10px] font-bold text-[var(--ralli)]">
                            you
                          </span>
                        )}
                        {s.isFirstPlace && (
                          <Trophy className="ml-1.5 inline h-3 w-3 text-[var(--lime)]" />
                        )}
                      </p>
                      <div className="mt-1">
                        <ProgressBar
                          value={s.competitiveScore}
                          max={100}
                          tone="purple"
                        />
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-display text-xl leading-none text-[var(--ink)]">
                        {s.competitiveScore}
                      </p>
                      <p className="mt-0.5 text-[10px] text-[var(--ink-faint)]">
                        /100 pts
                      </p>
                    </div>
                  </div>
                );
              })
          )}
        </div>
      )}
    </div>
  );
}
