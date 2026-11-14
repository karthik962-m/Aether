import React from 'react';
import { BookOpen, Users, Tag, Award, ShieldAlert, Cpu } from 'lucide-react';

export default function MetricsBar({ papers = [] }) {
  const totalPapers = papers.length;
  const completeAbstracts = papers.filter(p => p.abstract && p.abstract.length > 50).length;
  const uniqueAuthors = new Set(papers.flatMap(p => p.authors || [])).size;
  const uniqueConcepts = new Set(papers.flatMap(p => (p.concepts || []).map(c => c.name))).size;
  const totalCitations = papers.reduce((sum, p) => sum + (p.citation_count || 0), 0);
  const avgCitations = totalPapers > 0 ? (totalCitations / totalPapers).toFixed(1) : 0;
  const demoPapers = papers.filter(p => p.raw_metadata?.is_demo_data).length;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center space-x-2 text-slate-400 text-[11px] font-medium">
          <BookOpen className="w-3.5 h-3.5 text-teal-600" />
          <span>Ingested Papers</span>
        </div>
        <p className="text-xl font-extrabold text-slate-900 mt-1 font-mono">{totalPapers}</p>
        <span className="text-[10px] text-slate-400">Total in session</span>
      </div>

      <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center space-x-2 text-slate-400 text-[11px] font-medium">
          <Cpu className="w-3.5 h-3.5 text-blue-600" />
          <span>Decoded Abstracts</span>
        </div>
        <p className="text-xl font-extrabold text-slate-900 mt-1 font-mono">{completeAbstracts}</p>
        <span className="text-[10px] text-slate-400">{totalPapers > 0 ? Math.round((completeAbstracts / totalPapers) * 100) : 0}% coverage</span>
      </div>

      <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center space-x-2 text-slate-400 text-[11px] font-medium">
          <Users className="w-3.5 h-3.5 text-indigo-600" />
          <span>Unique Authors</span>
        </div>
        <p className="text-xl font-extrabold text-slate-900 mt-1 font-mono">{uniqueAuthors}</p>
        <span className="text-[10px] text-slate-400">Across publications</span>
      </div>

      <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center space-x-2 text-slate-400 text-[11px] font-medium">
          <Tag className="w-3.5 h-3.5 text-amber-600" />
          <span>Concepts Mapped</span>
        </div>
        <p className="text-xl font-extrabold text-slate-900 mt-1 font-mono">{uniqueConcepts}</p>
        <span className="text-[10px] text-slate-400">Domain keywords</span>
      </div>

      <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center space-x-2 text-slate-400 text-[11px] font-medium">
          <Award className="w-3.5 h-3.5 text-emerald-600" />
          <span>Avg. Citations</span>
        </div>
        <p className="text-xl font-extrabold text-slate-900 mt-1 font-mono">{avgCitations}</p>
        <span className="text-[10px] text-slate-400">{totalCitations} total citations</span>
      </div>

      <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center space-x-2 text-slate-400 text-[11px] font-medium">
          <ShieldAlert className="w-3.5 h-3.5 text-purple-600" />
          <span>Benchmark Cache</span>
        </div>
        <p className="text-xl font-extrabold text-slate-900 mt-1 font-mono">{demoPapers}</p>
        <span className="text-[10px] text-slate-400">Offline demo works</span>
      </div>
    </div>
  );
}
