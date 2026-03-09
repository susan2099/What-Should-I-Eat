import { NextResponse } from "next/server";
import { recordHistory, updatePrefs } from "@/lib/store";
import { FOODS } from "@/data/foods";
import type { FoodItem } from "@/lib/types";

function tagUpdates(item: FoodItem, delta: number) {
  const updates: Record<string, number> = {};
  for (const tag of item.tags) updates[tag] = (updates[tag] ?? 0) + delta;
  return updates;
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const sessionId = String(body.sessionId ?? "");
  const type = body.type as "view" | "click" | "like" | "skip";
  const foodId = String(body.foodId ?? "");

  if (!sessionId || !type || !foodId) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  recordHistory(sessionId, foodId, type);

  // We only update prefs if we can find tags:
  // - at-home: in FOODS
  // - Yelp: tags are embedded in the request results, not stored here
  // For Yelp, preference learning still works indirectly by tag set from suggest-food
  // BUT for simplicity we only learn from at-home here.
  const item = FOODS.find((f) => f.id === foodId);
  if (item) {
    const delta = type === "like" ? 0.8 : type === "click" ? 0.2 : type === "skip" ? -0.3 : 0.05;
    updatePrefs(sessionId, tagUpdates(item, delta));
  }

  return NextResponse.json({ ok: true });
}