import { equipTitle, setAnnouncementsEnabled } from "@/lib/session-store";
import { type TitleId } from "@/lib/types";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: string;
      sessionCode?: string;
      memberId?: string;
      titleId?: TitleId | null;
      enabled?: boolean;
    };

    if (body.action === "equip") {
      const state = equipTitle({
        sessionCode: body.sessionCode ?? "",
        memberId: body.memberId ?? "",
        titleId: body.titleId ?? null,
      });
      return NextResponse.json(state);
    }

    if (body.action === "announcements") {
      const state = setAnnouncementsEnabled({
        sessionCode: body.sessionCode ?? "",
        memberId: body.memberId ?? "",
        enabled: body.enabled !== false,
      });
      return NextResponse.json(state);
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed" },
      { status: 400 },
    );
  }
}
