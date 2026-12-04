import { applyVerificationAction, finalizeCompetition, getLiveBoard, resetSession, seedScenario, setHeroDemo, startNewCompetitionPeriod } from "@/lib/session-store";
import { type VerificationAction } from "@/lib/types";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: string;
      scenarioId?: string;
      sessionCode?: string;
      heroState?: string | null;
      squadId?: string;
      messageId?: string;
      verifyAction?: string;
    };
    const sessionCode = body.sessionCode ?? "BUNCH";

    if (body.action === "reset") {
      return NextResponse.json(resetSession(sessionCode));
    }

    if (body.action === "seed" && body.scenarioId) {
      return NextResponse.json(seedScenario(body.scenarioId, sessionCode));
    }

    if (body.action === "status") {
      return NextResponse.json(getLiveBoard(sessionCode));
    }

    if (body.action === "heroDemo") {
      return NextResponse.json(setHeroDemo(sessionCode, body.heroState ?? null));
    }

    if (body.action === "finalize") {
      return NextResponse.json(finalizeCompetition(sessionCode));
    }

    if (body.action === "newPeriod") {
      return NextResponse.json(startNewCompetitionPeriod(sessionCode));
    }

    if (body.action === "verify") {
      if (!body.squadId) {
        return NextResponse.json({ error: "squadId required" }, { status: 400 });
      }
      return NextResponse.json(
        applyVerificationAction({
          sessionCode,
          squadId: body.squadId,
          messageId: body.messageId ?? "",
          action: (body.verifyAction ?? "approve") as VerificationAction,
        }),
      );
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: 400 },
    );
  }
}
