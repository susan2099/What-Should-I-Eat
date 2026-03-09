import { NextResponse } from "next/server";
import { clearSessionHistory } from "@/lib/store";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const sessionId = String(body.sessionId ?? "");

  if (!sessionId) {
    return NextResponse.json({ error: "Missing sessionId" }, { status: 400 });
  }

  clearSessionHistory(sessionId);

  return NextResponse.json({ ok: true });
}