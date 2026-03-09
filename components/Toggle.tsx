"use client";

export default function Toggle({
  value,
  left,
  right,
  onChange,
}: {
  value: "local" | "athome";
  left: string;
  right: string;
  onChange: (v: "local" | "athome") => void;
}) {
  return (
    <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-900 p-1">
      <button
        onClick={() => onChange("local")}
        className={`px-3 py-2 text-sm rounded-lg transition ${
          value === "local" ? "bg-white text-black" : "text-zinc-200 hover:bg-zinc-800"
        }`}
      >
        {left}
      </button>
      <button
        onClick={() => onChange("athome")}
        className={`px-3 py-2 text-sm rounded-lg transition ${
          value === "athome" ? "bg-white text-black" : "text-zinc-200 hover:bg-zinc-800"
        }`}
      >
        {right}
      </button>
    </div>
  );
}