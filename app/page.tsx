"use client";

import { useEffect, useMemo, useState } from "react";
import { v4 as uuidv4 } from "uuid";
import Header from "@/components/Header";
import FiltersBar from "@/components/FiltersBar";
import SwipeDeck from "@/components/SwipeDeck";

export default function Home() {
  const [mode, setMode] = useState<"local" | "athome">("local");
  const [cravingText, setCravingText] = useState("");
  const [filters, setFilters] = useState({
    cheap: false,
    fast: false,
    healthy: false,
    lazy: false,
    surprise: false,
  });

  const [triggerSearch, setTriggerSearch] = useState(0);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);

  const sessionId = useMemo(() => {
    if (typeof window === "undefined") return "server";
    const existing = localStorage.getItem("wsies_session");
    if (existing) return existing;
    const id = uuidv4();
    localStorage.setItem("wsies_session", id);
    return id;
  }, []);

  // Ask for location when in Local mode (Yelp needs lat/lng)
  useEffect(() => {
    if (mode !== "local") return;
    if (!navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        setUserLocation(null);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  }, [mode]);

  // Refresh when mode changes
  useEffect(() => {
    setTriggerSearch((n) => n + 1);
  }, [mode]);

  useEffect(() => {
    if (mode === "local" && userLocation) {
      setTriggerSearch((n) => n + 1);
    }
  }, [mode, userLocation, setTriggerSearch]);

  return (
    <main>
      <Header mode={mode} setMode={setMode} />

      <FiltersBar
        cravingText={cravingText}
        setCravingText={setCravingText}
        filters={filters}
        setFilters={setFilters}
        onSearch={() => setTriggerSearch((n) => n + 1)}
      />

      <SwipeDeck
        sessionId={sessionId}
        cravingText={cravingText}
        mode={mode}
        filters={filters}
        triggerSearch={triggerSearch}
        setTriggerSearch={setTriggerSearch}
        userLocation={userLocation}
      />
    </main>
  );
}