// ── Rank system ────────────────────────────────────────────────────────────

export type RankTier = "bronze" | "silver" | "gold" | "platinum" | "diamond" | "master";
/** Backward-compat alias */
export type RankId = RankTier;

export const RP_PER_DIVISION = 100;
export const MASTER_RP_THRESHOLD = 1500; // 5 tiers × 3 divisions × 100

export const TIER_ORDER: readonly RankTier[] = [
  "bronze", "silver", "gold", "platinum", "diamond", "master",
];

export const TIER_LABELS: Record<RankTier, string> = {
  bronze: "Bronze", silver: "Silver", gold: "Gold",
  platinum: "Platinum", diamond: "Diamond", master: "Master",
};

export const TIER_REWARDS: Record<RankTier, number> = {
  bronze: 1, silver: 2, gold: 3, platinum: 5, diamond: 8, master: 12,
};

export const BADGE_PATHS: Record<RankTier, string> = {
  bronze:   "/assets/ranks/bronze.svg",
  silver:   "/assets/ranks/silver.svg",
  gold:     "/assets/ranks/gold.svg",
  platinum: "/assets/ranks/platinum.svg",
  diamond:  "/assets/ranks/diamond.svg",
  master:   "/assets/ranks/master.svg",
};

/** Placement-based RP awarded at competition finalization */
export const RP_RULES = {
  first:    100,
  top25:     60,
  top50:     30,
  bottom50:   0,
  bottom25:  -25,
  last:      -50,
} as const;

export const COMPETITION_PRIZE_PER_MEMBER = 5;

export const MACRO_FLAG_THRESHOLDS = {
  /** Flag if a single meal logs more than this many grams of protein */
  maxProteinPerMeal: 200,
  /** Flag if protein calories exceed this fraction of total calories */
  maxProteinCalRatio: 0.85,
} as const;

export type VerificationAction = "approve" | "flag" | "disqualify-squad";

export type CompetitionResult = {
  competitionId: string;
  finalizedAt: number;
  placement: number;
  totalSquads: number;
  rpDelta: number;
  rankRpBefore: number;
  rankRpAfter: number;
  isFirstPlace: boolean;
  prizePerMember: number;
};

export type FullRank = {
  tier: RankTier;
  /** Backward-compat alias for tier */
  id: RankTier;
  division: 1 | 2 | 3;
  /** e.g. "Silver II" or "Master" */
  label: string;
  tierLabel: string;
  divLabel: string;
  /** Cumulative RP at which this subdivision starts */
  rpStart: number;
  /** Progress within this subdivision (0–99) */
  rpProgress: number;
  /** RP needed to advance; Infinity for Master */
  rpForNext: number;
  isMaster: boolean;
  /** True when division === 1 — signals a major tier change */
  isNewTier: boolean;
  reward: number;
};

/** Backward-compat alias */
export type RankInfo = FullRank;

export const DEFAULT_RANK_RP = 450; // Silver II, 50 RP progress

export function rankFromRp(rp: number): FullRank {
  const clampedRp = Math.max(0, rp);

  if (clampedRp >= MASTER_RP_THRESHOLD) {
    return {
      tier: "master", id: "master",
      division: 1, label: "Master",
      tierLabel: "Master", divLabel: "",
      rpStart: MASTER_RP_THRESHOLD,
      rpProgress: clampedRp - MASTER_RP_THRESHOLD,
      rpForNext: Infinity,
      isMaster: true, isNewTier: true,
      reward: TIER_REWARDS.master,
    };
  }

  const totalDivIdx = Math.floor(clampedRp / RP_PER_DIVISION); // 0–14
  const tierIdx = Math.min(Math.floor(totalDivIdx / 3), 4);    // 0–4
  const divIdx = totalDivIdx % 3;                              // 0–2

  const tier = TIER_ORDER[tierIdx] as Exclude<RankTier, "master">;
  const division = (divIdx + 1) as 1 | 2 | 3;
  const divLabel = ["I", "II", "III"][divIdx];
  const rpStart = totalDivIdx * RP_PER_DIVISION;

  return {
    tier, id: tier,
    division,
    label: `${TIER_LABELS[tier]} ${divLabel}`,
    tierLabel: TIER_LABELS[tier],
    divLabel,
    rpStart,
    rpProgress: clampedRp - rpStart,
    rpForNext: RP_PER_DIVISION,
    isMaster: false,
    isNewTier: division === 1,
    reward: TIER_REWARDS[tier],
  };
}

/** Returns the FullRank for the next subdivision, or null at Master. */
export function nextFullRank(rp: number): FullRank | null {
  const curr = rankFromRp(rp);
  if (curr.isMaster) return null;
  return rankFromRp(curr.rpStart + RP_PER_DIVISION);
}

export type MealIdea = {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  protein: number;
  tip: string;
  image: string;
  dayLabel: string;
  createdAt: number;
};

export type ChatMessage = {
  id: string;
  authorId: string;
  authorName: string;
  authorShort: string;
  authorColor: string;
  text: string;
  kind: "chat" | "system" | "meal";
  createdAt: number;
  /** Meal photo (data URL or remote) when kind === "meal" */
  image?: string;
  mealTitle?: string;
  caption?: string;
  protein?: number;
  carbs?: number;
  fat?: number;
  calories?: number;
  /** Integrity verification state for meal messages */
  verificationState?: "pending" | "approved" | "flagged";
  /** Human-readable reason when verificationState === "flagged" */
  flagReason?: string;
  /** False when meal is excluded from competitive scoring (flagged) */
  competitiveCredit?: boolean;
};

export type Member = {
  id: string;
  name: string;
  short: string;
  color: string;
  squadId: string | null;
  isBot: boolean;
  proteinTarget: number;
  personalProtein: number;
  goalDayComplete: boolean;
  goalDaysDone: number;
  goalDaysPlanned: number;
  sharedQuestToday: boolean;
  mealLogged: boolean;
  weeksParticipated: number;
  joinedAt: number;
  lastSeenAt: number;
  competitiveOptOut?: boolean;
};

export type Squad = {
  id: string;
  name: string;
  memberIds: string[];
  mealIdeas: MealIdea[];
  messages: ChatMessage[];
  rankPoints: number;
  /** Cumulative Rank Points (RP) — determines tier/division */
  rankRp?: number;
  seasonWeeksHit: number;
  questsCompletedThisSeason: number;
  weekNumber: number;
  open: boolean;
  /** Visible table progress — bumps on each meal log */
  weeklyProgress?: number;
  /** One-time XP boost after 2+ people hit 100% goal + share today */
  teamGoalBoostClaimed?: boolean;
  giftRedeemed?: boolean;
  giftCode?: string | null;
  /** Member IDs locked in at competition start */
  competitiveRosterIds?: string[];
  /** Result from the most recent finalized competition */
  lastResult?: CompetitionResult;
  resultHistory?: CompetitionResult[];
  /** Competitive integrity state; "disqualified" blocks RP at finalization */
  integrityStatus?: "ok" | "under-review" | "disqualified";
  /** Member IDs with at least one flagged meal */
  flaggedMemberIds?: string[];
  /** Fingerprints of images already used this period — duplicate detection */
  usedImageKeys?: string[];
};

export type Session = {
  code: string;
  createdAt: number;
  members: Record<string, Member>;
  squads: Record<string, Squad>;
  /** False until host hits Start on /live */
  demoStarted?: boolean;
  /** Facilitator-controlled hero state override for demos */
  heroDemo?: string;
  /** Set when demo starts; drives "time remaining" display */
  competitionEndsAt?: number;
  /** UUID stamped at competition start */
  competitionId?: string;
  /** True after finalizeCompetition() runs — prevents double-award */
  competitionFinalized?: boolean;
  /** Squad IDs that placed 1st in the last finalized competition */
  firstPlaceSquadIds?: string[];
};

export type SquadView = {
  id: string;
  name: string;
  members: Array<{
    id: string;
    name: string;
    short: string;
    color: string;
    isYou: boolean;
    isBot: boolean;
    checkedInToday: boolean;
    goalDaysDone: number;
    goalDaysPlanned: number;
    personalProtein: number;
    proteinTarget: number;
    goalDayComplete: boolean;
    /** Capped 0–100 competitive contribution */
    individualScore: number;
    competitiveOptOut?: boolean;
  }>;
  weeklyGoalDays: number;
  weeklyGoalTarget: number;
  mealIdeas: MealIdea[];
  messages: ChatMessage[];
  questTarget: number;
  rankPoints: number;
  /** Cumulative Rank Points for tier/division display */
  rankRp: number;
  seasonWeeksHit: number;
  questsCompletedThisSeason: number;
  weekNumber: number;
  open: boolean;
  goalsHitToday: number;
  sharedToday: number;
  humanCount: number;
  canRedeemGift: boolean;
  giftRedeemed: boolean;
  giftCode: string | null;
  giftAmount: number;
  heroDemo?: string;
  /** Average of all members' capped individual scores (0–100) */
  competitiveScore: number;
  /** Unix ms when competition ends; drives time-remaining display */
  competitionEndsAt?: number;
  /** Result from the most recent finalized competition */
  lastResult?: CompetitionResult | null;
  competitiveRosterIds?: string[];
  integrityStatus?: "ok" | "under-review" | "disqualified";
  flaggedMemberCount?: number;
  flaggedMemberIds?: string[];
};

export type LiveSquadCard = {
  id: string;
  name: string;
  position: number;
  memberCount: number;
  memberNames: string[];
  weeklyGoalDays: number;
  weeklyGoalTarget: number;
  questCount: number;
  questTarget: number;
  rankLabel: string;
  rankRp: number;
  rankPoints: number;
  reward: number;
  /** Average of all members' capped individual scores (0–100) */
  competitiveScore: number;
  isFirstPlace?: boolean;
  integrityStatus?: "ok" | "under-review" | "disqualified";
};

/** Legacy alias */
export const GOLD_GIFT_AMOUNT = 3;

export const QUEST_TARGET = 12;
export const GOAL_DAYS_PER_PERSON = 5;
export const SQUAD_SIZE = 4;
export const SQUAD_MAX = 5;
export const DEFAULT_PROTEIN_TARGET = 120;
export const DEFAULT_SESSION_CODE = "BUNCH";
export const SEASON_WEEKS = 4;
export const COMPETITION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

export const SQUAD_NAMES = [
  "Protein Pod",
  "Leaf League",
  "Macro Mates",
  "Bite Crew",
  "Goal Bunch",
  "Plate Patrol",
  "Fuel Friends",
  "Snack Bunch",
  "Bowl Bunch",
  "Quest Quartet",
  "Rank Raisers",
  "Meal Movers",
  "Daily Dozen",
  "XP Pack",
  "Consistency Club",
];

export const AVATAR_COLORS = [
  "#5B50E8",
  "#FFAE98",
  "#25243A",
  "#7C74F0",
  "#E8896F",
  "#4338CA",
  "#9B93F5",
  "#DFFF83",
];

export const SAMPLE_MEALS = [
  {
    name: "Chicken quinoa bowl",
    protein: 38,
    tip: "Swap quinoa for farro if you want more chew.",
    image:
      "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=600&h=400&fit=crop",
  },
  {
    name: "Greek yogurt parfait",
    protein: 28,
    tip: "Add hemp seeds for +10g.",
    image:
      "https://images.unsplash.com/photo-1488477181946-6428a0291777?w=400&h=300&fit=crop",
  },
  {
    name: "Tofu scramble wrap",
    protein: 31,
    tip: "Extra-firm tofu holds better.",
    image:
      "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=400&h=300&fit=crop",
  },
  {
    name: "Turkey chili",
    protein: 36,
    tip: "Freezes well for busy weeks.",
    image:
      "https://images.unsplash.com/photo-1455619452474-d2be8b1e70cd?w=400&h=300&fit=crop",
  },
];

/** Extra food shots for splash / home atmosphere */
export const FOOD_SHOTS = [
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500&h=500&fit=crop",
  "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=500&h=500&fit=crop",
  "https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=500&h=500&fit=crop",
  "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=500&h=500&fit=crop",
  "https://images.unsplash.com/photo-1525351484163-7529414344d8?w=500&h=500&fit=crop",
  "https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?w=500&h=500&fit=crop",
];

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}
