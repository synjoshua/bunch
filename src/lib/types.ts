// ── Nutrition goal system ──────────────────────────────────────────────────

export type NutritionGoalType = "protein" | "fiber" | "balanced";

export type NutritionGoalConfig = {
  type: NutritionGoalType;
  label: string;
  description: string;
  dailyProteinTarget: number;
  weeklyProteinTarget: number;
  dailyFiberTarget: number;
  weeklyFiberTarget: number;
};

export const NUTRITION_GOALS: Record<NutritionGoalType, NutritionGoalConfig> = {
  protein: {
    type: "protein",
    label: "Protein Focus",
    description: "Hit 100g protein daily to build and maintain muscle.",
    dailyProteinTarget: 100,
    weeklyProteinTarget: 700,
    dailyFiberTarget: 0,
    weeklyFiberTarget: 0,
  },
  fiber: {
    type: "fiber",
    label: "Fiber Focus",
    description: "Hit 25g fiber daily for gut health and satiety.",
    dailyProteinTarget: 0,
    weeklyProteinTarget: 0,
    dailyFiberTarget: 25,
    weeklyFiberTarget: 175,
  },
  balanced: {
    type: "balanced",
    label: "Balanced Nutrition",
    description: "Hit both protein and fiber targets for complete nutrition.",
    dailyProteinTarget: 100,
    weeklyProteinTarget: 700,
    dailyFiberTarget: 25,
    weeklyFiberTarget: 175,
  },
};

// ── Sim timer ──────────────────────────────────────────────────────────────

export type SimTime = {
  currentDay: number;
  dayLabel: string;
  msToDayEnd: number;
  weekNumber: number;
  paused: boolean;
  totalDayMs: number;
};

// ── Title system ───────────────────────────────────────────────────────────

export type TitleId =
  | "protein-maxxer"
  | "professional-shitter"
  | "big-back"
  | "locked-tf-in"
  | "glazer"
  | "unemployed"
  | "were-so-back"
  | "chronically-online"
  | "back-hurts"
  | "meat-rider"
  | "generational-carry"
  | "group-project-survivor";

export type TitleDef = {
  id: TitleId;
  name: string;
  emoji: string;
  description: string;
  hint: string;
  xpReward: number;
};

export const TITLES: Record<TitleId, TitleDef> = {
  "protein-maxxer":         { id: "protein-maxxer",         name: "Protein Maxxer",         emoji: "💪", description: "Hit protein goal 3 days in a row",           hint: "Hit your protein goal 3 days running",          xpReward: 50 },
  "professional-shitter":   { id: "professional-shitter",   name: "Professional Shitter",   emoji: "💩", description: "Log a meal with 40g+ fiber",                 hint: "Log a high-fiber meal (40g+)",                  xpReward: 40 },
  "big-back":               { id: "big-back",               name: "Big Back",               emoji: "🍖", description: "Log 3 meals total",                          hint: "Log 3 total meals",                             xpReward: 30 },
  "locked-tf-in":           { id: "locked-tf-in",           name: "Locked TF In",           emoji: "🔒", description: "Hit protein goal 5 days in a row",           hint: "5 consecutive protein goal days",               xpReward: 75 },
  "glazer":                 { id: "glazer",                 name: "Glazer",                 emoji: "🫦", description: "React to posts from 8 different teammates",  hint: "React to 8 unique people's posts",              xpReward: 30 },
  "unemployed":             { id: "unemployed",             name: "Unemployed",             emoji: "💬", description: "Send 15 chat messages",                      hint: "Chat 15 times in Bunch",                        xpReward: 30 },
  "were-so-back":           { id: "were-so-back",           name: "We're So Back",          emoji: "🏃", description: "Log a meal after missing a day",             hint: "Come back after missing a day",                 xpReward: 35 },
  "chronically-online":     { id: "chronically-online",     name: "Chronically Online",     emoji: "📱", description: "Open the app 7 days in a row",               hint: "Check in 7 consecutive days",                   xpReward: 50 },
  "back-hurts":             { id: "back-hurts",             name: "Back Hurts",             emoji: "🏆", description: "Finish as top scorer in a competition",      hint: "Lead your bunch in a competition",              xpReward: 100 },
  "meat-rider":             { id: "meat-rider",             name: "Meat Rider",             emoji: "🥩", description: "Share 10 meals with your bunch",             hint: "Share 10 total meals to the bunch feed",        xpReward: 60 },
  "generational-carry":     { id: "generational-carry",     name: "Generational Carry",     emoji: "👑", description: "Lead your bunch in 2+ competitions",         hint: "Be the top scorer in 2 competitions",           xpReward: 100 },
  "group-project-survivor": { id: "group-project-survivor", name: "Group Project Survivor", emoji: "😮‍💨", description: "Finish last place in a competition",         hint: "Survive a last-place finish",                   xpReward: 20 },
};

export const TITLE_THRESHOLDS = {
  bigBack: 3,
  lockedTfIn: 5,
  glazer: 8,
  unemployed: 15,
  chronicallyOnline: 7,
  meatRider: 10,
  consecutiveCompetitionsLed: 2,
} as const;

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

export const DEFAULT_RANK_RP = 0; // Bronze I — no gift card at start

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
  /** Whether this meal post is shared publicly or kept private to the author */
  visibility?: "public" | "private";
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
  /** Marks special Bunch Bot announcement messages; value is e.g. "title-unlock" | "goal-reached" | "rank-up" | "mvp" */
  announcementType?: string;
  /** Emoji reactions: { "🔥": ["memberId1", ...], ... } */
  reactions?: Record<string, string[]>;
  /** Equipped title of message author at time of posting */
  authorTitle?: TitleId | null;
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
  /** Titles this member has unlocked */
  unlockedTitles?: TitleId[];
  /** Currently displayed title */
  equippedTitle?: TitleId | null;
  /** Personal XP (never affects competitive scoring) */
  xp?: number;
  /** Consecutive days of hitting protein goal */
  consecutiveLogDays?: number;
  /** True if member missed a day — used to unlock Comeback Kid */
  hadInactiveDay?: boolean;
  /** Total meals logged (all-time) */
  totalMealsLogged?: number;
  /** Meals logged with high carbs (40g+) */
  highCarbMeals?: number;
  /** Total reactions given to others */
  reactionsGiven?: number;
  /** Number of chat messages sent */
  chatMessageCount?: number;
  /** Number of meal ideas shared to squad */
  sharedMealCount?: number;
  /** Title IDs already announced to prevent duplicates */
  titleAnnouncedIds?: string[];
  /** Whether to show Bunch Bot announcements in chat */
  announcementsEnabled?: boolean;
  /** Whether to include nutrition details on shared meal posts */
  showNutrition?: boolean;
  /** Profile picture (data URL or remote URL) */
  avatarUrl?: string | null;
  /** Post IDs this member has reacted to (tracks unique reactions for Glazer) */
  uniqueReactedPostIds?: string[];
  /** Map of authorId → reaction count, for unique-author tracking */
  reactionsPerAuthor?: Record<string, number>;
  /** Number of consecutive sim-days the member has opened the app */
  consecutiveVisitDays?: number;
  /** Sim-day index of the member's last visit */
  lastVisitDay?: number;
  /** Number of competitions where this member was the top scorer */
  competitionsLed?: number;
  /** High-fiber meals logged (40g+ fiber per meal) */
  highFiberMeals?: number;
  /** Classroom role assigned at session start */
  demoRoleId?: DemoRoleId;
  /** True after member has dismissed the reveal screen */
  revealSeen?: boolean;
  /** Per-member objective progress */
  objectives?: DemoObjective[];
  /** Nutrition goal assigned at classroom session start */
  nutritionGoalType?: NutritionGoalType;
  /** Cumulative protein logged this week (grams) */
  weeklyProtein?: number;
  /** Cumulative fiber logged this week (grams) */
  weeklyFiber?: number;
  /** Per-member fiber daily target (mirrors goal config) */
  fiberTarget?: number;
  /** Timestamp when current competition period started (ms) */
  periodStartAt?: number;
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
  /** Member IDs who opted out for the next competition period */
  futureRosterOptOuts?: string[];
};

export type FacilitatorAction =
  | "pause"
  | "resume"
  | "start"
  | "finalize"
  | "new-period"
  | "reset";

export type SessionEvent = {
  id: string;
  type: string;
  ts: number;
  note?: string;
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
  /** True when facilitator has paused the demo */
  paused?: boolean;
  /** Log of facilitator actions */
  eventLog?: SessionEvent[];
  /** Key required to call the facilitator API endpoints */
  facilitatorKey?: string;
  /** True during rehearsal runs — indicates a practice session */
  rehearsalMode?: boolean;
  /** Classroom session phase: lobby → reveal → play → results */
  phase?: SessionPhase;
  /** Member IDs waiting in the lobby (not yet assigned to squads) */
  lobbyMemberIds?: string[];
  /** Session-wide chat messages visible to all participants */
  globalMessages?: ChatMessage[];
  /** Duration of one simulated day in ms (default 120_000) */
  simDayDurationMs?: number;
  /** Wall-clock ms when the current sim day started (adjusted for pauses) */
  simDayStartAt?: number;
  /** Current simulated day index (1–7) */
  simCurrentDay?: number;
  /** Current simulated week number */
  simWeekNumber?: number;
  /** True while the sim timer is paused */
  simPaused?: boolean;
  /** Wall-clock ms when pause began */
  simPausedAt?: number;
  /** Total ms accumulated in paused state this day */
  simTotalPausedMs?: number;
  /** Tracks which day-start meal inserts have already fired { dayKey: true } */
  simDayMealsInserted?: Record<string, boolean>;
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
    equippedTitle?: TitleId | null;
    unlockedTitles?: TitleId[];
    nutritionGoalType?: NutritionGoalType;
    weeklyProtein?: number;
    weeklyFiber?: number;
    fiberTarget?: number;
    avatarUrl?: string | null;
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
  /** Titles unlocked by the viewing member */
  myUnlockedTitles?: TitleId[];
  /** Currently equipped title of the viewing member */
  myEquippedTitle?: TitleId | null;
  /** Personal XP of the viewing member */
  myXp?: number;
  /** Whether Bunch Bot announcements are enabled for the viewing member */
  myAnnouncementsEnabled?: boolean;
  /** Progress toward each locked title for the viewing member */
  myTitleProgress?: Partial<Record<TitleId, number>>;
  /** Current session phase */
  sessionPhase?: SessionPhase;
  /** Classroom role assigned to the viewing member */
  myDemoRole?: DemoRoleDef | null;
  /** Objectives for the viewing member */
  myObjectives?: DemoObjective[];
  /** Names of members currently in the lobby */
  lobbyMembers?: string[];
  /** Sim timer state for classroom sessions */
  simTime?: SimTime;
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

// ── Classroom / Demo role system ──────────────────────────────────────────

export type SessionPhase = "lobby" | "reveal" | "play" | "results";

export type DemoRoleId =
  | "protein-tracker"
  | "meal-photographer"
  | "hype-captain"
  | "quest-keeper"
  | "streak-holder";

export type DemoObjective = {
  id: string;
  text: string;
  done: boolean;
};

export type DemoRoleDef = {
  id: DemoRoleId;
  name: string;
  emoji: string;
  description: string;
  objectives: Omit<DemoObjective, "done">[];
};

export const DEMO_ROLES: DemoRoleDef[] = [
  {
    id: "protein-tracker",
    name: "Protein Tracker",
    emoji: "💪",
    description: "You own the protein numbers. Log meals and push the bunch toward the daily goal.",
    objectives: [
      { id: "log-meal", text: "Log a meal with 30g+ protein" },
      { id: "hit-goal", text: "Hit your personal protein goal" },
      { id: "check-scores", text: "Check your bunch's score on the leaderboard" },
    ],
  },
  {
    id: "meal-photographer",
    name: "Meal Photographer",
    emoji: "📸",
    description: "Document every plate. Add a photo so the AI can estimate macros.",
    objectives: [
      { id: "add-photo", text: "Add a photo when logging your meal" },
      { id: "share-plate", text: "Share your plate to the bunch feed" },
      { id: "react-post", text: "React to a teammate's meal post" },
    ],
  },
  {
    id: "hype-captain",
    name: "Hype Captain",
    emoji: "🔥",
    description: "Keep energy high. Send hype messages and react to your team's wins.",
    objectives: [
      { id: "send-chat", text: "Send a message in bunch chat" },
      { id: "react-post", text: "React with 🔥 to 2 teammate posts" },
      { id: "log-meal", text: "Log a meal to keep the team momentum" },
    ],
  },
  {
    id: "quest-keeper",
    name: "Quest Keeper",
    emoji: "📋",
    description: "Drive the shared quest. Make sure the bunch hits the sharing target.",
    objectives: [
      { id: "share-plate", text: "Share your meal to the bunch quest" },
      { id: "check-quest", text: "Check how many meals are on the quest board" },
      { id: "log-meal", text: "Log a second meal later in the day" },
    ],
  },
  {
    id: "streak-holder",
    name: "Streak Holder",
    emoji: "🔒",
    description: "Protect the team's consistency streak. Log early and encourage others.",
    objectives: [
      { id: "log-meal", text: "Log a meal within the first 10 minutes" },
      { id: "hit-goal", text: "Complete your daily protein goal" },
      { id: "send-chat", text: "Post a check-in in bunch chat" },
    ],
  },
];

export type SampleMealDef = {
  key: string;
  name: string;
  protein: number;
  carbs: number;
  fat: number;
  calories: number;
  image: string;
  note: string;
};

export const CLASSROOM_SAMPLE_MEALS: SampleMealDef[] = [
  {
    key: "chicken-bowl",
    name: "Chicken quinoa bowl",
    protein: 38,
    carbs: 45,
    fat: 12,
    calories: 440,
    image: "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=600&h=400&fit=crop",
    note: "High-protein lunch staple. Quinoa + grilled chicken.",
  },
  {
    key: "greek-yogurt",
    name: "Greek yogurt parfait",
    protein: 28,
    carbs: 32,
    fat: 5,
    calories: 285,
    image: "https://images.unsplash.com/photo-1488477181946-6428a0291777?w=400&h=300&fit=crop",
    note: "Quick breakfast with granola and berries.",
  },
  {
    key: "tofu-wrap",
    name: "Tofu scramble wrap",
    protein: 31,
    carbs: 38,
    fat: 14,
    calories: 398,
    image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=400&h=300&fit=crop",
    note: "Plant-based protein that holds well for meal prep.",
  },
  {
    key: "turkey-chili",
    name: "Turkey chili",
    protein: 36,
    carbs: 28,
    fat: 10,
    calories: 346,
    image: "https://images.unsplash.com/photo-1455619452474-d2be8b1e70cd?w=400&h=300&fit=crop",
    note: "Freezes great — batch cook for the whole week.",
  },
  {
    key: "salmon-rice",
    name: "Salmon + brown rice",
    protein: 42,
    carbs: 48,
    fat: 16,
    calories: 500,
    image: "https://images.unsplash.com/photo-1467003909585-2f8a72700288?w=400&h=300&fit=crop",
    note: "Omega-3s plus complex carbs — post-workout favorite.",
  },
  {
    key: "eggs-avocado",
    name: "Eggs & avocado toast",
    protein: 22,
    carbs: 30,
    fat: 20,
    calories: 384,
    image: "https://images.unsplash.com/photo-1525351484163-7529414344d8?w=400&h=300&fit=crop",
    note: "Healthy fats keep you full through the morning.",
  },
];

/** Legacy alias */
export const GOLD_GIFT_AMOUNT = 3;

export const QUEST_TARGET = 12;
export const GOAL_DAYS_PER_PERSON = 5;
export const SQUAD_SIZE = 5;
export const SQUAD_MAX = 6;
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
