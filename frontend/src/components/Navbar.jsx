import React from 'react';
import { Sparkles, PlusCircle, BookOpen, Layers } from 'lucide-react';

export default function Navbar({ health, sessions, activeSession, onSelectSession, onOpenNewSessionModal }) {
  const populatedSessions = sessions.filter((s) => s.paper_count > 0);
  const emptySessions = sessions.filter((s) => s.paper_count === 0);

  return (
    <header className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-50 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-teal-500/20">
            <Sparkles className="w-5 h-5 text-slate-950 font-black" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-extrabold text-xl tracking-tight text-white font-mono">AETHER</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30 font-medium font-mono">v1.0</span>
            </div>
            <p className="text-[11px] text-slate-400 -mt-0.5">Research Gap Discovery & Knowledge Exploration</p>
          </div>
        </div>

        {/* Center / Right: Session Selector & Health */}
        <div className="flex items-center space-x-3 sm:space-x-4">
          {sessions.length > 0 && (
            <div className="flex items-center space-x-2 bg-slate-800/90 border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs">
              <BookOpen className="w-3.5 h-3.5 text-teal-400 shrink-0" />
              <select
                value={activeSession?.id || ''}
                onChange={(e) => {
                  const selected = sessions.find((s) => s.id === e.target.value);
                  if (selected) onSelectSession(selected);
                }}
                className="bg-transparent text-slate-200 focus:outline-none cursor-pointer max-w-[200px] sm:max-w-xs truncate font-medium"
              >
                {populatedSessions.length > 0 && emptySessions.length > 0 ? (
                  <>
                    <optgroup label="Research Sessions (with papers)">
                      {populatedSessions.map((s) => (
                        <option key={s.id} value={s.id} className="bg-slate-900 text-slate-200">
                          {s.topic} ({s.paper_count} papers)
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="New / Empty Sessions">
                      {emptySessions.map((s) => (
                        <option key={s.id} value={s.id} className="bg-slate-900 text-slate-400">
                          {s.topic} (0 papers)
                        </option>
                      ))}
                    </optgroup>
                  </>
                ) : (
                  sessions.map((s) => (
                    <option key={s.id} value={s.id} className="bg-slate-900 text-slate-200">
                      {s.topic} ({s.paper_count} papers)
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          <button
            onClick={onOpenNewSessionModal}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold shadow-sm transition"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New Topic</span>
          </button>

          {/* Backend Status */}
          <div className="hidden md:flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-slate-800/80 border border-slate-700 text-xs">
            <span className={`w-2 h-2 rounded-full ${health?.status === 'healthy' ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
            <span className="text-slate-300 font-mono text-[11px]">
              {health?.status === 'healthy' ? `API: OpenAlex (${health.llm_provider})` : 'API: Offline'}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
