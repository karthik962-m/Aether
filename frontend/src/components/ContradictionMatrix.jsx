import React, { useState, useEffect } from 'react';
import { 
  Scale, 
  AlertTriangle, 
  CheckCircle2, 
  RefreshCw, 
  Info, 
  ExternalLink, 
  ArrowRightLeft,
  ShieldAlert,
  Sparkles
} from 'lucide-react';
import { fetchContradictions, detectSessionGaps } from '../api';

export default function ContradictionMatrix({ activeSession, papers = [], onSelectForValidation, onFormulateHypothesis }) {
  const [contradictions, setContradictions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [detecting, setDetecting] = useState(false);

  useEffect(() => {
    if (activeSession) {
      loadContradictions();
    }
  }, [activeSession]);

  async function loadContradictions() {
    setLoading(true);
    try {
      const data = await fetchContradictions(activeSession.id);
      setContradictions(data);
    } catch (err) {
      console.error(err);
      setContradictions([]);
    } finally {
      setLoading(false);
    }
  }

  async function handleRunDetection() {
    if (!activeSession) return;
    setDetecting(true);
    try {
      await detectSessionGaps(activeSession.id);
      await loadContradictions();
    } catch (err) {
      alert(`Contradiction analysis error: ${err.message}`);
    } finally {
      setDetecting(false);
    }
  }

  if (papers.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-12 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
          <Scale className="w-7 h-7" />
        </div>
        <div className="max-w-md mx-auto space-y-1">
          <h3 className="font-bold text-slate-800 text-lg">No Papers Available for Contradiction Analysis</h3>
          <p className="text-slate-500 text-xs leading-relaxed">
            Please ingest publications in Tab 1 before analyzing conflicting scientific findings.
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
            <div className="flex items-center space-x-2 text-amber-700 text-xs font-semibold uppercase tracking-wider">
              <Scale className="w-4 h-4" />
              <span>Divergent Findings & Contradiction Matrix</span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              Cross-Study Scientific Disagreements
            </h2>
            <p className="text-slate-600 text-sm max-w-2xl">
              Identifies publications with divergent outcomes on shared tasks. Scientific progress often emerges from resolving why Study A succeeded where Study B observed a failure mode.
            </p>
          </div>

          <button
            onClick={handleRunDetection}
            disabled={detecting}
            className="px-6 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:bg-slate-300 text-white text-xs font-bold flex items-center justify-center space-x-2 shadow-sm transition shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${detecting ? 'animate-spin' : ''}`} />
            <span>{detecting ? 'Scanning for Divergences...' : 'Scan Contradictions'}</span>
          </button>
        </div>
      </div>

      {/* Epistemic Guardrail Notice */}
      <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3.5 flex items-start space-x-3 text-amber-950 text-xs">
        <ShieldAlert className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
        <div className="space-y-0.5">
          <span className="font-bold">AETHER Epistemic Guardrail:</span>
          <span className="text-amber-800 ml-1">
            Apparent contradictions rarely imply that one study is fraudulent. Instead, they typically uncover unmeasured moderating variables, differing benchmark conditions, or domain-specific sensitivities.
          </span>
        </div>
      </div>

      {/* Contradiction Pairs List */}
      <div className="space-y-6">
        {contradictions.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-12 text-center text-slate-500 text-xs">
            <p className="font-bold text-slate-700 text-sm">No explicit contradictory findings detected in the current corpus.</p>
            <p className="mt-1">
              Click "Scan Contradictions" above to compare findings against reported limitations across publications.
            </p>
          </div>
        ) : (
          contradictions.map((contra) => {
            const supporting = contra.evidence_passages?.[0] || {};
            const conflicting = contra.conflicting_evidence?.[0] || {};

            return (
              <div
                key={contra.id}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 space-y-5"
              >
                {/* Title */}
                <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                      Scientific Divergence
                    </span>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                      {contra.title}
                    </h3>
                  </div>
                  <span className="text-xs font-mono font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                    Priority: {Math.round((contra.priority_score || 0.5) * 100)}%
                  </span>
                </div>

                {/* Side-by-Side Comparison Matrix */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Study A: Positive Finding */}
                  <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2">
                    <div className="flex items-center space-x-1.5 text-emerald-800 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Study A: Reported Efficacy / Finding</span>
                    </div>
                    <p className="text-xs text-slate-900 font-serif italic leading-relaxed bg-white/80 p-3 rounded-lg border border-emerald-100">
                      "{supporting.passage || 'Finding statement'}"
                    </p>
                    <p className="text-[11px] text-emerald-950 font-medium truncate" title={supporting.paper_title}>
                      Source: {supporting.paper_title}
                    </p>
                  </div>

                  {/* Study B: Reported Limitation / Roadblock */}
                  <div className="p-4 rounded-xl bg-rose-50/60 border border-rose-200 space-y-2">
                    <div className="flex items-center space-x-1.5 text-rose-800 text-xs font-bold">
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                      <span>Study B: Reported Roadblock / Limitation</span>
                    </div>
                    <p className="text-xs text-slate-900 font-serif italic leading-relaxed bg-white/80 p-3 rounded-lg border border-rose-100">
                      "{conflicting.passage || 'Limitation statement'}"
                    </p>
                    <p className="text-[11px] text-rose-950 font-medium truncate" title={conflicting.paper_title}>
                      Source: {conflicting.paper_title}
                    </p>
                  </div>
                </div>

                {/* Synthesis & Next Steps */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <div className="flex items-center space-x-1.5 text-slate-800 font-bold">
                    <ArrowRightLeft className="w-4 h-4 text-teal-600" />
                    <span>Scientific Reconciliation Plan & Moderating Variables:</span>
                  </div>
                  <p className="text-slate-700 leading-relaxed text-[11px]">
                    {contra.suggested_next_steps}
                  </p>
                </div>

                {/* Action Footer */}
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  {onFormulateHypothesis && (
                    <button
                      onClick={() => onFormulateHypothesis(contra)}
                      className="px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center space-x-1.5 transition shadow-xs"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Formulate Hypothesis (Tab 8)</span>
                    </button>
                  )}
                  {onSelectForValidation && (
                    <button
                      onClick={() => onSelectForValidation(contra)}
                      className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center space-x-1.5 transition border border-slate-200"
                    >
                      <span>Assess in Validation</span>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
