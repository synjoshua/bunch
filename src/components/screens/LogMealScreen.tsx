"use client";

import { Button, ScreenHeader, SectionCard } from "@/components/ui";
import { useBunch } from "@/lib/bunch-context";
import { fileToMealDataUrl } from "@/lib/image";
import { ImagePlus, Loader2, Sparkles } from "lucide-react";
import { useRef, useState } from "react";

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

export function LogMealScreen() {
  const { goTo, saveMeal, you, loading } = useBunch();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState("");
  const [caption, setCaption] = useState("");
  const [protein, setProtein] = useState(30);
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

  if (!you) return null;

  const projected = you.personalProtein + protein;
  const willComplete =
    !you.goalDayComplete && projected >= you.proteinTarget;
  const shareLocked = you.sharedQuestToday;
  // Flag when protein is 60%+ above AI estimate (plausibility check)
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

  return (
    <div className="px-5 pb-10 pt-6 animate-rise">
      <ScreenHeader
        title="Log your meal"
        subtitle="Any meal counts — burgers, salads, snacks, all of it."
        onBack={() => goTo("home")}
      />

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
                Add a food photo
              </p>
              <p className="text-xs text-[var(--ink-muted)]">
                AI reads the plate and fills macros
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
                {aiSource === "ai" ? "AI" : "Demo AI"}:{" "}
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
              {Math.min(projected, you.proteinTarget + 40)}g / {you.proteinTarget}g
              {willComplete ? " · completes your goal-day" : ""}
            </p>
          </div>

          <button
            type="button"
            onClick={() => !shareLocked && setShare((s) => !s)}
            disabled={shareLocked}
            className={`flex w-full items-start gap-3 rounded-2xl border px-3.5 py-3 text-left transition ${
              share && !shareLocked
                ? "border-[var(--ralli)] bg-[var(--lavender)]"
                : "border-[var(--line)] bg-[var(--surface)]"
            } ${shareLocked ? "opacity-60" : ""}`}
          >
            <span
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                share || shareLocked
                  ? "border-[var(--ralli)] bg-[var(--ralli)] text-white"
                  : "border-[var(--line)] bg-white"
              }`}
            >
              {(share || shareLocked) && (
                <span className="text-[11px] font-bold">✓</span>
              )}
            </span>
            <span>
              <span className="block text-sm font-semibold text-[var(--ink)]">
                Share photo + macros with your bunch
              </span>
              <span className="mt-0.5 block text-xs text-[var(--ink-muted)]">
                {shareLocked
                  ? "You already contributed today — one quest post per day."
                  : "Posts the plate in chat and shared meals."}
              </span>
            </span>
          </button>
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
        disabled={
          loading || readingPhoto || analyzing || !name.trim() || !photoUrl
        }
        onClick={() =>
          void saveMeal({
            shareToQuest: share && !shareLocked,
            protein,
            name,
            imageDataUrl: photoUrl ?? undefined,
            carbs,
            fat,
            calories,
          })
        }
      >
        {loading
          ? "Saving…"
          : analyzing
            ? "Waiting on AI…"
            : "Add protein to my goal"}
      </Button>
      <p className="mt-3 text-center text-xs text-[var(--ink-faint)]">
        Protein from the estimate counts toward your bunch goal-day.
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
