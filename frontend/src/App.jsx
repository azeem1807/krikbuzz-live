import { Radio } from "lucide-react";

export default function App() {
  return (
    <div className="min-h-screen bg-obsidian text-slate-100">
      <header className="border-b border-slate-800/80 bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-accent/15 text-emerald-accent ring-1 ring-emerald-accent/30">
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white">
                Krikbuzz Live — Live Cricket Match Centre
              </h1>
              <p className="font-mono text-xs text-slate-400">
                MATCH: DEMO · IND vs AUS · T20
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-2 rounded-full bg-indigo-accent/15 px-3 py-1 font-mono text-xs font-medium text-indigo-accent ring-1 ring-indigo-accent/30">
            <span className="h-2 w-2 rounded-full bg-emerald-accent" />
            SCAFFOLD READY
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12">
        <div className="card-surface rounded-2xl p-8">
          <p className="font-mono text-xs uppercase tracking-widest text-emerald-accent">
            Step 1 Complete
          </p>
          <h2 className="mt-2 text-2xl font-semibold text-white">
            Workspace Initialized
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Backend (Express, WebSockets, Prisma/PostgreSQL) and frontend (React,
            Vite, Tailwind CSS) scaffolding is in place for the always-live{" "}
            <span className="font-mono text-slate-200">demo</span> cricket match
            centre.
          </p>
        </div>
      </main>
    </div>
  );
}
