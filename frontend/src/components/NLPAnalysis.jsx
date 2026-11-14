import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  Sparkles, 
  AlertTriangle, 
  CheckCircle, 
  Cpu, 
  Target, 
  ArrowUpRight, 
  RefreshCw, 
  Filter, 
  Search,
  ExternalLink,
  ShieldCheck,
  HelpCircle
} from 'lucide-react';
import { processSessionNLP, fetchExtractedElements } from '../api';

export default function NLPAnalysis({ activeSession, papers = [] }) {
  const [elements, setElements] = useState([]);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [activeType, setActiveType] = useState('ALL');
  const [explicitFilter, setExplicitFilter] = useState('ALL'); // ALL, explicit, inferred
  const [searchText, setSearchText] = useState('');
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    if (activeSession) {
      loadElements();
    }
  }, [activeSession]);

  async function loadElements() {
    setLoading(true);
    try {
      const data = await fetchExtractedElements(activeSession.id);
      setElements(data);
    } catch (err) {
      console.error(err);
      setElements([]);
    } finally {
      setLoading(false);
    }
  }

  async function handleRunNLP() {
    if (!activeSession) return;
    setProcessing(true);
    try {
      const res = await processSessionNLP(activeSession.id);
      setSummary(res);
      await loadElements();
    } catch (err) {
      alert(`Error extracting sections: ${err.message}`);
    } finally {
      setProcessing(false);
    }
  }

  const limitationsCount = elements.filter(e => e.element_type === 'limitation').length;
  const findingsCount = elements.filter(e => e.element_type === 'finding').length;
  const methodsCount = elements.filter(e => e.element_type === 'method').length;
  const objectivesCount = elements.filter(e => e.element_type === 'objective').length;
  const futureWorkCount = elements.filter(e => e.element_type === 'future_work').length;

  const filteredElements = elements.filter(elem => {
    const matchesType = activeType === 'ALL' || elem.element_type === activeType;
    const matchesExplicit = 
      explicitFilter === 'ALL' ||
      (explicitFilter === 'explicit' && elem.is_explicit) ||
      (explicitFilter === 'inferred' && !elem.is_explicit);
    const matchesSearch = 
      elem.text.toLowerCase().includes(searchText.toLowerCase()) ||
      elem.paper_title.toLowerCase().includes(searchText.toLowerCase()) ||
      (elem.keywords || []).some(k => k.toLowerCase().includes(searchText.toLowerCase()));

    return matchesType && matchesExplicit && matchesSearch;
  });

  const typeConfig = {
    limitation: { label: 'Limitation', color: 'bg-rose-50 text-rose-800 border-rose-200', dot: 'bg-rose-500' },
    finding: { label: 'Finding / Result', color: 'bg-emerald-50 text-emerald-800 border-emerald-200', dot: 'bg-emerald-500' },
    method: { label: 'Methodology', color: 'bg-indigo-50 text-indigo-800 border-indigo-200', dot: 'bg-indigo-500' },
    objective: { label: 'Objective', color: 'bg-teal-50 text-teal-800 border-teal-200', dot: 'bg-teal-500' },
    future_work: { label: 'Future Work', color: 'bg-amber-50 text-amber-800 border-amber-200', dot: 'bg-amber-500' },
  };

  if (papers.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-12 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto">
          <FileText className="w-7 h-7" />
        </div>
        <div className="max-w-md mx-auto space-y-1">
          <h3 className="font-bold text-slate-800 text-lg">No Papers Ingested Yet</h3>
          <p className="text-slate-500 text-xs leading-relaxed">
            Please ingest literature via Tab 1 (Search & Ingestion) before running Section NLP extraction.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Banner & Control */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2 text-teal-700 text-xs font-semibold uppercase tracking-wider">
              <Cpu className="w-4 h-4" />
              <span>Section NLP & Rhetorical Move Classification</span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              Granular Paper Content & Limitation Extraction
            </h2>
            <p className="text-slate-600 text-sm max-w-2xl">
              Deconstructs academic abstracts into author-stated objectives, methodologies, findings, and explicit unresolved limitations. 
              Explicit author statements are rigorously segregated from inferred concepts.
            </p>
          </div>

          <button
            onClick={handleRunNLP}
            disabled={processing}
            className="px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 text-white text-xs font-bold flex items-center justify-center space-x-2 shadow-sm transition shrink-0"
          >
            {processing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Extracting Rhetorical Moves...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>{elements.length > 0 ? 'Re-Run NLP Extraction' : 'Extract Sections Now'}</span>
              </>
            )}
          </button>
        </div>

        {/* Processing Summary Notice */}
        {summary && (
          <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs space-y-1">
            <p className="font-bold flex items-center space-x-2">
              <CheckCircle className="w-4 h-4 text-teal-600" />
              <span>Extraction complete across {summary.papers_processed} papers!</span>
            </p>
            <p className="text-[11px] text-teal-800">
              Extracted {summary.elements_extracted} elements ({summary.explicit_statements_count} explicit author statements, {summary.inferred_statements_count} concept inferences).
            </p>
          </div>
        )}

        {/* Stat Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
          <div 
            onClick={() => setActiveType('limitation')}
            className={`p-3.5 rounded-xl border cursor-pointer transition ${
              activeType === 'limitation' ? 'bg-rose-50 border-rose-300 ring-2 ring-rose-400/20' : 'bg-slate-50 border-slate-200/80 hover:bg-rose-50/50'
            }`}
          >
            <div className="flex items-center justify-between text-rose-800 text-xs font-bold">
              <span>Author Limitations</span>
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            </div>
            <p className="text-2xl font-black text-rose-950 mt-1 font-mono">{limitationsCount}</p>
            <span className="text-[10px] text-rose-700 font-medium">Critical for gap discovery</span>
          </div>

          <div 
            onClick={() => setActiveType('finding')}
            className={`p-3.5 rounded-xl border cursor-pointer transition ${
              activeType === 'finding' ? 'bg-emerald-50 border-emerald-300 ring-2 ring-emerald-400/20' : 'bg-slate-50 border-slate-200/80 hover:bg-emerald-50/50'
            }`}
          >
            <div className="flex items-center justify-between text-emerald-800 text-xs font-bold">
              <span>Main Findings</span>
              <CheckCircle className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-black text-emerald-950 mt-1 font-mono">{findingsCount}</p>
            <span className="text-[10px] text-emerald-700 font-medium">Reported outcomes</span>
          </div>

          <div 
            onClick={() => setActiveType('method')}
            className={`p-3.5 rounded-xl border cursor-pointer transition ${
              activeType === 'method' ? 'bg-indigo-50 border-indigo-300 ring-2 ring-indigo-400/20' : 'bg-slate-50 border-slate-200/80 hover:bg-indigo-50/50'
            }`}
          >
            <div className="flex items-center justify-between text-indigo-800 text-xs font-bold">
              <span>Methodologies</span>
              <Cpu className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="text-2xl font-black text-indigo-950 mt-1 font-mono">{methodsCount}</p>
            <span className="text-[10px] text-indigo-700 font-medium">Frameworks & pipelines</span>
          </div>

          <div 
            onClick={() => setActiveType('objective')}
            className={`p-3.5 rounded-xl border cursor-pointer transition ${
              activeType === 'objective' ? 'bg-teal-50 border-teal-300 ring-2 ring-teal-400/20' : 'bg-slate-50 border-slate-200/80 hover:bg-teal-50/50'
            }`}
          >
            <div className="flex items-center justify-between text-teal-800 text-xs font-bold">
              <span>Objectives</span>
              <Target className="w-4 h-4 text-teal-600" />
            </div>
            <p className="text-2xl font-black text-teal-950 mt-1 font-mono">{objectivesCount}</p>
            <span className="text-[10px] text-teal-700 font-medium">Research intentions</span>
          </div>

          <div 
            onClick={() => setActiveType('future_work')}
            className={`p-3.5 rounded-xl border cursor-pointer transition ${
              activeType === 'future_work' ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-400/20' : 'bg-slate-50 border-slate-200/80 hover:bg-amber-50/50'
            }`}
          >
            <div className="flex items-center justify-between text-amber-800 text-xs font-bold">
              <span>Future Work</span>
              <ArrowUpRight className="w-4 h-4 text-amber-600" />
            </div>
            <p className="text-2xl font-black text-amber-950 mt-1 font-mono">{futureWorkCount}</p>
            <span className="text-[10px] text-amber-700 font-medium">Suggested directions</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search extracted passages, keywords, or paper titles..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-800 bg-slate-50/50"
            />
          </div>

          {/* Explicit vs Inferred filter */}
          <div className="flex items-center space-x-2 text-xs text-slate-600 shrink-0">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
            <span>Origin:</span>
            <select
              value={explicitFilter}
              onChange={(e) => setExplicitFilter(e.target.value)}
              className="border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-teal-500 text-xs"
            >
              <option value="ALL">All Statements ({elements.length})</option>
              <option value="explicit">Explicit Author Statements Only</option>
              <option value="inferred">NLP-Inferred Only</option>
            </select>
          </div>
        </div>

        {/* Section Type Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <button
            onClick={() => setActiveType('ALL')}
            className={`px-3 py-1 rounded-lg text-xs transition font-medium ${
              activeType === 'ALL' ? 'bg-slate-900 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
          >
            All Types ({elements.length})
          </button>
          {Object.entries(typeConfig).map(([type, cfg]) => (
            <button
              key={type}
              onClick={() => setActiveType(type)}
              className={`px-3 py-1 rounded-lg text-xs transition font-medium flex items-center space-x-1.5 ${
                activeType === type ? 'bg-teal-700 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
              <span>{cfg.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Extracted Elements Cards */}
      <div className="space-y-4">
        {filteredElements.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-10 text-center text-slate-500 text-xs">
            {elements.length === 0 ? (
              <div className="space-y-2">
                <p className="font-semibold text-slate-700 text-sm">NLP analysis has not yet been executed on this session.</p>
                <p>Click "Extract Sections Now" above to begin linguistic parsing of the {papers.length} ingested papers.</p>
              </div>
            ) : (
              <p>No elements matching the selected filter.</p>
            )}
          </div>
        ) : (
          filteredElements.map((elem) => {
            const cfg = typeConfig[elem.element_type] || { label: elem.element_type, color: 'bg-slate-100 text-slate-800 border-slate-200' };

            return (
              <div
                key={elem.id}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:border-teal-300 transition p-5 space-y-3"
              >
                {/* Card Top: Type & Origin Badges */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${cfg.color}`}>
                      {cfg.label}
                    </span>

                    {elem.is_explicit ? (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center space-x-1">
                        <ShieldCheck className="w-3 h-3 text-emerald-600" />
                        <span>Explicit Author Statement</span>
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200 flex items-center space-x-1">
                        <HelpCircle className="w-3 h-3 text-purple-600" />
                        <span>NLP Inferred Concept</span>
                      </span>
                    )}

                    <span className="text-[10px] text-slate-400 font-mono bg-slate-50 px-2 py-0.5 rounded border border-slate-100">
                      {elem.context_span}
                    </span>
                  </div>

                  <span className="text-[10px] text-slate-400 font-mono">
                    Confidence: {(elem.confidence * 100).toFixed(0)}%
                  </span>
                </div>

                {/* Verbatim Extracted Sentence */}
                <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-100 text-xs sm:text-sm text-slate-900 leading-relaxed font-serif">
                  "{elem.text}"
                </div>

                {/* Bottom Source Paper & Metadata */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-xs text-slate-500 border-t border-slate-100">
                  <div className="flex items-center space-x-2 truncate">
                    <span className="font-semibold text-slate-700">Source:</span>
                    <span className="truncate max-w-md font-medium text-slate-800" title={elem.paper_title}>
                      {elem.paper_title}
                    </span>
                    {elem.paper_year && (
                      <span className="text-[11px] font-mono text-slate-400">({elem.paper_year})</span>
                    )}
                  </div>

                  <div className="flex items-center space-x-3 shrink-0">
                    {/* Rhetorical cues */}
                    {(elem.keywords || []).length > 0 && (
                      <div className="hidden md:flex items-center space-x-1 text-[10px] text-slate-400">
                        <span>Cues:</span>
                        <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
                          {elem.keywords.slice(0, 2).join(', ')}
                        </span>
                      </div>
                    )}

                    {elem.paper_url && (
                      <a
                        href={elem.paper_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-teal-600 hover:text-teal-700 font-semibold text-[11px] flex items-center space-x-1"
                      >
                        <span>View Publication</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
