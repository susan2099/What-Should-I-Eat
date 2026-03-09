"use client";

export default function FiltersBar({
  cravingText,
  setCravingText,
  filters,
  setFilters,
  onSearch,
}: {
  cravingText: string;
  setCravingText: (v: string) => void;
  filters: {
    cheap: boolean;
    fast: boolean;
    healthy: boolean;
    lazy: boolean;
    surprise: boolean;
  };
  setFilters: (f: {
    cheap: boolean;
    fast: boolean;
    healthy: boolean;
    lazy: boolean;
    surprise: boolean;
  }) => void;
  onSearch: () => void;
}) {
  const pill = (key: keyof typeof filters, label: string) => (
    <button
      type="button"
      onClick={() => setFilters({ ...filters, [key]: !filters[key] })}
      className={`text-sm px-3 py-2 rounded-full border transition ${
        filters[key]
          ? "bg-white text-black border-white"
          : "bg-zinc-900 text-zinc-200 border-zinc-800 hover:bg-zinc-800"
      }`}
    >
      {label}
    </button>
  );

  return (
    <section className="mx-auto max-w-6xl px-4 pt-6">
      <div className="flex flex-col gap-3">
        <div className="flex gap-2">
          <input
            value={cravingText}
            onChange={(e) => setCravingText(e.target.value)}
            className="flex-1 rounded-xl bg-zinc-900 border border-zinc-800 px-4 py-3 outline-none focus:ring-2 focus:ring-zinc-700"
            placeholder='Try: "warm, kinda unhealthy, not heavy"'
          />
          <button
            type="button"
            onClick={onSearch}
            className="px-4 py-3 rounded-xl bg-white text-black font-medium"
          >
            Find
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {pill("cheap", "Cheap")}
          {pill("fast", "Fast")}
          {pill("healthy", "Healthy-ish")}
          {pill("lazy", "I’m lazy")}
          {pill("surprise", "Surprise me")}
        </div>
      </div>
    </section>
  );
}