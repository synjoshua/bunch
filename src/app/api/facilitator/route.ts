import { applyFacilitatorAction, getFacilitatorBoard } from "@/lib/session-store";
import { DEFAULT_SESSION_CODE } from "@/lib/types";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sessionCode = searchParams.get("session") ?? DEFAULT_SESSION_CODE;
  const facilitatorKey = request.headers.get("x-facilitator-key") ?? undefined;
  try {
    return NextResponse.json(getFacilitatorBoard(sessionCode, facilitatorKey));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: err instanceof Error && err.message.includes("key") ? 403 : 400 },
    );
  }
}

export async function POST(request: Request) {
  const facilitatorKey = request.headers.get("x-facilitator-key") ?? undefined;
  try {
    const body = (await request.json()) as { sessionCode?: string; action?: string };
    const sessionCode = body.sessionCode ?? DEFAULT_SESSION_CODE;
    if (!body.action) {
      return NextResponse.json({ error: "action required" }, { status: 400 });
    }
    return NextResponse.json(applyFacilitatorAction(sessionCode, body.action, facilitatorKey));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: err instanceof Error && err.message.includes("key") ? 403 : 400 },
    );
  }
}
