"use client";

import { RankBadge } from "@/components/RankBadge";
import { ProgressBar, ScreenHeader } from "@/components/ui";
import { useBunch } from "@/lib/bunch-context";
import { TITLES, rankFromRp, type LiveSquadCard } from "@/lib/types";
import { AlertTriangle, Flag, Globe, Trophy, Users } from "lucide-react";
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
  const { squad, you, sessionCode, goTo, completeObjective } = useBunch();
  const [tab, setTab] = useState<Tab>("bunch");
  const [globalSquads, setGlobalSquads] = useState<LiveSquadCard[] | null>(null);

  // Auto-complete the "check-scores" objective on first view
  useEffect(() => {
    const obj = you?.objectives?.find((o) => o.id === "check-scores" && !o.done);
    if (obj) void completeObjective("check-scores");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    <div className="px-5 pb-10 pt-5 animate-rise">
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
          {/* Integrity warning banner */}
          {squad.integrityStatus === "disqualified" && (
            <div className="flex items-start gap-2 rounded-[var(--radius-md)] border border-red-500/40 bg-red-500/10 px-3 py-2.5">
              <Flag className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
              <div>
                <p className="text-xs font-bold text-red-400">Disqualified from competition</p>
                <p className="mt-0.5 text-[10px] text-[var(--ink-muted)]">This bunch will not receive RP at finalization.</p>
              </div>
            </div>
          )}
          {squad.integrityStatus === "under-review" && (
            <div className="flex items-start gap-2 rounded-[var(--radius-md)] border border-amber-400/40 bg-amber-400/10 px-3 py-2.5">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <div>
                <p className="text-xs font-bold text-amber-400">Integrity review in progress</p>
                <p className="mt-0.5 text-[10px] text-[var(--ink-muted)]">
                  {squad.flaggedMemberCount} meal{squad.flaggedMemberCount !== 1 ? "s" : ""} flagged for review.
                  RP eligibility may be affected.
                </p>
              </div>
            </div>
          )}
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
            Weekly goal · {squad.name}
          </p>

          {withPlacement.map((m) => {
            const isYou = m.id === you.id;
            const isFlagged = squad.flaggedMemberIds?.includes(m.id) ?? false;
            return (
              <div
                key={m.id}
                className={`flex items-center gap-3 rounded-[var(--radius-md)] border px-3 py-3 ${
                  isYou
                    ? "border-[var(--ralli)] bg-[var(--surface)]"
                    : isFlagged
                      ? "border-amber-400/30 bg-[var(--card-solid)]"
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
                    {isFlagged && (
                      <span className="ml-1.5 text-[10px] text-amber-400">
                        flagged
                      </span>
                    )}
                  </p>
                  {m.equippedTitle && (
                    <p className="text-[10px] text-[var(--lime)]">
                      {TITLES[m.equippedTitle].emoji} {TITLES[m.equippedTitle].name}
                    </p>
                  )}
                  <div className="mt-1">
                    <ProgressBar value={m.individualScore} max={100} tone="amber" />
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-display text-xl leading-none text-[var(--ink)]">
                    {Math.round(m.individualScore)}%
                  </p>
                  <p className="mt-0.5 text-[10px] text-[var(--ink-faint)]">
                    {m.nutritionGoalType === "fiber"
                      ? `${m.weeklyFiber ?? 0}g fiber`
                      : m.nutritionGoalType === "balanced"
                        ? `P ${m.weeklyProtein ?? 0}g`
                        : `${m.weeklyProtein ?? m.personalProtein}g`}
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
            (() => {
              const eligible = [...globalSquads]
                .filter((s) => !s.integrityStatus || s.integrityStatus === "ok")
                .sort((a, b) => b.competitiveScore - a.competitiveScore);
              const underReview = globalSquads.filter((s) => s.integrityStatus === "under-review");
              const disqualified = globalSquads.filter((s) => s.integrityStatus === "disqualified");

              const renderCard = (s: LiveSquadCard, place: number, dimmed = false) => {
                const isMySquad = s.id === squad.id;
                const squadRank = rankFromRp(s.rankRp);
                return (
                  <div
                    key={s.id}
                    className={`flex items-center gap-3 rounded-[var(--radius-md)] border px-3 py-3 ${
                      isMySquad
                        ? "border-[var(--ralli)] bg-[var(--surface)]"
                        : dimmed
                          ? "border-[var(--line)] bg-[var(--card-solid)] opacity-70"
                          : "border-[var(--line)] bg-[var(--card-solid)]"
                    }`}
                  >
                    <PlacementBadge place={place} />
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
                        <ProgressBar value={s.competitiveScore} max={100} tone="purple" />
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-display text-xl leading-none text-[var(--ink)]">
                        {s.competitiveScore}
                      </p>
                      <p className="mt-0.5 text-[10px] text-[var(--ink-faint)]">/100 pts</p>
                    </div>
                  </div>
                );
              };

              return (
                <>
                  {eligible.map((s, i) => renderCard(s, i + 1))}

                  {underReview.length > 0 && (
                    <>
                      <div className="flex items-center gap-2 pt-2">
                        <AlertTriangle className="h-3 w-3 text-amber-400" />
                        <p className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                          Under review
                        </p>
                      </div>
                      {underReview.map((s) => {
                        const isMySquad = s.id === squad.id;
                        const squadRank = rankFromRp(s.rankRp);
                        return (
                          <div
                            key={s.id}
                            className={`flex items-center gap-3 rounded-[var(--radius-md)] border px-3 py-3 ${
                              isMySquad
                                ? "border-amber-400/50 bg-amber-400/5"
                                : "border-amber-400/20 bg-[var(--card-solid)]"
                            }`}
                          >
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center">
                              <AlertTriangle className="h-4 w-4 text-amber-400" />
                            </div>
                            <RankBadge
                              tier={squadRank.tier}
                              division={squadRank.isMaster ? undefined : squadRank.division}
                              size="sm"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-[var(--ink)]">
                                {s.name}
                                {isMySquad && (
                                  <span className="ml-1.5 text-[10px] font-bold text-[var(--ralli)]">you</span>
                                )}
                                <span className="ml-1.5 text-[10px] text-amber-400">review</span>
                              </p>
                              <div className="mt-1">
                                <ProgressBar value={s.competitiveScore} max={100} tone="amber" />
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="font-display text-xl leading-none text-[var(--ink-muted)]">
                                {s.competitiveScore}
                              </p>
                              <p className="mt-0.5 text-[10px] text-amber-400">pending</p>
                            </div>
                          </div>
                        );
                      })}
                    </>
                  )}

                  {disqualified.length > 0 && (
                    <>
                      <div className="flex items-center gap-2 pt-2">
                        <Flag className="h-3 w-3 text-red-400" />
                        <p className="text-[10px] font-bold uppercase tracking-wider text-red-400">
                          Disqualified
                        </p>
                      </div>
                      {disqualified.map((s) => {
                        const isMySquad = s.id === squad.id;
                        const squadRank = rankFromRp(s.rankRp);
                        return (
                          <div
                            key={s.id}
                            className={`flex items-center gap-3 rounded-[var(--radius-md)] border px-3 py-3 opacity-60 ${
                              isMySquad
                                ? "border-red-500/40 bg-red-500/5"
                                : "border-red-500/20 bg-[var(--card-solid)]"
                            }`}
                          >
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center">
                              <Flag className="h-4 w-4 text-red-400" />
                            </div>
                            <RankBadge
                              tier={squadRank.tier}
                              division={squadRank.isMaster ? undefined : squadRank.division}
                              size="sm"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-[var(--ink-muted)] line-through">
                                {s.name}
                                {isMySquad && (
                                  <span className="ml-1.5 text-[10px] font-bold text-[var(--ralli)] no-underline">you</span>
                                )}
                              </p>
                              <p className="text-[10px] text-red-400">Disqualified · no RP</p>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="font-display text-xl leading-none text-[var(--ink-faint)] line-through">
                                {s.competitiveScore}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </>
                  )}
                </>
              );
            })()
          )}
        </div>
      )}
    </div>
  );
}
