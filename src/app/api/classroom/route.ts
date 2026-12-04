import {
  initClassroomLobby,
  startClassroomSession,
  markRevealSeen,
  completeObjective,
  getLobbyState,
  pauseSimTimer,
  resumeSimTimer,
  extendSimDay,
  advanceSimDay,
  setSimDayDuration,
} from "@/lib/session-store";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionCode = searchParams.get("session") ?? "";
    if (!sessionCode) {
      return NextResponse.json({ error: "session is required" }, { status: 400 });
    }
    const state = getLobbyState(sessionCode);
    return NextResponse.json(state);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed" },
      { status: 400 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as {
      action: string;
      sessionCode: string;
      memberId?: string;
      objectiveId?: string;
      durationMs?: number;
      fromDay?: number;
    };
    const { action, sessionCode } = body;

    switch (action) {
      case "init-lobby": {
        const result = initClassroomLobby(sessionCode);
        return NextResponse.json(result);
      }
      case "start": {
        const board = startClassroomSession(sessionCode);
        return NextResponse.json(board);
      }
      case "reveal-seen": {
        if (!body.memberId) return NextResponse.json({ error: "memberId required" }, { status: 400 });
        const state = markRevealSeen(sessionCode, body.memberId);
        return NextResponse.json(state);
      }
      case "complete-objective": {
        if (!body.memberId || !body.objectiveId) {
          return NextResponse.json({ error: "memberId and objectiveId required" }, { status: 400 });
        }
        const state = completeObjective(sessionCode, body.memberId, body.objectiveId);
        return NextResponse.json(state);
      }
      case "sim-pause":
        return NextResponse.json(pauseSimTimer(sessionCode));
      case "sim-resume":
        return NextResponse.json(resumeSimTimer(sessionCode));
      case "sim-extend-30":
        return NextResponse.json(extendSimDay(sessionCode, 30_000));
      case "sim-extend-60":
        return NextResponse.json(extendSimDay(sessionCode, 60_000));
      case "sim-next-day":
        return NextResponse.json(advanceSimDay(sessionCode, body.fromDay));
      case "sim-set-duration": {
        if (!body.durationMs) return NextResponse.json({ error: "durationMs required" }, { status: 400 });
        return NextResponse.json(setSimDayDuration(sessionCode, body.durationMs));
      }
      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Action failed" },
      { status: 400 },
    );
  }
}
