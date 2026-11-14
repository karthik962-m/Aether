import React, { useState } from 'react';
import { X, Sparkles, BookOpen } from 'lucide-react';
import { createSession } from '../api';

export default function NewSessionModal({ isOpen, onClose, onSessionCreated }) {
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!topic.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const created = await createSession(topic.trim());
      onSessionCreated(created);
      setTopic('');
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const suggestions = [
    "Knowledge Graph Retrieval Augmented Generation",
    "Spiking Neural Networks in Edge Computing",
    "Multi-Modal Graph Representation for Drug Discovery",
    "Reinforcement Learning for Autonomous Drone Navigation",
    "Explainable AI in Clinical Diagnostic Decision Support"
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div 
        className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-50 flex items-center justify-center text-teal-600">
              <Sparkles className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-slate-900 text-base">New Research Topic Session</h3>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">Research Topic or Guiding Question</label>
            <input
              type="text"
              placeholder="e.g. Graph Neural Networks for Protein Design..."
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium"
              disabled={loading}
              autoFocus
            />
          </div>

          {error && <p className="text-xs text-rose-600">{error}</p>}

          <div className="space-y-1.5 pt-1">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Example Scientific Topics:</p>
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((s, idx) => (
                <button
                  type="button"
                  key={idx}
                  onClick={() => setTopic(s)}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 hover:text-teal-700 text-slate-600 text-left transition"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-medium hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !topic.trim()}
              className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 text-white text-xs font-semibold shadow-sm transition"
            >
              {loading ? 'Creating...' : 'Create Research Session'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
