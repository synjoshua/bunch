import { setMemberAvatar } from "@/lib/session-store";
import { type NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { sessionCode, memberId, imageData } = await req.json() as {
      sessionCode?: string;
      memberId?: string;
      imageData?: string | null;
    };
    if (!sessionCode || !memberId) {
      return NextResponse.json({ error: "Missing sessionCode or memberId" }, { status: 400 });
    }
    const state = setMemberAvatar(sessionCode, memberId, imageData ?? null);
    return NextResponse.json(state);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: 400 },
    );
  }
}
