import React, { useState } from 'react';
import { 
  BookOpen, 
  ExternalLink, 
  Trash2, 
  Calendar, 
  Award, 
  Tag, 
  ChevronDown, 
  ChevronUp, 
  Search, 
  Filter,
  FileText,
  AlertCircle
} from 'lucide-react';
import { deletePaper } from '../api';

export default function PaperCorpus({ papers, onPaperDeleted, onSelectPaper }) {
  const [filterText, setFilterText] = useState('');
  const [selectedConcept, setSelectedConcept] = useState('ALL');
  const [expandedAbstracts, setExpandedAbstracts] = useState({});

  function toggleAbstract(id) {
    setExpandedAbstracts(prev => ({ ...prev, [id]: !prev[id] }));
  }

  async function handleDelete(id, title, e) {
    e.stopPropagation();
    if (window.confirm(`Remove "${title.substring(0, 50)}..." from this session?`)) {
      try {
        await deletePaper(id);
        onPaperDeleted();
      } catch (err) {
        alert(err.message);
      }
    }
  }

  // Collect unique concepts across all papers
  const allConcepts = Array.from(
    new Set(papers.flatMap(p => (p.concepts || []).map(c => c.name)))
  ).slice(0, 12);

  // Filter papers
  const filteredPapers = papers.filter(p => {
    const matchesText = 
      p.title.toLowerCase().includes(filterText.toLowerCase()) ||
      (p.abstract || '').toLowerCase().includes(filterText.toLowerCase()) ||
      (p.authors || []).some(a => a.toLowerCase().includes(filterText.toLowerCase()));

    const matchesConcept = 
      selectedConcept === 'ALL' ||
      (p.concepts || []).some(c => c.name === selectedConcept);

    return matchesText && matchesConcept;
  });

  if (papers.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-12 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto">
          <BookOpen className="w-7 h-7" />
        </div>
        <div className="max-w-md mx-auto space-y-1">
          <h3 className="font-bold text-slate-800 text-lg">No Papers in Active Session</h3>
          <p className="text-slate-500 text-xs leading-relaxed">
            Use the "Search & Ingestion" tab to retrieve publications via OpenAlex API or load the curated benchmark dataset to begin exploration.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Corpus Controls & Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by title, author, or keywords within ingested corpus..."
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-800 bg-slate-50/50"
            />
          </div>

          <div className="flex items-center space-x-2 text-xs text-slate-600 shrink-0">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span>Concept:</span>
            <select
              value={selectedConcept}
              onChange={(e) => setSelectedConcept(e.target.value)}
              className="border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-teal-500 text-xs"
            >
              <option value="ALL">All Concepts ({papers.length})</option>
              {allConcepts.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick Concept Tags */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">Frequent Concepts:</span>
          {allConcepts.slice(0, 8).map(c => (
            <button
              key={c}
              onClick={() => setSelectedConcept(selectedConcept === c ? 'ALL' : c)}
              className={`px-2 py-0.5 rounded-md text-[11px] transition ${
                selectedConcept === c
                  ? 'bg-teal-600 text-white font-medium'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between px-1">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          Ingested Literature ({filteredPapers.length} of {papers.length})
        </p>
        <span className="text-[11px] text-slate-400">
          Ranked by Citation Impact
        </span>
      </div>

      {/* Papers List */}
      <div className="space-y-4">
        {filteredPapers.map((paper) => {
          const isExpanded = expandedAbstracts[paper.id];
          const isDemo = paper.raw_metadata?.is_demo_data;
          const abstract = paper.abstract || 'Abstract text unavailable.';
          const abstractPreview = abstract.length > 280 ? abstract.substring(0, 280) + '...' : abstract;

          return (
            <div
              key={paper.id}
              onClick={() => onSelectPaper && onSelectPaper(paper)}
              className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:border-teal-300 hover:shadow-md transition p-5 sm:p-6 space-y-4 cursor-pointer group"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Publication Year */}
                    {paper.publication_year && (
                      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px] font-medium">
                        <Calendar className="w-3 h-3 text-slate-500" />
                        <span>{paper.publication_year}</span>
                      </span>
                    )}

                    {/* Venue */}
                    {paper.venue && (
                      <span className="text-xs text-slate-500 truncate max-w-xs font-medium">
                        {paper.venue}
                      </span>
                    )}

                    {/* Citation Count */}
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200/60 text-amber-800 text-[11px] font-semibold">
                      <Award className="w-3 h-3 text-amber-600" />
                      <span>{paper.citation_count} Citations</span>
                    </span>

                    {/* Scientific Reliability Badges */}
                    {paper.is_abstract_only && (
                      <span className="text-[10px] px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-medium">
                        Abstract-Only Analysis
                      </span>
                    )}

                    {isDemo && (
                      <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-medium">
                        Benchmark Cache
                      </span>
                    )}
                  </div>

                  {/* Title */}
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-teal-700 transition leading-snug">
                    {paper.title}
                  </h3>

                  {/* Authors */}
                  <p className="text-xs text-slate-600">
                    <span className="font-semibold text-slate-700">Authors:</span>{' '}
                    {(paper.authors || []).length > 0
                      ? paper.authors.join(', ')
                      : 'Not reported'}
                  </p>
                </div>

                {/* External Link & Delete */}
                <div className="flex items-center space-x-1.5 shrink-0">
                  {paper.url && (
                    <a
                      href={paper.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="p-2 rounded-xl text-slate-400 hover:text-teal-600 hover:bg-slate-50 transition"
                      title="Open publication in source publisher / DOI"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}

                  <button
                    onClick={(e) => handleDelete(paper.id, paper.title, e)}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                    title="Remove paper from session"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Abstract Body */}
              <div className="text-xs text-slate-700 leading-relaxed bg-slate-50/70 p-3.5 rounded-xl border border-slate-100">
                <p>
                  {isExpanded ? abstract : abstractPreview}
                </p>
                {abstract.length > 280 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleAbstract(paper.id);
                    }}
                    className="mt-2 text-teal-600 hover:text-teal-700 font-semibold text-[11px] flex items-center space-x-1"
                  >
                    <span>{isExpanded ? 'Collapse Abstract' : 'Read Full Abstract'}</span>
                    {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                )}
              </div>

              {/* Concept Tags */}
              {(paper.concepts || []).length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <Tag className="w-3 h-3 text-slate-400 shrink-0" />
                  {paper.concepts.map((c, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center space-x-1 text-[11px] px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600"
                    >
                      <span>{c.name}</span>
                      {c.score && (
                        <span className="text-[9px] text-slate-400 font-mono">
                          {Math.round(c.score * 100)}%
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
