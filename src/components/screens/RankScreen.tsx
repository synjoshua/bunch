"use client";

import { RankBadge } from "@/components/RankBadge";
import { Button, ProgressBar, ScreenHeader, SectionCard } from "@/components/ui";
import { useBunch } from "@/lib/bunch-context";
import {
  DEFAULT_RANK_RP,
  TIER_ORDER,
  TIER_REWARDS,
  nextFullRank,
  rankFromRp,
  type FullRank,
  type RankTier,
} from "@/lib/types";
import { Check, Medal, Share2, Target } from "lucide-react";
import type { ReactNode } from "react";

export function RankScreen() {
  const { goTo, squad, you, redeemGift, loading, error } = useBunch();
  if (!squad || !you) return null;

  const rp = squad.rankRp ?? DEFAULT_RANK_RP;
  const rank = rankFromRp(rp);
  const upcoming = nextFullRank(rp);
  const goalsNeeded = Math.max(0, 2 - squad.goalsHitToday);
  const sharesNeeded = Math.max(0, 2 - squad.sharedToday);

  return (
    <div className="px-5 pb-8 pt-6 animate-rise">
      <ScreenHeader
        title="Loot & ranks"
        subtitle="Hit goals together and climb ranks to earn grocery gift cards"
        onBack={() => goTo("home")}
      />

      {/* Current rank card */}
      <SectionCard className="overflow-hidden p-0" glass={false}>
        <div className="px-4 pb-5 pt-5" style={{ background: "var(--card-solid)" }}>
          <p className="text-center text-xs font-semibold text-[var(--ink-faint)]">
            Your bunch rank
          </p>
          <div className="mt-3 flex flex-col items-center">
            <RankBadge tier={rank.tier} division={rank.isMaster ? undefined : rank.division} size="xl" />
            <h2 className="mt-3 font-display text-4xl leading-none text-[var(--ink)]">
              {rank.label}
            </h2>
            <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
              {rp} RP
              {rank.reward > 0
                ? ` · $${rank.reward} gift card unlocked`
                : ` · reach Silver to unlock rewards`}
            </p>
          </div>

          {upcoming && (
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                <span>
                  Next: <strong className="text-[var(--ink)]">{upcoming.label}</strong>
                </span>
                <span>{rank.rpProgress}/{rank.rpForNext} RP</span>
              </div>
              <ProgressBar
                className="mt-2"
                value={rank.rpProgress}
                max={rank.rpForNext}
                tone="amber"
              />
            </div>
          )}
        </div>
      </SectionCard>

      {/* How to earn RP */}
      <SectionCard className="mt-3 p-4" glass={false}>
        <p className="text-sm font-bold text-[var(--ink)]">How to earn RP</p>
        <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
          Each week your bunch earns Rank Points based on protein goals hit and
          meals shared. Top-performing bunches earn up to 100 RP per week.
        </p>

        <div className="mt-4 space-y-2.5">
          <PathRow
            icon={<Target className="h-4 w-4" />}
            ok={squad.goalsHitToday >= 2}
            title="Hit 100% protein goals"
            detail={
              squad.goalsHitToday >= 2
                ? `${squad.goalsHitToday} teammates at 100% today`
                : `${goalsNeeded} more teammate${goalsNeeded === 1 ? "" : "s"} need 100% today`
            }
          />
          <PathRow
            icon={<Share2 className="h-4 w-4" />}
            ok={squad.sharedToday >= 2}
            title="Share meal plates"
            detail={
              squad.sharedToday >= 2
                ? `${squad.sharedToday} shared plates today`
                : `${sharesNeeded} more share${sharesNeeded === 1 ? "" : "s"} today`
            }
          />
        </div>
      </SectionCard>

      {/* Redeem / locked card */}
      {rank.reward > 0 ? (
        <SectionCard className="mt-3 p-4" glass={false}>
          <div className="flex items-center gap-3">
            <RankBadge tier={rank.tier} division={rank.isMaster ? undefined : rank.division} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[var(--ink)]">
                ${squad.giftAmount} grocery gift card
              </p>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Demo redeem — show this code in class
              </p>
            </div>
          </div>
          {squad.giftRedeemed && squad.giftCode ? (
            <div className="mt-3 rounded-2xl border border-[var(--lime)]/40 bg-[var(--lime)]/10 px-3 py-3 text-center">
              <p className="text-[11px] font-semibold text-[var(--ink-faint)]">Redeemed code</p>
              <p className="mt-1 font-display text-2xl tracking-wide text-[var(--lime)]">
                {squad.giftCode}
              </p>
            </div>
          ) : (
            <Button
              className="mt-3 w-full"
              size="lg"
              variant="lime"
              disabled={loading}
              onClick={() => void redeemGift()}
            >
              Redeem ${squad.giftAmount} gift card
            </Button>
          )}
          {error ? (
            <p className="mt-2 text-center text-xs text-[var(--peach)]">{error}</p>
          ) : null}
        </SectionCard>
      ) : (
        <SectionCard className="mt-3 p-4" glass={false}>
          <p className="text-sm font-bold text-[var(--ink)]">Rewards locked</p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Reach Silver rank to unlock your first gift card reward. Log meals,
            share with your bunch, and hit protein goals together.
          </p>
          <div className="mt-3 flex gap-2">
            <Button className="flex-1" variant="secondary" onClick={() => goTo("log")}>
              Log meal
            </Button>
            <Button className="flex-1" variant="secondary" onClick={() => goTo("quest")}>
              Shared meals
            </Button>
          </div>
        </SectionCard>
      )}

      {/* Competition result */}
      {squad.lastResult && (
        <SectionCard className="mt-3 p-4" glass={false}>
          <div className="flex items-center gap-2">
            <Medal className="h-4 w-4 text-[var(--peach)]" />
            <p className="text-sm font-bold text-[var(--ink)]">Last competition</p>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <div>
              <p className="font-display text-2xl leading-none text-[var(--ink)]">
                {(["1st", "2nd", "3rd"] as const)[squad.lastResult.placement - 1] ?? `${squad.lastResult.placement}th`}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                of {squad.lastResult.totalSquads} bunches
              </p>
            </div>
            <div className="text-right">
              <p className={`font-display text-2xl leading-none ${squad.lastResult.rpDelta >= 0 ? "text-[var(--lime)]" : "text-[var(--peach)]"}`}>
                {squad.lastResult.rpDelta >= 0 ? "+" : ""}{squad.lastResult.rpDelta}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">RP</p>
            </div>
          </div>
          {squad.lastResult.isFirstPlace && squad.lastResult.prizePerMember > 0 && (
            <div className="mt-3 rounded-2xl border border-[var(--lime)]/30 bg-[var(--lime)]/10 px-3 py-2">
              <p className="text-xs font-semibold text-[var(--lime)]">
                1st place prize — ${squad.lastResult.prizePerMember}/member
              </p>
              <p className="mt-0.5 text-[10px] text-[var(--ink-faint)]">
                Simulated demo reward — show this in class
              </p>
            </div>
          )}
        </SectionCard>
      )}

      {/* Rank ladder */}
      <p className="mt-5 text-sm font-semibold text-[var(--peach)]">Rank ladder</p>
      <div className="mt-3 grid grid-cols-3 gap-2.5">
        {TIER_ORDER.map((tier) =>
          tier === "master" ? (
            <TierCard key="master" tier="master" currentRank={rank} rp={rp} />
          ) : (
            [1, 2, 3].map((div) => (
              <TierCard
                key={`${tier}-${div}`}
                tier={tier}
                division={div as 1 | 2 | 3}
                currentRank={rank}
                rp={rp}
              />
            ))
          ),
        )}
      </div>

      <Button className="mt-5 w-full" variant="secondary" onClick={() => goTo("recap")}>
        See weekly recap
      </Button>
    </div>
  );
}

function PathRow({
  icon, ok, title, detail,
}: {
  icon: ReactNode;
  ok: boolean;
  title: string;
  detail: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5">
      <span
        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
          ok
            ? "bg-[var(--lime)] text-[var(--ink-on-bright)]"
            : "bg-[var(--lavender)] text-[var(--ink-muted)]"
        }`}
      >
        {ok ? <Check className="h-4 w-4" /> : icon}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-bold text-[var(--ink)]">{title}</p>
        <p className="text-[11px] text-[var(--ink-muted)]">{detail}</p>
      </div>
    </div>
  );
}

function TierCard({
  tier,
  division,
  currentRank,
  rp,
}: {
  tier: RankTier;
  division?: 1 | 2 | 3;
  currentRank: FullRank;
  rp: number;
}) {
  const divIdx = (division ?? 1) - 1;
  const tierIdx = TIER_ORDER.indexOf(tier);
  const thisDivStart = tier === "master"
    ? 1500
    : (tierIdx * 3 + divIdx) * 100;

  const isMaster = tier === "master";
  const label = isMaster ? "Master" : `${tier.charAt(0).toUpperCase() + tier.slice(1)} ${["I", "II", "III"][divIdx]}`;
  const reward = TIER_REWARDS[tier];
  const reached = rp >= thisDivStart;
  const active = currentRank.tier === tier && (isMaster || currentRank.division === division);

  return (
    <div
      className={`rounded-[22px] border px-2.5 py-3 text-center ${
        active
          ? "border-[var(--lime)] bg-[var(--lime)]/10"
          : reached
            ? "border-[var(--line)] bg-[var(--surface)]"
            : "border-white/10 bg-[var(--card-solid)] opacity-70"
      }`}
    >
      <div className="flex justify-center">
        <RankBadge tier={tier} division={isMaster ? undefined : division} size="md" />
      </div>
      <p className="mt-2 font-display text-sm leading-tight text-[var(--ink)]">{label}</p>
      <p className="mt-0.5 text-[11px] font-bold text-[var(--ink-muted)]">
        {reward > 0 ? `$${reward} card` : "No reward"}
      </p>
      <p className="mt-0.5 text-[10px] text-[var(--ink-faint)]">
        {thisDivStart === 0 ? "Start here" : `${thisDivStart}+ RP`}
      </p>
      {active ? (
        <p className="mt-2 rounded-full bg-[var(--lime)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--ink-on-bright)]">
          Current
        </p>
      ) : reached ? (
        <p className="mt-2 text-[10px] font-bold text-[var(--ink-muted)]">Cleared</p>
      ) : (
        <p className="mt-2 text-[10px] font-bold text-[var(--ink-faint)]">Locked</p>
      )}
    </div>
  );
}
