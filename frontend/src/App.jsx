import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  Search, 
  BookOpen, 
  FileText, 
  Network, 
  GitFork, 
  HelpCircle, 
  CheckCircle2, 
  AlertCircle,
  Activity,
  Layers,
  ArrowRight,
  Database,
  Grid,
  Scale
} from 'lucide-react';
import { checkHealth, fetchSessions, fetchPapers } from './api';
import Navbar from './components/Navbar';
import MetricsBar from './components/MetricsBar';
import SearchIngest from './components/SearchIngest';
import PaperCorpus from './components/PaperCorpus';
import PaperDetailModal from './components/PaperDetailModal';
import NewSessionModal from './components/NewSessionModal';
import NLPAnalysis from './components/NLPAnalysis';
import SemanticSearch from './components/SemanticSearch';
import KnowledgeGraph from './components/KnowledgeGraph';
import ResearchGaps from './components/ResearchGaps';
import ContradictionMatrix from './components/ContradictionMatrix';
import RAGGenerator from './components/RAGGenerator';
import HumanValidation from './components/HumanValidation';

export default function App() {
  const [health, setHealth] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [papers, setPapers] = useState([]);
  const [loadingPapers, setLoadingPapers] = useState(false);
  const [selectedPaper, setSelectedPaper] = useState(null);
  const [isNewSessionOpen, setIsNewSessionOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('ingest');
  const [selectedGapIdForRAG, setSelectedGapIdForRAG] = useState(null);
  const [selectedValidationTarget, setSelectedValidationTarget] = useState(null);

  useEffect(() => {
    initApp();
  }, []);

  useEffect(() => {
    if (activeSession) {
      loadPapersForSession(activeSession.id);
    }
  }, [activeSession]);

  async function initApp() {
    try {
      const h = await checkHealth();
      setHealth(h);
    } catch (err) {
      console.error(err);
      setHealth({ status: 'offline', error: err.message });
    }

    try {
      const s = await fetchSessions();
      setSessions(s);
      if (s.length > 0) {
        // Prioritize: 1) Last selected session in localStorage, 2) Most recent session with papers, 3) First session
        const savedSessionId = localStorage.getItem('aether_active_session_id');
        const matched = savedSessionId ? s.find((sess) => sess.id === savedSessionId) : null;
        const sessionToSelect = matched || s.find((sess) => sess.paper_count > 0) || s[0];
        setActiveSession(sessionToSelect);
        if (sessionToSelect?.id) {
          localStorage.setItem('aether_active_session_id', sessionToSelect.id);
        }
      }
    } catch (err) {
      console.error(err);
    }
  }

  async function loadPapersForSession(sessionId) {
    setLoadingPapers(true);
    try {
      const p = await fetchPapers(sessionId);
      setPapers(p);
    } catch (err) {
      console.error(err);
      setPapers([]);
    } finally {
      setLoadingPapers(false);
    }
  }

  function handlePapersUpdated() {
    if (activeSession) {
      loadPapersForSession(activeSession.id);
      // Also refresh sessions to update paper_count
      fetchSessions().then(setSessions);
    }
  }

  function handleSelectSession(session) {
    setActiveSession(session);
    if (session?.id) {
      localStorage.setItem('aether_active_session_id', session.id);
    }
  }

  const tabs = [
    { id: 'ingest', label: '1. Search & Ingestion', icon: Search, badge: papers.length },
    { id: 'corpus', label: '2. Literature Corpus', icon: BookOpen, badge: papers.length },
    { id: 'nlp', label: '3. Section NLP Analysis', icon: FileText },
    { id: 'semantic', label: '4. Semantic Search', icon: Layers },
    { id: 'graph', label: '5. Knowledge Graph', icon: Network },
    { id: 'gaps', label: '6. Potential Gaps', icon: GitFork },
    { id: 'contradictions', label: '7. Contradiction Matrix', icon: Scale },
    { id: 'rag', label: '8. RAG & Hypotheses', icon: Sparkles },
    { id: 'validation', label: '9. Human Validation', icon: CheckCircle2 },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800 selection:bg-teal-500 selection:text-white">
      {/* Navigation Header */}
      <Navbar
        health={health}
        sessions={sessions}
        activeSession={activeSession}
        onSelectSession={handleSelectSession}
        onOpenNewSessionModal={() => setIsNewSessionOpen(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Scientific Integrity Protocol Alert */}
        <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3.5 flex items-start space-x-3 text-amber-950 text-xs">
          <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
          <div className="space-y-0.5">
            <span className="font-bold">AETHER Scientific Integrity Protocol:</span>
            <span className="text-amber-800 ml-1">
              Discovered opportunities are candidate research gaps grounded in retrieved literature. AI inferences are separated from explicit author statements, citations are strictly un-fabricated, and all hypotheses remain subject to human validation.
            </span>
          </div>
        </div>

        {/* Active Session & Metrics Header */}
        {activeSession && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <p className="text-[11px] font-semibold text-teal-700 uppercase tracking-wider font-mono">
                  Active Research Topic Session
                </p>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  {activeSession.topic}
                </h1>
              </div>
              <div className="flex items-center space-x-2 text-xs text-slate-500">
                <span>Session ID:</span>
                <span className="font-mono bg-slate-100 px-2 py-0.5 rounded text-slate-700 text-[10px]">
                  {activeSession.id.substring(0, 8)}...
                </span>
              </div>
            </div>

            {/* Empirical Metrics Bar */}
            <MetricsBar papers={papers} />
          </div>
        )}

        {/* Dashboard Navigation Tabs */}
        <div className="border-b border-slate-200 overflow-x-auto scrollbar-none">
          <nav className="flex space-x-1 sm:space-x-2">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center space-x-2 py-3 px-3.5 border-b-2 font-medium text-xs whitespace-nowrap transition ${
                    isActive
                      ? 'border-teal-600 text-teal-700 font-semibold'
                      : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-teal-600' : 'text-slate-400'}`} />
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-600 font-mono text-[10px]">
                      {tab.badge}
                    </span>
                  )}
                  {tab.phase && (
                    <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-400 font-normal">
                      {tab.phase}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Tab View Content */}
        <div className="pt-2">
          {activeTab === 'ingest' && (
            <SearchIngest
              activeSession={activeSession}
              onPapersUpdated={handlePapersUpdated}
            />
          )}

          {activeTab === 'corpus' && (
            <PaperCorpus
              papers={papers}
              onPaperDeleted={handlePapersUpdated}
              onSelectPaper={setSelectedPaper}
            />
          )}

          {activeTab === 'nlp' && (
            <NLPAnalysis
              activeSession={activeSession}
              papers={papers}
            />
          )}

          {activeTab === 'semantic' && (
            <SemanticSearch
              activeSession={activeSession}
              papers={papers}
            />
          )}

          {activeTab === 'graph' && (
            <KnowledgeGraph
              activeSession={activeSession}
              papers={papers}
            />
          )}

          {activeTab === 'gaps' && (
            <ResearchGaps
              activeSession={activeSession}
              papers={papers}
              onSelectForValidation={(gap) => {
                setSelectedValidationTarget(gap);
                setActiveTab('validation');
              }}
              onFormulateHypothesis={(gap) => {
                setSelectedGapIdForRAG(gap.id);
                setActiveTab('rag');
              }}
            />
          )}

          {activeTab === 'contradictions' && (
            <ContradictionMatrix
              activeSession={activeSession}
              papers={papers}
              onSelectForValidation={(gap) => {
                setSelectedValidationTarget(gap);
                setActiveTab('validation');
              }}
              onFormulateHypothesis={(gap) => {
                setSelectedGapIdForRAG(gap.id);
                setActiveTab('rag');
              }}
            />
          )}

          {activeTab === 'rag' && (
            <RAGGenerator
              activeSession={activeSession}
              papers={papers}
              initialGapId={selectedGapIdForRAG}
              onSelectForValidation={(hyp) => {
                setSelectedValidationTarget(hyp);
                setActiveTab('validation');
              }}
            />
          )}

          {activeTab === 'validation' && (
            <HumanValidation
              activeSession={activeSession}
              papers={papers}
              selectedTarget={selectedValidationTarget}
            />
          )}

          {/* Upcoming Phase Placeholders */}
          {activeTab !== 'ingest' && activeTab !== 'corpus' && activeTab !== 'nlp' && activeTab !== 'semantic' && activeTab !== 'graph' && activeTab !== 'gaps' && activeTab !== 'contradictions' && activeTab !== 'rag' && activeTab !== 'validation' && (
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="max-w-md mx-auto space-y-2">
                <h3 className="font-bold text-slate-800 text-base">
                  {tabs.find(t => t.id === activeTab)?.label}
                </h3>
                <p className="text-slate-500 text-xs leading-relaxed">
                  This feature module connects directly to the {papers.length} scientific papers ingested in this session. 
                  Ready for implementation in {tabs.find(t => t.id === activeTab)?.phase}.
                </p>
                <button
                  onClick={() => setActiveTab('corpus')}
                  className="mt-2 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 transition"
                >
                  View Ingested Literature Corpus ({papers.length})
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Detail Modal */}
      {selectedPaper && (
        <PaperDetailModal
          paper={selectedPaper}
          onClose={() => setSelectedPaper(null)}
        />
      )}

      {/* New Session Modal */}
      <NewSessionModal
        isOpen={isNewSessionOpen}
        onClose={() => setIsNewSessionOpen(false)}
        onSessionCreated={(s) => {
          setSessions([s, ...sessions]);
          handleSelectSession(s);
          setActiveTab('ingest');
        }}
      />

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 text-center text-xs text-slate-500 mt-12">
        <p>AETHER — Academic Research Opportunity Discovery Platform &bull; Built with FastAPI, React & OpenAlex</p>
      </footer>
    </div>
  );
}
