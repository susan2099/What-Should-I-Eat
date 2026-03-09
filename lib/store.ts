import fs from "fs";
import path from "path";

type StoreShape = {
  prefsBySession: Record<string, Record<string, number>>;
  history: Array<{ sessionId: string; foodId: string; type: string; ts: number }>;
};

const STORE_PATH = path.join(process.cwd(), ".local_store.json");

function defaultStore(): StoreShape {
  return { prefsBySession: {}, history: [] };
}

export function readStore(): StoreShape {
  try {
    if (!fs.existsSync(STORE_PATH)) return defaultStore();
    return JSON.parse(fs.readFileSync(STORE_PATH, "utf-8")) as StoreShape;
  } catch {
    return defaultStore();
  }
}

export function writeStore(data: StoreShape) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), "utf-8");
}

export function getPrefs(sessionId: string): Record<string, number> {
  const store = readStore();
  return store.prefsBySession[sessionId] ?? {};
}

export function recordHistory(sessionId: string, foodId: string, type: string) {
  const store = readStore();
  store.history.push({ sessionId, foodId, type, ts: Date.now() });
  writeStore(store);
}

export function updatePrefs(sessionId: string, updates: Record<string, number>) {
  const store = readStore();
  const prefs = store.prefsBySession[sessionId] ?? {};
  store.prefsBySession[sessionId] = prefs;

  for (const [tag, delta] of Object.entries(updates)) {
    prefs[tag] = (prefs[tag] ?? 0) + delta;
    prefs[tag] = Math.max(-3, Math.min(6, prefs[tag])); // clamp
  }

  writeStore(store);
}

export function getSeenFoodIds(sessionId: string): Set<string> {
  const store = readStore();
  
  // Track items that were actually swiped on (not just viewed in the stack)
  // We want to exclude items that were liked, skipped, OR clicked
  const seen = store.history
    .filter(
      (h) =>
        h.sessionId === sessionId &&
        (h.type === "like" || h.type === "skip" || h.type === "click")
    )
    .map((h) => h.foodId);

  return new Set(seen);
}

// New function to get recently seen items (within last 10 minutes)
export function getRecentlySeenFoodIds(sessionId: string, windowMinutes: number = 10): Set<string> {
  const store = readStore();
  const cutoff = Date.now() - (windowMinutes * 60 * 1000);
  
  const recentlySeen = store.history
    .filter(
      (h) =>
        h.sessionId === sessionId &&
        h.ts >= cutoff &&
        (h.type === "view" || h.type === "like" || h.type === "skip")
    )
    .map((h) => h.foodId);

  return new Set(recentlySeen);
}

// Clear history for a session (useful for reset)
export function clearSessionHistory(sessionId: string) {
  const store = readStore();
  store.history = store.history.filter(h => h.sessionId !== sessionId);
  if (store.prefsBySession[sessionId]) {
    delete store.prefsBySession[sessionId];
  }
  writeStore(store);
}
