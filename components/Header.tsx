import Toggle from "./Toggle";

export default function Header({
  mode,
  setMode,
}: {
  mode: "local" | "athome";
  setMode: (v: "local" | "athome") => void;
}) {
  return (
    <header className="sticky top-0 z-10 bg-zinc-950/80 backdrop-blur border-b border-zinc-800">
      <div className="mx-auto max-w-6xl px-4 py-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">What Should I Eat… Seriously?</h1>
          <p className="text-sm text-zinc-400">Swipe to decide. AI ranks for you.</p>
        </div>

        <Toggle value={mode} left="Local" right="At-home" onChange={setMode} />
      </div>
    </header>
  );
}