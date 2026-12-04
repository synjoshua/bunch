"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_RANK_RP,
  DEFAULT_SESSION_CODE,
  SAMPLE_MEALS,
  rankFromRp,
  type ChatMessage,
  type DemoObjective,
  type FullRank,
  type Member,
  type SessionPhase,
  type SimTime,
  type SquadView,
  type TitleId,
} from "./types";

export type MealSaveResult = {
  you: Member;
  squad: SquadView;
  leaderboardPosition: number | null;
  leaderboardTotal: number | null;
  wasFlagged: boolean;
  flagReason: string | null;
};

export type Screen =
  | "join"
  | "waiting"
  | "reveal"
  | "home"
  | "log"
  | "quest"
  | "rank"
  | "recap"
  | "chat"
  | "social"
  | "profile"
  | "leaderboard";

type SessionStats = {
  humanCount: number;
  squadCount: number;
  capacityHint: string;
  demoStarted: boolean;
  sessionPhase?: SessionPhase;
  lobbyCount?: number;
  simTime?: SimTime;
};

type BunchState = {
  screen: Screen;
  loading: boolean;
  error: string | null;
  sessionCode: string;
  memberId: string | null;
  you: Member | null;
  squad: SquadView | null;
  sessionStats: SessionStats | null;
  rankUpTo: FullRank | null;
  clearRankUp: () => void;
  newDayInfo: { dayNumber: number; dayLabel: string } | null;
  clearNewDay: () => void;
  leaderboardPosition: number | null;
  leaderboardTotal: number | null;
  goTo: (screen: Screen) => void;
  socialTab: "feed" | "chat";
  setSocialTab: (tab: "feed" | "chat") => void;
  joinSquad: (name: string, code?: string) => Promise<void>;
  saveMeal: (opts: {
    shareToQuest: boolean;
    protein: number;
    name: string;
    imageDataUrl?: string;
    carbs?: number;
    fat?: number;
    calories?: number;
    fiber?: number;
  }) => Promise<MealSaveResult | null>;
  shareExistingIdea: () => Promise<void>;
  sendChat: (text: string) => Promise<void>;
  sendGlobalChat: (text: string) => Promise<void>;
  globalMessages: ChatMessage[];
  startNextWeek: () => Promise<void>;
  redeemGift: () => Promise<void>;
  leaveSession: () => void;
  refresh: () => Promise<void>;
  equipTitle: (titleId: TitleId | null) => Promise<void>;
  reactToPost: (postId: string, emoji: string) => Promise<void>;
  setAnnouncementsEnabled: (enabled: boolean) => Promise<void>;
  confirmReveal: () => Promise<void>;
  completeObjective: (objectiveId: string) => Promise<void>;
  uploadAvatar: (imageData: string | null) => Promise<void>;
};

const STORAGE_KEY = "bunch-demo-identity";

const BunchContext = createContext<BunchState | null>(null);

async function parseJson(res: Response) {
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

export function BunchProvider({ children }: { children: ReactNode }) {
  const [screen, setScreen] = useState<Screen>("join");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionCode, setSessionCode] = useState(DEFAULT_SESSION_CODE);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [you, setYou] = useState<Member | null>(null);
  const [squad, setSquad] = useState<SquadView | null>(null);
  const [sessionStats, setSessionStats] = useState<SessionStats | null>(null);
  const [leaderboardPosition, setLeaderboardPosition] = useState<number | null>(null);
  const [leaderboardTotal, setLeaderboardTotal] = useState<number | null>(null);
  const [rankUpTo, setRankUpTo] = useState<FullRank | null>(null);
  const [globalMessages, setGlobalMessages] = useState<ChatMessage[]>([]);
  const [socialTab, setSocialTab] = useState<"feed" | "chat">("feed");
  const [newDayInfo, setNewDayInfo] = useState<{ dayNumber: number; dayLabel: string } | null>(null);
  const prevRpRef = useRef<number | null>(null);
  const prevSimDayRef = useRef<number>(0);
  const autoAdvancedDayRef = useRef<number>(0);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applyState = useCallback(
    (data: {
      sessionCode: string;
      you: Member;
      squad: SquadView | null;
      sessionStats: SessionStats;
      leaderboardPosition?: number | null;
      leaderboardTotal?: number | null;
      globalMessages?: ChatMessage[];
    }) => {
      setSessionCode(data.sessionCode);
      setYou(data.you);
      setSquad(data.squad);
      setSessionStats(data.sessionStats);
      setMemberId(data.you.id);
      if (data.globalMessages) setGlobalMessages(data.globalMessages);
      if (data.leaderboardPosition !== undefined) setLeaderboardPosition(data.leaderboardPosition ?? null);
      if (data.leaderboardTotal !== undefined) setLeaderboardTotal(data.leaderboardTotal ?? null);
      setError(null);
    },
    [],
  );

  const refresh = useCallback(async () => {
    if (!memberId) return;
    try {
      const res = await fetch(
        `/api/state?session=${encodeURIComponent(sessionCode)}&memberId=${encodeURIComponent(memberId)}`,
      );
      const data = await parseJson(res);
      applyState(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not refresh");
    }
  }, [applyState, memberId, sessionCode]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as {
        sessionCode: string;
        memberId: string;
      };
      if (!saved.memberId || !saved.sessionCode) return;
      setSessionCode(saved.sessionCode);
      setMemberId(saved.memberId);
      setLoading(true);
      fetch(
        `/api/state?session=${encodeURIComponent(saved.sessionCode)}&memberId=${encodeURIComponent(saved.memberId)}`,
      )
        .then(parseJson)
        .then((data) => {
          applyState(data);
          setScreen(data.sessionStats?.demoStarted ? "home" : "waiting");
        })
        .catch(() => {
          localStorage.removeItem(STORAGE_KEY);
          setMemberId(null);
        })
        .finally(() => setLoading(false));
    } catch {
      // ignore
    }
  }, [applyState]);

  useEffect(() => {
    if (!memberId || screen === "join") return;
    const id = window.setInterval(() => {
      void refresh();
    }, 2000);
    return () => window.clearInterval(id);
  }, [memberId, refresh, screen]);

  useEffect(() => {
    if (!memberId || !sessionStats) return;
    const phase = sessionStats.sessionPhase;

    if (phase === "lobby" || (!sessionStats.demoStarted && !phase)) {
      if (screen !== "join" && screen !== "waiting") {
        setScreen("waiting");
      }
      return;
    }

    if (phase === "reveal" && screen === "waiting") {
      setScreen("reveal");
      return;
    }

    if ((phase === "play" || sessionStats.demoStarted) && screen === "waiting") {
      setScreen("home");
      return;
    }

    if ((phase === "play" || sessionStats.demoStarted) && screen === "reveal") {
      // Stay on reveal — user must dismiss it themselves
    }
  }, [memberId, screen, sessionStats]);

  // Detect subdivision / tier promotions between polls and surface them to the UI.
  useEffect(() => {
    if (!squad) {
      prevRpRef.current = null;
      return;
    }
    const rp = squad.rankRp ?? DEFAULT_RANK_RP;
    const prevRp = prevRpRef.current;
    if (prevRp !== null && rp > prevRp) {
      const prevRank = rankFromRp(prevRp);
      const newRank = rankFromRp(rp);
      if (newRank.rpStart > prevRank.rpStart) {
        setRankUpTo(newRank);
      }
    }
    prevRpRef.current = rp;
  }, [squad]);

  const clearRankUp = useCallback(() => setRankUpTo(null), []);
  const clearNewDay = useCallback(() => setNewDayInfo(null), []);

  // Detect when sim day advances between polls and show the overlay
  useEffect(() => {
    const currentDay = sessionStats?.simTime?.currentDay;
    if (!currentDay) return;
    if (prevSimDayRef.current > 0 && currentDay > prevSimDayRef.current) {
      setNewDayInfo({ dayNumber: currentDay, dayLabel: sessionStats!.simTime!.dayLabel });
    }
    prevSimDayRef.current = currentDay;
  }, [sessionStats?.simTime?.currentDay, sessionStats]);

  // Auto-advance the sim timer when a day expires
  useEffect(() => {
    const simTime = sessionStats?.simTime;
    if (!simTime || simTime.paused || !memberId) return;
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    if (autoAdvancedDayRef.current >= simTime.currentDay) return;
    const fire = () => {
      if (autoAdvancedDayRef.current >= simTime.currentDay) return;
      autoAdvancedDayRef.current = simTime.currentDay;
      void fetch("/api/classroom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sim-next-day", sessionCode, fromDay: simTime.currentDay }),
      });
    };
    if (simTime.msToDayEnd <= 0) {
      fire();
    } else {
      autoAdvanceTimerRef.current = setTimeout(fire, simTime.msToDayEnd);
    }
    return () => {
      if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionStats?.simTime?.msToDayEnd, sessionStats?.simTime?.currentDay, sessionStats?.simTime?.paused, memberId, sessionCode]);

  const goTo = useCallback((next: Screen) => setScreen(next), []);

  const joinSquad = useCallback(
    async (name: string, code = DEFAULT_SESSION_CODE) => {
      setLoading(true);
      setError(null);
      try {
        const joinRes = await fetch("/api/join", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, sessionCode: code }),
        });
        const joined = await parseJson(joinRes);
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            sessionCode: joined.sessionCode,
            memberId: joined.memberId,
          }),
        );
        setSessionCode(joined.sessionCode);
        setMemberId(joined.memberId);
        const stateRes = await fetch(
          `/api/state?session=${encodeURIComponent(joined.sessionCode)}&memberId=${encodeURIComponent(joined.memberId)}`,
        );
        const state = await parseJson(stateRes);
        applyState(state);
        setScreen(state.sessionStats?.demoStarted ? "home" : "waiting");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Join failed");
      } finally {
        setLoading(false);
      }
    },
    [applyState],
  );

  const saveMeal = useCallback(
    async (opts: {
      shareToQuest: boolean;
      protein: number;
      name: string;
      imageDataUrl?: string;
      carbs?: number;
      fat?: number;
      calories?: number;
      fiber?: number;
    }): Promise<MealSaveResult | null> => {
      if (!memberId) return null;
      setLoading(true);
      try {
        const res = await fetch("/api/meal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionCode,
            memberId,
            mealName: opts.name,
            protein: opts.protein,
            shareToQuest: opts.shareToQuest,
            imageDataUrl: opts.imageDataUrl,
            carbs: opts.carbs,
            fat: opts.fat,
            calories: opts.calories,
            fiber: opts.fiber,
          }),
        });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const data = await parseJson(res) as any;
        applyState(data);
        const latestMeal = [...(data.squad?.messages ?? [])]
          .filter((m: { kind: string; authorId: string }) => m.kind === "meal" && m.authorId === memberId)
          .at(-1) as { verificationState?: string; flagReason?: string } | undefined;
        const wasFlagged = latestMeal?.verificationState === "flagged";
        return {
          you: data.you as Member,
          squad: data.squad as SquadView,
          leaderboardPosition: data.leaderboardPosition ?? null,
          leaderboardTotal: data.leaderboardTotal ?? null,
          wasFlagged,
          flagReason: wasFlagged ? (latestMeal?.flagReason ?? null) : null,
        };
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save meal");
        return null;
      } finally {
        setLoading(false);
      }
    },
    [applyState, memberId, sessionCode],
  );

  const shareExistingIdea = useCallback(async () => {
    if (!memberId) return;
    setLoading(true);
    try {
      const res = await fetch("/api/quest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionCode, memberId }),
      });
      const data = await parseJson(res);
      applyState(data);
      setSocialTab("chat");
      setScreen("social");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not share idea");
    } finally {
      setLoading(false);
    }
  }, [applyState, memberId, sessionCode]);

  const sendChat = useCallback(
    async (text: string) => {
      if (!memberId) return;
      setLoading(true);
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionCode, memberId, text }),
        });
        const data = await parseJson(res);
        applyState(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not send");
      } finally {
        setLoading(false);
      }
    },
    [applyState, memberId, sessionCode],
  );

  const sendGlobalChat = useCallback(
    async (text: string) => {
      if (!memberId) return;
      try {
        const res = await fetch("/api/global-chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionCode, memberId, text }),
        });
        const data = await parseJson(res);
        if (data.globalMessages) setGlobalMessages(data.globalMessages);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not send");
      }
    },
    [memberId, sessionCode],
  );

  const startNextWeek = useCallback(async () => {
    if (!memberId) return;
    setLoading(true);
    try {
      const res = await fetch("/api/week", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionCode, memberId }),
      });
      const data = await parseJson(res);
      applyState(data);
      setScreen("home");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not advance week");
    } finally {
      setLoading(false);
    }
  }, [applyState, memberId, sessionCode]);

  const redeemGift = useCallback(async () => {
    if (!memberId) return;
    setLoading(true);
    try {
      const res = await fetch("/api/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionCode, memberId }),
      });
      const data = await parseJson(res);
      applyState(data);
      setScreen("rank");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not redeem");
    } finally {
      setLoading(false);
    }
  }, [applyState, memberId, sessionCode]);

  const leaveSession = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setMemberId(null);
    setYou(null);
    setSquad(null);
    setSessionStats(null);
    setScreen("join");
    setError(null);
  }, []);

  const equipTitle = useCallback(
    async (titleId: TitleId | null) => {
      if (!memberId) return;
      try {
        const res = await fetch("/api/title", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "equip", sessionCode, memberId, titleId }),
        });
        const data = await parseJson(res);
        applyState(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not equip title");
      }
    },
    [applyState, memberId, sessionCode],
  );

  const reactToPost = useCallback(
    async (postId: string, emoji: string) => {
      if (!memberId) return;
      try {
        const res = await fetch("/api/react", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionCode, memberId, postId, emoji }),
        });
        const data = await parseJson(res);
        applyState(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not react");
      }
    },
    [applyState, memberId, sessionCode],
  );

  const setAnnouncementsEnabled = useCallback(
    async (enabled: boolean) => {
      if (!memberId) return;
      try {
        const res = await fetch("/api/title", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "announcements", sessionCode, memberId, enabled }),
        });
        const data = await parseJson(res);
        applyState(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not update setting");
      }
    },
    [applyState, memberId, sessionCode],
  );

  const confirmReveal = useCallback(async () => {
    if (!memberId) return;
    try {
      const res = await fetch("/api/classroom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reveal-seen", sessionCode, memberId }),
      });
      const data = await parseJson(res);
      applyState(data);
      setScreen("home");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm reveal");
    }
  }, [applyState, memberId, sessionCode]);

  const uploadAvatar = useCallback(
    async (imageData: string | null) => {
      if (!memberId) return;
      try {
        const res = await fetch("/api/avatar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionCode, memberId, imageData }),
        });
        const data = await parseJson(res);
        applyState(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not upload avatar");
      }
    },
    [applyState, memberId, sessionCode],
  );

  const completeObjective = useCallback(
    async (objectiveId: string) => {
      if (!memberId) return;
      try {
        const res = await fetch("/api/classroom", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "complete-objective", sessionCode, memberId, objectiveId }),
        });
        const data = await parseJson(res);
        applyState(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not update objective");
      }
    },
    [applyState, memberId, sessionCode],
  );

  const value = useMemo(
    () => ({
      screen,
      loading,
      error,
      sessionCode,
      memberId,
      you,
      squad,
      sessionStats,
      rankUpTo,
      clearRankUp,
      newDayInfo,
      clearNewDay,
      leaderboardPosition,
      leaderboardTotal,
      goTo,
      socialTab,
      setSocialTab,
      joinSquad,
      saveMeal,
      shareExistingIdea,
      sendChat,
      sendGlobalChat,
      globalMessages,
      startNextWeek,
      redeemGift,
      leaveSession,
      refresh,
      equipTitle,
      reactToPost,
      setAnnouncementsEnabled,
      confirmReveal,
      completeObjective,
      uploadAvatar,
    }),
    [
      screen,
      loading,
      error,
      sessionCode,
      memberId,
      you,
      squad,
      sessionStats,
      rankUpTo,
      clearRankUp,
      newDayInfo,
      clearNewDay,
      leaderboardPosition,
      leaderboardTotal,
      goTo,
      socialTab,
      setSocialTab,
      joinSquad,
      saveMeal,
      shareExistingIdea,
      sendChat,
      sendGlobalChat,
      globalMessages,
      startNextWeek,
      redeemGift,
      leaveSession,
      refresh,
      equipTitle,
      reactToPost,
      setAnnouncementsEnabled,
      confirmReveal,
      completeObjective,
      uploadAvatar,
    ],
  );

  return <BunchContext.Provider value={value}>{children}</BunchContext.Provider>;
}

export function useBunch() {
  const ctx = useContext(BunchContext);
  if (!ctx) throw new Error("useBunch must be used within BunchProvider");
  return ctx;
}

export const DEMO_LUNCH = SAMPLE_MEALS[0];
