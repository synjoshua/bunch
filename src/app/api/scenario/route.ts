import { getLiveBoard, resetSession, seedScenario } from "@/lib/session-store";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: string;
      scenarioId?: string;
      sessionCode?: string;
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

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: 400 },
    );
  }
}
