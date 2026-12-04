import { reactToPost } from "@/lib/session-store";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      sessionCode?: string;
      memberId?: string;
      postId?: string;
      emoji?: string;
    };
    const state = reactToPost({
      sessionCode: body.sessionCode ?? "",
      memberId: body.memberId ?? "",
      postId: body.postId ?? "",
      emoji: body.emoji ?? "❤️",
    });
    return NextResponse.json(state);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "React failed" },
      { status: 400 },
    );
  }
}
