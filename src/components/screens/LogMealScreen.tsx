"use client";

import { type BeforeSnapshot, MealFlagged, type MealInfo, MealResults } from "@/components/MealResults";
import { ArrowIcon, Button, ScreenHeader, SectionCard } from "@/components/ui";
import { type MealSaveResult, useBunch } from "@/lib/bunch-context";
import { fileToMealDataUrl } from "@/lib/image";
import { CLASSROOM_SAMPLE_MEALS, NUTRITION_GOALS } from "@/lib/types";
import { ImagePlus, Loader2, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Macros = {
  name: string;
  protein: number;
  carbs: number;
  fat: number;
  calories: number;
  confidence: "high" | "medium" | "low";
  source: "ai" | "demo";
  note: string;
};

type ResultState = {
  snap: BeforeSnapshot;
  result: MealSaveResult;
  meal: MealInfo;
};

export function LogMealScreen() {
  const { goTo, saveMeal, you, squad, leaderboardPosition, leaderboardTotal, loading } = useBunch();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState("");
  const [caption, setCaption] = useState("");
  const [protein, setProtein] = useState(30);
  const [fiber, setFiber] = useState(0);
  const [carbs, setCarbs] = useState(0);
  const [fat, setFat] = useState(0);
  const [calories, setCalories] = useState(0);
  const [share, setShare] = useState(true);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [readingPhoto, setReadingPhoto] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [aiSource, setAiSource] = useState<"ai" | "demo" | null>(null);
  const [aiEstimate, setAiEstimate] = useState<number | null>(null);
  const [resultState, setResultState] = useState<ResultState | null>(null);

  // Scroll phone-scroll container to top when results appear
  useEffect(() => {
    if (!resultState) return;
    document.querySelector(".phone-scroll")?.scrollTo({ top: 0, behavior: "instant" });
  }, [resultState]);

  if (!you) return null;

  const goalType = you.nutritionGoalType;
  const isFiberGoal = goalType === "fiber";
  const showFiber = isFiberGoal;
  const goalCfg = goalType ? NUTRITION_GOALS[goalType] : null;
  const projected = you.personalProtein + protein;
  const projectedFiber = (you.personalFiber ?? 0) + fiber;
  const willComplete = !you.goalDayComplete && (
    isFiberGoal
      ? projectedFiber >= (you.fiberTarget ?? 25)
      : projected >= you.proteinTarget
  );
  const shareLocked = you.sharedQuestToday;
  const plausibilityWarning =
    aiSource === "ai" && aiEstimate !== null && protein > aiEstimate * 1.6;

  const applyMacros = (macros: Macros) => {
    setName(macros.name);
    setProtein(macros.protein);
    setCarbs(macros.carbs);
    setFat(macros.fat);
    setCalories(macros.calories);
    setAiNote(macros.note);
    setAiSource(macros.source);
    setAiEstimate(macros.protein);
  };

  const analyzePhoto = async (dataUrl: string) => {
    setAnalyzing(true);
    setAiNote(null);
    try {
      const res = await fetch("/api/analyze-meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageDataUrl: dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not analyze meal");
      applyMacros(data as Macros);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "Analyze failed");
    } finally {
      setAnalyzing(false);
    }
  };

  const onPickPhoto = async (file: File | null) => {
    if (!file) return;
    setPhotoError(null);
    setReadingPhoto(true);
    try {
      const dataUrl = await fileToMealDataUrl(file);
      setPhotoUrl(dataUrl);
      setReadingPhoto(false);
      await analyzePhoto(dataUrl);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "Could not read photo");
      setReadingPhoto(false);
    }
  };

  const handleSave = async () => {
    const snap: BeforeSnapshot = {
      protein: you.personalProtein,
      proteinTarget: you.proteinTarget,
      goalDayComplete: you.goalDayComplete,
      unlockedTitles: you.unlockedTitles ?? [],
      xp: squad?.myXp ?? 0,
      competitiveScore: squad?.competitiveScore ?? 0,
      leaderboardPosition,
      leaderboardTotal,
      weeklyProteinBefore: you.weeklyProtein ?? 0,
      weeklyFiberBefore: you.weeklyFiber ?? 0,
    };
    const result = await saveMeal({
      shareToQuest: share && !shareLocked,
      protein,
      name,
      imageDataUrl: photoUrl ?? undefined,
      carbs,
      fat,
      calories,
      fiber: showFiber ? fiber : undefined,
    });
    if (!result) return;
    const meal: MealInfo = {
      name,
      protein,
      carbs,
      fat,
      calories,
      photoUrl,
      shared: share && !shareLocked,
      aiEstimate,
    };
    setResultState({ snap, result, meal });
  };

  if (resultState) {
    if (resultState.result.wasFlagged) {
      return (
        <MealFlagged
          snap={resultState.snap}
          result={resultState.result}
          meal={resultState.meal}
          onContinue={() => goTo("home")}
          onReviewForm={() => setResultState(null)}
        />
      );
    }
    return (
      <MealResults
        snap={resultState.snap}
        result={resultState.result}
        meal={resultState.meal}
        onContinue={() => goTo("home")}
      />
    );
  }

  return (
    <div className="px-5 pb-10 pt-6 animate-rise">
      <ScreenHeader
        title="Log your meal"
        subtitle="Every plate counts, whatever you're eating."
        onBack={() => goTo("home")}
      />

      {/* Quick-pick sample meals */}
      <div className="mb-4">
        <p className="mb-2 text-xs font-semibold text-[var(--ink-faint)]">Quick pick</p>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {CLASSROOM_SAMPLE_MEALS.map((meal) => (
            <button
              key={meal.key}
              type="button"
              onClick={() => {
                setName(meal.name);
                setProtein(meal.protein);
                if (meal.fiber) setFiber(meal.fiber);
                setCarbs(meal.carbs);
                setFat(meal.fat);
                setCalories(meal.calories);
                setAiNote(meal.note);
                setAiSource("demo");
                setAiEstimate(meal.protein);
                setPhotoUrl(meal.image);
              }}
              className="flex shrink-0 flex-col items-start rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-2 text-left transition-colors active:bg-[var(--card)]"
              style={{ width: 120 }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={meal.image}
                alt={meal.name}
                className="h-16 w-full rounded-[12px] object-cover"
              />
              <p className="mt-1.5 text-[11px] font-semibold leading-snug text-[var(--ink)]">
                {meal.name}
              </p>
              <p className="mt-0.5 text-[10px] font-bold text-[var(--lime)]">
                {isFiberGoal && meal.fiber ? `${meal.fiber}g fiber` : `${meal.protein}g protein`}
              </p>
            </button>
          ))}
        </div>
      </div>

      <SectionCard className="overflow-hidden">
        <div className="relative aspect-[4/3] bg-[var(--leaf-soft)]">
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photoUrl}
              alt={name || "Your meal"}
              className="h-full w-full object-cover"
            />
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--lime)] text-[var(--ink-on-bright)]">
                <ImagePlus className="h-6 w-6" />
              </span>
              <p className="font-display text-xl text-[var(--ink)]">
                Add a photo
              </p>
              <p className="text-xs text-[var(--ink-muted)]">
                Optional · AI fills macros from your photo
              </p>
            </button>
          )}
          {photoUrl ? (
            <>
              <div className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent pointer-events-none" />
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-[var(--lime)] px-3 py-1.5 text-xs font-extrabold text-[var(--ink-on-bright)] shadow-[0_6px_16px_rgba(0,0,0,0.35)]">
                  {analyzing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" aria-hidden />
                  )}
                  {analyzing
                    ? "Reading macros…"
                    : aiSource === "ai"
                      ? "AI macros ready"
                      : "Estimate ready"}
                </span>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="rounded-full bg-black/55 px-3 py-1.5 text-xs font-bold text-white backdrop-blur"
                >
                  Change
                </button>
              </div>
            </>
          ) : null}
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => void onPickPhoto(e.target.files?.[0] ?? null)}
        />

        <div className="space-y-4 p-4">
          {photoError ? (
            <p className="rounded-2xl bg-[#3a1f28] px-3 py-2 text-sm text-[var(--peach)]">
              {photoError}
            </p>
          ) : null}
          {readingPhoto ? (
            <p className="text-xs text-[var(--ink-muted)]">Preparing photo…</p>
          ) : null}
          {aiNote ? (
            <p className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs leading-relaxed text-[var(--ink-muted)]">
              <span className="font-bold text-[var(--lime)]">
                {aiSource === "ai" ? "✦ AI:" : "✦"}{" "}
              </span>
              {aiNote}
            </p>
          ) : null}

          <label className="block">
            <span className="text-xs font-semibold text-[var(--ink-faint)]">
              Meal name
            </span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="AI fills this from the photo"
              className="mt-1.5 w-full rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-3 text-[15px] outline-none focus:border-[var(--leaf)]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-[var(--ink-faint)]">
              Caption <span className="font-normal text-[var(--ink-faint)]">(optional)</span>
            </span>
            <input
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Say something about this meal…"
              maxLength={140}
              className="mt-1.5 w-full rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-3 text-sm outline-none focus:border-[var(--leaf)]"
            />
          </label>

          {(carbs > 0 || fat > 0 || calories > 0) && (
            <div className="grid grid-cols-3 gap-2">
              <MacroChip label="Carbs" value={`${carbs}g`} />
              <MacroChip label="Fat" value={`${fat}g`} />
              <MacroChip label="Calories" value={`${calories}`} />
            </div>
          )}

          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--ink-faint)]">
                Protein → daily goal
              </span>
              <span className="font-display text-2xl text-[var(--ink)]">
                {protein}
                <span className="text-base text-[var(--ink-muted)]">g</span>
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={80}
              step={1}
              value={protein}
              onChange={(e) => setProtein(Number(e.target.value))}
              aria-label="Protein grams"
              className="mt-3 w-full cursor-pointer"
              style={{ accentColor: "var(--lime)" }}
            />
            <div className="mt-1 flex justify-between text-[10px] text-[var(--ink-faint)]">
              <span>5g</span>
              <span>80g</span>
            </div>
            {plausibilityWarning && (
              <div className="mt-2 rounded-2xl border border-[var(--peach)]/60 bg-[var(--coral-soft)] px-3 py-2.5 text-xs text-[var(--peach)]">
                <span className="font-bold">Double-check portion size —</span> that&apos;s about{" "}
                {protein - (aiEstimate ?? 0)}g more than our estimate. Want to confirm ingredients?{" "}
                <button
                  type="button"
                  className="font-bold underline underline-offset-2"
                  onClick={() => aiEstimate && setProtein(aiEstimate)}
                >
                  Reset to estimate
                </button>
              </div>
            )}
            <p className="mt-2 text-xs text-[var(--ink-muted)]">
              After save:{" "}
              {Math.min(projected, you.proteinTarget + 40)}g / {you.proteinTarget}g protein
              {!isFiberGoal && willComplete ? " · completes your goal-day" : ""}
            </p>
          </div>

          {showFiber && (
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--ink-faint)]">
                  Fiber → daily goal
                </span>
                <span className="font-display text-2xl text-[var(--ink)]">
                  {fiber}
                  <span className="text-base text-[var(--ink-muted)]">g</span>
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={40}
                step={1}
                value={fiber}
                onChange={(e) => setFiber(Number(e.target.value))}
                aria-label="Fiber grams"
                className="mt-3 w-full cursor-pointer"
                style={{ accentColor: "var(--ralli)" }}
              />
              <div className="mt-1 flex justify-between text-[10px] text-[var(--ink-faint)]">
                <span>0g</span>
                <span>40g</span>
              </div>
              <p className="mt-2 text-xs text-[var(--ink-muted)]">
                Today: {(you.personalFiber ?? 0) + fiber}g / {you.fiberTarget ?? 25}g fiber
                {isFiberGoal && willComplete ? " · completes your goal-day" : ""}
              </p>
            </div>
          )}

          <div>
            <span className="text-xs font-semibold text-[var(--ink-faint)]">Visibility</span>
            {shareLocked ? (
              <p className="mt-1.5 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 text-xs text-[var(--ink-muted)]">
                Already shared today — one post per day.
              </p>
            ) : (
              <div className="mt-1.5 flex gap-1 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-1">
                <button
                  type="button"
                  onClick={() => setShare(false)}
                  className={`flex-1 rounded-xl py-2 text-xs font-semibold transition-colors ${
                    !share
                      ? "bg-[var(--card)] text-[var(--ink)] shadow-sm"
                      : "text-[var(--ink-faint)]"
                  }`}
                >
                  Just me
                </button>
                <button
                  type="button"
                  onClick={() => setShare(true)}
                  className={`flex-1 rounded-xl py-2 text-xs font-semibold transition-colors ${
                    share
                      ? "bg-[var(--ralli)] text-white"
                      : "text-[var(--ink-faint)]"
                  }`}
                >
                  Share with bunch
                </button>
              </div>
            )}
            <p className="mt-1.5 text-[11px] text-[var(--ink-faint)]">
              {shareLocked
                ? ""
                : share
                  ? "Posts your plate to the bunch feed."
                  : "Only you can see this."}
            </p>
          </div>
        </div>
      </SectionCard>

      {photoUrl && !analyzing ? (
        <Button
          className="mt-3 w-full"
          variant="secondary"
          size="sm"
          onClick={() => void analyzePhoto(photoUrl)}
        >
          <Sparkles className="h-4 w-4" />
          Re-run AI estimate
        </Button>
      ) : null}

      <Button
        className="mt-3 w-full"
        size="lg"
        variant="lime"
        organic
        disabled={loading || readingPhoto || analyzing || !name.trim()}
        onClick={() => void handleSave()}
      >
        {loading
          ? "Saving…"
          : analyzing
            ? "Waiting on AI…"
            : "Add to my goal"}
      </Button>
      <p className="mt-3 text-center text-xs text-[var(--ink-faint)]">
        Protein counts toward your goal-day — photo is optional.
      </p>
    </div>
  );
}

function MacroChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 text-center">
      <p className="text-[10px] font-bold text-[var(--ink-faint)]">
        {label}
      </p>
      <p className="font-display text-lg text-[var(--ink)]">{value}</p>
    </div>
  );
}
