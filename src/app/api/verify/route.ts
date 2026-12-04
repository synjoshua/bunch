import { applyVerificationAction } from "@/lib/session-store";
import { type VerificationAction } from "@/lib/types";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      sessionCode?: string;
      squadId?: string;
      messageId?: string;
      action?: string;
    };
    if (!body.sessionCode || !body.squadId || !body.action) {
      return NextResponse.json(
        { error: "sessionCode, squadId, and action are required" },
        { status: 400 },
      );
    }
    const result = applyVerificationAction({
      sessionCode: body.sessionCode,
      squadId: body.squadId,
      messageId: body.messageId ?? "",
      action: body.action as VerificationAction,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: 400 },
    );
  }
}
