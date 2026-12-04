"use client";

import { Button } from "@/components/ui";
import { useBunch } from "@/lib/bunch-context";
import { NUTRITION_GOALS } from "@/lib/types";
import { useState } from "react";

export function RevealScreen() {
  const { you, squad, confirmReveal, loading } = useBunch();
  const [step, setStep] = useState<"team" | "role">("team");

  if (!you || !squad) {
    return (
      <div className="px-5 py-10 text-sm text-[var(--ink-muted)]">
        Loading your assignment…
      </div>
    );
  }

  const role = squad.myDemoRole;
  const objectives = squad.myObjectives ?? [];
  const teammates = squad.members.filter((m) => !m.isYou);

  if (step === "team") {
    return (
      <div className="flex min-h-full flex-col px-5 pb-10 pt-8 animate-rise">
        <p className="text-sm font-semibold text-[var(--peach)]">Team reveal</p>
        <h1 className="mt-2 font-display text-3xl leading-tight text-[var(--ink)]">
          You&apos;re on{" "}
          <span className="text-[var(--lime)]">{squad.name}</span>
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
          These are your teammates for today&apos;s session. Work together to
          climb the leaderboard.
        </p>

        <div className="mt-5 space-y-2">
          {/* You */}
          <div className="flex items-center gap-3 rounded-[20px] border-2 border-[var(--lime)]/60 bg-[var(--card-solid)] px-4 py-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-[var(--ink-on-bright)]"
              style={{ background: you.color }}
            >
              {you.short}
            </span>
            <div className="flex-1">
              <p className="font-bold text-[var(--ink)]">{you.name}</p>
              <p className="text-xs text-[var(--lime)]">You</p>
            </div>
            {role && (
              <span className="text-xl">{role.emoji}</span>
            )}
          </div>

          {/* Teammates */}
          {teammates.map((m) => (
            <div
              key={m.id}
              className="flex items-center gap-3 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] px-4 py-3"
            >
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-[var(--ink-on-bright)]"
                style={{ background: m.color }}
              >
                {m.short}
              </span>
              <p className="font-semibold text-[var(--ink)]">{m.name}</p>
            </div>
          ))}
        </div>

        <div className="mt-auto pt-8">
          <Button
            className="w-full"
            size="lg"
            variant="lime"
            organic
            onClick={() => setStep("role")}
          >
            See my role →
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col px-5 pb-10 pt-8 animate-rise">
      <p className="text-sm font-semibold text-[var(--peach)]">Your role</p>
      <h1 className="mt-2 font-display text-3xl leading-tight text-[var(--ink)]">
        {role ? (
          <>
            <span className="mr-2">{role.emoji}</span>
            {role.name}
          </>
        ) : (
          "Team player"
        )}
      </h1>
      {role && (
        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
          {role.description}
        </p>
      )}

      {objectives.length > 0 && (
        <div className="mt-5 rounded-[24px] border border-[var(--line)] bg-[var(--card-solid)] p-4">
          <p className="text-xs font-semibold text-[var(--ink-faint)]">Your objectives</p>
          <div className="mt-3 space-y-2.5">
            {objectives.map((obj) => (
              <div key={obj.id} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-[var(--lime)]/60 text-[10px] font-bold text-[var(--lime)]">
                  {obj.done ? "✓" : ""}
                </span>
                <p className={`text-sm leading-snug ${obj.done ? "line-through text-[var(--ink-faint)]" : "text-[var(--ink)]"}`}>
                  {obj.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {you.nutritionGoalType && (() => {
        const cfg = NUTRITION_GOALS[you.nutritionGoalType];
        return (
          <div className="mt-4 rounded-[20px] border border-[var(--lime)]/30 bg-[var(--lime)]/8 px-4 py-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--lime)]">
              Your nutrition goal
            </p>
            <p className="mt-1 text-sm font-bold text-[var(--ink)]">{cfg.label}</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
              {cfg.description}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {cfg.dailyProteinTarget > 0 && (
                <span className="rounded-full bg-[var(--lime)]/20 px-2.5 py-1 text-[11px] font-bold text-[var(--lime)]">
                  {cfg.dailyProteinTarget}g protein / day
                </span>
              )}
              {cfg.dailyFiberTarget > 0 && (
                <span className="rounded-full bg-[var(--ralli)]/20 px-2.5 py-1 text-[11px] font-bold text-[var(--ralli)]">
                  {cfg.dailyFiberTarget}g fiber / day
                </span>
              )}
            </div>
          </div>
        );
      })()}

      <div className="mt-4 rounded-[20px] bg-[var(--surface)] px-4 py-3">
        <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
          <span className="font-semibold text-[var(--ink)]">Tip:</span> Your objectives are shown
          in the home screen too. Complete them to earn XP and titles.
        </p>
      </div>

      <div className="mt-auto pt-8">
        <Button
          className="w-full"
          size="lg"
          variant="lime"
          organic
          disabled={loading}
          onClick={() => void confirmReveal()}
        >
          {loading ? "Starting…" : "Let's go →"}
        </Button>
      </div>
    </div>
  );
}
