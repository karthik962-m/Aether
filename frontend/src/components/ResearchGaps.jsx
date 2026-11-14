import React, { useState, useEffect } from 'react';
import { 
  GitFork, 
  Sparkles, 
  AlertTriangle, 
  CheckCircle2, 
  RefreshCw, 
  Info, 
  ArrowRight, 
  ShieldAlert, 
  ExternalLink, 
  Layers,
  Scale,
  Compass,
  FileText
} from 'lucide-react';
import { detectSessionGaps, fetchSessionGaps } from '../api';

const GAP_TYPE_CONFIG = {
  recurring_limitation: { 
    label: 'Recurring Limitation', 
    color: 'bg-rose-50 text-rose-800 border-rose-200', 
    icon: AlertTriangle,
    dot: 'bg-rose-500'
  },
  contradiction: { 
    label: 'Contradictory Finding', 
    color: 'bg-amber-50 text-amber-800 border-amber-200', 
    icon: Scale,
    dot: 'bg-amber-500'
  },
  structural_hole: { 
    label: 'Structural Hole', 
    color: 'bg-indigo-50 text-indigo-800 border-indigo-200', 
    icon: Compass,
    dot: 'bg-indigo-500'
  },
  sparse_combination: { 
    label: 'Method-Concept Opportunity', 
    color: 'bg-teal-50 text-teal-800 border-teal-200', 
    icon: GitFork,
    dot: 'bg-teal-500'
  },
};

export default function ResearchGaps({ activeSession, papers = [], onSelectForValidation, onFormulateHypothesis }) {
  const [gaps, setGaps] = useState([]);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [activeFilter, setActiveFilter] = useState('ALL');

  useEffect(() => {
    if (activeSession) {
      loadGaps();
    }
  }, [activeSession]);

  async function loadGaps() {
    setLoading(true);
    try {
      const data = await fetchSessionGaps(activeSession.id);
      setGaps(data);
    } catch (err) {
      console.error(err);
      setGaps([]);
    } finally {
      setLoading(false);
    }
  }

  async function handleRunDetection() {
    if (!activeSession) return;
    setRunning(true);
    try {
      const res = await detectSessionGaps(activeSession.id);
      setGaps(res);
    } catch (err) {
      alert(`Gap discovery error: ${err.message}`);
    } finally {
      setRunning(false);
    }
  }

  const filteredGaps = gaps.filter(g => {
    if (activeFilter === 'ALL') return true;
    return g.gap_type === activeFilter;
  });

  const limitationGaps = gaps.filter(g => g.gap_type === 'recurring_limitation');
  const contradictionGaps = gaps.filter(g => g.gap_type === 'contradiction');
  const structuralGaps = gaps.filter(g => g.gap_type === 'structural_hole');
  const combinationGaps = gaps.filter(g => g.gap_type === 'sparse_combination');

  if (papers.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-12 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto">
          <GitFork className="w-7 h-7" />
        </div>
        <div className="max-w-md mx-auto space-y-1">
          <h3 className="font-bold text-slate-800 text-lg">No Literature Ingested</h3>
          <p className="text-slate-500 text-xs leading-relaxed">
            Please ingest publications in Tab 1 before running the research opportunity discovery engine.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2 text-teal-700 text-xs font-semibold uppercase tracking-wider">
              <Compass className="w-4 h-4" />
              <span>Multi-Strategy Opportunity Discovery Engine</span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              Candidate Research Gaps & Opportunities
            </h2>
            <p className="text-slate-600 text-sm max-w-2xl">
              Identifies candidate research directions derived from recurring author-stated bottlenecks, contradictory outcome claims, and underexplored topological structural holes.
            </p>
          </div>

          <button
            onClick={handleRunDetection}
            disabled={running}
            className="px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 text-white text-xs font-bold flex items-center justify-center space-x-2 shadow-sm transition shrink-0"
          >
            {running ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Synthesizing Literature Signals...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>{gaps.length > 0 ? 'Re-Run Gap Discovery' : 'Discover Potential Gaps'}</span>
              </>
            )}
          </button>
        </div>

        {/* Discovery Metrics Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div 
            onClick={() => setActiveFilter('recurring_limitation')}
            className={`p-3.5 rounded-xl border cursor-pointer transition ${
              activeFilter === 'recurring_limitation' ? 'bg-rose-50 border-rose-300 ring-2 ring-rose-400/20' : 'bg-slate-50 border-slate-200/80 hover:bg-rose-50/50'
            }`}
          >
            <div className="flex items-center justify-between text-rose-800 text-xs font-bold">
              <span>Recurring Roadblocks</span>
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            </div>
            <p className="text-2xl font-black text-rose-950 mt-1 font-mono">{limitationGaps.length}</p>
            <span className="text-[10px] text-rose-700 font-medium">Shared across studies</span>
          </div>

          <div 
            onClick={() => setActiveFilter('contradiction')}
            className={`p-3.5 rounded-xl border cursor-pointer transition ${
              activeFilter === 'contradiction' ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-400/20' : 'bg-slate-50 border-slate-200/80 hover:bg-amber-50/50'
            }`}
          >
            <div className="flex items-center justify-between text-amber-800 text-xs font-bold">
              <span>Contradictions</span>
              <Scale className="w-4 h-4 text-amber-600" />
            </div>
            <p className="text-2xl font-black text-amber-950 mt-1 font-mono">{contradictionGaps.length}</p>
            <span className="text-[10px] text-amber-700 font-medium">Divergent findings</span>
          </div>

          <div 
            onClick={() => setActiveFilter('structural_hole')}
            className={`p-3.5 rounded-xl border cursor-pointer transition ${
              activeFilter === 'structural_hole' ? 'bg-indigo-50 border-indigo-300 ring-2 ring-indigo-400/20' : 'bg-slate-50 border-slate-200/80 hover:bg-indigo-50/50'
            }`}
          >
            <div className="flex items-center justify-between text-indigo-800 text-xs font-bold">
              <span>Structural Holes</span>
              <Compass className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="text-2xl font-black text-indigo-950 mt-1 font-mono">{structuralGaps.length}</p>
            <span className="text-[10px] text-indigo-700 font-medium">Underexplored bridges</span>
          </div>

          <div 
            onClick={() => setActiveFilter('sparse_combination')}
            className={`p-3.5 rounded-xl border cursor-pointer transition ${
              activeFilter === 'sparse_combination' ? 'bg-teal-50 border-teal-300 ring-2 ring-teal-400/20' : 'bg-slate-50 border-slate-200/80 hover:bg-teal-50/50'
            }`}
          >
            <div className="flex items-center justify-between text-teal-800 text-xs font-bold">
              <span>Method Combinations</span>
              <GitFork className="w-4 h-4 text-teal-600" />
            </div>
            <p className="text-2xl font-black text-teal-950 mt-1 font-mono">{combinationGaps.length}</p>
            <span className="text-[10px] text-teal-700 font-medium">Missing evaluations</span>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
          <button
            onClick={() => setActiveFilter('ALL')}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition ${
              activeFilter === 'ALL' ? 'bg-slate-900 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
          >
            All Candidate Gaps ({gaps.length})
          </button>
          {Object.entries(GAP_TYPE_CONFIG).map(([type, cfg]) => (
            <button
              key={type}
              onClick={() => setActiveFilter(type)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition flex items-center space-x-1.5 ${
                activeFilter === type ? 'bg-teal-700 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
              <span>{cfg.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Scientific Reliability Notice */}
      <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3.5 flex items-start space-x-3 text-amber-950 text-xs">
        <ShieldAlert className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
        <div className="space-y-0.5">
          <span className="font-bold">AETHER Epistemic Caution:</span>
          <span className="text-amber-800 ml-1">
            All surfaced gaps represent candidate research opportunities requiring human researcher appraisal. A lack of retrieved literature is an exploratory signal within the analyzed corpus, not definitive proof of global novelty.
          </span>
        </div>
      </div>

      {/* Candidate Gap Cards */}
      <div className="space-y-5">
        {filteredGaps.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-12 text-center text-slate-500 text-xs">
            {gaps.length === 0 ? (
              <div className="space-y-2">
                <p className="font-bold text-slate-700 text-sm">No research gaps generated yet.</p>
                <p>Click "Discover Potential Gaps" above to run the 4 discovery algorithms across the active literature corpus.</p>
              </div>
            ) : (
              <p>No candidate gaps matching the active filter.</p>
            )}
          </div>
        ) : (
          filteredGaps.map((gap) => {
            const cfg = GAP_TYPE_CONFIG[gap.gap_type] || { label: gap.gap_type, color: 'bg-slate-100 text-slate-800', icon: GitFork };
            const Icon = cfg.icon;
            const priorityPct = Math.round((gap.priority_score || 0.5) * 100);

            return (
              <div
                key={gap.id}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:border-teal-300 transition p-6 space-y-4"
              >
                {/* Card Top: Type & Priority */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center space-x-2">
                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border flex items-center space-x-1.5 ${cfg.color}`}>
                      <Icon className="w-3.5 h-3.5" />
                      <span>{cfg.label}</span>
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      ID: {gap.id.substring(0, 8)}...
                    </span>
                  </div>

                  {/* Priority / Viability score */}
                  <div className="flex items-center space-x-2 bg-slate-50 px-3 py-1 rounded-xl border border-slate-200/70">
                    <span className="text-[11px] font-semibold text-slate-500">Opportunity Index:</span>
                    <span className="font-mono text-xs font-extrabold text-teal-700">{priorityPct}%</span>
                    <div className="w-16 h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-teal-500 rounded-full transition-all" 
                        style={{ width: `${priorityPct}%` }} 
                      />
                    </div>
                  </div>
                </div>

                {/* Title & Description */}
                <div className="space-y-1.5">
                  <h3 className="text-lg font-bold text-slate-900 leading-snug">
                    {gap.title}
                  </h3>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {gap.description}
                  </p>
                </div>

                {/* Rationale: Why was this flagged? */}
                <div className="p-3.5 rounded-xl bg-teal-50/60 border border-teal-100 text-xs text-teal-950 space-y-1">
                  <div className="flex items-center space-x-1.5 font-bold text-teal-900">
                    <Info className="w-4 h-4 text-teal-700 shrink-0" />
                    <span>Why was this flagged?</span>
                  </div>
                  <p className="leading-relaxed pl-5 text-[11px] text-teal-900">
                    {gap.rationale}
                  </p>
                </div>

                {/* Supporting Evidence Passages */}
                {(gap.evidence_passages || []).length > 0 && (
                  <div className="space-y-2 pt-1">
                    <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Grounding Evidence & Source Passages ({gap.evidence_passages.length}):
                    </p>
                    <div className="space-y-2">
                      {gap.evidence_passages.map((ev, evIdx) => (
                        <div key={evIdx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                          {ev.passage && (
                            <p className="font-serif italic text-slate-800 leading-relaxed">
                              "{ev.passage}"
                            </p>
                          )}
                          <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-500 border-t border-slate-200/60 pt-1">
                            <span className="truncate max-w-md font-medium text-slate-700">
                              Source: {ev.paper_title || 'Analyzed Publication'}
                            </span>
                            {ev.context_span && (
                              <span className="font-mono text-slate-400">{ev.context_span}</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Conflicting Evidence (if Contradiction) */}
                {(gap.conflicting_evidence || []).length > 0 && (
                  <div className="space-y-2 pt-1">
                    <p className="text-[11px] font-bold text-amber-700 uppercase tracking-wider flex items-center space-x-1">
                      <Scale className="w-3.5 h-3.5" />
                      <span>Divergent / Conflicting Study Passage:</span>
                    </p>
                    <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs space-y-1.5">
                      {gap.conflicting_evidence.map((conf, cIdx) => (
                        <div key={cIdx} className="space-y-1">
                          <p className="font-serif italic text-amber-950 leading-relaxed">
                            "{conf.passage}"
                          </p>
                          <p className="text-[11px] text-amber-800 border-t border-amber-200/60 pt-1 font-medium">
                            Source: {conf.paper_title}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Uncertainties & Next Steps Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Uncertainties & Limitations</span>
                    <p className="text-slate-600 text-[11px] leading-relaxed">
                      {gap.uncertainties || 'Subject to experimental variation in broader literature.'}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                    <span className="text-[10px] font-bold text-teal-700 uppercase tracking-wider">Suggested Next Steps</span>
                    <p className="text-slate-700 text-[11px] leading-relaxed">
                      {gap.suggested_next_steps || 'Design a comparative benchmark.'}
                    </p>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  {onFormulateHypothesis && (
                    <button
                      onClick={() => onFormulateHypothesis(gap)}
                      className="px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center space-x-1.5 transition shadow-xs"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Formulate Hypothesis (Tab 8)</span>
                    </button>
                  )}
                  <button
                    onClick={() => onSelectForValidation && onSelectForValidation(gap)}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center space-x-1.5 transition border border-slate-200"
                  >
                    <span>Assess in Validation</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
