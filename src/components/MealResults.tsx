"use client";

import { RankBadge } from "@/components/RankBadge";
import { ArrowIcon, Button } from "@/components/ui";
import type { MealSaveResult } from "@/lib/bunch-context";
import { NUTRITION_GOALS, rankFromRp, TITLES, type TitleId } from "@/lib/types";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useEffect, useState } from "react";

export type BeforeSnapshot = {
  protein: number;
  proteinTarget: number;
  goalDayComplete: boolean;
  unlockedTitles: TitleId[];
  xp: number;
  competitiveScore: number;
  leaderboardPosition: number | null;
  leaderboardTotal: number | null;
  weeklyProteinBefore?: number;
  weeklyFiberBefore?: number;
};

export type MealInfo = {
  name: string;
  protein: number;
  carbs: number;
  fat: number;
  calories: number;
  photoUrl: string | null;
  shared: boolean;
  aiEstimate: number | null;
};

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function useAnimatedInt(start: number, end: number, durationMs: number, active: boolean): number {
  const [val, setVal] = useState(start);
  useEffect(() => {
    if (!active) return;
    if (prefersReducedMotion() || end === start) { setVal(end); return; }
    setVal(start);
    const t0 = performance.now();
    const id = setInterval(() => {
      const t = Math.min(1, (performance.now() - t0) / durationMs);
      const e = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(start + (end - start) * e));
      if (t >= 1) { clearInterval(id); setVal(end); }
    }, 16);
    return () => clearInterval(id);
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
  return val;
}

function useAnimatedFloat(start: number, end: number, durationMs: number, active: boolean): number {
  const [val, setVal] = useState(start);
  useEffect(() => {
    if (!active) return;
    if (prefersReducedMotion() || end === start) { setVal(end); return; }
    setVal(start);
    const t0 = performance.now();
    const id = setInterval(() => {
      const t = Math.min(1, (performance.now() - t0) / durationMs);
      const e = 1 - Math.pow(1 - t, 3);
      setVal(Math.round((start + (end - start) * e) * 10) / 10);
      if (t >= 1) { clearInterval(id); setVal(end); }
    }, 16);
    return () => clearInterval(id);
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
  return val;
}

// ── Normal results ─────────────────────────────────────────────────────────

export function MealResults({
  snap,
  result,
  meal,
  onContinue,
}: {
  snap: BeforeSnapshot;
  result: MealSaveResult;
  meal: MealInfo;
  onContinue: () => void;
}) {
  const reduced = prefersReducedMotion();
  const [step, setStep] = useState(reduced ? 999 : 0);

  useEffect(() => {
    if (reduced) return;
    const timers = [
      setTimeout(() => setStep(1), 400),
      setTimeout(() => setStep(2), 1200),
      setTimeout(() => setStep(3), 2000),
      setTimeout(() => setStep(4), 2500),
    ];
    return () => timers.forEach(clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const afterProtein = result.you.personalProtein;
  const proteinPctAfter = Math.min(100, Math.round((afterProtein / Math.max(1, snap.proteinTarget)) * 100));
  const proteinPctBefore = Math.min(100, Math.round((snap.protein / Math.max(1, snap.proteinTarget)) * 100));
  const newGoalDay = !snap.goalDayComplete && result.you.goalDayComplete;

  const afterScore = result.squad.competitiveScore;
  const scoreDiff = Math.round((afterScore - snap.competitiveScore) * 10) / 10;

  const newTitles = (result.squad.myUnlockedTitles ?? []).filter(t => !snap.unlockedTitles.includes(t));
  const xpGained = (result.squad.myXp ?? 0) - snap.xp;
  const hasRewards = newTitles.length > 0 || xpGained > 0;

  const posImproved =
    result.leaderboardPosition !== null &&
    snap.leaderboardPosition !== null &&
    result.leaderboardPosition < snap.leaderboardPosition;

  const rank = rankFromRp(result.squad.rankRp);
  const displayProtein = useAnimatedInt(snap.protein, afterProtein, 600, step >= 1);
  const displayScore = useAnimatedFloat(snap.competitiveScore, afterScore, 700, step >= 2);

  return (
    <div className="px-5 pb-24 pt-6 animate-rise">
      {/* ── Meal confirmation ────────────────────────────────────── */}
      <div className="rounded-[var(--radius-xl)] bg-[var(--card)] overflow-hidden">
        <div className="flex items-stretch gap-0">
          {meal.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={meal.photoUrl}
              alt={meal.name}
              className="h-28 w-28 shrink-0 object-cover"
            />
          ) : (
            <div
              className="h-28 w-28 shrink-0 flex items-center justify-center text-3xl"
              style={{ background: "var(--leaf-soft)" }}
            >
              🍽️
            </div>
          )}
          <div className="flex flex-1 flex-col justify-center gap-1.5 p-4">
            <span
              className="inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold"
              style={{ background: "var(--lime)", color: "#17151f" }}
            >
              <CheckCircle2 className="h-3 w-3" strokeWidth={3} />
              Meal logged!
            </span>
            <p className="font-display text-base leading-snug text-[var(--ink)]">{meal.name || "My plate"}</p>
            <p className="text-xs font-semibold text-[var(--lime)]">
              P {meal.protein}g
              {meal.carbs > 0 ? ` · C ${meal.carbs}g` : ""}
              {meal.fat > 0 ? ` · F ${meal.fat}g` : ""}
              {meal.calories > 0 ? ` · ${meal.calories} kcal` : ""}
            </p>
          </div>
        </div>
      </div>

      {/* ── Personal nutrition ───────────────────────────────────── */}
      <div
        className="mt-3 rounded-[var(--radius-xl)] bg-[var(--card)] p-4 transition-all duration-500"
        style={{ opacity: step >= 1 ? 1 : 0, transform: step >= 1 ? "none" : "translateY(8px)" }}
      >
        <p className="text-xs font-semibold text-[var(--ink-faint)]">Your protein today</p>
        <div className="mt-2 flex items-baseline gap-1">
          <span className="font-display text-4xl text-[var(--ink)]">{displayProtein}</span>
          <span className="text-base text-[var(--ink-muted)]">/{snap.proteinTarget}g</span>
        </div>
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full transition-all duration-700 ease-out"
            style={{
              width: `${step >= 1 ? proteinPctAfter : proteinPctBefore}%`,
              background: "var(--lime)",
            }}
          />
        </div>
        <p className="mt-2 text-xs text-[var(--ink-muted)]">{proteinPctAfter}% of daily target</p>
        {newGoalDay && step >= 1 && (
          <div
            className="mt-3 flex items-center gap-2 rounded-[var(--radius-md)] px-3 py-2.5"
            style={{ background: "rgba(223,255,131,0.12)", border: "1px solid rgba(223,255,131,0.3)" }}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: "var(--lime)" }} strokeWidth={2.5} />
            <p className="text-xs font-bold" style={{ color: "var(--lime)" }}>Goal day complete!</p>
          </div>
        )}
      </div>

      {/* ── Weekly goal progress ─────────────────────────────────── */}
      {result.you.nutritionGoalType && (() => {
        const cfg = NUTRITION_GOALS[result.you.nutritionGoalType!];
        const weeklyProteinAfter = result.you.weeklyProtein ?? 0;
        const weeklyFiberAfter = result.you.weeklyFiber ?? 0;
        return (
          <div
            className="mt-3 rounded-[var(--radius-xl)] bg-[var(--card)] p-4 transition-all duration-500"
            style={{ opacity: step >= 1 ? 1 : 0, transform: step >= 1 ? "none" : "translateY(8px)" }}
          >
            <p className="text-xs font-semibold text-[var(--ink-faint)]">Weekly goal — {cfg.label}</p>
            {cfg.weeklyProteinTarget > 0 && (
              <div className="mt-2.5">
                <div className="flex justify-between text-[11px] text-[var(--ink-muted)]">
                  <span>Protein</span>
                  <span className="font-semibold text-[var(--ink)]">
                    {snap.weeklyProteinBefore ?? 0}g → {weeklyProteinAfter}g / {cfg.weeklyProteinTarget}g
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-700 ease-out"
                    style={{ width: `${Math.min(100, (weeklyProteinAfter / cfg.weeklyProteinTarget) * 100)}%`, background: "var(--lime)" }}
                  />
                </div>
              </div>
            )}
            {cfg.weeklyFiberTarget > 0 && (
              <div className="mt-2.5">
                <div className="flex justify-between text-[11px] text-[var(--ink-muted)]">
                  <span>Fiber</span>
                  <span className="font-semibold text-[var(--ink)]">
                    {snap.weeklyFiberBefore ?? 0}g → {weeklyFiberAfter}g / {cfg.weeklyFiberTarget}g
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-700 ease-out"
                    style={{ width: `${Math.min(100, (weeklyFiberAfter / cfg.weeklyFiberTarget) * 100)}%`, background: "var(--ralli)" }}
                  />
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* ── Bunch score ──────────────────────────────────────────── */}
      <div
        className="mt-3 rounded-[var(--radius-xl)] bg-[var(--card)] p-4 transition-all duration-500"
        style={{ opacity: step >= 2 ? 1 : 0, transform: step >= 2 ? "none" : "translateY(8px)" }}
      >
        <div className="flex items-center gap-3">
          <RankBadge tier={rank.tier} division={rank.isMaster ? undefined : rank.division} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[var(--ink-faint)]">Bunch score</p>
            <p className="text-sm font-bold text-[var(--ink)]">{result.squad.name}</p>
          </div>
          {scoreDiff > 0 && (
            <span
              className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-extrabold"
              style={{ background: "rgba(223,255,131,0.15)", color: "var(--lime)" }}
            >
              +{scoreDiff} pts
            </span>
          )}
        </div>
        <div className="mt-3 flex items-baseline gap-1">
          <span className="font-display text-4xl text-[var(--ink)]">{displayScore}</span>
          <span className="text-base text-[var(--ink-muted)]">/100</span>
        </div>
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full transition-all duration-700 ease-out"
            style={{
              width: `${step >= 2 ? afterScore : snap.competitiveScore}%`,
              background: "var(--ralli)",
            }}
          />
        </div>
      </div>

      {/* ── Global placement ─────────────────────────────────────── */}
      {posImproved && (
        <div
          className="mt-3 rounded-[var(--radius-xl)] bg-[var(--card)] px-4 py-3 transition-all duration-500"
          style={{ opacity: step >= 3 ? 1 : 0, transform: step >= 3 ? "none" : "translateY(8px)" }}
        >
          <p className="text-xs font-semibold text-[var(--ink-faint)]">Global ranking</p>
          <div className="mt-1 flex items-center gap-2">
            <span className="font-display text-2xl text-[var(--ink-muted)]">
              #{snap.leaderboardPosition}
            </span>
            <ArrowIcon className="text-[var(--lime)]" />
            <span className="font-display text-2xl" style={{ color: "var(--lime)" }}>
              #{result.leaderboardPosition}
            </span>
            <span className="ml-auto text-xs text-[var(--ink-faint)]">
              of {result.leaderboardTotal}
            </span>
          </div>
        </div>
      )}

      {/* ── XP & titles ──────────────────────────────────────────── */}
      {hasRewards && (
        <div
          className="mt-3 rounded-[var(--radius-xl)] bg-[var(--card)] px-4 py-3 transition-all duration-500"
          style={{ opacity: step >= 4 ? 1 : 0, transform: step >= 4 ? "none" : "translateY(8px)" }}
        >
          <p className="text-xs font-semibold text-[var(--ink-faint)]">Earned this meal</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {xpGained > 0 && (
              <span
                className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold"
                style={{ background: "rgba(223,255,131,0.12)", color: "var(--lime)" }}
              >
                +{xpGained} XP
              </span>
            )}
            {newTitles.map((tid) => (
              <span
                key={tid}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold"
                style={{ background: "rgba(223,255,131,0.12)", color: "var(--lime)" }}
              >
                {TITLES[tid].emoji} {TITLES[tid].name}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── Continue ─────────────────────────────────────────────── */}
      <Button
        className="mt-5 w-full"
        size="lg"
        variant="lime"
        organic
        onClick={onContinue}
      >
        Continue <ArrowIcon />
      </Button>
      {meal.shared && (
        <p className="mt-2 text-center text-xs text-[var(--ink-faint)]">
          Your plate is in the bunch feed.
        </p>
      )}
    </div>
  );
}

// ── Flagged / verification ──────────────────────────────────────────────────

export function MealFlagged({
  snap,
  result,
  meal,
  onContinue,
  onReviewForm,
}: {
  snap: BeforeSnapshot;
  result: MealSaveResult;
  meal: MealInfo;
  onContinue: () => void;
  onReviewForm: () => void;
}) {
  const reduced = prefersReducedMotion();
  const [step, setStep] = useState(reduced ? 999 : 0);

  useEffect(() => {
    if (reduced) return;
    const t = setTimeout(() => setStep(1), 500);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const afterProtein = result.you.personalProtein;
  const proteinPctAfter = Math.min(100, Math.round((afterProtein / Math.max(1, snap.proteinTarget)) * 100));
  const proteinPctBefore = Math.min(100, Math.round((snap.protein / Math.max(1, snap.proteinTarget)) * 100));
  const displayProtein = useAnimatedInt(snap.protein, afterProtein, 600, step >= 1);

  const isMacroFlag = result.flagReason?.toLowerCase().includes("protein") ?? false;
  const isDupFlag = result.flagReason?.toLowerCase().includes("duplicate") ?? false;

  return (
    <div className="px-5 pb-24 pt-6 animate-rise">
      {/* ── Header ───────────────────────────────────────────────── */}
      <div className="mb-5 flex items-center gap-3">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
          style={{ background: "rgba(255,185,166,0.15)" }}
        >
          <AlertTriangle className="h-5 w-5" style={{ color: "var(--peach)" }} strokeWidth={2} />
        </div>
        <div>
          <h1 className="font-display text-xl text-[var(--ink)]">Let&apos;s double-check your meal</h1>
          <p className="text-xs text-[var(--ink-muted)]">Something looked off — help us get it right</p>
        </div>
      </div>

      {/* ── Photo + reason ───────────────────────────────────────── */}
      <div
        className="rounded-[var(--radius-xl)] overflow-hidden"
        style={{ border: "1px solid rgba(255,185,166,0.3)", background: "var(--card)" }}
      >
        {meal.photoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={meal.photoUrl}
            alt={meal.name}
            className="aspect-[4/3] w-full object-cover opacity-80"
          />
        )}
        <div className="p-4">
          <p className="text-sm font-semibold text-[var(--ink)]">{meal.name || "Your meal"}</p>
          {isMacroFlag && meal.aiEstimate !== null && (
            <div className="mt-3 space-y-1.5">
              <div className="flex items-center justify-between rounded-[var(--radius-md)] bg-[var(--surface)] px-3 py-2">
                <span className="text-xs text-[var(--ink-muted)]">AI estimate</span>
                <span className="text-xs font-bold text-[var(--ink-muted)]">~{meal.aiEstimate}g protein</span>
              </div>
              <div
                className="flex items-center justify-between rounded-[var(--radius-md)] px-3 py-2"
                style={{ background: "rgba(255,185,166,0.1)" }}
              >
                <span className="text-xs" style={{ color: "var(--peach)" }}>You entered</span>
                <span className="text-xs font-bold" style={{ color: "var(--peach)" }}>{meal.protein}g protein</span>
              </div>
            </div>
          )}
          {isDupFlag && (
            <p className="mt-2 text-xs text-[var(--ink-muted)]">
              We spotted a similar photo already in this session. Using a different photo helps keep the feed fresh.
            </p>
          )}
          {!isMacroFlag && !isDupFlag && result.flagReason && (
            <p className="mt-2 text-xs text-[var(--ink-muted)]">{result.flagReason}</p>
          )}
          {isMacroFlag && (
            <p className="mt-3 text-xs leading-relaxed text-[var(--ink-muted)]">
              Our AI estimate might be off — big portions or calorie-dense ingredients can fool it. If you&apos;re confident in your entry, that&apos;s fine.
            </p>
          )}
        </div>
      </div>

      {/* ── Personal nutrition ───────────────────────────────────── */}
      <div
        className="mt-3 rounded-[var(--radius-xl)] bg-[var(--card)] p-4 transition-all duration-500"
        style={{ opacity: step >= 1 ? 1 : 0, transform: step >= 1 ? "none" : "translateY(8px)" }}
      >
        <p className="text-xs font-semibold text-[var(--ink-faint)]">Your protein today (personal)</p>
        <div className="mt-2 flex items-baseline gap-1">
          <span className="font-display text-4xl text-[var(--ink)]">{displayProtein}</span>
          <span className="text-base text-[var(--ink-muted)]">/{snap.proteinTarget}g</span>
        </div>
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full transition-all duration-700 ease-out"
            style={{
              width: `${step >= 1 ? proteinPctAfter : proteinPctBefore}%`,
              background: "var(--lime)",
            }}
          />
        </div>
        <div
          className="mt-3 flex items-center gap-2 rounded-[var(--radius-md)] px-3 py-2"
          style={{ background: "rgba(255,185,166,0.08)", border: "1px solid rgba(255,185,166,0.2)" }}
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--peach)" }} strokeWidth={2} />
          <p className="text-[11px]" style={{ color: "var(--peach)" }}>
            Competitive credit is pending review — your personal progress still counts.
          </p>
        </div>
      </div>

      {/* ── Actions ──────────────────────────────────────────────── */}
      <div className="mt-5 space-y-2">
        <Button
          className="w-full"
          size="lg"
          variant="lime"
          organic
          onClick={onReviewForm}
        >
          Review and correct
        </Button>
        <Button
          className="w-full"
          size="md"
          variant="secondary"
          onClick={onContinue}
        >
          Save for personal tracking only
        </Button>
        <button
          type="button"
          onClick={onContinue}
          className="w-full py-2.5 text-sm font-semibold text-[var(--ink-faint)]"
        >
          It&apos;s correct as entered
        </button>
      </div>
    </div>
  );
}
