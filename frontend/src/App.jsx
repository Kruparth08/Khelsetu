import { version as reactVersion } from 'react';

function App() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 px-4">
      <section className="w-full max-w-xl rounded-2xl border border-emerald-500/20 bg-slate-900/80 p-8 shadow-2xl backdrop-blur">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Phase 1: Project Setup
        </div>

        <h1 className="mt-4 text-4xl font-bold tracking-tight text-white">
          KhelSetu
        </h1>
        <p className="mt-2 text-lg text-slate-300">
          Sports Event Management and E-Commerce Platform
        </p>

        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
          <p className="text-sm font-semibold text-emerald-400">
            Frontend Setup Successful
          </p>
          <p className="text-sm text-slate-400">
            React Version:{' '}
            <span className="font-mono text-slate-200">{reactVersion}</span>
          </p>
        </div>
      </section>
    </main>
  );
}

export default App;
