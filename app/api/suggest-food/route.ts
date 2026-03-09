import { NextResponse } from "next/server";
import { FOODS } from "@/data/foods";
import { parseCravingStructured } from "@/lib/openai";
import { getPrefs, getSeenFoodIds, getRecentlySeenFoodIds } from "@/lib/store";
import { buildWhyLines, scoreItems } from "@/lib/scoring";
import type { FoodItem, SuggestRequest, UserContext } from "@/lib/types";

const YELP_SEARCH_URL = "https://api.yelp.com/v3/businesses/search";

function clampPriceToEnum(p?: string): "$" | "$$" | "$$$" {
  if (p === "$") return "$";
  if (p === "$$") return "$$";
  if (p === "$$$") return "$$$";
  return "$$";
}

function tagsFromYelp(categories: Array<{ alias: string; title: string }>, name: string): string[] {
  const t: string[] = [];
  const lower = (name || "").toLowerCase();
  const cat = categories.map((c) => (c.title || "").toLowerCase()).join(" ");

  if (cat.includes("soup") || lower.includes("pho") || lower.includes("ramen")) t.push("Hot");
  if (cat.includes("sushi") || cat.includes("salad")) t.push("Fresh");
  if (cat.includes("dessert") || cat.includes("boba") || lower.includes("boba")) t.push("Sweet");
  if (cat.includes("fried") || lower.includes("fried") || lower.includes("crispy")) t.push("Crunchy");

  if (cat.includes("vegan") || cat.includes("vegetarian")) t.push("Healthy-ish");
  if (cat.includes("fast") || cat.includes("pizza") || cat.includes("sandwiches")) t.push("Fast");

  if (!t.includes("Hot") && !t.includes("Fresh") && !t.includes("Sweet")) t.push("Savory");
  return [...new Set(t)];
}

async function yelpSearch(args: {
  term: string;
  lat: number;
  lng: number;
  price?: string;
  openNow?: boolean;
  limit?: number;
}) {
  const apiKey = process.env.YELP_API_KEY;
  if (!apiKey) throw new Error("Missing YELP_API_KEY");

  const params = new URLSearchParams();
  params.set("term", args.term);
  params.set("latitude", String(args.lat));
  params.set("longitude", String(args.lng));
  params.set("categories", "restaurants,food");
  params.set("limit", String(args.limit ?? 24));
  params.set("sort_by", "best_match");
  if (args.price) params.set("price", args.price);
  if (args.openNow) params.set("open_now", "true");

  const url = `${YELP_SEARCH_URL}?${params.toString()}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${apiKey}` },
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Yelp error ${res.status}: ${text}`);
  }

  return res.json();
}

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as SuggestRequest | null;
  if (!body) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const { sessionId, cravingText, filters, userLocation } = body;
  const forceRefresh = body.forceRefresh === true;

  const craving = await parseCravingStructured(cravingText || "");
  const prefs = getPrefs(sessionId);

  const ctx: UserContext = {
    mode: filters.mode,
    budget: filters.cheap ? "cheap" : "any",
    maxTimeMins: filters.fast ? 20 : undefined,
    effort: filters.lazy ? "lazy" : "normal",
    surprise: filters.surprise,
  };

  let candidates: FoodItem[] = [];

  if (filters.mode === "athome") {
    let unseen: FoodItem[];
    
    if (forceRefresh) {
      // Force refresh: show everything except items seen in the last 2 minutes
      const justNowSeen = getRecentlySeenFoodIds(sessionId, 2);
      unseen = FOODS.filter((f) => !justNowSeen.has(f.id));
      if (unseen.length < 6) {
        unseen = FOODS.slice(); // If somehow they saw everything in 2 min, show all
      }
    } else {
      // Normal mode: filter based on interaction history
      // Get permanently seen items (liked, skipped, or clicked)
      const permanentlySeen = getSeenFoodIds(sessionId);
      
      // Get recently shown items (within last 5 minutes) to avoid immediate repeats
      const recentlySeen = getRecentlySeenFoodIds(sessionId, 5);
      
      // Filter out permanently seen items first
      unseen = FOODS.filter((f) => !permanentlySeen.has(f.id));
      
      // If we have enough unseen items, also filter out recently seen ones
      if (unseen.length >= 12) {
        const unseenAndNotRecent = unseen.filter((f) => !recentlySeen.has(f.id));
        if (unseenAndNotRecent.length >= 6) {
          unseen = unseenAndNotRecent;
        }
      }
      
      // If user has seen almost everything, be more lenient
      if (unseen.length < 6) {
        // Get items not seen in last 15 minutes
        const notVeryRecentlySeen = getRecentlySeenFoodIds(sessionId, 15);
        const lessRecent = FOODS.filter((f) => !notVeryRecentlySeen.has(f.id));
        
        if (lessRecent.length >= 6) {
          unseen = lessRecent;
        } else {
          // Get items not seen in last 2 minutes (just don't show the EXACT cards they just saw)
          const justNowSeen = getRecentlySeenFoodIds(sessionId, 2);
          const notJustNow = FOODS.filter((f) => !justNowSeen.has(f.id));
          
          if (notJustNow.length >= 6) {
            unseen = notJustNow;
          } else {
            // If they've truly exhausted everything very recently, just shuffle the full list
            unseen = FOODS.slice();
          }
        }
      }
    }

    // Shuffle so it doesn't feel same-y
    candidates = shuffle(unseen);
  } else {
    // Yelp mode
    if (!userLocation?.lat || !userLocation?.lng) {
      // If no location permission, fall back to at-home
      candidates = shuffle(FOODS.slice());
    } else {
      const term =
        craving.cuisines?.[0] ||
        (craving.vibe !== "any" ? craving.vibe : "") ||
        (craving.temperature === "hot" ? "soup" : "") ||
        "food";

      const price = filters.cheap ? "1,2" : undefined;

      const yelp = await yelpSearch({
        term,
        lat: userLocation.lat,
        lng: userLocation.lng,
        price,
        openNow: true,
        limit: 24,
      });

      const businesses = Array.isArray(yelp?.businesses) ? yelp.businesses : [];

      candidates = businesses.map((b: any): FoodItem => {
        const cats = Array.isArray(b.categories) ? b.categories : [];
        const cuisines = cats.map((c: any) => c.title).filter(Boolean);

        const dist = typeof b.distance === "number" ? b.distance : undefined;
        const timeMins = dist ? Math.max(10, Math.min(45, Math.round(dist / 250))) : 25;

        const image =
          typeof b.image_url === "string" && b.image_url.trim().length > 0
            ? b.image_url
            : "/placeholder.png";

        return {
          id: `yelp-${b.id}`,
          name: b.name ?? "Restaurant",
          image,
          source: "local",
          price: clampPriceToEnum(b.price),
          timeMins,
          tags: tagsFromYelp(cats, b.name ?? ""),
          cuisines,
          shortDesc: b.location?.address1
            ? `${b.location.address1}${b.location.city ? `, ${b.location.city}` : ""}`
            : "Nearby option",
          rating: typeof b.rating === "number" ? b.rating : undefined,
          reviewCount: typeof b.review_count === "number" ? b.review_count : undefined,
          distanceMeters: dist,
          address: b.location?.display_address?.join(", "),
          yelpUrl: b.url,
        };
      });
    }
  }

  // Apply filters consistently
  if (filters.healthy) {
    candidates = candidates.filter(
      (f) => f.tags.includes("Fresh") || f.tags.includes("Light") || f.tags.includes("Healthy-ish")
    );
  }
  if (filters.fast) {
    candidates = candidates.filter((f) => f.timeMins <= 30);
  }
  if (filters.lazy) {
    candidates = candidates.filter((f) => f.timeMins <= 25 || f.tags.includes("Fast"));
  }
  if (filters.cheap) {
    candidates = candidates.filter((f) => f.price === "$" || f.price === "$$");
  }

  const scored = scoreItems(candidates, craving, ctx, prefs).slice(0, 12);

  return NextResponse.json({
    craving,
    results: scored.map((s) => ({
      item: s.item,
      score: s.score,
      why: buildWhyLines(s),
      breakdown: s.breakdown,
    })),
  });
}