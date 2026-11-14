import React, { useState, useEffect } from 'react';
import { 
  CheckCircle2, 
  AlertCircle, 
  XCircle, 
  Star, 
  Save, 
  RotateCw, 
  Trash2, 
  Edit3, 
  FileText, 
  ExternalLink, 
  ShieldCheck, 
  Sparkles, 
  GitFork, 
  Layers, 
  Award, 
  HelpCircle,
  Clock,
  User,
  ArrowRight
} from 'lucide-react';
import { 
  fetchSessionValidations, 
  submitValidation, 
  deleteValidationReview, 
  fetchHypotheses, 
  fetchSessionGaps 
} from '../api';

const STATUS_CONFIG = {
  accepted_for_study: {
    label: 'Accepted for Study',
    bg: 'bg-emerald-50 text-emerald-800 border-emerald-300',
    badge: 'bg-emerald-600 text-white',
    dot: 'bg-emerald-500',
    icon: CheckCircle2,
    desc: 'Candidate opportunity validated as scientifically novel, feasible, and worthy of empirical investigation.'
  },
  requires_investigation: {
    label: 'Requires Investigation',
    bg: 'bg-amber-50 text-amber-800 border-amber-300',
    badge: 'bg-amber-600 text-white',
    dot: 'bg-amber-500',
    icon: AlertCircle,
    desc: 'Preliminary interest, but requires further background reading, feasibility checks, or pilot tests.'
  },
  rejected: {
    label: 'Rejected',
    bg: 'bg-rose-50 text-rose-800 border-rose-300',
    badge: 'bg-rose-600 text-white',
    dot: 'bg-rose-500',
    icon: XCircle,
    desc: 'Excluded from study due to severe feasibility barriers, triviality, or irrelevance.'
  }
};

const CRITERIA_DEFINITIONS = {
  novelty: {
    title: '1. Novelty & Conceptual Originality',
    description: 'Degree to which the proposed inquiry moves beyond incremental extensions into unmapped territory.',
    scale: {
      1: 'Incremental / Well-trodden path',
      2: 'Minor extension of existing literature',
      3: 'Moderately novel combination of concepts',
      4: 'Substantially original interdisciplinary bridge',
      5: 'Groundbreaking paradigm-shifting inquiry'
    }
  },
  significance: {
    title: '2. Scientific Significance & Impact',
    description: 'Potential contribution to academic discourse, theoretical understanding, or high-value applications.',
    scale: {
      1: 'Marginal academic impact',
      2: 'Modest localized contribution',
      3: 'Meaningful domain advancement',
      4: 'High domain impact across multiple subfields',
      5: 'Foundational breakthrough potential'
    }
  },
  feasibility: {
    title: '3. Technical & Resource Feasibility',
    description: 'Pragmatic tractability of conducting the suggested experiments with standard academic compute and datasets.',
    scale: {
      1: 'Prohibitive barrier / intractable resources',
      2: 'High complexity / requires specialized rare infrastructure',
      3: 'Achievable with standard institutional compute / setup',
      4: 'Highly feasible with standard toolkits and data',
      5: 'Turnkey evaluation / immediate execution'
    }
  },
  evidenceQuality: {
    title: '4. Evidence Grounding & Quality',
    description: 'Strength and clarity of supporting passages extracted from peer-reviewed publications.',
    scale: {
      1: 'Isolated or speculative observation',
      2: 'Weak or noisy textual evidence span',
      3: 'Clear empirical finding in at least one paper',
      4: 'Multiple corroborating peer-reviewed citations',
      5: 'High-confidence empirical literature consensus'
    }
  }
};

export default function HumanValidation({ activeSession, papers = [], selectedTarget = null }) {
  const [hypotheses, setHypotheses] = useState([]);
  const [gaps, setGaps] = useState([]);
  const [validations, setValidations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Active Target Selection
  const [targetType, setTargetType] = useState('hypothesis'); // 'hypothesis' or 'gap'
  const [selectedTargetId, setSelectedTargetId] = useState('');

  // Rubric Form State
  const [noveltyScore, setNoveltyScore] = useState(3);
  const [significanceScore, setSignificanceScore] = useState(3);
  const [feasibilityScore, setFeasibilityScore] = useState(3);
  const [evidenceQualityScore, setEvidenceQualityScore] = useState(3);
  const [status, setStatus] = useState('requires_investigation');
  const [researcherNotes, setResearcherNotes] = useState('');
  const [reviewerName, setReviewerName] = useState('Lead Researcher');
  const [existingReviewId, setExistingReviewId] = useState(null);
  const [filterLedgerStatus, setFilterLedgerStatus] = useState('ALL');

  useEffect(() => {
    if (activeSession) {
      loadSessionData();
    }
  }, [activeSession]);

  useEffect(() => {
    if (selectedTarget) {
      handleHandoffTarget(selectedTarget);
    }
  }, [selectedTarget]);

  async function loadSessionData() {
    setLoading(true);
    try {
      const [hypData, gapsData, valData] = await Promise.all([
        fetchHypotheses(activeSession.id).catch(() => []),
        fetchSessionGaps(activeSession.id).catch(() => []),
        fetchSessionValidations(activeSession.id).catch(() => [])
      ]);
      setHypotheses(hypData);
      setGaps(gapsData);
      setValidations(valData);

      // Default target if none active
      if (!selectedTargetId) {
        if (hypData.length > 0) {
          setTargetType('hypothesis');
          selectTarget('hypothesis', hypData[0].id, valData, hypData, gapsData);
        } else if (gapsData.length > 0) {
          setTargetType('gap');
          selectTarget('gap', gapsData[0].id, valData, hypData, gapsData);
        }
      } else {
        // Refresh form state against new valData
        syncFormWithValidation(targetType, selectedTargetId, valData);
      }
    } catch (err) {
      console.error('Failed to load validation session data:', err);
    } finally {
      setLoading(false);
    }
  }

  function handleHandoffTarget(target) {
    if (!target) return;
    if (target.research_question || target.provider_used || target.suggested_methodology) {
      setTargetType('hypothesis');
      selectTarget('hypothesis', target.id, validations, hypotheses, gaps);
    } else if (target.gap_type || target.rationale) {
      setTargetType('gap');
      selectTarget('gap', target.id, validations, hypotheses, gaps);
    } else if (typeof target === 'string') {
      // Could be ID
      const isHyp = hypotheses.some(h => h.id === target);
      if (isHyp) {
        setTargetType('hypothesis');
        selectTarget('hypothesis', target, validations, hypotheses, gaps);
      } else {
        setTargetType('gap');
        selectTarget('gap', target, validations, hypotheses, gaps);
      }
    }
  }

  function selectTarget(type, id, valList = validations, hypList = hypotheses, gapList = gaps) {
    setTargetType(type);
    setSelectedTargetId(id);
    syncFormWithValidation(type, id, valList);
  }

  function syncFormWithValidation(type, id, valList) {
    const existing = (valList || []).find(v => 
      type === 'hypothesis' ? v.hypothesis_id === id : v.gap_id === id
    );

    if (existing) {
      setExistingReviewId(existing.id);
      setNoveltyScore(existing.novelty_score);
      setSignificanceScore(existing.significance_score);
      setFeasibilityScore(existing.feasibility_score);
      setEvidenceQualityScore(existing.evidence_quality_score);
      setStatus(existing.status);
      setResearcherNotes(existing.researcher_notes || '');
      setReviewerName(existing.reviewer_name || 'Lead Researcher');
    } else {
      setExistingReviewId(null);
      setNoveltyScore(3);
      setSignificanceScore(3);
      setFeasibilityScore(3);
      setEvidenceQualityScore(3);
      setStatus('requires_investigation');
      setResearcherNotes('');
    }
  }

  async function handleSaveReview(e) {
    if (e) e.preventDefault();
    if (!activeSession || !selectedTargetId) return;

    setSaving(true);
    setFeedback(null);

    const payload = {
      session_id: activeSession.id,
      gap_id: targetType === 'gap' ? selectedTargetId : null,
      hypothesis_id: targetType === 'hypothesis' ? selectedTargetId : null,
      novelty_score: noveltyScore,
      significance_score: significanceScore,
      feasibility_score: feasibilityScore,
      evidence_quality_score: evidenceQualityScore,
      status: status,
      researcher_notes: researcherNotes.trim() ? researcherNotes.trim() : null,
      reviewer_name: reviewerName.trim() ? reviewerName.trim() : 'Lead Researcher'
    };

    try {
      const saved = await submitValidation(payload);
      setExistingReviewId(saved.id);
      setFeedback({ type: 'success', text: 'Human validation evaluation successfully saved to database.' });
      
      // Refresh validations list
      const updatedList = await fetchSessionValidations(activeSession.id);
      setValidations(updatedList);
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', text: err.message || 'Failed to save validation review' });
    } finally {
      setSaving(false);
      setTimeout(() => setFeedback(null), 4000);
    }
  }

  async function handleDeleteReview(reviewId) {
    if (!window.confirm('Delete this evaluation record from the database?')) return;
    try {
      await deleteValidationReview(reviewId);
      const updated = await fetchSessionValidations(activeSession.id);
      setValidations(updated);
      if (existingReviewId === reviewId) {
        syncFormWithValidation(targetType, selectedTargetId, updated);
      }
    } catch (err) {
      console.error('Delete failed:', err);
    }
  }

  // Get active target object details
  const activeTargetObj = targetType === 'hypothesis'
    ? hypotheses.find(h => h.id === selectedTargetId)
    : gaps.find(g => g.id === selectedTargetId);

  // Compute composite score (average of the 4 criteria)
  const compositeScore = ((noveltyScore + significanceScore + feasibilityScore + evidenceQualityScore) / 4).toFixed(1);

  // Filtered validations list for ledger
  const filteredValidations = validations.filter(v => {
    if (filterLedgerStatus === 'ALL') return true;
    return v.status === filterLedgerStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header and Epistemic Guarantee Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-teal-950 text-white rounded-2xl p-6 shadow-md border border-slate-800">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center space-x-2 px-2.5 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-medium border border-teal-500/30">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Phase 9: Human-in-the-Loop Validation & Decision Ledger</span>
            </div>
            <h2 className="text-xl md:text-2xl font-bold tracking-tight">
              Researcher Opportunity Assessment Board
            </h2>
            <p className="text-xs md:text-sm text-slate-300 max-w-2xl leading-relaxed">
              AETHER generates candidates, but scientific judgment rests with the human researcher. 
              Evaluate research gaps and synthesized hypotheses across a standard 4-axis peer-review rubric.
            </p>
          </div>

          <div className="flex items-center space-x-3 bg-slate-800/80 px-4 py-2 rounded-xl border border-slate-700/60 text-xs text-slate-300">
            <Award className="w-4 h-4 text-amber-400" />
            <div>
              <div className="text-[10px] uppercase font-mono text-slate-400">Evaluated Opportunities</div>
              <div className="font-semibold text-slate-200">
                {validations.length} Reviews Logged
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Left Inspection & Scoring Form (8 cols) + Right Triage Ledger (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Active Target Context & Rubric Scoring Form (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          
          {/* Target Selector Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider font-mono">
                  Evaluate Target:
                </span>
                <div className="flex bg-slate-100 p-0.5 rounded-lg text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => {
                      if (hypotheses.length > 0) {
                        selectTarget('hypothesis', hypotheses[0].id);
                      } else {
                        setTargetType('hypothesis');
                      }
                    }}
                    className={`px-3 py-1 rounded-md transition flex items-center space-x-1.5 ${
                      targetType === 'hypothesis' ? 'bg-white shadow text-teal-800 font-semibold' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                    <span>Hypothesis ({hypotheses.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (gaps.length > 0) {
                        selectTarget('gap', gaps[0].id);
                      } else {
                        setTargetType('gap');
                      }
                    }}
                    className={`px-3 py-1 rounded-md transition flex items-center space-x-1.5 ${
                      targetType === 'gap' ? 'bg-white shadow text-teal-800 font-semibold' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <GitFork className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Candidate Gap ({gaps.length})</span>
                  </button>
                </div>
              </div>

              {/* Status Indicator for Active Target */}
              {existingReviewId ? (
                <div className="flex items-center space-x-1.5 text-xs text-emerald-700 font-medium bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Saved Review Linked (ID: {existingReviewId.slice(0, 8)}...)</span>
                </div>
              ) : (
                <div className="flex items-center space-x-1.5 text-xs text-amber-700 font-medium bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Unsaved Evaluation</span>
                </div>
              )}
            </div>

            {/* Dropdown for specific item in active category */}
            {targetType === 'hypothesis' ? (
              hypotheses.length === 0 ? (
                <div className="p-3 bg-slate-50 text-slate-600 text-xs rounded-xl border border-slate-200">
                  No hypotheses synthesized yet for this session. Go to <strong>Tab 8 (RAG & Hypotheses)</strong> to formulate one.
                </div>
              ) : (
                <select
                  value={selectedTargetId}
                  onChange={(e) => selectTarget('hypothesis', e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {hypotheses.map((h, idx) => (
                    <option key={h.id} value={h.id}>
                      [{idx + 1}] {h.research_question.slice(0, 90)}...
                    </option>
                  ))}
                </select>
              )
            ) : (
              gaps.length === 0 ? (
                <div className="p-3 bg-slate-50 text-slate-600 text-xs rounded-xl border border-slate-200">
                  No candidate gaps found. Run detection in <strong>Tab 6 (Potential Gaps)</strong>.
                </div>
              ) : (
                <select
                  value={selectedTargetId}
                  onChange={(e) => selectTarget('gap', e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {gaps.map((g, idx) => (
                    <option key={g.id} value={g.id}>
                      [{g.gap_type.replace('_', ' ').toUpperCase()}] {g.title.slice(0, 85)}...
                    </option>
                  ))}
                </select>
              )
            )}
          </div>

          {/* Target Evidence Context Card */}
          {activeTargetObj && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider font-mono">
                  {targetType === 'hypothesis' ? 'Synthesized Scientific Hypothesis' : 'Candidate Research Gap Context'}
                </span>
                <span className="text-[10px] text-teal-700 font-mono font-semibold">
                  {targetType === 'hypothesis' 
                    ? `${activeTargetObj.grounded_citations?.length || 0} Grounding Papers`
                    : `Priority Index: ${Math.round((activeTargetObj.priority_score || 0.5) * 100)}%`}
                </span>
              </div>

              {targetType === 'hypothesis' ? (
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 leading-snug">
                    {activeTargetObj.research_question}
                  </h3>
                  <p className="text-xs text-slate-700 italic bg-teal-50/50 p-2.5 rounded-lg border-l-4 border-teal-500">
                    "{activeTargetObj.testable_hypothesis}"
                  </p>
                  {activeTargetObj.suggested_methodology && (
                    <div className="text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200 line-clamp-3">
                      <strong>Methodology:</strong> {activeTargetObj.suggested_methodology}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 leading-snug">
                    {activeTargetObj.title}
                  </h3>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {activeTargetObj.description}
                  </p>
                  <div className="text-[11px] text-teal-900 bg-teal-50/50 p-2.5 rounded-lg border border-teal-200/60">
                    <strong>Rationale:</strong> {activeTargetObj.rationale}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Peer-Review Scoring Rubric Form */}
          <form onSubmit={handleSaveReview} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Human Evaluation Scoring Rubric
                </h3>
                <p className="text-xs text-slate-500">
                  Rate each dimension from 1 (lowest) to 5 (highest).
                </p>
              </div>

              {/* Composite Score Meter */}
              <div className="flex items-center space-x-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
                <span className="text-xs text-slate-500 font-medium">Composite:</span>
                <span className="text-base font-extrabold text-teal-700 font-mono">{compositeScore}</span>
                <span className="text-xs text-slate-400">/ 5.0</span>
              </div>
            </div>

            {/* Rubric Criteria Grids */}
            <div className="space-y-5">
              
              {/* 1. Novelty */}
              <RubricCriterion
                title={CRITERIA_DEFINITIONS.novelty.title}
                description={CRITERIA_DEFINITIONS.novelty.description}
                scale={CRITERIA_DEFINITIONS.novelty.scale}
                value={noveltyScore}
                onChange={setNoveltyScore}
              />

              {/* 2. Significance */}
              <RubricCriterion
                title={CRITERIA_DEFINITIONS.significance.title}
                description={CRITERIA_DEFINITIONS.significance.description}
                scale={CRITERIA_DEFINITIONS.significance.scale}
                value={significanceScore}
                onChange={setSignificanceScore}
              />

              {/* 3. Feasibility */}
              <RubricCriterion
                title={CRITERIA_DEFINITIONS.feasibility.title}
                description={CRITERIA_DEFINITIONS.feasibility.description}
                scale={CRITERIA_DEFINITIONS.feasibility.scale}
                value={feasibilityScore}
                onChange={setFeasibilityScore}
              />

              {/* 4. Evidence Quality */}
              <RubricCriterion
                title={CRITERIA_DEFINITIONS.evidenceQuality.title}
                description={CRITERIA_DEFINITIONS.evidenceQuality.description}
                scale={CRITERIA_DEFINITIONS.evidenceQuality.scale}
                value={evidenceQualityScore}
                onChange={setEvidenceQualityScore}
              />
            </div>

            {/* Decision Status Selector */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider font-mono">
                5. Triage Decision & Study Recommendation
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {Object.entries(STATUS_CONFIG).map(([key, cfg]) => {
                  const isSelected = status === key;
                  const Icon = cfg.icon;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setStatus(key)}
                      className={`p-3 rounded-xl border text-left transition flex flex-col justify-between space-y-1.5 ${
                        isSelected 
                          ? `${cfg.bg} border-2 ring-1 ring-offset-1 ring-slate-400 font-medium shadow-xs` 
                          : 'bg-slate-50/60 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center space-x-2">
                        <Icon className={`w-4 h-4 ${isSelected ? '' : 'text-slate-400'}`} />
                        <span className="text-xs font-bold">{cfg.label}</span>
                      </div>
                      <p className="text-[10px] text-slate-500 leading-tight">
                        {cfg.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Researcher Notes Textarea */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider font-mono">
                6. Qualitative Researcher Notes & Peer Remarks
              </label>
              <textarea
                rows={4}
                value={researcherNotes}
                onChange={(e) => setResearcherNotes(e.target.value)}
                placeholder="Document experimental boundary conditions, potential confounding variables, required datasets, or rationale for acceptance/rejection..."
                className="w-full text-xs bg-slate-50 border border-slate-300 rounded-xl p-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            {/* Reviewer Attribution Name & Submit */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-3 border-t border-slate-100">
              <div className="flex items-center space-x-2">
                <User className="w-4 h-4 text-slate-400" />
                <span className="text-xs text-slate-500 font-medium">Reviewer:</span>
                <input
                  type="text"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  className="text-xs bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1 text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="flex items-center space-x-3">
                {feedback && (
                  <span className={`text-xs font-medium ${feedback.type === 'success' ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {feedback.text}
                  </span>
                )}

                <button
                  type="submit"
                  disabled={saving || !selectedTargetId}
                  className="py-2.5 px-5 bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 text-white text-xs font-semibold rounded-xl shadow-sm transition flex items-center justify-center space-x-2"
                >
                  {saving ? (
                    <>
                      <RotateCw className="w-4 h-4 animate-spin" />
                      <span>Saving Evaluation...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>{existingReviewId ? 'Update Evaluation' : 'Record Evaluation'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

          </form>
        </div>

        {/* Right Column: Triage Decision Ledger (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center space-x-1.5">
                <FileText className="w-3.5 h-3.5 text-teal-600" />
                <span>Decision Ledger ({validations.length})</span>
              </h4>
              <button
                onClick={loadSessionData}
                title="Refresh ledger"
                className="p-1 text-slate-400 hover:text-slate-600 rounded transition"
              >
                <RotateCw className="w-3 h-3" />
              </button>
            </div>

            {/* Filter ledger pills */}
            <div className="flex flex-wrap gap-1 text-[10px] font-medium">
              {['ALL', 'accepted_for_study', 'requires_investigation', 'rejected'].map(st => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterLedgerStatus(st)}
                  className={`px-2 py-0.5 rounded-md transition ${
                    filterLedgerStatus === st
                      ? 'bg-slate-900 text-white font-semibold'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st === 'ALL' ? 'All' : st.replace('_', ' ').replace('_', ' ').slice(0, 8)}
                </button>
              ))}
            </div>

            {filteredValidations.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-4 text-center">
                No recorded evaluations match this filter.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
                {filteredValidations.map(val => {
                  const cfg = STATUS_CONFIG[val.status] || STATUS_CONFIG.requires_investigation;
                  const StatusIcon = cfg.icon;
                  const avgScore = ((val.novelty_score + val.significance_score + val.feasibility_score + val.evidence_quality_score) / 4).toFixed(1);

                  // Find matching target title/question
                  let targetTitle = 'Opportunity Evaluation';
                  if (val.hypothesis_id) {
                    const matchHyp = hypotheses.find(h => h.id === val.hypothesis_id);
                    if (matchHyp) targetTitle = matchHyp.research_question;
                  } else if (val.gap_id) {
                    const matchGap = gaps.find(g => g.id === val.gap_id);
                    if (matchGap) targetTitle = matchGap.title;
                  }

                  const isCurrent = existingReviewId === val.id;

                  return (
                    <div
                      key={val.id}
                      className={`p-3 rounded-xl border text-xs space-y-2 transition ${
                        isCurrent 
                          ? 'bg-teal-50/70 border-teal-300 shadow-xs' 
                          : 'bg-slate-50/60 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border flex items-center space-x-1 ${cfg.bg}`}>
                          <StatusIcon className="w-3 h-3" />
                          <span>{cfg.label}</span>
                        </span>

                        <div className="flex items-center space-x-1 text-[11px] font-mono text-teal-800 font-extrabold bg-white px-2 py-0.5 rounded border border-slate-200">
                          <span>★ {avgScore}</span>
                        </div>
                      </div>

                      <div className="line-clamp-2 font-semibold text-slate-800 leading-snug">
                        {targetTitle}
                      </div>

                      {val.researcherNotes && (
                        <p className="text-[11px] text-slate-600 italic bg-white p-2 rounded-lg border border-slate-100 line-clamp-2">
                          "{val.researcherNotes}"
                        </p>
                      )}

                      <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono pt-1 border-t border-slate-100">
                        <span>{val.reviewer_name} • {new Date(val.updated_at).toLocaleDateString()}</span>
                        <div className="flex items-center space-x-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (val.hypothesis_id) {
                                selectTarget('hypothesis', val.hypothesis_id);
                              } else if (val.gap_id) {
                                selectTarget('gap', val.gap_id);
                              }
                            }}
                            className="p-1 text-teal-700 hover:bg-teal-50 rounded transition"
                            title="Edit this evaluation"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteReview(val.id)}
                            className="p-1 text-rose-500 hover:bg-rose-50 rounded transition"
                            title="Delete this evaluation"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

// Subcomponent: Interactive Rubric Criterion (1-5 Star/Pill Selector)
function RubricCriterion({ title, description, scale, value, onChange }) {
  return (
    <div className="p-3.5 bg-slate-50/70 border border-slate-200 rounded-xl space-y-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
        <div>
          <span className="text-xs font-bold text-slate-900">{title}</span>
          <p className="text-[11px] text-slate-500 leading-tight">{description}</p>
        </div>
        <div className="text-[11px] font-mono text-teal-700 font-bold bg-white px-2 py-0.5 rounded border border-slate-200 shrink-0">
          Score: {value} / 5
        </div>
      </div>

      <div className="grid grid-cols-5 gap-1.5 pt-1">
        {[1, 2, 3, 4, 5].map(score => {
          const isSelected = value === score;
          return (
            <button
              key={score}
              type="button"
              onClick={() => onChange(score)}
              className={`py-1.5 px-2 rounded-lg text-xs font-bold transition flex flex-col items-center justify-center space-y-0.5 ${
                isSelected 
                  ? 'bg-teal-600 text-white shadow-xs scale-102' 
                  : 'bg-white text-slate-700 hover:bg-teal-50 hover:text-teal-900 border border-slate-200'
              }`}
            >
              <div className="flex items-center space-x-1">
                <Star className={`w-3 h-3 ${isSelected ? 'fill-white text-white' : 'text-slate-400'}`} />
                <span>{score}</span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="text-[10px] text-slate-600 font-mono bg-white p-1.5 rounded border border-slate-200/60 text-center">
        {scale[value]}
      </div>
    </div>
  );
}
