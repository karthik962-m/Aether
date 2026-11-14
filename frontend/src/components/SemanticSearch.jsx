import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Layers, 
  Sparkles, 
  RefreshCw, 
  Database, 
  ExternalLink, 
  ShieldAlert, 
  AlertTriangle, 
  CheckCircle2, 
  HelpCircle,
  Cpu,
  Info
} from 'lucide-react';
import { semanticSearch, indexSessionVectors, fetchSemanticStatus } from '../api';

export default function SemanticSearch({ activeSession, papers = [] }) {
  const [query, setQuery] = useState('');
  const [topK, setTopK] = useState(5);
  const [filterType, setFilterType] = useState('all');
  const [results, setResults] = useState([]);
  const [searchMeta, setSearchMeta] = useState(null);
  const [loading, setLoading] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    if (activeSession) {
      loadStatus();
    }
  }, [activeSession]);

  async function loadStatus() {
    try {
      const s = await fetchSemanticStatus(activeSession.id);
      setStatus(s);
    } catch (err) {
      console.error(err);
    }
  }

  async function handleIndex() {
    if (!activeSession) return;
    setIndexing(true);
    try {
      const res = await indexSessionVectors(activeSession.id);
      await loadStatus();
      alert(`Indexed ${res.indexed_count} vectors into ChromaDB!`);
    } catch (err) {
      alert(`Indexing failed: ${err.message}`);
    } finally {
      setIndexing(false);
    }
  }

  async function handleSearch(e) {
    if (e) e.preventDefault();
    if (!activeSession || !query.trim()) return;

    setLoading(true);
    try {
      const data = await semanticSearch(activeSession.id, query.trim(), topK, filterType);
      setResults(data.results || []);
      setSearchMeta(data);
      loadStatus(); // refresh status in case auto-indexing happened
    } catch (err) {
      alert(`Search failed: ${err.message}`);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  const sampleQueries = [
    "hallucinations and noise in retrieval generation",
    "computational complexity and scalability bottlenecks",
    "incorporating structural knowledge from external graphs",
    "energy efficiency in neuromorphic spiking networks",
    "benchmarks for reasoning over dense representations"
  ];

  const typeBadges = {
    paper: { label: 'Paper Abstract', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    limitation: { label: 'Author Limitation', color: 'bg-rose-50 text-rose-700 border-rose-200' },
    finding: { label: 'Main Finding', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    method: { label: 'Methodology', color: 'bg-amber-50 text-amber-700 border-amber-200' },
    objective: { label: 'Objective', color: 'bg-teal-50 text-teal-700 border-teal-200' },
    future_work: { label: 'Future Work', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  };

  if (papers.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-12 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto">
          <Layers className="w-7 h-7" />
        </div>
        <div className="max-w-md mx-auto space-y-1">
          <h3 className="font-bold text-slate-800 text-lg">No Papers Available for Embedding</h3>
          <p className="text-slate-500 text-xs leading-relaxed">
            Please ingest literature via Tab 1 before performing semantic vector retrieval.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Search Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2 text-teal-700 text-xs font-semibold uppercase tracking-wider">
              <Database className="w-4 h-4" />
              <span>ChromaDB Vector Store & Dense Neural Embeddings</span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              Semantic Concept & Literature Search
            </h2>
            <p className="text-slate-600 text-sm max-w-2xl">
              Retrieves publications and rhetorical passages based on mathematical concept proximity in 384-dimensional embedding space, even when exact terminology differs.
            </p>
          </div>

          {/* Chroma Status & Index Trigger */}
          <div className="flex flex-col sm:items-end gap-2 shrink-0">
            <div className="flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="font-mono text-[11px]">
                {status ? `${status.indexed_vectors_count} Vectors in ChromaDB` : 'Checking Vector DB...'}
              </span>
            </div>

            <button
              onClick={handleIndex}
              disabled={indexing}
              className="text-[11px] font-semibold text-teal-600 hover:text-teal-700 flex items-center space-x-1"
            >
              <RefreshCw className={`w-3 h-3 ${indexing ? 'animate-spin' : ''}`} />
              <span>{indexing ? 'Indexing Vectors...' : 'Force Re-index Vectors'}</span>
            </button>
          </div>
        </div>

        {/* Search Input Form */}
        <form onSubmit={handleSearch} className="space-y-4">
          <div className="relative">
            <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search concepts, research questions, or methodologies in embedding space..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={loading}
              className="w-full pl-11 pr-4 py-3.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm text-slate-900 bg-slate-50/50 transition font-medium"
            />
          </div>

          {/* Controls: Target Filter, TopK, Submit */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <div className="flex items-center space-x-2">
                <span>Vector Target:</span>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-teal-500 text-xs"
                >
                  <option value="all">All Vectors (Papers + Sections)</option>
                  <option value="paper">Whole Paper Abstracts Only</option>
                  <option value="limitation">Author Limitations Only</option>
                  <option value="finding">Main Findings Only</option>
                  <option value="method">Methodologies Only</option>
                </select>
              </div>

              <div className="flex items-center space-x-2">
                <span>Top Results:</span>
                <select
                  value={topK}
                  onChange={(e) => setTopK(Number(e.target.value))}
                  className="border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-teal-500 text-xs"
                >
                  <option value={3}>Top 3</option>
                  <option value={5}>Top 5</option>
                  <option value={8}>Top 8</option>
                  <option value={12}>Top 12</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 text-white text-xs font-bold flex items-center space-x-2 shadow-sm transition"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Computing Proximity...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Semantic Retrieve</span>
                </>
              )}
            </button>
          </div>

          {/* Sample Query Suggestions */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">Sample Queries:</span>
            {sampleQueries.map((sq, idx) => (
              <button
                type="button"
                key={idx}
                onClick={() => {
                  setQuery(sq);
                }}
                className="text-[11px] px-2.5 py-0.5 rounded-md bg-slate-100 hover:bg-teal-50 hover:text-teal-700 text-slate-600 transition"
              >
                {sq}
              </button>
            ))}
          </div>
        </form>
      </div>

      {/* Scientific Reliability Notice */}
      <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3.5 flex items-start space-x-3 text-amber-950 text-xs">
        <ShieldAlert className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
        <div className="space-y-0.5">
          <span className="font-bold">AETHER Scientific Safeguard:</span>
          <span className="text-amber-800 ml-1">
            Semantic similarity represents linguistic closeness in embedding space. It serves as a discovery aid and does not constitute proof of scientific quality, empirical validity, or novelty.
          </span>
        </div>
      </div>

      {/* Results Header */}
      {searchMeta && (
        <div className="flex items-center justify-between px-1">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Vector Retrieval Matches ({results.length} retrieved)
          </p>
          <span className="text-[11px] text-slate-400 font-mono">
            Model: all-MiniLM-L6-v2 (Cosine Similarity)
          </span>
        </div>
      )}

      {/* Results List */}
      <div className="space-y-4">
        {results.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-10 text-center text-slate-500 text-xs">
            {searchMeta ? (
              <p>No vectors in the active session exceeded the similarity threshold for this query.</p>
            ) : (
              <p>Enter a query above or click one of the sample scientific queries to search the vector index.</p>
            )}
          </div>
        ) : (
          results.map((item) => {
            const badge = typeBadges[item.type] || { label: item.type, color: 'bg-slate-100 text-slate-700 border-slate-200' };
            const scorePct = Math.round(item.score * 100);

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:border-teal-300 transition p-5 sm:p-6 space-y-4"
              >
                {/* Top Bar: Score & Badges */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center space-x-2">
                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${badge.color}`}>
                      {badge.label}
                    </span>

                    {item.context_span && (
                      <span className="text-[10px] text-slate-400 font-mono bg-slate-50 px-2 py-0.5 rounded border border-slate-100">
                        {item.context_span}
                      </span>
                    )}
                  </div>

                  {/* Similarity Score Metric */}
                  <div className="flex items-center space-x-2 bg-slate-50 px-3 py-1 rounded-xl border border-slate-200/70">
                    <span className="text-[11px] font-semibold text-slate-500">Proximity:</span>
                    <span className="font-mono text-xs font-extrabold text-teal-700">{scorePct}%</span>
                    <div className="w-16 h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-teal-500 rounded-full transition-all" 
                        style={{ width: `${Math.min(100, Math.max(0, scorePct))}%` }} 
                      />
                    </div>
                  </div>
                </div>

                {/* Retrieval Rationale Box */}
                <div className="p-3 rounded-xl bg-teal-50/50 border border-teal-100 text-xs text-teal-900 flex items-start space-x-2">
                  <Info className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" />
                  <p className="leading-relaxed">
                    <strong>Retrieval Rationale:</strong> {item.retrieval_rationale}
                  </p>
                </div>

                {/* Matched Text Passage */}
                <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-100 text-xs sm:text-sm text-slate-800 leading-relaxed font-serif">
                  "{item.text}"
                </div>

                {/* Source Paper Metadata */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
                  <div className="flex items-center space-x-2 truncate">
                    <span className="font-semibold text-slate-700">Source Paper:</span>
                    <span className="font-medium text-slate-800 truncate max-w-md" title={item.paper_title}>
                      {item.paper_title}
                    </span>
                    {item.paper_year && (
                      <span className="text-[11px] text-slate-400 font-mono">({item.paper_year})</span>
                    )}
                  </div>

                  {item.paper_doi && (
                    <a
                      href={item.paper_doi.startsWith('http') ? item.paper_doi : `https://doi.org/${item.paper_doi}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-teal-600 hover:text-teal-700 font-semibold text-[11px] flex items-center space-x-1 shrink-0"
                    >
                      <span>View DOI</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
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
