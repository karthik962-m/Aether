import React from 'react';
import { X, ExternalLink, Calendar, Award, Tag, BookOpen, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function PaperDetailModal({ paper, onClose }) {
  if (!paper) return null;

  const isDemo = paper.raw_metadata?.is_demo_data;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-6 border-b border-slate-100 flex items-start justify-between gap-4 bg-slate-50/50">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200 font-mono font-semibold">
                OpenAlex ID: {paper.openalex_id || paper.id}
              </span>
              {paper.is_abstract_only && (
                <span className="text-[10px] px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-medium">
                  Abstract-Only Analysis
                </span>
              )}
              {isDemo && (
                <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-medium">
                  Curated Benchmark Fallback
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold text-slate-900 leading-snug">
              {paper.title}
            </h2>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 text-xs text-slate-700">
          {/* Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-100">
            <div>
              <p className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">Year</p>
              <p className="font-semibold text-slate-800 text-sm mt-0.5">{paper.publication_year || 'Unknown'}</p>
            </div>
            <div>
              <p className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">Citations</p>
              <p className="font-semibold text-slate-800 text-sm mt-0.5">{paper.citation_count} cited</p>
            </div>
            <div>
              <p className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">Venue / Journal</p>
              <p className="font-semibold text-slate-800 truncate mt-0.5" title={paper.venue}>{paper.venue || 'Scientific Journal'}</p>
            </div>
          </div>

          {/* Authors */}
          <div>
            <h4 className="font-bold text-slate-900 mb-1">Authors</h4>
            <p className="text-slate-600 leading-relaxed">
              {(paper.authors || []).length > 0 ? paper.authors.join(', ') : 'Authors not explicitly indexed'}
            </p>
          </div>

          {/* Full Abstract */}
          <div>
            <h4 className="font-bold text-slate-900 mb-1.5 flex items-center justify-between">
              <span>Scientific Abstract</span>
              <span className="text-[10px] text-slate-400 font-normal">Reconstructed from Inverted Index</span>
            </h4>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 leading-relaxed text-slate-800 whitespace-pre-wrap">
              {paper.abstract || 'Abstract text was not provided in the publication metadata.'}
            </div>
          </div>

          {/* Scientific Concepts Hierarchy */}
          {(paper.concepts || []).length > 0 && (
            <div>
              <h4 className="font-bold text-slate-900 mb-2">Indexed Concepts & Domains</h4>
              <div className="flex flex-wrap gap-2">
                {paper.concepts.map((c, idx) => (
                  <div key={idx} className="px-2.5 py-1 rounded-lg bg-teal-50 border border-teal-200/80 text-teal-900 flex items-center space-x-1.5">
                    <span className="font-medium">{c.name}</span>
                    {c.score && (
                      <span className="text-[10px] text-teal-600 font-mono">
                        {(c.score * 100).toFixed(0)}%
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Scientific Reliability Reminder */}
          <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-900 flex items-start space-x-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
            <p className="text-[11px] leading-relaxed">
              <strong>Scope Notice:</strong> This analysis is grounded in the published abstract and OpenAlex metadata. Any deeper full-paper claims are subject to researcher manual verification.
            </p>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div className="text-[11px] text-slate-400">
            {paper.doi ? `DOI: ${paper.doi}` : 'No DOI registered'}
          </div>

          <div className="flex items-center space-x-3">
            {paper.url && (
              <a
                href={paper.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-medium text-xs flex items-center space-x-1.5 shadow-sm transition"
              >
                <span>Read Original Work</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-medium transition"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
