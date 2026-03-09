"use client";

import { useEffect, useRef, useState } from "react";
import TinderCard from "react-tinder-card";
import type { FoodItem } from "@/lib/types";

type Result = {
  item: FoodItem;
  why: string[];
  breakdown?: Record<string, number>;
};

export default function SwipeDeck({
  sessionId,
  cravingText,
  mode,
  filters,
  triggerSearch,
  setTriggerSearch,
  userLocation,
}: {
  sessionId: string;
  cravingText: string;
  mode: "local" | "athome";
  filters: {
    cheap: boolean;
    fast: boolean;
    healthy: boolean;
    lazy: boolean;
    surprise: boolean;
  };
  triggerSearch: number;
  setTriggerSearch: (n: number) => void;
  userLocation: { lat: number; lng: number } | null;
}) {
  const [loading, setLoading] = useState(false);
  const [isSwiping, setIsSwiping] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // top card index (react-tinder-card pattern): start at last card
  const [currentIndex, setCurrentIndex] = useState(-1);
  const currentIndexRef = useRef(currentIndex);
  const updateCurrentIndex = (val: number) => {
    setCurrentIndex(val);
    currentIndexRef.current = val;
  };

  const cardRefs = useRef<any[]>([]);
  const active = currentIndex >= 0 ? results[currentIndex] : null;
  const needsLocation = mode === "local" && !userLocation;

  async function feedback(type: "view" | "click" | "like" | "skip", foodId: string) {
    try {
      await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, type, foodId }),
      });
    } catch {
      // ignore
    }
  }

  async function clearHistory() {
    try {
      await fetch("/api/clear-history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      setShowClearConfirm(false);
      setTriggerSearch((n) => n + 1);
    } catch (err) {
      console.error("Failed to clear history:", err);
    }
  }

  async function search(forceRefresh: boolean = false) {
    setLoading(true);
    try {
      const res = await fetch("/api/suggest-food", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // IMPORTANT: always send latest location when local
        body: JSON.stringify({
          sessionId,
          cravingText,
          filters: { ...filters, mode },
          userLocation: userLocation ?? undefined,
          forceRefresh,
        }),
        cache: "no-store",
      });

      const data = await res.json();
      const next: Result[] = data.results ?? [];

      setResults(next);
      cardRefs.current = Array(next.length).fill(null);
      updateCurrentIndex(next.length - 1);

      // mark first few as viewed (helps learning)
      for (const r of next.slice(0, 5)) feedback("view", r.item.id);
    } finally {
      setLoading(false);
      setIsSwiping(false);
    }
  }

  useEffect(() => {
    search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (triggerSearch > 0) {
      search().finally(() => setTriggerSearch(0));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triggerSearch]);

  // KEY: when location arrives in Local mode, refresh automatically
  useEffect(() => {
    if (mode === "local" && userLocation) {
      search();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, userLocation?.lat, userLocation?.lng]);

  async function swipe(dir: "left" | "right") {
    if (!active) return;
    if (isSwiping) return;
    setIsSwiping(true);

    const ref = cardRefs.current[currentIndexRef.current];
    if (!ref) {
      setIsSwiping(false);
      return;
    }
    await ref.swipe(dir); // triggers swiped()
  }

  // IMPORTANT: only advance index when the TOP card is swiped
  function swiped(direction: string, foodId: string, index: number) {
    // ignore stale events from cards that aren't the current top
    if (index !== currentIndexRef.current) return;

    if (direction === "right") feedback("like", foodId);
    if (direction === "left") feedback("skip", foodId);

    updateCurrentIndex(index - 1);
    // keep buttons disabled briefly until card animation is done
    setTimeout(() => setIsSwiping(false), 150);
  }

  // IMPORTANT: ignore out-of-frame events unless it's the card we just swiped
  function outOfFrame(_foodId: string, index: number) {
    // If a non-top card fires outOfFrame, do nothing.
    if (index !== currentIndexRef.current + 1) return;
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-6">
      {needsLocation && (
        <div className="mb-4 rounded-xl border border-zinc-800 bg-zinc-900 p-4 text-zinc-200">
          <p className="font-medium">Enable location to see nearby Yelp restaurants.</p>
          <p className="text-sm text-zinc-400">
            Or switch to <span className="text-zinc-200">At-home</span>.
          </p>
        </div>
      )}

      <div className="flex items-end justify-between gap-3 mb-4">
        <div>
          <h2 className="text-lg font-semibold">Swipe to decide</h2>
          <p className="text-sm text-zinc-400">Left = skip • Right = I'd eat this</p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => swipe("left")}
            disabled={!active || loading || isSwiping}
            className="px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800 disabled:opacity-60 hover:bg-zinc-800 transition"
          >
            Nope
          </button>
          <button
            onClick={() => swipe("right")}
            disabled={!active || loading || isSwiping}
            className="px-4 py-3 rounded-xl bg-white text-black font-medium disabled:opacity-60 hover:bg-zinc-100 transition"
          >
            I'd eat this
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-zinc-400">Finding options…</div>
      ) : results.length === 0 ? (
        <div className="text-zinc-400">No results. Try removing filters.</div>
      ) : currentIndex < 0 ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <p className="font-medium">You're out of cards.</p>
          <p className="text-sm text-zinc-400 mt-1">Try refining your craving, toggling filters, or see everything again.</p>
          <div className="flex flex-wrap gap-3 mt-4">
            <button
              onClick={() => search(true)}
              className="px-4 py-3 rounded-xl bg-white text-black font-medium hover:bg-zinc-100 transition"
            >
              Show all options
            </button>
            <button
              onClick={() => setTriggerSearch((n) => n + 1)}
              className="px-4 py-3 rounded-xl bg-zinc-800 text-zinc-200 border border-zinc-700 hover:bg-zinc-700 transition"
            >
              Refresh results
            </button>
            {mode === "athome" && (
              <button
                onClick={() => setShowClearConfirm(true)}
                className="px-4 py-3 rounded-xl bg-zinc-800 text-zinc-200 border border-zinc-700 hover:bg-zinc-700 transition"
              >
                Clear history
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {mode === "athome" && (
            <div className="mb-4 flex justify-end">
              <button
                onClick={() => setShowClearConfirm(true)}
                className="text-xs text-zinc-400 hover:text-zinc-200 underline underline-offset-2 transition"
              >
                Clear history
              </button>
            </div>
          )}
          
          <div className="relative h-[640px] w-full max-w-xl mx-auto">
            {results.map((r, i) => (
              <TinderCard
                key={r.item.id}
                ref={(el) => (cardRefs.current[i] = el)}
                preventSwipe={["up", "down"]}
                swipeRequirementType="position"
                swipeThreshold={100}
                onSwipe={(dir) => swiped(dir, r.item.id, i)}
                onCardLeftScreen={() => outOfFrame(r.item.id, i)}
                className="absolute inset-0"
              >
                <div className="h-full w-full rounded-3xl border border-zinc-800 bg-zinc-950 shadow-lg cursor-grab active:cursor-grabbing">
                  <div className="h-72 w-full overflow-hidden rounded-t-3xl">
                    <img
                      src={r.item.image || "/placeholder.png"}
                      alt={r.item.name}
                      className="h-full w-full object-cover"
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.src.includes("/placeholder.png")) return;
                        img.src = "/placeholder.png";
                      }}
                    />
                  </div>

                  <div className="p-5 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-xl font-semibold">{r.item.name}</h3>
                        <p className="text-sm text-zinc-400">{r.item.shortDesc}</p>
                      </div>
                      <div className="text-right">
                        <div className="text-sm text-zinc-200">{r.item.price}</div>
                        <div className="text-xs text-zinc-400">{r.item.timeMins} min</div>
                      </div>
                    </div>

                    {typeof r.item.rating === "number" && (
                      <div className="text-sm text-zinc-300">
                        ⭐ {r.item.rating}
                        {r.item.reviewCount ? ` (${r.item.reviewCount})` : ""}
                        {typeof r.item.distanceMeters === "number"
                          ? ` • ${(r.item.distanceMeters / 1609).toFixed(1)} mi`
                          : ""}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {r.item.tags.slice(0, 5).map((t) => (
                        <span
                          key={t}
                          className="text-xs px-2 py-1 rounded-full bg-zinc-900 border border-zinc-800"
                        >
                          {t}
                        </span>
                      ))}
                    </div>

                    <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
                      <p className="text-sm font-medium mb-2">Why this?</p>
                      <ul className="text-sm text-zinc-300 list-disc pl-5 space-y-1">
                        {r.why?.slice(0, 3).map((w, k) => (
                          <li key={k}>{w}</li>
                        ))}
                      </ul>
                    </div>

                    {r.item.yelpUrl && (
                      <div className="pt-2">
                        <a
                          href={r.item.yelpUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-block text-sm font-medium text-blue-400 hover:text-blue-300 underline underline-offset-4"
                          onClick={() => feedback("click", r.item.id)}
                        >
                          View on Yelp →
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </TinderCard>
            ))}
          </div>
        </>
      )}

      {/* Clear History Confirmation Modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 max-w-md w-full">
            <h3 className="text-lg font-semibold mb-2">Clear your history?</h3>
            <p className="text-sm text-zinc-400 mb-6">
              This will reset all your preferences and let you see all options again, including ones you've already skipped.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowClearConfirm(false)}
                className="flex-1 px-4 py-3 rounded-xl bg-zinc-800 border border-zinc-700 hover:bg-zinc-750 transition"
              >
                Cancel
              </button>
              <button
                onClick={clearHistory}
                className="flex-1 px-4 py-3 rounded-xl bg-white text-black font-medium hover:bg-zinc-100 transition"
              >
                Clear history
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
