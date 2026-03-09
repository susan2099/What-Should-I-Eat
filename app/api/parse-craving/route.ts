import { NextResponse } from "next/server";
import { parseCravingStructured } from "@/lib/openai";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const text = String(body?.text ?? "");
  const craving = await parseCravingStructured(text);
  return NextResponse.json({ craving });
}