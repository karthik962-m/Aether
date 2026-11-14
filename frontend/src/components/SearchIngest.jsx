import React, { useState } from 'react';
import { Search, Database, Globe, AlertTriangle, CheckCircle, RefreshCw, Info } from 'lucide-react';
import { searchPapers, loadSamplePapers } from '../api';

export default function SearchIngest({ activeSession, onPapersUpdated }) {
  const [query, setQuery] = useState(activeSession?.topic || '');
  const [limit, setLimit] = useState(10);
  const [requireAbstract, setRequireAbstract] = useState(true);
  const [loading, setLoading] = useState(false);
  const [resultStatus, setResultStatus] = useState(null);

  async function handleLiveSearch(e) {
    e.preventDefault();
    if (!activeSession || !query.trim()) return;

    setLoading(true);
    setResultStatus(null);
    try {
      const resp = await searchPapers(activeSession.id, query.trim(), limit, requireAbstract, false);
      setResultStatus(resp);
      onPapersUpdated();
    } catch (err) {
      setResultStatus({
        error: err.message,
        source: 'client_error'
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleLoadOfflineSample() {
    if (!activeSession) return;
    setLoading(true);
    setResultStatus(null);
    try {
      const resp = await loadSamplePapers(activeSession.id);
      setResultStatus({
        ...resp,
        source: 'Curated Benchmark Cache (Offline Fallback)',
        query: 'Pre-cached Benchmark Corpus'
      });
      onPapersUpdated();
    } catch (err) {
      setResultStatus({
        error: err.message,
        source: 'client_error'
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Search Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-6">
        <div>
          <div className="flex items-center space-x-2 text-teal-700 text-xs font-semibold uppercase tracking-wider mb-1.5">
            <Globe className="w-4 h-4" />
            <span>OpenAlex Literature Ingestion Engine</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            Retrieve Scientific Publications for Analysis
          </h2>
          <p className="text-slate-600 text-sm mt-1">
            Query over 250M real academic publications via the OpenAlex API. AETHER reconstructs inverted-index abstracts, deduplicates papers, and extracts structured metadata.
          </p>
        </div>

        <form onSubmit={handleLiveSearch} className="space-y-4">
          <div className="relative">
            <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter research topic, keywords, or research question (e.g., Knowledge Graph RAG, Spiking Neural Networks)..."
              disabled={loading}
              className="w-full pl-11 pr-4 py-3.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm text-slate-900 bg-slate-50/50 transition font-medium"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            {/* Options */}
            <div className="flex items-center space-x-6 text-xs text-slate-600">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireAbstract}
                  onChange={(e) => setRequireAbstract(e.target.checked)}
                  className="rounded border-slate-300 text-teal-600 focus:ring-teal-500 w-4 h-4"
                />
                <span className="font-medium">Filter for complete abstracts</span>
              </label>

              <div className="flex items-center space-x-2">
                <span>Fetch limit:</span>
                <select
                  value={limit}
                  onChange={(e) => setLimit(Number(e.target.value))}
                  className="border border-slate-200 rounded-lg px-2 py-1 bg-white text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-teal-500"
                >
                  <option value={5}>5 papers</option>
                  <option value={10}>10 papers</option>
                  <option value={15}>15 papers</option>
                  <option value={20}>20 papers</option>
                </select>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center space-x-3">
              <button
                type="button"
                onClick={handleLoadOfflineSample}
                disabled={loading}
                className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center space-x-2 transition shadow-sm"
                title="Loads real verified papers from local cache without making external API calls"
              >
                <Database className="w-3.5 h-3.5 text-indigo-600" />
                <span>Load Offline Benchmark Cache</span>
              </button>

              <button
                type="submit"
                disabled={loading || !query.trim()}
                className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 text-white text-xs font-semibold flex items-center space-x-2 shadow-sm transition"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Querying OpenAlex...</span>
                  </>
                ) : (
                  <>
                    <Globe className="w-3.5 h-3.5" />
                    <span>Search Live OpenAlex</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Results Feedback Banner */}
        {resultStatus && (
          <div
            className={`p-4 rounded-xl border text-xs space-y-1.5 transition ${
              resultStatus.error
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : resultStatus.is_demo_data
                ? 'bg-indigo-50 border-indigo-200 text-indigo-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <div className="flex items-center space-x-2 font-semibold text-sm">
              {resultStatus.error ? (
                <>
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Ingestion Notice: {resultStatus.error}</span>
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    Successfully added {resultStatus.papers_added} publication{resultStatus.papers_added !== 1 ? 's' : ''}! (Total in session: {resultStatus.total_session_papers})
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] opacity-90 pl-6">
              <span>Source: <strong className="font-mono">{resultStatus.source}</strong></span>
              {resultStatus.is_demo_data && (
                <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-medium">
                  DEMO / OFFLINE BENCHMARK DATA
                </span>
              )}
              {resultStatus.suggestion && <span>{resultStatus.suggestion}</span>}
            </div>
          </div>
        )}
      </div>

      {/* Scientific Transparency Info Box */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-start space-x-3">
          <Info className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" />
          <div className="text-xs text-slate-600 space-y-1">
            <p className="font-semibold text-slate-800">Abstract Inverted-Index Reconstruction</p>
            <p>
              OpenAlex distributes abstracts as position token maps to comply with publisher licensing. AETHER decodes these tokens into verbatim text paragraphs for NLP feature extraction.
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-start space-x-3">
          <Info className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
          <div className="text-xs text-slate-600 space-y-1">
            <p className="font-semibold text-slate-800">Deterministic Title & DOI Deduplication</p>
            <p>
              Preprints and peer-reviewed conference proceedings with identical titles or matching DOIs are unified to avoid inflating research gap frequency metrics.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
