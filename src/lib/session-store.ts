import { randomUUID } from "crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import {
  AVATAR_COLORS,
  BACKGROUND_MEAL_SCHEDULE,
  CLASSROOM_SAMPLE_MEALS,
  COMPETITION_DURATION_MS,
  COMPETITION_PRIZE_PER_MEMBER,
  DEFAULT_PROTEIN_TARGET,
  DEFAULT_RANK_RP,
  DEFAULT_SESSION_CODE,
  DEMO_ROLES,
  GOAL_DAYS_PER_PERSON,
  MACRO_FLAG_THRESHOLDS,
  NUTRITION_GOALS,
  QUEST_TARGET,
  RP_RULES,
  SAMPLE_MEALS,
  SQUAD_MAX,
  SQUAD_NAMES,
  SQUAD_SIZE,
  TITLE_THRESHOLDS,
  TITLES,
  initials,
  rankFromRp,
  type BackgroundMealDef,
  type ChatMessage,
  type CompetitionResult,
  type DemoObjective,
  type DemoObjectiveStatus,
  type DemoRoleId,
  type LiveSquadCard,
  type MealIdea,
  type Member,
  type NutritionGoalType,
  type Session,
  type SessionEvent,
  type SessionPhase,
  type SimTime,
  type Squad,
  type SquadView,
  type TitleId,
  type VerificationAction,
} from "./types";

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "sessions.json");

type StoreFile = {
  sessions: Record<string, Session>;
};

declare global {
  // eslint-disable-next-line no-var
  var __bunchStore: StoreFile | undefined;
}

function emptyStore(): StoreFile {
  return { sessions: {} };
}

function loadStore(): StoreFile {
  if (global.__bunchStore) return global.__bunchStore;
  try {
    if (existsSync(DATA_FILE)) {
      const parsed = JSON.parse(readFileSync(DATA_FILE, "utf8")) as StoreFile;
      global.__bunchStore = parsed;
      return parsed;
    }
  } catch {
    // fall through
  }
  const store = emptyStore();
  global.__bunchStore = store;
  return store;
}

function saveStore(store: StoreFile) {
  global.__bunchStore = store;
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), "utf8");
}

function normalizeCode(code: string) {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12) || DEFAULT_SESSION_CODE;
}

function ensureSession(code: string): Session {
  const store = loadStore();
  const key = normalizeCode(code);
  if (!store.sessions[key]) {
    store.sessions[key] = {
      code: key,
      createdAt: Date.now(),
      members: {},
      squads: {},
      demoStarted: false,
    };
    saveStore(store);
  }
  const session = store.sessions[key];
  if (typeof session.demoStarted !== "boolean") {
    session.demoStarted = false;
  }
  // Migrate legacy "balanced" goal → protein or fiber (deterministic by join order)
  const balancedMembers = Object.values(session.members)
    .filter((m) => (m.nutritionGoalType as string) === "balanced")
    .sort((a, b) => a.joinedAt - b.joinedAt);
  if (balancedMembers.length > 0) {
    balancedMembers.forEach((m, i) => {
      m.nutritionGoalType = i % 2 === 0 ? "protein" : "fiber";
      m.fiberTarget = m.nutritionGoalType === "fiber" ? NUTRITION_GOALS.fiber.dailyFiberTarget : 0;
    });
    saveStore(store);
  }
  return session;
}

function isDemoStarted(session: Session) {
  return Boolean(session.demoStarted);
}

function touch(session: Session) {
  const store = loadStore();
  store.sessions[session.code] = session;
  saveStore(store);
}

function nextSquadName(session: Session) {
  const used = new Set(Object.values(session.squads).map((s) => s.name));
  const available = SQUAD_NAMES.find((n) => !used.has(n));
  if (available) return available;
  return `Bunch ${Object.keys(session.squads).length + 1}`;
}

function weeklyTargetFor(squad: Squad, session: Session) {
  const humans = squad.memberIds
    .map((id) => session.members[id])
    .filter((m): m is Member => Boolean(m && !m.isBot));
  return Math.max(1, humans.reduce((sum, m) => sum + m.goalDaysPlanned, 0));
}

function weeklyDoneFor(squad: Squad, session: Session) {
  const members = squad.memberIds
    .map((id) => session.members[id])
    .filter(Boolean);
  return members.reduce((sum, m) => sum + m.goalDaysDone, 0);
}

function tableProgressFor(squad: Squad, session: Session) {
  const target = Math.max(
    weeklyTargetFor(squad, session),
    squad.memberIds.length * GOAL_DAYS_PER_PERSON,
    1,
  );
  if (typeof squad.weeklyProgress !== "number") {
    squad.weeklyProgress = weeklyDoneFor(squad, session);
  }
  return Math.min(target, Math.max(0, squad.weeklyProgress));
}

function bumpTableProgress(squad: Squad, session: Session, by = 1) {
  const target = Math.max(
    weeklyTargetFor(squad, session),
    squad.memberIds.length * GOAL_DAYS_PER_PERSON,
    1,
  );
  const current = tableProgressFor(squad, session);
  squad.weeklyProgress = Math.min(target, current + by);
  return squad.weeklyProgress;
}

function findOpenSquad(session: Session): Squad | null {
  const open = Object.values(session.squads).filter(
    (s) => s.open && s.memberIds.length < SQUAD_SIZE,
  );
  open.sort((a, b) => b.memberIds.length - a.memberIds.length);
  return open[0] ?? null;
}

function ensureMessages(squad: Squad) {
  if (!Array.isArray(squad.messages)) squad.messages = [];
  return squad.messages;
}

function humansOnSquad(squad: Squad, session: Session) {
  return squad.memberIds
    .map((id) => session.members[id])
    .filter((m): m is Member => Boolean(m && !m.isBot));
}

function goalPercentages(m: Member): number[] {
  const goals: Array<{ intake: number; target: number }> = [
    { intake: m.personalProtein, target: m.proteinTarget },
  ];
  return goals
    .filter((g) => g.target > 0)
    .map((g) => Math.min(100, Math.max(0, (g.intake / g.target) * 100)));
}

function individualScore(m: Member): number {
  const pcts = goalPercentages(m);
  if (pcts.length === 0) return 0;
  return pcts.reduce((a, b) => a + b, 0) / pcts.length;
}

function weeklyIndividualScore(m: Member): number {
  if ((m.nutritionGoalType ?? "protein") === "fiber") {
    return Math.min(100, (((m.weeklyFiber ?? 0) / NUTRITION_GOALS.fiber.weeklyFiberTarget) * 100));
  }
  return Math.min(100, (((m.weeklyProtein ?? 0) / NUTRITION_GOALS.protein.weeklyProteinTarget) * 100));
}

function bunchScoreFor(squad: Squad, session: Session): number {
  const members = squad.memberIds.map((id) => session.members[id]).filter(Boolean);
  if (members.length === 0) return 0;
  const total = members.reduce((acc, m) => acc + weeklyIndividualScore(m), 0);
  return Math.round(total / members.length);
}

function computeRpDelta(placement: number, total: number): number {
  if (total <= 1) return RP_RULES.first;
  if (placement === 1) return RP_RULES.first;
  if (placement === total) return RP_RULES.last;
  const pct = (placement - 1) / (total - 1); // 0 = first, 1 = last
  if (pct <= 0.25) return RP_RULES.top25;
  if (pct <= 0.5) return RP_RULES.top50;
  if (pct <= 0.75) return RP_RULES.bottom50;
  return RP_RULES.bottom25;
}

/** Share + 100% goals from multiple people → team milestone */
function applyTeamProgressBoost(
  squad: Squad,
  session: Session,
  opts?: { justCompletedGoal?: boolean; justShared?: boolean },
) {
  const humans = humansOnSquad(squad, session);
  const goalsHit = humans.filter((m) => m.goalDayComplete).length;
  const shared = humans.filter((m) => m.sharedQuestToday).length;
  const teamReady = goalsHit >= 2 && shared >= 2;

  if (teamReady && !squad.teamGoalBoostClaimed) {
    squad.teamGoalBoostClaimed = true;
    pushMessage(squad, {
      authorId: "system",
      authorName: "bunch",
      authorShort: "B",
      authorColor: "#5B50E8",
      text: `Team effort — ${goalsHit} members hit goals and shared plates today!`,
      kind: "system",
    });
  }

  // suppress unused-param warnings
  void opts;
}

function checkMacroDiscrepancy(
  protein: number,
  carbs: number,
  fat: number,
  calories: number,
): string | null {
  if (protein > MACRO_FLAG_THRESHOLDS.maxProteinPerMeal) {
    return `Protein (${protein}g) exceeds plausible single-meal maximum`;
  }
  if (calories > 0) {
    const proteinCal = protein * 4;
    if (proteinCal / calories > MACRO_FLAG_THRESHOLDS.maxProteinCalRatio) {
      return `Protein accounts for ${Math.round((proteinCal / calories) * 100)}% of calories — macros inconsistent`;
    }
  }
  return null;
}

function imageKey(imageDataUrl: string): string {
  return imageDataUrl.slice(0, 100);
}

function updateSquadIntegrityStatus(squad: Squad) {
  if (squad.integrityStatus === "disqualified") return;
  const flagged = squad.flaggedMemberIds ?? [];
  squad.integrityStatus = flagged.length > 0 ? "under-review" : "ok";
}

function awardXp(member: Member, amount: number) {
  member.xp = (member.xp ?? 0) + amount;
}

function trackDailyVisit(member: Member, session: Session) {
  const simDay = session.simCurrentDay ?? 1;
  const lastDay = member.lastVisitDay;
  if (lastDay === simDay) return;
  if (lastDay === undefined || lastDay === simDay - 1) {
    member.consecutiveVisitDays = (member.consecutiveVisitDays ?? 0) + 1;
  } else {
    member.consecutiveVisitDays = 1;
  }
  member.lastVisitDay = simDay;
}

function checkAndAwardTitles(
  session: Session,
  squad: Squad,
  member: Member,
  context: { justLoggedMeal?: boolean; justShared?: boolean; justSentChat?: boolean; justReacted?: boolean; isFlaggedMeal?: boolean },
): TitleId[] {
  const unlocked = member.unlockedTitles ?? [];
  const newTitles: TitleId[] = [];

  const tryUnlock = (id: TitleId) => {
    if (!unlocked.includes(id)) {
      unlocked.push(id);
      newTitles.push(id);
      awardXp(member, TITLES[id].xpReward);
    }
  };

  if (context.justLoggedMeal && !context.isFlaggedMeal) {
    const totalMeals = member.totalMealsLogged ?? 0;
    if (totalMeals >= TITLE_THRESHOLDS.bigBack) tryUnlock("big-back");

    const consecutive = member.consecutiveLogDays ?? 0;
    if (consecutive >= 3) tryUnlock("protein-maxxer");
    if (consecutive >= TITLE_THRESHOLDS.lockedTfIn) tryUnlock("locked-tf-in");

    if ((member.highFiberMeals ?? 0) >= 1) tryUnlock("professional-shitter");

    if (member.hadInactiveDay) {
      tryUnlock("were-so-back");
      member.hadInactiveDay = false;
    }
  }

  if (context.justShared && !context.isFlaggedMeal) {
    if ((member.sharedMealCount ?? 0) >= TITLE_THRESHOLDS.meatRider) tryUnlock("meat-rider");
  }

  if (context.justSentChat) {
    if ((member.chatMessageCount ?? 0) >= TITLE_THRESHOLDS.unemployed) tryUnlock("unemployed");
  }

  if (context.justReacted) {
    const uniqueAuthors = Object.keys(member.reactionsPerAuthor ?? {}).length;
    if (uniqueAuthors >= TITLE_THRESHOLDS.glazer) tryUnlock("glazer");
  }

  // Chronically online: check on every title evaluation
  const visitDays = member.consecutiveVisitDays ?? 0;
  if (visitDays >= TITLE_THRESHOLDS.chronicallyOnline) tryUnlock("chronically-online");

  member.unlockedTitles = unlocked;
  void session;

  if (newTitles.length > 0) {
    const announcementsOn = member.announcementsEnabled !== false;
    for (const titleId of newTitles) {
      const announcedKey = titleId;
      if (!member.titleAnnouncedIds) member.titleAnnouncedIds = [];
      if (announcementsOn && !member.titleAnnouncedIds.includes(announcedKey)) {
        member.titleAnnouncedIds.push(announcedKey);
        const def = TITLES[titleId];
        pushMessage(squad, {
          authorId: "system",
          authorName: "Bunch Bot",
          authorShort: "B",
          authorColor: "#dfff83",
          text: `${member.name} unlocked "${def.name}" ${def.emoji} — ${def.description}`,
          kind: "system",
          announcementType: "title-unlock",
        });
      }
    }
  }

  return newTitles;
}

function announceGoalReached(session: Session, squad: Squad, member: Member) {
  const today = new Date().toISOString().slice(0, 10);
  const key = `goal-reached-${today}`;
  if (!member.titleAnnouncedIds) member.titleAnnouncedIds = [];
  if (member.announcementsEnabled === false) return;
  if (member.titleAnnouncedIds.includes(key)) return;
  member.titleAnnouncedIds.push(key);
  pushMessage(squad, {
    authorId: "system",
    authorName: "Bunch Bot",
    authorShort: "B",
    authorColor: "#dfff83",
    text: member.nutritionGoalType === "fiber"
      ? `${member.name} hit their daily fiber goal! 🌿 Keep the streak going.`
      : `${member.name} hit their daily protein goal! 💪 Keep the streak going.`,
    kind: "system",
    announcementType: "goal-reached",
  });
  void session;
}

function announceMvp(session: Session, squad: Squad) {
  const eligibleMembers = squad.memberIds
    .map((id) => session.members[id])
    .filter((m): m is Member => Boolean(m && !m.isBot && !(squad.flaggedMemberIds ?? []).includes(m.id)));
  if (eligibleMembers.length === 0) return;

  eligibleMembers.sort((a, b) => individualScore(b) - individualScore(a));
  const mvp = eligibleMembers[0];
  if (!mvp) return;

  // Track competitionsLed for all eligible members
  for (const m of eligibleMembers) {
    m.competitionsLed = m.id === mvp.id ? (m.competitionsLed ?? 0) + 1 : 0;
  }

  const unlocked = mvp.unlockedTitles ?? [];
  if (!unlocked.includes("back-hurts")) {
    unlocked.push("back-hurts");
    mvp.unlockedTitles = unlocked;
    awardXp(mvp, TITLES["back-hurts"].xpReward);
  }
  if ((mvp.competitionsLed ?? 0) >= TITLE_THRESHOLDS.consecutiveCompetitionsLed && !unlocked.includes("generational-carry")) {
    unlocked.push("generational-carry");
    mvp.unlockedTitles = unlocked;
    awardXp(mvp, TITLES["generational-carry"].xpReward);
  }

  pushMessage(squad, {
    authorId: "system",
    authorName: "Bunch Bot",
    authorShort: "B",
    authorColor: "#dfff83",
    text: `${mvp.name} is the squad MVP this competition! 🏆 Top scorer with ${Math.round(individualScore(mvp))}%.`,
    kind: "system",
    announcementType: "mvp",
  });
  void session;
}

function pushMessage(
  squad: Squad,
  message: Omit<ChatMessage, "id" | "createdAt"> & { createdAt?: number },
) {
  const messages = ensureMessages(squad);
  const entry: ChatMessage = {
    id: randomUUID(),
    createdAt: message.createdAt ?? Date.now(),
    authorId: message.authorId,
    authorName: message.authorName,
    authorShort: message.authorShort,
    authorColor: message.authorColor,
    text: message.text,
    kind: message.kind,
  };
  if (message.image !== undefined) entry.image = message.image;
  if (message.mealTitle !== undefined) entry.mealTitle = message.mealTitle;
  if (message.protein !== undefined) entry.protein = message.protein;
  if (message.carbs !== undefined) entry.carbs = message.carbs;
  if (message.fat !== undefined) entry.fat = message.fat;
  if (message.calories !== undefined) entry.calories = message.calories;
  if (message.verificationState !== undefined) entry.verificationState = message.verificationState;
  if (message.flagReason !== undefined) entry.flagReason = message.flagReason;
  if (message.competitiveCredit !== undefined) entry.competitiveCredit = message.competitiveCredit;
  if (message.announcementType !== undefined) entry.announcementType = message.announcementType;
  if (message.reactions !== undefined) entry.reactions = message.reactions;
  if (message.authorTitle !== undefined) entry.authorTitle = message.authorTitle;
  if (message.caption !== undefined) entry.caption = message.caption;
  if (message.visibility !== undefined) entry.visibility = message.visibility;
  messages.push(entry);
  if (messages.length > 80) {
    squad.messages = messages.slice(-80);
  }
}

function createSquad(session: Session): Squad {
  const squad: Squad = {
    id: randomUUID(),
    name: nextSquadName(session),
    memberIds: [],
    mealIdeas: [],
    messages: [
      {
        id: randomUUID(),
        authorId: "system",
        authorName: "bunch",
        authorShort: "B",
        authorColor: "#5B50E8",
        text: "Bunch chat is live — hype check-ins, meal tips, and shared plates here.",
        kind: "system",
        createdAt: Date.now(),
      },
    ],
    rankPoints: 12,
    rankRp: DEFAULT_RANK_RP,
    seasonWeeksHit: 2,
    questsCompletedThisSeason: 2,
    weekNumber: 3,
    open: true,
    weeklyProgress: 6,
    teamGoalBoostClaimed: false,
    giftRedeemed: false,
    giftCode: null,
  };
  session.squads[squad.id] = squad;
  return squad;
}

function assignToSquad(session: Session, member: Member) {
  let squad = findOpenSquad(session);
  if (!squad) squad = createSquad(session);
  squad.memberIds.push(member.id);
  member.squadId = squad.id;
  pushMessage(squad, {
    authorId: "system",
    authorName: "bunch",
    authorShort: "B",
    authorColor: "#5B50E8",
    text: `${member.name} joined ${squad.name}. Welcome to the bunch.`,
    kind: "system",
  });
  if (squad.memberIds.length >= SQUAD_SIZE) squad.open = false;
}

export function joinSession(rawCode: string, rawName: string) {
  const session = ensureSession(rawCode || DEFAULT_SESSION_CODE);
  const name = rawName.trim().slice(0, 24);
  if (name.length < 2) {
    throw new Error("Name needs at least 2 characters.");
  }

  const existing = Object.values(session.members).find(
    (m) => !m.isBot && m.name.toLowerCase() === name.toLowerCase(),
  );
  if (existing) {
    existing.lastSeenAt = Date.now();
    touch(session);
    return { sessionCode: session.code, memberId: existing.id, resumed: true };
  }

  const color =
    AVATAR_COLORS[Object.keys(session.members).length % AVATAR_COLORS.length];
  const member: Member = {
    id: randomUUID(),
    name,
    short: initials(name),
    color,
    squadId: null,
    isBot: false,
    proteinTarget: DEFAULT_PROTEIN_TARGET,
    personalProtein: 95,
    goalDayComplete: false,
    goalDaysDone: 3,
    goalDaysPlanned: GOAL_DAYS_PER_PERSON,
    sharedQuestToday: false,
    mealLogged: false,
    weeksParticipated: 2,
    joinedAt: Date.now(),
    lastSeenAt: Date.now(),
  };
  session.members[member.id] = member;

  if (session.phase === "lobby") {
    // Classroom mode: hold in lobby until host starts
    if (!session.lobbyMemberIds) session.lobbyMemberIds = [];
    session.lobbyMemberIds.push(member.id);
  } else {
    assignToSquad(session, member);
  }

  touch(session);
  return { sessionCode: session.code, memberId: member.id, resumed: false };
}

function toSquadView(session: Session, squad: Squad, youId: string): SquadView {
  const rawMembers = squad.memberIds
    .map((id) => session.members[id])
    .filter(Boolean);

  const members = rawMembers.map((m) => ({
    id: m.id,
    name: m.name,
    short: m.short,
    color: m.color,
    isYou: m.id === youId,
    isBot: m.isBot,
    checkedInToday: m.mealLogged || m.goalDayComplete,
    goalDaysDone: m.goalDaysDone,
    goalDaysPlanned: m.goalDaysPlanned,
    personalProtein: m.personalProtein,
    proteinTarget: m.proteinTarget,
    goalDayComplete: m.goalDayComplete,
    individualScore: Math.round(weeklyIndividualScore(m)),
    competitiveOptOut: m.competitiveOptOut,
    equippedTitle: m.equippedTitle ?? null,
    unlockedTitles: m.unlockedTitles ?? [],
    nutritionGoalType: m.nutritionGoalType,
    weeklyProtein: m.weeklyProtein ?? 0,
    weeklyFiber: m.weeklyFiber ?? 0,
    fiberTarget: m.fiberTarget ?? 0,
    avatarUrl: m.avatarUrl ?? null,
  }));

  const humans = members.filter((m) => !m.isBot);
  const goalsHitToday = humans.filter((m) => m.goalDayComplete).length;
  const sharedToday = humans.filter((m) => {
    const full = session.members[m.id];
    return Boolean(full?.sharedQuestToday);
  }).length;
  const rankRp = squad.rankRp ?? DEFAULT_RANK_RP;
  const rank = rankFromRp(rankRp);

  return {
    id: squad.id,
    name: squad.name,
    members,
    weeklyGoalDays: tableProgressFor(squad, session),
    weeklyGoalTarget: weeklyTargetFor(squad, session),
    mealIdeas: [...squad.mealIdeas].sort((a, b) => b.createdAt - a.createdAt),
    messages: [...ensureMessages(squad)]
      .filter((m) => !m.visibility || m.visibility === "public" || m.authorId === youId)
      .sort((a, b) => a.createdAt - b.createdAt),
    questTarget: QUEST_TARGET,
    rankPoints: squad.rankPoints,
    rankRp,
    seasonWeeksHit: squad.seasonWeeksHit,
    questsCompletedThisSeason: squad.questsCompletedThisSeason,
    weekNumber: squad.weekNumber,
    open: squad.open,
    goalsHitToday,
    sharedToday,
    humanCount: humans.length,
    canRedeemGift: rank.reward > 0,
    giftRedeemed: Boolean(squad.giftRedeemed),
    giftCode: squad.giftCode ?? null,
    giftAmount: rank.reward,
    heroDemo: session.heroDemo,
    competitiveScore: bunchScoreFor(squad, session),
    competitionEndsAt: session.competitionEndsAt,
    lastResult: squad.lastResult ?? null,
    competitiveRosterIds: squad.competitiveRosterIds,
    integrityStatus: squad.integrityStatus ?? "ok",
    flaggedMemberCount: (squad.flaggedMemberIds ?? []).length,
    flaggedMemberIds: squad.flaggedMemberIds ?? [],
    myUnlockedTitles: session.members[youId]?.unlockedTitles ?? [],
    myEquippedTitle: session.members[youId]?.equippedTitle ?? null,
    myXp: session.members[youId]?.xp ?? 0,
    myAnnouncementsEnabled: session.members[youId]?.announcementsEnabled !== false,
    simTime: getSimTime(session) ?? undefined,
    myTitleProgress: (() => {
      const m = session.members[youId];
      if (!m) return {};
      return {
        "protein-maxxer": m.consecutiveLogDays ?? 0,
        "big-back": m.totalMealsLogged ?? 0,
        "locked-tf-in": m.consecutiveLogDays ?? 0,
        "glazer": Object.keys(m.reactionsPerAuthor ?? {}).length,
        "unemployed": m.chatMessageCount ?? 0,
        "meat-rider": m.sharedMealCount ?? 0,
        "generational-carry": m.competitionsLed ?? 0,
        "chronically-online": m.consecutiveVisitDays ?? 0,
      };
    })(),
    simCurrentDay: session.simCurrentDay,
  };
}

export function setHeroDemo(sessionCode: string, heroState: string | null) {
  const session = ensureSession(sessionCode);
  if (heroState) {
    session.heroDemo = heroState;
  } else {
    delete session.heroDemo;
  }
  touch(session);
  return { ok: true };
}

export function getMemberState(sessionCode: string, memberId: string) {
  const session = ensureSession(sessionCode);
  const member = session.members[memberId];
  if (!member) throw new Error("Member not found. Join again.");
  member.lastSeenAt = Date.now();
  trackDailyVisit(member, session);

  const phase = session.phase;
  const inLobby = phase === "lobby" && !member.squadId;

  if (!inLobby) {
    if (!member.squadId || !session.squads[member.squadId]) {
      assignToSquad(session, member);
    }
  }

  touch(session);

  const humanCount = Object.keys(session.members).length;
  const squadCount = Object.keys(session.squads).length;
  // Count unassigned humans directly — covers resumed joins and pre-init members
  const lobbyNames = Object.values(session.members)
    .filter((m) => !m.isBot && !m.squadId)
    .map((m) => m.name);

  if (inLobby) {
    return {
      sessionCode: session.code,
      you: member,
      squad: null,
      globalMessages: session.globalMessages ?? [],
      sessionStats: {
        humanCount,
        squadCount,
        capacityHint: `Bunches of ${SQUAD_SIZE} · up to ~${SQUAD_MAX}`,
        demoStarted: false,
        sessionPhase: phase,
        lobbyCount: lobbyNames.length,
        simTime: getSimTime(session),
      },
      leaderboardPosition: null,
      leaderboardTotal: null,
    };
  }

  const squad = session.squads[member.squadId!];

  const sortedSquadIds = Object.values(session.squads)
    .sort((a, b) => {
      const scoreDiff = bunchScoreFor(b, session) - bunchScoreFor(a, session);
      if (scoreDiff !== 0) return scoreDiff;
      return (b.rankRp ?? DEFAULT_RANK_RP) - (a.rankRp ?? DEFAULT_RANK_RP);
    })
    .map((s) => s.id);
  const leaderboardPosition = sortedSquadIds.indexOf(squad.id) + 1;
  const leaderboardTotal = sortedSquadIds.length;

  const squadView = toSquadView(session, squad, member.id);
  // Inject classroom phase fields
  squadView.sessionPhase = phase;
  squadView.lobbyMembers = lobbyNames;
  if (member.demoRoleId) {
    const roleDef = DEMO_ROLES.find((r) => r.id === member.demoRoleId) ?? null;
    squadView.myDemoRole = roleDef;
    const currentDay = session.simCurrentDay ?? 1;
    squadView.myObjectives = (member.objectives ?? []).map((obj) => ({
      ...obj,
      status: computeObjectiveStatus(obj, currentDay),
    }));
  }

  return {
    sessionCode: session.code,
    you: member,
    squad: squadView,
    globalMessages: session.globalMessages ?? [],
    sessionStats: {
      humanCount,
      squadCount,
      capacityHint: `Bunches of ${SQUAD_SIZE} · up to ~${SQUAD_MAX}`,
      demoStarted: isDemoStarted(session),
      sessionPhase: phase,
      lobbyCount: lobbyNames.length,
      simTime: getSimTime(session),
    },
    leaderboardPosition,
    leaderboardTotal,
  };
}

export function sendGlobalChat(sessionCode: string, memberId: string, text: string): ChatMessage[] {
  const session = ensureSession(sessionCode);
  const member = session.members[memberId];
  if (!member) throw new Error("Member not found.");
  const trimmed = text.trim().slice(0, 280);
  if (!trimmed) throw new Error("Message is empty.");
  if (!session.globalMessages) session.globalMessages = [];
  const msg: ChatMessage = {
    id: randomUUID(),
    authorId: member.id,
    authorName: member.name,
    authorShort: member.short,
    authorColor: member.color,
    text: trimmed,
    kind: "chat",
    createdAt: Date.now(),
    authorTitle: member.equippedTitle ?? null,
  };
  session.globalMessages.push(msg);
  if (session.globalMessages.length > 200) session.globalMessages = session.globalMessages.slice(-200);
  member.chatMessageCount = (member.chatMessageCount ?? 0) + 1;
  if (member.squadId) {
    const sq = session.squads[member.squadId];
    if (sq) checkAndAwardTitles(session, sq, member, { justSentChat: true });
  }
  autoCompleteObjectives(member, "chat-sent", { currentDay: session.simCurrentDay });
  touch(session);
  return session.globalMessages;
}

export function logMeal(input: {
  sessionCode: string;
  memberId: string;
  mealName: string;
  protein: number;
  shareToQuest: boolean;
  imageDataUrl?: string;
  carbs?: number;
  fat?: number;
  calories?: number;
  fiber?: number;
}) {
  const session = ensureSession(input.sessionCode);
  const member = session.members[input.memberId];
  if (!member || !member.squadId) throw new Error("Member not found.");
  const squad = session.squads[member.squadId];
  if (!squad) throw new Error("Bunch not found.");
  if (!isDemoStarted(session)) {
    throw new Error("Demo hasn’t started yet — hang tight in the waiting room.");
  }

  // Daily meal limit for classroom demo sessions
  let isFirstManualMeal = false;
  if (member.demoRoleId && session.simCurrentDay) {
    const today = session.simCurrentDay;
    if ((member.lastMealCountDay ?? 0) !== today) {
      member.dailyMealCount = 0;
      member.lastMealCountDay = today;
    }
    if ((member.dailyMealCount ?? 0) >= 2) {
      throw new Error("Daily meal limit reached — you can log 2 meals per simulated day.");
    }
    isFirstManualMeal = (member.dailyMealCount ?? 0) === 0;
    member.dailyMealCount = (member.dailyMealCount ?? 0) + 1;
  }

  const protein = Math.max(1, Math.min(80, Math.round(input.protein)));
  member.personalProtein = Math.min(
    member.proteinTarget + 40,
    member.personalProtein + protein,
  );
  member.weeklyProtein = (member.weeklyProtein ?? 0) + protein;
  const fiberLogged = Math.max(0, Math.min(50, Math.round(input.fiber ?? 0)));
  if (fiberLogged > 0) {
    member.weeklyFiber = (member.weeklyFiber ?? 0) + fiberLogged;
    member.personalFiber = (member.personalFiber ?? 0) + fiberLogged;
  }
  if (fiberLogged >= 40) {
    member.highFiberMeals = (member.highFiberMeals ?? 0) + 1;
  }
  const wasFirstLogToday = !member.mealLogged;
  member.mealLogged = true;

  if (wasFirstLogToday) {
    member.totalMealsLogged = (member.totalMealsLogged ?? 0) + 1;
  }

  // Every logged plate moves table progress (demo-visible feedback)
  bumpTableProgress(squad, session, 1);

  const isFiberGoal = (member.nutritionGoalType ?? "protein") === "fiber";
  let justCompletedGoal = false;
  if (!member.goalDayComplete) {
    const goalHit = isFiberGoal
      ? (member.personalFiber ?? 0) >= (member.fiberTarget ?? NUTRITION_GOALS.fiber.dailyFiberTarget)
      : member.personalProtein >= member.proteinTarget;
    if (goalHit) {
      member.goalDayComplete = true;
      justCompletedGoal = true;
      member.goalDaysDone = Math.min(
        member.goalDaysPlanned,
        member.goalDaysDone + 1,
      );
      if (wasFirstLogToday) {
        member.consecutiveLogDays = (member.consecutiveLogDays ?? 0) + 1;
      }
    }
  }

  const mealTitle = input.mealName.trim() || "My plate";
  const mealImage = (() => {
    const d = input.imageDataUrl;
    if (!d) return SAMPLE_MEALS[0].image;
    if (d.startsWith("https://") || d.startsWith("http://")) return d;
    if (d.startsWith("data:image/") && d.length < 1_200_000) return d;
    return SAMPLE_MEALS[0].image;
  })();

  const carbs = Math.max(0, Math.min(120, Math.round(input.carbs ?? 0)));
  const fat = Math.max(0, Math.min(80, Math.round(input.fat ?? 0)));
  const calories = Math.max(
    0,
    Math.min(1500, Math.round(input.calories ?? protein * 4 + carbs * 4 + fat * 9)),
  );

  if (carbs >= 40) {
    member.highCarbMeals = (member.highCarbMeals ?? 0) + 1;
  }

  // ── Integrity checks ──────────────────────────────────────────────────────
  const macroFlag = checkMacroDiscrepancy(protein, carbs, fat, calories);
  let dupFlag: string | null = null;
  if (!macroFlag && input.imageDataUrl?.startsWith("data:")) {
    const key = imageKey(input.imageDataUrl);
    if (!squad.usedImageKeys) squad.usedImageKeys = [];
    if (squad.usedImageKeys.includes(key)) {
      dupFlag = "Duplicate meal image detected";
    } else {
      squad.usedImageKeys.push(key);
    }
  }
  const isFlagged = !!(macroFlag ?? dupFlag);
  const flagReason = macroFlag ?? dupFlag ?? undefined;

  pushMessage(squad, {
    authorId: member.id,
    authorName: member.name,
    authorShort: member.short,
    authorColor: member.color,
    text: member.goalDayComplete
      ? `Finished today's goal-day with ${mealTitle}.`
      : `Logged ${mealTitle} · P ${protein}g · C ${carbs}g · F ${fat}g`,
    kind: "meal",
    image: mealImage,
    mealTitle,
    protein,
    carbs,
    fat,
    calories,
    verificationState: isFlagged ? "flagged" : "pending",
    flagReason,
    competitiveCredit: !isFlagged,
    reactions: {},
    authorTitle: member.equippedTitle ?? null,
    visibility: input.shareToQuest ? "public" : "private",
  });

  if (isFlagged) {
    if (!squad.flaggedMemberIds) squad.flaggedMemberIds = [];
    if (!squad.flaggedMemberIds.includes(member.id)) {
      squad.flaggedMemberIds.push(member.id);
    }
    updateSquadIntegrityStatus(squad);
    pushMessage(squad, {
      authorId: "system",
      authorName: "bunch",
      authorShort: "B",
      authorColor: "#FF6B6B",
      text: `${member.name}'s meal is under review: ${flagReason}`,
      kind: "system",
    });
  }

  let justShared = false;
  if (input.shareToQuest && !member.sharedQuestToday) {
    member.sharedQuestToday = true;
    justShared = true;
    member.sharedMealCount = (member.sharedMealCount ?? 0) + 1;
    const idea: MealIdea = {
      id: randomUUID(),
      authorId: member.id,
      authorName: member.name,
      title: mealTitle,
      protein,
      tip: "From my camera roll — try it this week.",
      image: mealImage,
      dayLabel: "Today",
      createdAt: Date.now(),
    };
    squad.mealIdeas.push(idea);
    pushMessage(squad, {
      authorId: "system",
      authorName: "bunch",
      authorShort: "B",
      authorColor: "#5B50E8",
      text: `${member.name} shared a meal with the bunch (${squad.mealIdeas.length}/${QUEST_TARGET}).`,
      kind: "system",
    });
    if (squad.mealIdeas.length >= QUEST_TARGET) {
      squad.questsCompletedThisSeason = Math.min(
        4,
        squad.questsCompletedThisSeason + 1,
      );
    }
  }

  applyTeamProgressBoost(squad, session, { justCompletedGoal, justShared });

  if (justCompletedGoal) {
    announceGoalReached(session, squad, member);
  }

  checkAndAwardTitles(session, squad, member, {
    justLoggedMeal: wasFirstLogToday,
    justShared,
    isFlaggedMeal: isFlagged,
  });

  autoCompleteObjectives(member, "meal-logged", {
    protein,
    hasPhoto: !!(input.imageDataUrl?.startsWith("data:") || input.imageDataUrl?.startsWith("http")),
    goalComplete: justCompletedGoal,
    currentDay: session.simCurrentDay,
  });
  if (justShared) {
    autoCompleteObjectives(member, "meal-shared", { currentDay: session.simCurrentDay });
  }

  // Unlock the day's background meal after the first manual log
  if (isFirstManualMeal && session.simCurrentDay) {
    tryInsertBgMeal(session, member, session.simCurrentDay);
  }

  touch(session);
  return getMemberState(session.code, member.id);
}

export function shareIdea(sessionCode: string, memberId: string) {
  const session = ensureSession(sessionCode);
  const member = session.members[memberId];
  if (!member || !member.squadId) throw new Error("Member not found.");
  const squad = session.squads[member.squadId];
  if (!squad) throw new Error("Bunch not found.");
  if (member.sharedQuestToday) {
    return getMemberState(session.code, memberId);
  }

  const sample = SAMPLE_MEALS[squad.mealIdeas.length % SAMPLE_MEALS.length];
  member.sharedQuestToday = true;
  squad.mealIdeas.push({
    id: randomUUID(),
    authorId: member.id,
    authorName: member.name,
    title: sample.name,
    protein: sample.protein,
    tip: sample.tip,
    image: sample.image,
    dayLabel: "Today",
    createdAt: Date.now(),
  });
  pushMessage(squad, {
    authorId: member.id,
    authorName: member.name,
    authorShort: member.short,
    authorColor: member.color,
    text: `Shared ${sample.name} with the bunch (${squad.mealIdeas.length}/${QUEST_TARGET}). Tip: ${sample.tip}`,
    kind: "meal",
  });
  applyTeamProgressBoost(squad, session, { justShared: true });
  autoCompleteObjectives(member, "meal-shared", { currentDay: session.simCurrentDay });
  touch(session);
  return getMemberState(session.code, memberId);
}

export function redeemGiftCard(sessionCode: string, memberId: string) {
  const session = ensureSession(sessionCode);
  const member = session.members[memberId];
  if (!member || !member.squadId) throw new Error("Member not found.");
  const squad = session.squads[member.squadId];
  if (!squad) throw new Error("Bunch not found.");

  const rank = rankFromRp(squad.rankRp ?? DEFAULT_RANK_RP);
  if (rank.reward === 0) {
    throw new Error("Reach Silver rank or higher to redeem a gift card.");
  }
  if (squad.giftRedeemed && squad.giftCode) {
    return getMemberState(session.code, memberId);
  }

  const amount = rank.reward;
  const code = `BUNCH-${rank.label.toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
  squad.giftRedeemed = true;
  squad.giftCode = code;
  pushMessage(squad, {
    authorId: "system",
    authorName: "bunch",
    authorShort: "B",
    authorColor: "#5B50E8",
    text: `${member.name} redeemed the $${amount} Gold gift card · code ${code}`,
    kind: "system",
  });
  touch(session);
  return getMemberState(session.code, memberId);
}

const DEMO_NAMES = [
  "Maya",
  "Leo",
  "Sam",
  "Jordan",
  "Avery",
  "Riley",
  "Casey",
  "Quinn",
  "Harper",
  "Reese",
  "Morgan",
  "Skyler",
  "Drew",
  "Cameron",
  "Parker",
];

/** TEMP test helper — fill the room with demo classmates (remove later). */
export function fillDemoRoom(sessionCode: string, targetPeople = 12) {
  const session = ensureSession(sessionCode);
  const usedNames = new Set(
    Object.values(session.members).map((m) => m.name.toLowerCase()),
  );

  const nextName = () => {
    for (const name of DEMO_NAMES) {
      if (!usedNames.has(name.toLowerCase())) {
        usedNames.add(name.toLowerCase());
        return name;
      }
    }
    const fallback = `Guest ${Object.keys(session.members).length + 1}`;
    usedNames.add(fallback.toLowerCase());
    return fallback;
  };

  const seatCount = () => Object.keys(session.members).length;

  while (seatCount() < targetPeople) {
    let squad = findOpenSquad(session);
    if (!squad) squad = createSquad(session);

    const botName = nextName();
    const bot: Member = {
      id: randomUUID(),
      name: botName,
      short: initials(botName),
      color: AVATAR_COLORS[squad.memberIds.length % AVATAR_COLORS.length],
      squadId: squad.id,
      isBot: true,
      proteinTarget: DEFAULT_PROTEIN_TARGET,
      personalProtein: 40,
      goalDayComplete: false,
      goalDaysDone: 2,
      goalDaysPlanned: GOAL_DAYS_PER_PERSON,
      sharedQuestToday: false,
      mealLogged: false,
      weeksParticipated: 1,
      joinedAt: Date.now(),
      lastSeenAt: Date.now(),
    };
    session.members[bot.id] = bot;
    squad.memberIds.push(bot.id);
    pushMessage(squad, {
      authorId: "system",
      authorName: "bunch",
      authorShort: "B",
      authorColor: "#5B50E8",
      text: `${bot.name} joined ${squad.name} (demo seat).`,
      kind: "system",
    });
    if (squad.memberIds.length >= SQUAD_SIZE) squad.open = false;
  }

  touch(session);
  return getLiveBoard(session.code);
}

export function fillDemoTeammates(sessionCode: string, memberId: string) {
  const session = ensureSession(sessionCode);
  const member = session.members[memberId];
  if (!member || !member.squadId) throw new Error("Member not found.");
  const squad = session.squads[member.squadId];
  if (!squad) throw new Error("Bunch not found.");

  const botNames = DEMO_NAMES.slice(0, 5);
  let i = 0;
  while (squad.memberIds.length < SQUAD_SIZE && i < botNames.length) {
    const botName = botNames[i++];
    if (
      squad.memberIds.some(
        (id) => session.members[id]?.name.toLowerCase() === botName.toLowerCase(),
      )
    ) {
      continue;
    }
    const bot: Member = {
      id: randomUUID(),
      name: botName,
      short: initials(botName),
      color: AVATAR_COLORS[(squad.memberIds.length + i) % AVATAR_COLORS.length],
      squadId: squad.id,
      isBot: true,
      proteinTarget: DEFAULT_PROTEIN_TARGET,
      personalProtein: 120,
      goalDayComplete: true,
      goalDaysDone: 3 + (i % 2),
      goalDaysPlanned: GOAL_DAYS_PER_PERSON,
      sharedQuestToday: true,
      mealLogged: true,
      weeksParticipated: 2,
      joinedAt: Date.now(),
      lastSeenAt: Date.now(),
    };
    session.members[bot.id] = bot;
    squad.memberIds.push(bot.id);
    pushMessage(squad, {
      authorId: "system",
      authorName: "bunch",
      authorShort: "B",
      authorColor: "#5B50E8",
      text: `${bot.name} hopped into the chat.`,
      kind: "system",
    });

    const sample = SAMPLE_MEALS[i % SAMPLE_MEALS.length];
    if (squad.mealIdeas.length < 8) {
      squad.mealIdeas.push({
        id: randomUUID(),
        authorId: bot.id,
        authorName: bot.name,
        title: sample.name,
        protein: sample.protein,
        tip: sample.tip,
        image: sample.image,
        dayLabel: ["Mon", "Tue", "Wed", "Thu"][i % 4],
        createdAt: Date.now() - i * 1000,
      });
    }
  }

  if (squad.memberIds.length >= SQUAD_SIZE) squad.open = false;
  // Seed quest closer to the brief's 8/12 when filling demo friends
  while (squad.mealIdeas.length < 8) {
    const sample = SAMPLE_MEALS[squad.mealIdeas.length % SAMPLE_MEALS.length];
    squad.mealIdeas.push({
      id: randomUUID(),
      authorId: member.id,
      authorName: "Bunch",
      title: sample.name,
      protein: sample.protein,
      tip: sample.tip,
      image: sample.image,
      dayLabel: "Earlier",
      createdAt: Date.now() - 5000,
    });
  }

  const bots = squad.memberIds
    .map((id) => session.members[id])
    .filter((m): m is Member => Boolean(m && m.isBot));
  if (bots[0]) {
    pushMessage(squad, {
      authorId: bots[0].id,
      authorName: bots[0].name,
      authorShort: bots[0].short,
      authorColor: bots[0].color,
      text: "Who's meal-prepping tonight? Share a plate with the bunch.",
      kind: "chat",
    });
  }
  if (bots[1]) {
    pushMessage(squad, {
      authorId: bots[1].id,
      authorName: bots[1].name,
      authorShort: bots[1].short,
      authorColor: bots[1].color,
      text: "I hit my protein with leftover chili — easy win.",
      kind: "chat",
    });
  }
  if (bots[2]) {
    pushMessage(squad, {
      authorId: bots[2].id,
      authorName: bots[2].name,
      authorShort: bots[2].short,
      authorColor: bots[2].color,
      text: "We're close on shared meals. One more plate each?",
      kind: "chat",
    });
  }

  touch(session);
  return getMemberState(session.code, memberId);
}

export function postChat(input: {
  sessionCode: string;
  memberId: string;
  text: string;
}) {
  const session = ensureSession(input.sessionCode);
  const member = session.members[input.memberId];
  if (!member || !member.squadId) throw new Error("Member not found.");
  const squad = session.squads[member.squadId];
  if (!squad) throw new Error("Bunch not found.");

  const text = input.text.trim().slice(0, 280);
  if (text.length < 1) throw new Error("Message can’t be empty.");

  member.chatMessageCount = (member.chatMessageCount ?? 0) + 1;

  pushMessage(squad, {
    authorId: member.id,
    authorName: member.name,
    authorShort: member.short,
    authorColor: member.color,
    text,
    kind: "chat",
    reactions: {},
    authorTitle: member.equippedTitle ?? null,
  });
  member.lastSeenAt = Date.now();

  checkAndAwardTitles(session, squad, member, { justSentChat: true });
  autoCompleteObjectives(member, "chat-sent", { currentDay: session.simCurrentDay });

  touch(session);
  return getMemberState(session.code, member.id);
}

export function advanceWeek(sessionCode: string, memberId: string) {
  const session = ensureSession(sessionCode);
  const member = session.members[memberId];
  if (!member || !member.squadId) throw new Error("Member not found.");
  const squad = session.squads[member.squadId];
  if (!squad) throw new Error("Bunch not found.");

  const compScore = bunchScoreFor(squad, session) / 100;
  if (compScore >= 0.75) {
    squad.seasonWeeksHit = Math.min(4, squad.seasonWeeksHit + 1);
  }
  if (squad.mealIdeas.length >= QUEST_TARGET) {
    squad.questsCompletedThisSeason = Math.min(
      4,
      squad.questsCompletedThisSeason + 1,
    );
  }

  // ── Rank Point (RP) calculation — placement-based ──
  const allSquadScores = Object.values(session.squads).map((s) => ({
    id: s.id,
    score: bunchScoreFor(s, session),
  }));
  allSquadScores.sort((a, b) => b.score - a.score);
  const squadCount = allSquadScores.length;
  const placement = allSquadScores.findIndex((s) => s.id === squad.id) + 1;
  const rpDelta = computeRpDelta(placement, squadCount);
  squad.rankRp = Math.max(0, (squad.rankRp ?? DEFAULT_RANK_RP) + rpDelta);
  if (member.mealLogged || member.goalDayComplete) {
    member.weeksParticipated = Math.min(4, member.weeksParticipated + 1);
  }

  // Reset daily-ish fields for next week simulation
  for (const id of squad.memberIds) {
    const m = session.members[id];
    if (!m) continue;
    if (!m.mealLogged && !m.isBot) {
      m.hadInactiveDay = true;
      m.consecutiveLogDays = 0;
    }
    m.personalProtein = m.isBot ? m.proteinTarget : 40;
    m.personalFiber = 0;
    m.goalDayComplete = m.isBot;
    m.mealLogged = m.isBot;
    m.sharedQuestToday = false;
    m.goalDaysDone = 0;
  }
  squad.mealIdeas = [];
  squad.teamGoalBoostClaimed = false;
  squad.weeklyProgress = 0;
  squad.weekNumber = Math.min(4, squad.weekNumber + 1);
  touch(session);
  return getMemberState(session.code, memberId);
}

export function getLiveBoard(sessionCode: string): {
  sessionCode: string;
  humanCount: number;
  realHumanCount: number;
  demoSeatCount: number;
  squadCount: number;
  demoStarted: boolean;
  seatsFilled: number;
  seatsTarget: number;
  squads: LiveSquadCard[];
} {
  const session = ensureSession(sessionCode);
  const demoStarted = isDemoStarted(session);

  // Sort raw squads before mapping so position indices are correct.
  const sortedRaw = Object.values(session.squads).sort((a, b) =>
    demoStarted
      ? bunchScoreFor(b, session) - bunchScoreFor(a, session)
      : b.memberIds.length - a.memberIds.length,
  );

  const squads = sortedRaw.map((squad, idx) => {
      const members = squad.memberIds
        .map((id) => session.members[id])
        .filter(Boolean);
      const humans = members.filter((m) => !m.isBot);
      const bots = members.filter((m) => m.isBot);
      const squadRp = squad.rankRp ?? DEFAULT_RANK_RP;
      const rank = rankFromRp(squadRp);
      const target = Math.max(
        weeklyTargetFor(squad, session),
        members.length * GOAL_DAYS_PER_PERSON,
      );
      return {
        id: squad.id,
        name: squad.name,
        position: demoStarted ? idx + 1 : 0,
        memberCount: members.length,
        memberNames: [
          ...humans.map((m) => m.name),
          ...bots.map((m) => `${m.name} (demo)`),
        ],
        weeklyGoalDays: tableProgressFor(squad, session),
        weeklyGoalTarget: target || SQUAD_SIZE * GOAL_DAYS_PER_PERSON,
        questCount: squad.mealIdeas.length,
        questTarget: QUEST_TARGET,
        rankLabel: rank.label,
        rankPoints: squad.rankPoints,
        rankRp: squadRp,
        reward: rank.reward,
        competitiveScore: bunchScoreFor(squad, session),
        isFirstPlace: session.firstPlaceSquadIds?.includes(squad.id) ?? false,
        integrityStatus: squad.integrityStatus ?? "ok",
      } satisfies LiveSquadCard;
    });

  const humans = Object.values(session.members).filter((m) => !m.isBot);
  const bots = Object.values(session.members).filter((m) => m.isBot);
  const seated = humans.length + bots.length;
  const seatsTarget = Math.max(squads.length * SQUAD_SIZE, SQUAD_SIZE);

  return {
    sessionCode: session.code,
    humanCount: seated,
    realHumanCount: humans.length,
    demoSeatCount: bots.length,
    squadCount: squads.length,
    demoStarted,
    seatsFilled: seated,
    seatsTarget,
    squads,
  };
}

export function startDemo(sessionCode: string) {
  const session = ensureSession(sessionCode);
  session.demoStarted = true;
  session.competitionEndsAt = Date.now() + COMPETITION_DURATION_MS;
  session.competitionId = randomUUID();
  session.competitionFinalized = false;
  session.firstPlaceSquadIds = [];
  for (const squad of Object.values(session.squads)) {
    pushMessage(squad, {
      authorId: "system",
      authorName: "bunch",
      authorShort: "B",
      authorColor: "#5B50E8",
      text: "Demo started — log a meal, share with your bunch, climb to Gold!",
      kind: "system",
    });
  }
  touch(session);
  return getLiveBoard(session.code);
}

export function finalizeCompetition(sessionCode: string) {
  const session = ensureSession(sessionCode);
  if (session.competitionFinalized) {
    return getLiveBoard(sessionCode);
  }

  const allSquads = Object.values(session.squads).sort(
    (a, b) => bunchScoreFor(b, session) - bunchScoreFor(a, session),
  );
  const eligibleSquads = allSquads.filter((s) => s.integrityStatus !== "disqualified");
  const disqualifiedSquads = allSquads.filter((s) => s.integrityStatus === "disqualified");
  const total = eligibleSquads.length;
  const competitionId = session.competitionId ?? randomUUID();
  const firstPlaceSquadIds: string[] = [];

  eligibleSquads.forEach((squad, idx) => {
    const placement = idx + 1;
    const rpBefore = squad.rankRp ?? DEFAULT_RANK_RP;
    const rpDelta = computeRpDelta(placement, total);
    const rpAfter = Math.max(0, rpBefore + rpDelta);
    squad.rankRp = rpAfter;
    const isFirstPlace = placement === 1;
    if (isFirstPlace) firstPlaceSquadIds.push(squad.id);

    const result: CompetitionResult = {
      competitionId,
      finalizedAt: Date.now(),
      placement,
      totalSquads: allSquads.length,
      rpDelta,
      rankRpBefore: rpBefore,
      rankRpAfter: rpAfter,
      isFirstPlace,
      prizePerMember: isFirstPlace ? COMPETITION_PRIZE_PER_MEMBER : 0,
    };
    if (!squad.resultHistory) squad.resultHistory = [];
    squad.resultHistory.push(result);
    squad.lastResult = result;

    pushMessage(squad, {
      authorId: "system",
      authorName: "bunch",
      authorShort: "B",
      authorColor: "#5B50E8",
      text: isFirstPlace
        ? `Competition over — you finished 1st of ${total}! +${rpDelta} RP and $${COMPETITION_PRIZE_PER_MEMBER}/member prize.`
        : `Competition over — ${placement} of ${total}. ${rpDelta >= 0 ? "+" : ""}${rpDelta} RP.`,
      kind: "system",
    });

    announceMvp(session, squad);
  });

  // Award Group Project Survivor to last-place eligible squad members
  if (eligibleSquads.length > 1) {
    const lastSquad = eligibleSquads[eligibleSquads.length - 1];
    if (lastSquad) {
      const lastSquadHumans = lastSquad.memberIds
        .map((id) => session.members[id])
        .filter((m): m is Member => Boolean(m && !m.isBot));
      for (const m of lastSquadHumans) {
        const unlocked = m.unlockedTitles ?? [];
        if (!unlocked.includes("group-project-survivor")) {
          unlocked.push("group-project-survivor");
          m.unlockedTitles = unlocked;
          awardXp(m, TITLES["group-project-survivor"].xpReward);
        }
      }
    }
  }

  disqualifiedSquads.forEach((squad) => {
    const rpBefore = squad.rankRp ?? DEFAULT_RANK_RP;
    const result: CompetitionResult = {
      competitionId,
      finalizedAt: Date.now(),
      placement: allSquads.length,
      totalSquads: allSquads.length,
      rpDelta: 0,
      rankRpBefore: rpBefore,
      rankRpAfter: rpBefore,
      isFirstPlace: false,
      prizePerMember: 0,
    };
    if (!squad.resultHistory) squad.resultHistory = [];
    squad.resultHistory.push(result);
    squad.lastResult = result;
    pushMessage(squad, {
      authorId: "system",
      authorName: "bunch",
      authorShort: "B",
      authorColor: "#FF6B6B",
      text: "Competition over — this bunch was disqualified and received no RP.",
      kind: "system",
    });
  });

  session.competitionFinalized = true;
  session.firstPlaceSquadIds = firstPlaceSquadIds;
  touch(session);
  return getLiveBoard(sessionCode);
}

export function startNewCompetitionPeriod(sessionCode: string) {
  const session = ensureSession(sessionCode);
  session.competitionId = randomUUID();
  session.competitionFinalized = false;
  session.firstPlaceSquadIds = [];
  session.competitionEndsAt = Date.now() + COMPETITION_DURATION_MS;

  for (const squad of Object.values(session.squads)) {
    squad.lastResult = undefined;
    for (const id of squad.memberIds) {
      const m = session.members[id];
      if (!m) continue;
      m.personalProtein = m.isBot ? m.proteinTarget : 40;
      m.personalFiber = 0;
      m.goalDayComplete = m.isBot;
      m.mealLogged = m.isBot;
      m.sharedQuestToday = false;
      m.goalDaysDone = 0;
    }
    squad.mealIdeas = [];
    squad.teamGoalBoostClaimed = false;
    squad.weeklyProgress = 0;
  }
  touch(session);
  return getLiveBoard(sessionCode);
}

export function resetSession(sessionCode: string) {
  const store = loadStore();
  const key = normalizeCode(sessionCode);
  store.sessions[key] = {
    code: key,
    createdAt: Date.now(),
    members: {},
    squads: {},
    demoStarted: false,
  };
  saveStore(store);
  return { ok: true, sessionCode: key };
}

export function applyVerificationAction(input: {
  sessionCode: string;
  squadId: string;
  messageId: string;
  action: VerificationAction;
}): { ok: boolean } {
  const session = ensureSession(input.sessionCode);
  const squad = session.squads[input.squadId];
  if (!squad) throw new Error("Squad not found.");

  if (input.action === "disqualify-squad") {
    squad.integrityStatus = "disqualified";
    if (!(squad.flaggedMemberIds ?? []).length) {
      squad.flaggedMemberIds = [...squad.memberIds];
    }
    pushMessage(squad, {
      authorId: "system",
      authorName: "bunch",
      authorShort: "B",
      authorColor: "#FF6B6B",
      text: "This bunch has been disqualified from competition due to integrity violations.",
      kind: "system",
    });
    touch(session);
    return { ok: true };
  }

  const messages = ensureMessages(squad);
  const msg = messages.find((m) => m.id === input.messageId);
  if (!msg) throw new Error("Message not found.");

  if (input.action === "approve") {
    msg.verificationState = "approved";
    msg.competitiveCredit = true;
    delete msg.flagReason;
    const hasOtherFlags = messages.some(
      (m) => m.id !== msg.id && m.authorId === msg.authorId && m.verificationState === "flagged",
    );
    if (!hasOtherFlags && squad.flaggedMemberIds) {
      squad.flaggedMemberIds = squad.flaggedMemberIds.filter((id) => id !== msg.authorId);
    }
    updateSquadIntegrityStatus(squad);
  } else if (input.action === "flag") {
    msg.verificationState = "flagged";
    msg.competitiveCredit = false;
    if (!squad.flaggedMemberIds) squad.flaggedMemberIds = [];
    if (!squad.flaggedMemberIds.includes(msg.authorId)) {
      squad.flaggedMemberIds.push(msg.authorId);
    }
    updateSquadIntegrityStatus(squad);
  }

  touch(session);
  return { ok: true };
}

export function equipTitle(input: {
  sessionCode: string;
  memberId: string;
  titleId: TitleId | null;
}) {
  const session = ensureSession(input.sessionCode);
  const member = session.members[input.memberId];
  if (!member || !member.squadId) throw new Error("Member not found.");

  if (input.titleId !== null) {
    const unlocked = member.unlockedTitles ?? [];
    if (!unlocked.includes(input.titleId)) throw new Error("Title not unlocked.");
  }
  member.equippedTitle = input.titleId;
  touch(session);
  return getMemberState(session.code, member.id);
}

export function setAnnouncementsEnabled(input: {
  sessionCode: string;
  memberId: string;
  enabled: boolean;
}) {
  const session = ensureSession(input.sessionCode);
  const member = session.members[input.memberId];
  if (!member) throw new Error("Member not found.");
  member.announcementsEnabled = input.enabled;
  touch(session);
  return getMemberState(session.code, member.id);
}

export function setMemberAvatar(sessionCode: string, memberId: string, imageData: string | null) {
  const session = ensureSession(sessionCode);
  const member = session.members[memberId];
  if (!member) throw new Error("Member not found.");
  member.avatarUrl = imageData;
  touch(session);
  return getMemberState(session.code, memberId);
}

export function reactToPost(input: {
  sessionCode: string;
  memberId: string;
  postId: string;
  emoji: string;
}) {
  const session = ensureSession(input.sessionCode);
  const member = session.members[input.memberId];
  if (!member || !member.squadId) throw new Error("Member not found.");
  const squad = session.squads[member.squadId];
  if (!squad) throw new Error("Bunch not found.");

  const ALLOWED_EMOJIS = ["🔥", "👏", "😮", "❤️"];
  if (!ALLOWED_EMOJIS.includes(input.emoji)) throw new Error("Invalid emoji.");

  const messages = ensureMessages(squad);
  const msg = messages.find((m) => m.id === input.postId);
  if (!msg) throw new Error("Post not found.");

  if (!msg.reactions) msg.reactions = {};
  const reactors = msg.reactions[input.emoji] ?? [];
  const alreadyReacted = reactors.includes(input.memberId);

  if (alreadyReacted) {
    msg.reactions[input.emoji] = reactors.filter((id) => id !== input.memberId);
  } else {
    msg.reactions[input.emoji] = [...reactors, input.memberId];
    member.reactionsGiven = (member.reactionsGiven ?? 0) + 1;

    // Track unique post/author reactions for Glazer title
    if (!member.uniqueReactedPostIds) member.uniqueReactedPostIds = [];
    if (!member.uniqueReactedPostIds.includes(input.postId)) {
      member.uniqueReactedPostIds.push(input.postId);
      const authorId = msg.authorId;
      if (authorId && authorId !== input.memberId) {
        if (!member.reactionsPerAuthor) member.reactionsPerAuthor = {};
        member.reactionsPerAuthor[authorId] = (member.reactionsPerAuthor[authorId] ?? 0) + 1;
      }
    }

    checkAndAwardTitles(session, squad, member, { justReacted: true });
    autoCompleteObjectives(member, "post-reacted", { currentDay: session.simCurrentDay });
  }

  touch(session);
  return getMemberState(session.code, member.id);
}

// ─── Scenario Seeding ──────────────────────────────────────────────────────

type ScenarioResult = {
  ok: boolean;
  sessionCode: string;
  scenario: string;
  instructions: string;
};

function addDemoBot(
  session: Session,
  squad: Squad,
  name: string,
  opts: {
    protein: number;
    goalDone: boolean;
    shared: boolean;
    goalDaysDone: number;
    colorIdx: number;
  },
): Member {
  const bot: Member = {
    id: randomUUID(),
    name,
    short: initials(name),
    color: AVATAR_COLORS[opts.colorIdx % AVATAR_COLORS.length],
    squadId: squad.id,
    isBot: true,
    proteinTarget: DEFAULT_PROTEIN_TARGET,
    personalProtein: opts.protein,
    goalDayComplete: opts.goalDone,
    goalDaysDone: opts.goalDaysDone,
    goalDaysPlanned: GOAL_DAYS_PER_PERSON,
    sharedQuestToday: opts.shared,
    mealLogged: opts.protein > 50,
    weeksParticipated: 2,
    joinedAt: Date.now(),
    lastSeenAt: Date.now(),
  };
  session.members[bot.id] = bot;
  squad.memberIds.push(bot.id);
  return bot;
}

/** Scenario A — Active bunch at Silver rank, meals in feed, 4 bots + open seat for participant. */
function seedScenarioA(session: Session): ScenarioResult {
  const squad = createSquad(session);
  squad.rankPoints = 10; // Silver
  squad.weeklyProgress = 7;
  squad.open = true; // participant joins here

  const bots = [
    { name: "Maya", protein: 128, goalDone: true,  shared: true,  goalDaysDone: 3 },
    { name: "Leo",  protein: 95,  goalDone: false, shared: true,  goalDaysDone: 2 },
    { name: "Sam",  protein: 80,  goalDone: false, shared: false, goalDaysDone: 2 },
  ];
  bots.forEach((b, i) => addDemoBot(session, squad, b.name, { ...b, colorIdx: i + 1 }));

  // Seed meal posts in chat
  SAMPLE_MEALS.slice(0, 3).forEach((meal, i) => {
    const bot = session.members[squad.memberIds[i]];
    if (!bot) return;
    pushMessage(squad, {
      authorId: bot.id,
      authorName: bot.name,
      authorShort: bot.short,
      authorColor: bot.color,
      text: `Logged ${meal.name} · +${meal.protein}g protein`,
      kind: "meal",
      image: meal.image,
      mealTitle: meal.name,
      protein: meal.protein,
      createdAt: Date.now() - (3 - i) * 900_000,
    });
    if (i < 2) {
      squad.mealIdeas.push({
        id: randomUUID(),
        authorId: bot.id,
        authorName: bot.name,
        title: meal.name,
        protein: meal.protein,
        tip: meal.tip,
        image: meal.image,
        dayLabel: ["Mon", "Tue", "Wed"][i],
        createdAt: Date.now() - (3 - i) * 900_000,
      });
    }
  });

  // Bot chat
  const maya = session.members[squad.memberIds[0]];
  if (maya) {
    pushMessage(squad, {
      authorId: maya.id,
      authorName: maya.name,
      authorShort: maya.short,
      authorColor: maya.color,
      text: "Food's better with friends 🍜 Who's logging tonight?",
      kind: "chat",
      createdAt: Date.now() - 180_000,
    });
  }

  touch(session);
  return {
    ok: true,
    sessionCode: session.code,
    scenario: "A",
    instructions: `Tell participants to join with code "${session.code}". Demo shows an active Silver-rank bunch with 3 teammates and meals in the feed. One open seat for the participant.`,
  };
}

/** Scenario D — Close competition: bunch at 14 XP, opponent at 16, one meal = rank-up. */
function seedScenarioD(session: Session): ScenarioResult {
  // Squad 1: participant joins here (14 XP — need 2 more for Gold)
  const ourSquad = createSquad(session);
  ourSquad.name = "Plate Patrol";
  ourSquad.rankPoints = 14;
  ourSquad.weeklyProgress = 9;
  ourSquad.open = true;

  const ourBots = [
    { name: "Maya", protein: 125, goalDone: true,  shared: true,  goalDaysDone: 4 },
    { name: "Leo",  protein: 110, goalDone: false, shared: true,  goalDaysDone: 3 },
  ];
  ourBots.forEach((b, i) => addDemoBot(session, ourSquad, b.name, { ...b, colorIdx: i + 1 }));

  // Seed their recent meal post
  const maya = session.members[ourSquad.memberIds[0]];
  if (maya) {
    const meal = SAMPLE_MEALS[0];
    pushMessage(ourSquad, {
      authorId: maya.id,
      authorName: maya.name,
      authorShort: maya.short,
      authorColor: maya.color,
      text: `Logged ${meal.name} — we're 2 XP from Gold!`,
      kind: "meal",
      image: meal.image,
      mealTitle: meal.name,
      protein: meal.protein,
      createdAt: Date.now() - 600_000,
    });
  }

  // Squad 2: opponent at Gold (16 XP)
  const oppSquad = createSquad(session);
  oppSquad.name = "Goal Bunch";
  oppSquad.rankPoints = 16;
  oppSquad.weeklyProgress = 11;
  oppSquad.open = false;

  ["Jordan", "Avery", "Riley", "Casey"].forEach((name, i) => {
    addDemoBot(session, oppSquad, name, {
      protein: 120 + i * 5,
      goalDone: true,
      shared: true,
      goalDaysDone: 4,
      colorIdx: i + 2,
    });
  });

  session.demoStarted = true;
  touch(session);
  return {
    ok: true,
    sessionCode: session.code,
    scenario: "D",
    instructions: `Tell participants to join code "${session.code}". Your bunch (Plate Patrol, 14 XP) is trailing Goal Bunch (16 XP). Log a meal and share it — completing your goal earns +2 XP and hitting 16 triggers a Gold rank-up!`,
  };
}

/** Scenario E — Rank promotion ready: bunch at 15 XP, one share away from Gold. */
function seedScenarioE(session: Session): ScenarioResult {
  const squad = createSquad(session);
  squad.name = "Rank Raisers";
  squad.rankPoints = 15;
  squad.weeklyProgress = 10;
  squad.open = true;

  const eBots = [
    { name: "Harper", protein: 130, goalDone: true, shared: true,  goalDaysDone: 4 },
    { name: "Reese",  protein: 120, goalDone: true, shared: false, goalDaysDone: 3 },
  ];
  eBots.forEach((b, i) => addDemoBot(session, squad, b.name, { ...b, colorIdx: i + 1 }));

  SAMPLE_MEALS.slice(0, 2).forEach((meal, i) => {
    const bot = session.members[squad.memberIds[i]];
    if (!bot) return;
    pushMessage(squad, {
      authorId: bot.id, authorName: bot.name, authorShort: bot.short, authorColor: bot.color,
      text: `${meal.name} logged — almost Gold!`,
      kind: "meal", image: meal.image, mealTitle: meal.name, protein: meal.protein,
      createdAt: Date.now() - (i + 1) * 600_000,
    });
  });

  session.demoStarted = true;
  touch(session);
  return {
    ok: true,
    sessionCode: session.code,
    scenario: "E",
    instructions: `Participants join code "${session.code}". Bunch is at 15 XP (Silver). Log a meal and share it — the +2 XP from completing your goal will push the squad to 17 XP (Gold) and trigger the rank-up overlay.`,
  };
}

/** Scenario F — Inactive teammates: 2 of 4 bots have stopped logging. */
function seedScenarioF(session: Session): ScenarioResult {
  const squad = createSquad(session);
  squad.name = "Fuel Friends";
  squad.rankPoints = 10;
  squad.weeklyProgress = 4;
  squad.open = true;

  const fBots = [
    { name: "Morgan", protein: 115, goalDone: true,  shared: true,  goalDaysDone: 3 },
    { name: "Skyler", protein: 40,  goalDone: false, shared: false, goalDaysDone: 0 },
    { name: "Drew",   protein: 20,  goalDone: false, shared: false, goalDaysDone: 0 },
  ];
  fBots.forEach((b, i) => addDemoBot(session, squad, b.name, { ...b, colorIdx: i + 1 }));

  const morgan = session.members[squad.memberIds[0]];
  if (morgan) {
    pushMessage(squad, {
      authorId: morgan.id, authorName: morgan.name, authorShort: morgan.short, authorColor: morgan.color,
      text: "Still logging over here — anyone else around this week?",
      kind: "chat",
      createdAt: Date.now() - 300_000,
    });
  }

  session.demoStarted = true;
  touch(session);
  return {
    ok: true,
    sessionCode: session.code,
    scenario: "F",
    instructions: `Participants join code "${session.code}". 2 of 3 bot teammates have stopped logging. Shows the inactive-teammate experience — weekly target is based only on active humans, keeping your progress fair.`,
  };
}

function seedScenarioX(session: Session): ScenarioResult {
  // Team Alpha: [100, 100, 90, 60, 50] → 80 pts
  const alpha = createSquad(session);
  alpha.name = "Team Alpha";
  alpha.open = false;
  const alphaProteins = [120, 120, 108, 72, 60];
  const alphaNames = ["Maya", "Leo", "Sam", "Jordan", "Avery"];
  alphaProteins.forEach((protein, i) => {
    addDemoBot(session, alpha, alphaNames[i], {
      protein, goalDone: protein >= 120, shared: i < 3,
      goalDaysDone: i < 3 ? 3 : 1, colorIdx: i + 1,
    });
  });

  // Team Beta: all 100% (one at 150g to verify cap) → 100 pts
  const beta = createSquad(session);
  beta.name = "Team Beta";
  beta.open = false;
  const betaProteins = [150, 120, 120, 120, 120];
  const betaNames = ["Riley", "Casey", "Quinn", "Harper", "Reese"];
  betaProteins.forEach((protein, i) => {
    addDemoBot(session, beta, betaNames[i], {
      protein, goalDone: true, shared: true, goalDaysDone: 4, colorIdx: i + 2,
    });
  });

  // Team Gamma: [100, 60, 0, 0, 0] → 32 pts
  const gamma = createSquad(session);
  gamma.name = "Team Gamma";
  gamma.open = false;
  const gammaProteins = [120, 72, 0, 0, 0];
  const gammaNames = ["Morgan", "Skyler", "Drew", "Cameron", "Parker"];
  gammaProteins.forEach((protein, i) => {
    addDemoBot(session, gamma, gammaNames[i], {
      protein, goalDone: protein >= 120, shared: protein > 0,
      goalDaysDone: protein > 60 ? 2 : 0, colorIdx: i + 1,
    });
  });

  session.demoStarted = true;
  session.competitionEndsAt = Date.now() + COMPETITION_DURATION_MS;
  touch(session);
  return {
    ok: true,
    sessionCode: session.code,
    scenario: "X",
    instructions: `Test fixture on code "${session.code}". Expected: Team Beta 100 pts (1st), Team Alpha 80 pts (2nd), Team Gamma 32 pts (3rd). Team Beta member with 150g protein caps at 100%.`,
  };
}

/** PA — 3 squads mid-competition: leader at 85 pts, mid at 65 pts, trailer at 30 pts. */
function seedScenarioPA(session: Session): ScenarioResult {
  const squads = [
    { name: "Plate Patrol",  proteins: [120, 108, 90, 72],  rankRp: 650 },
    { name: "Goal Bunch",    proteins: [120, 72, 60, 48],   rankRp: 450 },
    { name: "Fuel Friends",  proteins: [36, 24, 0, 0],      rankRp: 300 },
  ];
  const memberNames = [
    ["Maya", "Leo", "Sam", "Jordan"],
    ["Avery", "Riley", "Casey", "Quinn"],
    ["Morgan", "Skyler", "Drew", "Cameron"],
  ];

  for (let si = 0; si < squads.length; si++) {
    const def = squads[si];
    const squad = createSquad(session);
    squad.name = def.name;
    squad.rankRp = def.rankRp;
    squad.open = si === 0;
    const names = memberNames[si];
    def.proteins.forEach((protein, i) => {
      addDemoBot(session, squad, names[i], {
        protein, goalDone: protein >= 120, shared: protein > 60,
        goalDaysDone: protein > 60 ? 3 : 0, colorIdx: i + si,
      });
    });
  }

  session.demoStarted = true;
  session.competitionId = randomUUID();
  session.competitionFinalized = false;
  session.competitionEndsAt = Date.now() + 15 * 60 * 1000; // 15 min left
  touch(session);
  return {
    ok: true,
    sessionCode: session.code,
    scenario: "PA",
    instructions: `Participants join code "${session.code}". Plate Patrol leads at ~85 pts. Use the Finalize button on this panel to end the competition and distribute RP.`,
  };
}

/** PB — Competition finalized; your squad (Plate Patrol) placed 2nd of 3. */
function seedScenarioPB(session: Session): ScenarioResult {
  const squads = [
    { name: "Goal Bunch",   proteins: [120, 120, 108, 96], rankRp: 500, open: false },
    { name: "Plate Patrol", proteins: [120, 108, 90, 72],  rankRp: 650, open: true },
    { name: "Fuel Friends", proteins: [36, 24, 0, 0],      rankRp: 350, open: false },
  ];
  const memberNames = [
    ["Avery", "Riley", "Casey", "Quinn"],
    ["Maya", "Leo", "Sam", "Jordan"],
    ["Morgan", "Skyler", "Drew", "Cameron"],
  ];

  for (let si = 0; si < squads.length; si++) {
    const def = squads[si];
    const squad = createSquad(session);
    squad.name = def.name;
    squad.rankRp = def.rankRp;
    squad.open = def.open;
    const names = memberNames[si];
    def.proteins.forEach((protein, i) => {
      addDemoBot(session, squad, names[i], {
        protein, goalDone: protein >= 120, shared: protein > 60,
        goalDaysDone: protein > 60 ? 3 : 0, colorIdx: i + si,
      });
    });
  }

  session.demoStarted = true;
  session.competitionId = randomUUID();
  session.competitionFinalized = false;
  session.competitionEndsAt = Date.now() + 60_000;
  touch(session);
  finalizeCompetition(session.code);
  return {
    ok: true,
    sessionCode: session.code,
    scenario: "PB",
    instructions: `Participants join code "${session.code}". Competition results are in — Plate Patrol placed 2nd. The results overlay fires when participants open the app.`,
  };
}

/** PC — Competition finalized; your squad (Plate Patrol) placed 1st and wins the prize. */
function seedScenarioPC(session: Session): ScenarioResult {
  const squads = [
    { name: "Plate Patrol", proteins: [120, 120, 120, 108], rankRp: 650, open: true },
    { name: "Goal Bunch",   proteins: [120, 96, 72, 48],    rankRp: 500, open: false },
    { name: "Fuel Friends", proteins: [60, 24, 0, 0],       rankRp: 300, open: false },
  ];
  const memberNames = [
    ["Maya", "Leo", "Sam", "Jordan"],
    ["Avery", "Riley", "Casey", "Quinn"],
    ["Morgan", "Skyler", "Drew", "Cameron"],
  ];

  for (let si = 0; si < squads.length; si++) {
    const def = squads[si];
    const squad = createSquad(session);
    squad.name = def.name;
    squad.rankRp = def.rankRp;
    squad.open = def.open;
    const names = memberNames[si];
    def.proteins.forEach((protein, i) => {
      addDemoBot(session, squad, names[i], {
        protein, goalDone: protein >= 120, shared: protein > 80,
        goalDaysDone: protein >= 120 ? 4 : protein > 60 ? 2 : 0, colorIdx: i + si,
      });
    });
  }

  session.demoStarted = true;
  session.competitionId = randomUUID();
  session.competitionFinalized = false;
  session.competitionEndsAt = Date.now() + 60_000;
  touch(session);
  finalizeCompetition(session.code);
  return {
    ok: true,
    sessionCode: session.code,
    scenario: "PC",
    instructions: `Participants join code "${session.code}". Plate Patrol won 1st place! +100 RP and $${COMPETITION_PRIZE_PER_MEMBER}/member prize. Results overlay and Loot screen prize voucher are both live.`,
  };
}

/** PD — Inactive opt-out: one teammate has opted out of the competition. */
function seedScenarioPD(session: Session): ScenarioResult {
  const squad = createSquad(session);
  squad.name = "Rank Raisers";
  squad.rankRp = 550;
  squad.open = true;

  const pdBots: Array<{ name: string; protein: number; goalDone: boolean; shared: boolean; goalDaysDone: number; optOut?: boolean }> = [
    { name: "Harper", protein: 128, goalDone: true,  shared: true,  goalDaysDone: 4 },
    { name: "Reese",  protein: 108, goalDone: false, shared: true,  goalDaysDone: 3 },
    { name: "Drew",   protein: 0,   goalDone: false, shared: false, goalDaysDone: 0, optOut: true },
  ];

  pdBots.forEach((b, i) => {
    const bot = addDemoBot(session, squad, b.name, {
      protein: b.protein, goalDone: b.goalDone, shared: b.shared,
      goalDaysDone: b.goalDaysDone, colorIdx: i + 1,
    });
    if (b.optOut) bot.competitiveOptOut = true;
  });

  pushMessage(squad, {
    authorId: "system",
    authorName: "bunch",
    authorShort: "B",
    authorColor: "#5B50E8",
    text: "Drew opted out of this week's competition. The bunch keeps competing with the remaining members.",
    kind: "system",
  });

  session.demoStarted = true;
  session.competitionId = randomUUID();
  session.competitionFinalized = false;
  session.competitionEndsAt = Date.now() + 2 * 24 * 60 * 60 * 1000;
  touch(session);
  return {
    ok: true,
    sessionCode: session.code,
    scenario: "PD",
    instructions: `Participants join code "${session.code}". Drew has opted out of competing this week (shown in the leaderboard with an opt-out badge). The bunch still competes with the remaining 3 active members.`,
  };
}

/** PE — Integrity flag demo: one squad has a flagged high-protein meal, appears under-review. */
function seedScenarioPE(session: Session): ScenarioResult {
  const squads = [
    { name: "Plate Patrol", proteins: [120, 108, 90, 72],  rankRp: 650, open: true },
    { name: "Iron Crew",    proteins: [120, 108, 90, 72],  rankRp: 500, open: false },
  ];
  const memberNames = [
    ["Maya", "Leo", "Sam", "Jordan"],
    ["Avery", "Riley", "Casey", "Quinn"],
  ];

  for (let si = 0; si < squads.length; si++) {
    const def = squads[si];
    const squad = createSquad(session);
    squad.name = def.name;
    squad.rankRp = def.rankRp;
    squad.open = def.open;
    const names = memberNames[si];
    def.proteins.forEach((protein, i) => {
      addDemoBot(session, squad, names[i], {
        protein, goalDone: protein >= 120, shared: protein > 60,
        goalDaysDone: protein > 60 ? 3 : 0, colorIdx: i + si,
      });
    });

    if (si === 1) {
      // Iron Crew: Quinn logged an implausibly high protein amount — seed the flag
      const quinnId = squad.memberIds[3];
      const quinn = session.members[quinnId];
      if (quinn) {
        const flaggedMsg = {
          authorId: quinn.id,
          authorName: quinn.name,
          authorShort: quinn.short,
          authorColor: quinn.color,
          text: `Logged Protein shake · P 350g · C 10g · F 5g`,
          kind: "meal" as const,
          image: SAMPLE_MEALS[1].image,
          mealTitle: "Protein shake",
          protein: 350,
          carbs: 10,
          fat: 5,
          calories: 165,
          verificationState: "flagged" as const,
          flagReason: "Protein (350g) exceeds plausible single-meal maximum",
          competitiveCredit: false,
        };
        pushMessage(squad, flaggedMsg);
        if (!squad.flaggedMemberIds) squad.flaggedMemberIds = [];
        squad.flaggedMemberIds.push(quinn.id);
        updateSquadIntegrityStatus(squad);
        pushMessage(squad, {
          authorId: "system",
          authorName: "bunch",
          authorShort: "B",
          authorColor: "#FF6B6B",
          text: `${quinn.name}'s meal is under review: Protein (350g) exceeds plausible single-meal maximum`,
          kind: "system",
        });
      }
    }
  }

  session.demoStarted = true;
  session.competitionId = randomUUID();
  session.competitionFinalized = false;
  session.competitionEndsAt = Date.now() + 15 * 60 * 1000;
  touch(session);
  return {
    ok: true,
    sessionCode: session.code,
    scenario: "PE",
    instructions: `Participants join code "${session.code}". Iron Crew has a flagged meal (Quinn, 350g protein) — they appear "Under review" in the global leaderboard. Use the Integrity Controls to disqualify them and run Finalize to confirm RP is blocked.`,
  };
}

/** PF — Titles demo: active bunch with several titles already unlocked. */
function seedScenarioPF(session: Session): ScenarioResult {
  const squad = createSquad(session);
  squad.name = "Title Trackers";
  squad.rankRp = 550;
  squad.open = true;

  const pfBots = [
    { name: "Maya",   protein: 128, goalDone: true,  shared: true,  goalDaysDone: 4 },
    { name: "Leo",    protein: 115, goalDone: false, shared: true,  goalDaysDone: 3 },
    { name: "Harper", protein: 95,  goalDone: false, shared: false, goalDaysDone: 2 },
  ];
  pfBots.forEach((b, i) => {
    const bot = addDemoBot(session, squad, b.name, { ...b, colorIdx: i + 1 });
    bot.unlockedTitles = i === 0
      ? ["big-back", "meat-rider", "protein-maxxer"] as TitleId[]
      : i === 1
        ? ["big-back", "unemployed"] as TitleId[]
        : ["were-so-back"] as TitleId[];
    bot.equippedTitle = bot.unlockedTitles[0] ?? null;
    bot.consecutiveLogDays = i === 0 ? 5 : 2;
    bot.chatMessageCount = i === 1 ? 20 : 5;
    bot.totalMealsLogged = i === 0 ? 7 : 4;
    bot.sharedMealCount = i === 0 ? 10 : i === 1 ? 2 : 0;
    bot.xp = (bot.unlockedTitles as TitleId[]).reduce((acc, t) => acc + TITLES[t].xpReward, 0);
  });

  SAMPLE_MEALS.slice(0, 2).forEach((meal, i) => {
    const bot = session.members[squad.memberIds[i]];
    if (!bot) return;
    pushMessage(squad, {
      authorId: bot.id, authorName: bot.name, authorShort: bot.short, authorColor: bot.color,
      text: `Logged ${meal.name} · +${meal.protein}g protein`,
      kind: "meal", image: meal.image, mealTitle: meal.name, protein: meal.protein,
      reactions: { "🔥": [squad.memberIds[1 - i]].filter(Boolean) as string[] },
      authorTitle: (session.members[squad.memberIds[i]]?.equippedTitle) ?? null,
      createdAt: Date.now() - (i + 1) * 600_000,
    });
  });

  pushMessage(squad, {
    authorId: "system",
    authorName: "Bunch Bot",
    authorShort: "B",
    authorColor: "#dfff83",
    text: `Maya unlocked "Protein Maxxer" 💪 — Hit protein goal 3 days in a row`,
    kind: "system",
    announcementType: "title-unlock",
  });

  session.demoStarted = true;
  session.competitionId = randomUUID();
  session.competitionFinalized = false;
  session.competitionEndsAt = Date.now() + 2 * 24 * 60 * 60 * 1000;
  touch(session);
  return {
    ok: true,
    sessionCode: session.code,
    scenario: "PF",
    instructions: `Participants join code "${session.code}". Bot teammates have pre-unlocked titles. Join and log a meal to unlock your first title. Check the Profile screen to see titles and XP.`,
  };
}

/** PG — Comeback Kid: member had an inactive day, ready to earn the title on next log. */
function seedScenarioPG(session: Session): ScenarioResult {
  const squad = createSquad(session);
  squad.name = "Comeback Crew";
  squad.rankRp = 400;
  squad.open = true;

  const pgBots = [
    { name: "Morgan", protein: 120, goalDone: true,  shared: true,  goalDaysDone: 3 },
    { name: "Skyler", protein: 80,  goalDone: false, shared: false, goalDaysDone: 2 },
  ];
  pgBots.forEach((b, i) => addDemoBot(session, squad, b.name, { ...b, colorIdx: i + 1 }));

  pushMessage(squad, {
    authorId: "system",
    authorName: "Bunch Bot",
    authorShort: "B",
    authorColor: "#dfff83",
    text: "You missed yesterday — come back and log today to earn Comeback Kid 🏃",
    kind: "system",
    announcementType: "goal-reached",
  });

  const morgan = session.members[squad.memberIds[0]];
  if (morgan) {
    pushMessage(squad, {
      authorId: morgan.id, authorName: morgan.name, authorShort: morgan.short, authorColor: morgan.color,
      text: "Still here — where'd everyone go?",
      kind: "chat",
      createdAt: Date.now() - 180_000,
    });
  }

  session.demoStarted = true;
  session.competitionId = randomUUID();
  session.competitionFinalized = false;
  session.competitionEndsAt = Date.now() + 3 * 24 * 60 * 60 * 1000;
  touch(session);

  // Participant will have hadInactiveDay set after joining and "advancing week"
  // For the demo, we set it on existing members
  const allMembers = Object.values(session.members).filter(m => !m.isBot);
  for (const m of allMembers) {
    m.hadInactiveDay = true;
  }
  touch(session);

  return {
    ok: true,
    sessionCode: session.code,
    scenario: "PG",
    instructions: `Participants join code "${session.code}". The Bunch Bot will mark you as having missed a day. Log a meal to earn the Comeback Kid 🏃 title.`,
  };
}

/** 02A — Meal variety: active bunch with varied public/private meal posts and reactions. */
function seedScenario02A(session: Session): ScenarioResult {
  const squad = createSquad(session);
  squad.name = "Plate Patrol";
  squad.rankPoints = 12;
  squad.rankRp = DEFAULT_RANK_RP;
  squad.open = true;

  const bots = [
    { name: "Maya", protein: 115, goalDone: true,  shared: true,  goalDaysDone: 3, colorIdx: 1 },
    { name: "Leo",  protein: 90,  goalDone: false, shared: true,  goalDaysDone: 2, colorIdx: 2 },
    { name: "Sam",  protein: 60,  goalDone: false, shared: false, goalDaysDone: 1, colorIdx: 3 },
  ];
  bots.forEach((b) => addDemoBot(session, squad, b.name, b));

  const [mayaId, leoId, samId] = squad.memberIds;
  const maya = session.members[mayaId];
  const leo = session.members[leoId];
  const sam = session.members[samId];

  if (maya) {
    pushMessage(squad, {
      authorId: maya.id, authorName: maya.name, authorShort: maya.short, authorColor: maya.color,
      text: "Meal prepped for the week!",
      kind: "meal",
      image: SAMPLE_MEALS[0].image, mealTitle: SAMPLE_MEALS[0].name, protein: SAMPLE_MEALS[0].protein,
      visibility: "public",
      reactions: { "🔥": [leoId].filter(Boolean) as string[], "👏": [], "😮": [], "❤️": [] },
      createdAt: Date.now() - 7_200_000,
    });
  }

  if (leo) {
    pushMessage(squad, {
      authorId: leo.id, authorName: leo.name, authorShort: leo.short, authorColor: leo.color,
      text: "Morning fuel",
      kind: "meal",
      image: SAMPLE_MEALS[1].image, mealTitle: SAMPLE_MEALS[1].name, protein: SAMPLE_MEALS[1].protein,
      visibility: "public",
      reactions: { "🔥": [], "👏": [mayaId].filter(Boolean) as string[], "😮": [], "❤️": [] },
      createdAt: Date.now() - 5_400_000,
    });
  }

  if (sam) {
    // Sam logged privately — only visible to them
    pushMessage(squad, {
      authorId: sam.id, authorName: sam.name, authorShort: sam.short, authorColor: sam.color,
      text: "Quick lunch",
      kind: "meal",
      image: SAMPLE_MEALS[2].image, mealTitle: SAMPLE_MEALS[2].name, protein: SAMPLE_MEALS[2].protein,
      visibility: "private",
      reactions: {},
      createdAt: Date.now() - 3_600_000,
    });
  }

  if (maya) {
    pushMessage(squad, {
      authorId: maya.id, authorName: maya.name, authorShort: maya.short, authorColor: maya.color,
      text: "Dinner was incredible",
      kind: "meal",
      image: SAMPLE_MEALS[3 % SAMPLE_MEALS.length].image,
      mealTitle: SAMPLE_MEALS[3 % SAMPLE_MEALS.length].name,
      protein: SAMPLE_MEALS[3 % SAMPLE_MEALS.length].protein,
      visibility: "public",
      reactions: {
        "🔥": [leoId, samId].filter(Boolean) as string[],
        "👏": [], "😮": [],
        "❤️": [samId].filter(Boolean) as string[],
      },
      createdAt: Date.now() - 1_800_000,
    });
  }

  session.demoStarted = true;
  touch(session);
  return {
    ok: true,
    sessionCode: session.code,
    scenario: "02A",
    instructions: `Participants join code "${session.code}". The feed shows public meal posts with reactions. Sam's lunch is logged privately and won't appear in others' feeds.`,
  };
}

export function seedScenario(scenarioId: string, sessionCode: string): ScenarioResult {
  resetSession(sessionCode);
  const store = loadStore();
  const key = normalizeCode(sessionCode);
  const session = store.sessions[key];
  if (!session) throw new Error("Session init failed");
  session.demoStarted = false;

  switch (scenarioId) {
    case "A": return seedScenarioA(session);
    case "D": return seedScenarioD(session);
    case "E": return seedScenarioE(session);
    case "F": return seedScenarioF(session);
    case "X": return seedScenarioX(session);
    case "PA": return seedScenarioPA(session);
    case "PB": return seedScenarioPB(session);
    case "PC": return seedScenarioPC(session);
    case "PD": return seedScenarioPD(session);
    case "PE": return seedScenarioPE(session);
    case "PF": return seedScenarioPF(session);
    case "PG": return seedScenarioPG(session);
    case "02A": return seedScenario02A(session);
    case "06-classroom": return seedClassroomDemo(session);
    case "06-rehearsal": return seedRehearsalSession(session);
    default:
      touch(session);
      return {
        ok: true,
        sessionCode: key,
        scenario: scenarioId,
        instructions: `Session "${key}" reset. Scenario "${scenarioId}" is not yet seeded — participants join fresh.`,
      };
  }
}

// ── Part 06: Classroom + Rehearsal seeds ──────────────────────────────────

function logFacilitatorEvent(session: Session, type: string, note?: string) {
  if (!session.eventLog) session.eventLog = [];
  const entry: SessionEvent = { id: randomUUID(), type, ts: Date.now() };
  if (note) entry.note = note;
  session.eventLog.push(entry);
  if (session.eventLog.length > 50) {
    session.eventLog = session.eventLog.slice(-50);
  }
}

/** 06-classroom — 4 squads × 4 bots, mid-competition state, varied scores. */
function seedClassroomDemo(session: Session): ScenarioResult {
  const squadDefs = [
    {
      name: "Morning Macros",
      rankRp: 750,
      bots: [
        { name: "Alex",   protein: 130, goalDone: true,  shared: true,  goalDaysDone: 4, colorIdx: 0 },
        { name: "Jamie",  protein: 115, goalDone: true,  shared: true,  goalDaysDone: 4, colorIdx: 1 },
        { name: "Taylor", protein: 105, goalDone: false, shared: true,  goalDaysDone: 3, colorIdx: 2 },
        { name: "Morgan", protein: 95,  goalDone: false, shared: false, goalDaysDone: 3, colorIdx: 3 },
      ],
    },
    {
      name: "Protein Squad",
      rankRp: 600,
      bots: [
        { name: "Jordan", protein: 120, goalDone: true,  shared: true,  goalDaysDone: 3, colorIdx: 4 },
        { name: "Casey",  protein: 100, goalDone: false, shared: true,  goalDaysDone: 3, colorIdx: 5 },
        { name: "Riley",  protein: 85,  goalDone: false, shared: false, goalDaysDone: 2, colorIdx: 6 },
        { name: "Drew",   protein: 70,  goalDone: false, shared: false, goalDaysDone: 2, colorIdx: 7 },
      ],
    },
    {
      name: "Goal Getters",
      rankRp: 450,
      bots: [
        { name: "Quinn",   protein: 110, goalDone: true,  shared: true,  goalDaysDone: 3, colorIdx: 0 },
        { name: "Blake",   protein: 90,  goalDone: false, shared: true,  goalDaysDone: 2, colorIdx: 1 },
        { name: "Avery",   protein: 75,  goalDone: false, shared: false, goalDaysDone: 2, colorIdx: 2 },
        { name: "Skyler",  protein: 60,  goalDone: false, shared: false, goalDaysDone: 1, colorIdx: 3 },
      ],
    },
    {
      name: "Fuel Force",
      rankRp: 350,
      bots: [
        { name: "Reese",   protein: 95,  goalDone: false, shared: true,  goalDaysDone: 2, colorIdx: 4 },
        { name: "Logan",   protein: 80,  goalDone: false, shared: false, goalDaysDone: 2, colorIdx: 5 },
        { name: "Cameron", protein: 65,  goalDone: false, shared: false, goalDaysDone: 1, colorIdx: 6 },
        { name: "Finley",  protein: 50,  goalDone: false, shared: false, goalDaysDone: 1, colorIdx: 7 },
      ],
    },
  ];

  for (const def of squadDefs) {
    const squad = createSquad(session);
    squad.name = def.name;
    squad.rankRp = def.rankRp;
    squad.open = false;
    squad.weeklyProgress = def.bots.reduce((s, b) => s + b.goalDaysDone, 0);

    for (const b of def.bots) {
      addDemoBot(session, squad, b.name, b);
    }

    // Add a few meal posts per squad
    const botIds = [...squad.memberIds];
    SAMPLE_MEALS.slice(0, Math.min(2, botIds.length)).forEach((meal, i) => {
      const bot = session.members[botIds[i]];
      if (!bot) return;
      pushMessage(squad, {
        authorId: bot.id, authorName: bot.name, authorShort: bot.short, authorColor: bot.color,
        text: `Just had ${meal.name}`,
        kind: "meal", image: meal.image, mealTitle: meal.name, protein: meal.protein,
        visibility: "public",
        reactions: { "🔥": botIds.filter((_, j) => j !== i).slice(0, 2) },
        createdAt: Date.now() - (i + 1) * 1_200_000,
      });
    });
  }

  session.demoStarted = true;
  session.competitionId = randomUUID();
  session.competitionFinalized = false;
  session.competitionEndsAt = Date.now() + 4 * 60 * 60 * 1000;
  session.rehearsalMode = false;
  logFacilitatorEvent(session, "seed-classroom", "Classroom demo seeded with 4 squads");
  touch(session);
  return {
    ok: true,
    sessionCode: session.code,
    scenario: "06-classroom",
    instructions: `Classroom demo ready on code "${session.code}". 4 bunches of 4 bots are competing. Open /projector?s=${session.code} on the projector and /facilitator?s=${session.code} on your laptop.`,
  };
}

/** 06-rehearsal — 2 squads × 4 bots, competition started, one open seat each for participants to join. */
function seedRehearsalSession(session: Session): ScenarioResult {
  const squadDefs = [
    {
      name: "Test Bunch A",
      rankRp: DEFAULT_RANK_RP,
      bots: [
        { name: "Bot 1", protein: 110, goalDone: true,  shared: true,  goalDaysDone: 3, colorIdx: 0 },
        { name: "Bot 2", protein: 90,  goalDone: false, shared: true,  goalDaysDone: 2, colorIdx: 1 },
        { name: "Bot 3", protein: 70,  goalDone: false, shared: false, goalDaysDone: 2, colorIdx: 2 },
      ],
    },
    {
      name: "Test Bunch B",
      rankRp: DEFAULT_RANK_RP - 50,
      bots: [
        { name: "Bot 4", protein: 100, goalDone: true,  shared: false, goalDaysDone: 3, colorIdx: 3 },
        { name: "Bot 5", protein: 80,  goalDone: false, shared: false, goalDaysDone: 2, colorIdx: 4 },
        { name: "Bot 6", protein: 60,  goalDone: false, shared: false, goalDaysDone: 1, colorIdx: 5 },
      ],
    },
  ];

  for (const def of squadDefs) {
    const squad = createSquad(session);
    squad.name = def.name;
    squad.rankRp = def.rankRp;
    squad.open = true; // leave one seat open per squad

    for (const b of def.bots) {
      addDemoBot(session, squad, b.name, b);
    }

    SAMPLE_MEALS.slice(0, 1).forEach((meal) => {
      const bot = session.members[squad.memberIds[0]];
      if (!bot) return;
      pushMessage(squad, {
        authorId: bot.id, authorName: bot.name, authorShort: bot.short, authorColor: bot.color,
        text: `Test meal: ${meal.name}`,
        kind: "meal", image: meal.image, mealTitle: meal.name, protein: meal.protein,
        visibility: "public",
        reactions: {},
        createdAt: Date.now() - 600_000,
      });
    });
  }

  session.demoStarted = true;
  session.competitionId = randomUUID();
  session.competitionFinalized = false;
  session.competitionEndsAt = Date.now() + 2 * 60 * 60 * 1000;
  session.rehearsalMode = true;
  logFacilitatorEvent(session, "seed-rehearsal", "Rehearsal session seeded with 2 squads");
  touch(session);
  return {
    ok: true,
    sessionCode: session.code,
    scenario: "06-rehearsal",
    instructions: `Rehearsal session ready on code "${session.code}". 2 bunches with an open seat each. Join as a participant to test the full flow, then reset when done.`,
  };
}

// ── Facilitator board API ──────────────────────────────────────────────────

export type FacilitatorBoard = {
  sessionCode: string;
  demoStarted: boolean;
  paused: boolean;
  rehearsalMode: boolean;
  humanCount: number;
  botCount: number;
  squadCount: number;
  competitionEndsAt?: number;
  competitionFinalized: boolean;
  squads: Array<{
    id: string;
    name: string;
    memberCount: number;
    memberNames: string[];
    competitiveScore: number;
    rankLabel: string;
    rankRp: number;
    weeklyGoalDays: number;
    weeklyGoalTarget: number;
    questCount: number;
    integrityStatus: string;
    open: boolean;
    memberDetails?: Array<{
      id: string;
      name: string;
      roleId: string;
      objectivesCompleted: number;
      objectivesTotal: number;
      manualMeals: number;
      backgroundMeals: number;
    }>;
  }>;
  eventLog: SessionEvent[];
};

export function getFacilitatorBoard(sessionCode: string, facilitatorKey?: string): FacilitatorBoard {
  const session = ensureSession(sessionCode);
  if (session.facilitatorKey && facilitatorKey !== session.facilitatorKey) {
    throw new Error("Invalid facilitator key");
  }

  const sortedSquads = Object.values(session.squads).sort((a, b) =>
    bunchScoreFor(b, session) - bunchScoreFor(a, session),
  );

  const squads = sortedSquads.map((squad) => {
    const members = squad.memberIds.map((id) => session.members[id]).filter(Boolean);
    const humans = members.filter((m) => !m.isBot);
    const bots = members.filter((m) => m.isBot);
    const rank = rankFromRp(squad.rankRp ?? DEFAULT_RANK_RP);
    const memberDetails = humans
      .map((m) => {
        const objs = m.objectives ?? [];
        return {
          id: m.id,
          name: m.name,
          roleId: m.demoRoleId ?? "—",
          objectivesCompleted: objs.filter((o) => o.done).length,
          objectivesTotal: objs.length,
          manualMeals: (m.totalMealsLogged ?? 0) - (m.backgroundMealCount ?? 0),
          backgroundMeals: m.backgroundMealCount ?? 0,
        };
      });
    return {
      id: squad.id,
      name: squad.name,
      memberCount: members.length,
      memberNames: [
        ...humans.map((m) => m.name),
        ...bots.map((m) => `${m.name} (bot)`),
      ],
      competitiveScore: bunchScoreFor(squad, session),
      rankLabel: rank.label,
      rankRp: squad.rankRp ?? DEFAULT_RANK_RP,
      weeklyGoalDays: tableProgressFor(squad, session),
      weeklyGoalTarget: weeklyTargetFor(squad, session),
      questCount: squad.mealIdeas.length,
      integrityStatus: squad.integrityStatus ?? "ok",
      open: squad.open,
      memberDetails: memberDetails.length > 0 ? memberDetails : undefined,
    };
  });

  const allMembers = Object.values(session.members);
  return {
    sessionCode: session.code,
    demoStarted: isDemoStarted(session),
    paused: session.paused ?? false,
    rehearsalMode: session.rehearsalMode ?? false,
    humanCount: allMembers.filter((m) => !m.isBot).length,
    botCount: allMembers.filter((m) => m.isBot).length,
    squadCount: squads.length,
    competitionEndsAt: session.competitionEndsAt,
    competitionFinalized: session.competitionFinalized ?? false,
    squads,
    eventLog: (session.eventLog ?? []).slice().reverse(),
  };
}

export function applyFacilitatorAction(
  sessionCode: string,
  action: string,
  facilitatorKey?: string,
): FacilitatorBoard {
  const session = ensureSession(sessionCode);
  if (session.facilitatorKey && facilitatorKey !== session.facilitatorKey) {
    throw new Error("Invalid facilitator key");
  }

  switch (action) {
    case "pause":
      session.paused = true;
      logFacilitatorEvent(session, action);
      touch(session);
      break;
    case "resume":
      session.paused = false;
      logFacilitatorEvent(session, action);
      touch(session);
      break;
    case "start":
      session.demoStarted = true;
      session.paused = false;
      session.competitionEndsAt = Date.now() + COMPETITION_DURATION_MS;
      session.competitionId = randomUUID();
      session.competitionFinalized = false;
      logFacilitatorEvent(session, action);
      touch(session);
      break;
    case "finalize":
      finalizeCompetition(sessionCode);
      {
        const s2 = ensureSession(sessionCode);
        logFacilitatorEvent(s2, action);
        touch(s2);
      }
      break;
    case "new-period":
      startNewCompetitionPeriod(sessionCode);
      {
        const s2 = ensureSession(sessionCode);
        logFacilitatorEvent(s2, action);
        touch(s2);
      }
      break;
    case "reset":
      resetSession(sessionCode);
      break;
    case "sim-pause":
      pauseSimTimer(sessionCode);
      break;
    case "sim-resume":
      resumeSimTimer(sessionCode);
      break;
    case "sim-extend-30":
      extendSimDay(sessionCode, 30_000);
      break;
    case "sim-extend-60":
      extendSimDay(sessionCode, 60_000);
      break;
    case "sim-next-day":
      advanceSimDay(sessionCode);
      break;
    case "sim-set-duration":
      // duration passed as extra field on the action payload — handled in classroom route
      break;
    default:
      throw new Error(`Unknown action: ${action}`);
  }

  return getFacilitatorBoard(sessionCode, facilitatorKey);
}

// ── Classroom mode ─────────────────────────────────────────────────────────

function computeObjectiveStatus(
  obj: { done: boolean; startDay: number; expiresDay: number },
  currentDay: number,
): DemoObjectiveStatus {
  if (obj.done) return "completed";
  if (currentDay < obj.startDay) return "upcoming";
  if (currentDay > obj.expiresDay) return "expired";
  return "available";
}

/** Insert the scheduled background meal for one member on a given sim day, if any.
 *  Called after the member's first manual meal log of the day — never at day start. */
function tryInsertBgMeal(session: Session, member: Member, day: number) {
  if (!member.demoRoleId) return;
  const schedule = BACKGROUND_MEAL_SCHEDULE[member.demoRoleId];
  if (!schedule) return;
  const bgMeal: BackgroundMealDef | null = schedule[day - 1] ?? null;
  if (!bgMeal) return;
  const key = `bg-${member.id}-day${day}`;
  if (!session.simDayMealsInserted) session.simDayMealsInserted = {};
  if (session.simDayMealsInserted[key]) return;
  session.simDayMealsInserted[key] = true;

  const isFiberGoal = (member.nutritionGoalType ?? "protein") === "fiber";
  member.personalProtein = (member.personalProtein ?? 0) + bgMeal.protein;
  member.weeklyProtein = (member.weeklyProtein ?? 0) + bgMeal.protein;
  member.weeklyFiber = (member.weeklyFiber ?? 0) + bgMeal.fiber;
  if (bgMeal.fiber > 0) {
    member.personalFiber = (member.personalFiber ?? 0) + bgMeal.fiber;
  }
  member.backgroundMealCount = (member.backgroundMealCount ?? 0) + 1;
  if (!member.goalDayComplete) {
    const goalHit = isFiberGoal
      ? (member.personalFiber ?? 0) >= (member.fiberTarget ?? NUTRITION_GOALS.fiber.dailyFiberTarget)
      : member.personalProtein >= member.proteinTarget;
    if (goalHit) {
      member.goalDayComplete = true;
      member.goalDaysDone = (member.goalDaysDone ?? 0) + 1;
    }
  }
}

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Set a session to lobby mode so new joiners queue instead of being assigned. */
export function initClassroomLobby(sessionCode: string): { ok: boolean } {
  const session = ensureSession(sessionCode);
  session.phase = "lobby";
  if (!session.lobbyMemberIds) session.lobbyMemberIds = [];
  logFacilitatorEvent(session, "classroom-lobby", "Classroom lobby opened");
  touch(session);
  return { ok: true };
}

const SIM_DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DEFAULT_SIM_DAY_DURATION_MS = 120_000;

export function getSimTime(session: Session): SimTime | null {
  if (!session.simCurrentDay) return null;
  const now = Date.now();
  const dayDuration = session.simDayDurationMs ?? DEFAULT_SIM_DAY_DURATION_MS;
  const paused = session.simPaused ?? false;
  const pausedMs = session.simTotalPausedMs ?? 0;
  const dayStart = session.simDayStartAt ?? now;
  const elapsed = paused
    ? (session.simPausedAt ?? now) - dayStart - pausedMs
    : now - dayStart - pausedMs;
  const msToDayEnd = Math.max(0, dayDuration - elapsed);
  const dayLabel = SIM_DAY_LABELS[(session.simCurrentDay - 1) % 7] ?? `Day ${session.simCurrentDay}`;
  return {
    currentDay: session.simCurrentDay,
    dayLabel,
    msToDayEnd,
    weekNumber: session.simWeekNumber ?? 1,
    paused,
    totalDayMs: dayDuration,
  };
}

function initSimTimer(session: Session, dayDurationMs?: number) {
  session.simDayDurationMs = dayDurationMs ?? DEFAULT_SIM_DAY_DURATION_MS;
  session.simCurrentDay = 1;
  session.simWeekNumber = 1;
  session.simDayStartAt = Date.now();
  session.simPaused = false;
  session.simPausedAt = undefined;
  session.simTotalPausedMs = 0;
  session.simDayMealsInserted = {};
}

export function pauseSimTimer(sessionCode: string): { ok: boolean; simTime: SimTime | null } {
  const session = ensureSession(sessionCode);
  if (!session.simPaused) {
    session.simPausedAt = Date.now();
    session.simPaused = true;
    logFacilitatorEvent(session, "sim-pause", "Sim timer paused");
    touch(session);
  }
  return { ok: true, simTime: getSimTime(session) };
}

export function resumeSimTimer(sessionCode: string): { ok: boolean; simTime: SimTime | null } {
  const session = ensureSession(sessionCode);
  if (session.simPaused && session.simPausedAt) {
    const pausedDuration = Date.now() - session.simPausedAt;
    session.simTotalPausedMs = (session.simTotalPausedMs ?? 0) + pausedDuration;
    session.simPaused = false;
    session.simPausedAt = undefined;
    logFacilitatorEvent(session, "sim-resume", "Sim timer resumed");
    touch(session);
  }
  return { ok: true, simTime: getSimTime(session) };
}

export function extendSimDay(sessionCode: string, extraMs: number): { ok: boolean; simTime: SimTime | null } {
  const session = ensureSession(sessionCode);
  session.simDayDurationMs = (session.simDayDurationMs ?? DEFAULT_SIM_DAY_DURATION_MS) + extraMs;
  logFacilitatorEvent(session, "sim-extend", `Added ${extraMs / 1000}s to current day`);
  touch(session);
  return { ok: true, simTime: getSimTime(session) };
}

export function advanceSimDay(sessionCode: string, fromDay?: number): { ok: boolean; simTime: SimTime | null } {
  const session = ensureSession(sessionCode);
  const current = session.simCurrentDay ?? 1;
  // Idempotency guard — if another client already advanced, skip
  if (fromDay !== undefined && current !== fromDay) {
    return { ok: true, simTime: getSimTime(session) };
  }
  // Don't auto-advance past day 7
  if (current >= 7) return { ok: true, simTime: getSimTime(session) };
  const newDay = current + 1;
  session.simCurrentDay = newDay;
  session.simDayStartAt = Date.now();
  session.simPaused = false;
  session.simPausedAt = undefined;
  session.simTotalPausedMs = 0;
  session.simDayDurationMs = DEFAULT_SIM_DAY_DURATION_MS;

  // Reset daily state for all squad members
  for (const squad of Object.values(session.squads)) {
    squad.teamGoalBoostClaimed = false;
    for (const memberId of squad.memberIds) {
      const member = session.members[memberId];
      if (!member || member.isBot) continue;
      member.personalProtein = 0;
      member.personalFiber = 0;
      member.goalDayComplete = false;
      member.mealLogged = false;
      member.sharedQuestToday = false;
      member.dailyMealCount = 0;
      member.lastMealCountDay = newDay;
      if (member.objectives) {
        for (const obj of member.objectives) {
          obj.status = computeObjectiveStatus(obj, newDay);
        }
      }
    }
  }

  logFacilitatorEvent(session, "sim-next-day", `Advanced to day ${session.simCurrentDay}`);
  touch(session);
  return { ok: true, simTime: getSimTime(session) };
}

export function setSimDayDuration(sessionCode: string, durationMs: number): { ok: boolean; simTime: SimTime | null } {
  const session = ensureSession(sessionCode);
  session.simDayDurationMs = Math.max(10_000, durationMs);
  logFacilitatorEvent(session, "sim-set-duration", `Day duration set to ${durationMs / 1000}s`);
  touch(session);
  return { ok: true, simTime: getSimTime(session) };
}

const TEAM_ROLES: DemoRoleId[][] = [
  ["ta-goal-achiever", "ta-consistent-logger", "ta-balanced-eater", "ta-casual-foodie", "ta-casual-logger"],
  ["tb-honest-1", "tb-honest-2", "tb-macro-inflater-1", "tb-macro-inflater-2", "tb-duplicate"],
  ["tc-dedicated", "tc-regular", "tc-casual", "tc-social-only", "tc-break"],
];

const TEAM_GOAL_PATTERNS: NutritionGoalType[][] = [
  ["protein", "fiber", "protein", "fiber", "protein"],
  ["fiber",   "protein", "fiber", "protein", "fiber"],
  ["protein", "fiber", "protein", "fiber", "protein"],
];

/** Assign all lobby members to teams (A/B/C) of SQUAD_SIZE, give each a role, advance to reveal phase. */
export function startClassroomSession(sessionCode: string): FacilitatorBoard {
  const session = ensureSession(sessionCode);
  const lobbyIds = session.lobbyMemberIds ?? [];

  // Also grab any members already assigned (e.g. late joins or non-lobby mode)
  const unassigned = Object.values(session.members).filter((m) => !m.isBot && !m.squadId);
  const allIds = [...new Set([...lobbyIds, ...unassigned.map((m) => m.id)])];

  if (allIds.length === 0) {
    // Nothing to do — just advance phase
    session.phase = "reveal";
    touch(session);
    return getFacilitatorBoard(sessionCode);
  }

  const shuffled = shuffleArray(allIds);

  // Build squads in teams (Team A, B, C, A, B, C, ...)
  for (let i = 0; i < shuffled.length; i += SQUAD_SIZE) {
    const teamIdx = Math.floor(i / SQUAD_SIZE);
    const chunk = shuffled.slice(i, i + SQUAD_SIZE);
    const teamRoles = shuffleArray([...TEAM_ROLES[teamIdx % TEAM_ROLES.length]!]);
    const teamGoals = TEAM_GOAL_PATTERNS[teamIdx % TEAM_GOAL_PATTERNS.length]!;

    const squad = createSquad(session);
    squad.open = false;

    chunk.forEach((memberId, roleIdx) => {
      const member = session.members[memberId];
      if (!member) return;
      member.squadId = squad.id;
      squad.memberIds.push(memberId);
      const roleId = teamRoles[roleIdx % teamRoles.length]!;
      member.demoRoleId = roleId;
      member.revealSeen = false;
      const roleDef = DEMO_ROLES.find((r) => r.id === roleId)!;
      member.objectives = roleDef.objectives.map((o) => ({
        ...o,
        done: false,
        status: computeObjectiveStatus({ done: false, startDay: o.startDay, expiresDay: o.expiresDay }, 1) as DemoObjectiveStatus,
      }));
      const goalType = teamGoals[roleIdx % teamGoals.length]!;
      member.nutritionGoalType = goalType;
      member.weeklyProtein = 0;
      member.weeklyFiber = 0;
      member.fiberTarget = NUTRITION_GOALS[goalType].dailyFiberTarget;
      member.periodStartAt = Date.now();
      member.dailyMealCount = 0;
      member.lastMealCountDay = 1;
    });

    pushMessage(squad, {
      authorId: "system",
      authorName: "bunch",
      authorShort: "B",
      authorColor: "#5B50E8",
      text: `${squad.name} is live — check your roles and get started!`,
      kind: "system",
    });
  }

  session.lobbyMemberIds = [];
  session.phase = "reveal";
  session.demoStarted = true;
  session.competitionEndsAt = Date.now() + COMPETITION_DURATION_MS;
  session.competitionId = randomUUID();
  session.competitionFinalized = false;
  session.firstPlaceSquadIds = [];
  initSimTimer(session);
  logFacilitatorEvent(session, "classroom-start", `${allIds.length} players assigned to teams`);
  touch(session);
  return getFacilitatorBoard(sessionCode);
}

/** Dismiss the reveal screen for a member; advance session to play when everyone has seen it. */
export function markRevealSeen(sessionCode: string, memberId: string) {
  const session = ensureSession(sessionCode);
  const member = session.members[memberId];
  if (!member) throw new Error("Member not found.");
  member.revealSeen = true;

  // Advance to play if all humans have seen reveal
  if (session.phase === "reveal") {
    const humans = Object.values(session.members).filter((m) => !m.isBot && m.squadId);
    const allSeen = humans.every((m) => m.revealSeen);
    if (allSeen) {
      session.phase = "play";
      logFacilitatorEvent(session, "classroom-play", "All players confirmed reveals — session is live");
    }
  }

  touch(session);
  return getMemberState(session.code, memberId);
}

/** Auto-complete objectives based on what just happened. */
function autoCompleteObjectives(
  member: Member,
  trigger: "meal-logged" | "chat-sent" | "post-reacted" | "meal-shared" | "leaderboard-viewed" | "rewards-viewed",
  ctx: { protein?: number; hasPhoto?: boolean; goalComplete?: boolean; currentDay?: number } = {},
) {
  if (!member.objectives) return;
  const today = ctx.currentDay ?? 1;
  for (const obj of member.objectives) {
    if (obj.done) continue;
    if (computeObjectiveStatus(obj, today) !== "available") continue;
    switch (obj.requiredAction) {
      case "log-meal":
      case "log-specific-meal":
        if (trigger === "meal-logged") { obj.done = true; obj.status = "completed"; }
        break;
      case "share-meal":
        if (trigger === "meal-shared") { obj.done = true; obj.status = "completed"; }
        break;
      case "send-chat":
        if (trigger === "chat-sent") { obj.done = true; obj.status = "completed"; }
        break;
      case "react-post":
        if (trigger === "post-reacted") { obj.done = true; obj.status = "completed"; }
        break;
      case "check-leaderboard":
        if (trigger === "leaderboard-viewed") { obj.done = true; obj.status = "completed"; }
        break;
      case "check-rewards":
        if (trigger === "rewards-viewed") { obj.done = true; obj.status = "completed"; }
        break;
    }
  }
}

/** Tick an objective as done and return updated member state. */
export function completeObjective(sessionCode: string, memberId: string, objectiveId: string) {
  const session = ensureSession(sessionCode);
  const member = session.members[memberId];
  if (!member) throw new Error("Member not found.");

  if (member.objectives) {
    for (const obj of member.objectives) {
      if (obj.id === objectiveId) {
        obj.done = true;
        obj.status = "completed";
        break;
      }
    }
  }

  touch(session);
  return getMemberState(session.code, memberId);
}

/** Get lobby state (names + count) for the waiting room. */
export function getLobbyState(sessionCode: string): {
  sessionCode: string;
  phase: SessionPhase | "pre";
  lobbyCount: number;
  lobbyNames: string[];
  demoStarted: boolean;
  simTime: SimTime | null;
} {
  const session = ensureSession(sessionCode);
  // Count unassigned humans regardless of how they joined
  const lobbyNames = Object.values(session.members)
    .filter((m) => !m.isBot && !m.squadId)
    .map((m) => m.name);
  return {
    sessionCode: session.code,
    phase: session.phase ?? "pre",
    lobbyCount: lobbyNames.length,
    lobbyNames,
    demoStarted: isDemoStarted(session),
    simTime: getSimTime(session),
  };
}
