import { sendGlobalChat } from "@/lib/session-store";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      sessionCode?: string;
      memberId?: string;
      text?: string;
    };
    if (!body.sessionCode || !body.memberId || !body.text) {
      return NextResponse.json({ error: "sessionCode, memberId, and text are required" }, { status: 400 });
    }
    const globalMessages = sendGlobalChat(body.sessionCode, body.memberId, body.text);
    return NextResponse.json({ globalMessages });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not send" },
      { status: 400 },
    );
  }
}
