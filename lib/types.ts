export type Price = "$" | "$$" | "$$$";
export type FoodSource = "local" | "athome";

export type FoodItem = {
  id: string;
  name: string;
  image: string;
  source: FoodSource;
  price: Price;
  timeMins: number;
  tags: string[];
  cuisines?: string[];
  shortDesc: string;

  rating?: number;
  reviewCount?: number;
  distanceMeters?: number;
  address?: string;
  yelpUrl?: string;
};

export type Craving = {
  temperature: "hot" | "cold" | "any";
  healthiness: "low" | "medium" | "high";
  heaviness: "light" | "medium" | "heavy";
  vibe: "comfort" | "fresh" | "crunchy" | "spicy" | "sweet" | "savory" | "any";
  cuisines: string[];
  freeText: string;
};

export type UserContext = {
  mode: FoodSource;
  budget?: "cheap" | "medium" | "any";
  maxTimeMins?: number;
  effort?: "lazy" | "normal";
  surprise?: boolean;
};

export type SuggestRequest = {
  sessionId: string;
  cravingText: string;
  filters: {
    cheap: boolean;
    fast: boolean;
    healthy: boolean;
    lazy: boolean;
    surprise: boolean;
    mode: FoodSource;
  };
  userLocation?: { lat: number; lng: number };
  forceRefresh?: boolean;
};

export type ScoredItem = {
  item: FoodItem;
  score: number;
  breakdown: Record<string, number>;
  why: string[];
};