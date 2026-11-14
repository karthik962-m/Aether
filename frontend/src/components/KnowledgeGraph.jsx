import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Network, 
  ZoomIn, 
  ZoomOut, 
  RotateCcw, 
  Info, 
  ExternalLink, 
  Search, 
  Filter, 
  ShieldCheck, 
  AlertTriangle,
  BookOpen,
  Tag,
  Cpu,
  Layers,
  X,
  Sparkles
} from 'lucide-react';
import { fetchKnowledgeGraph, fetchCrossDomainBridges } from '../api';

const TYPE_CONFIG = {
  paper: { label: 'Paper', color: '#6366f1', stroke: '#4338ca', textColor: 'text-indigo-800', bg: 'bg-indigo-50', border: 'border-indigo-200' },
  concept: { label: 'Concept', color: '#0d9488', stroke: '#0f766e', textColor: 'text-teal-800', bg: 'bg-teal-50', border: 'border-teal-200' },
  limitation: { label: 'Author Limitation', color: '#e11d48', stroke: '#be123c', textColor: 'text-rose-800', bg: 'bg-rose-50', border: 'border-rose-200' },
  method: { label: 'Methodology', color: '#d97706', stroke: '#b45309', textColor: 'text-amber-800', bg: 'bg-amber-50', border: 'border-amber-200' },
  finding: { label: 'Finding', color: '#059669', stroke: '#047857', textColor: 'text-emerald-800', bg: 'bg-emerald-50', border: 'border-emerald-200' },
  domain: { label: 'Domain', color: '#334155', stroke: '#1e293b', textColor: 'text-slate-800', bg: 'bg-slate-100', border: 'border-slate-300' },
};

export default function KnowledgeGraph({ activeSession, papers = [] }) {
  const [graphData, setGraphData] = useState({ nodes: [], edges: [], metrics: {} });
  const [bridges, setBridges] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedNode, setSelectedNode] = useState(null);
  const [selectedEdge, setSelectedEdge] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDomain, setSelectedDomain] = useState('ALL');
  
  // Visibility toggles by node type
  const [visibleTypes, setVisibleTypes] = useState({
    paper: true,
    concept: true,
    limitation: true,
    method: true,
    finding: true,
    domain: true,
  });

  // SVG transform state (pan & zoom)
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [startPan, setStartPan] = useState({ x: 0, y: 0 });

  // Simulated node positions (x, y)
  const [positions, setPositions] = useState({});
  const [draggedNode, setDraggedNode] = useState(null);

  const svgRef = useRef(null);

  useEffect(() => {
    if (activeSession) {
      loadGraph();
      loadBridges();
    }
  }, [activeSession]);

  async function loadGraph() {
    setLoading(true);
    try {
      const data = await fetchKnowledgeGraph(activeSession.id);
      setGraphData(data);
      initializePositions(data.nodes);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function loadBridges() {
    try {
      const data = await fetchCrossDomainBridges(activeSession.id);
      setBridges(data.bridges || []);
    } catch (err) {
      console.error(err);
    }
  }

  // Generate organic force-directed initial layout coordinates
  function initializePositions(nodes) {
    const width = 850;
    const height = 550;
    const centerX = width / 2;
    const centerY = height / 2;
    const newPositions = {};

    const domainNodes = nodes.filter(n => n.type === 'domain');
    const paperNodes = nodes.filter(n => n.type === 'paper');
    const otherNodes = nodes.filter(n => n.type !== 'domain' && n.type !== 'paper');

    // Place domains in central circle
    domainNodes.forEach((node, i) => {
      const angle = (i / Math.max(1, domainNodes.length)) * 2 * Math.PI;
      const radius = 90;
      newPositions[node.id] = {
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
      };
    });

    // Place papers in outer ring
    paperNodes.forEach((node, i) => {
      const angle = (i / Math.max(1, paperNodes.length)) * 2 * Math.PI;
      const radius = 210;
      newPositions[node.id] = {
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
      };
    });

    // Place concepts, limitations, and methods in outer orbits
    otherNodes.forEach((node, i) => {
      const angle = (i / Math.max(1, otherNodes.length)) * 2 * Math.PI;
      const radius = 280 + (i % 3) * 35;
      newPositions[node.id] = {
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
      };
    });

    setPositions(newPositions);
    setPan({ x: 0, y: 0 });
    setZoom(1);
  }

  // Filtered nodes & edges based on visibility toggles
  const filteredNodes = useMemo(() => {
    return (graphData.nodes || []).filter(node => {
      if (!visibleTypes[node.type]) return false;
      if (selectedDomain !== 'ALL' && node.type === 'domain' && node.full_label !== selectedDomain) return false;
      return true;
    });
  }, [graphData.nodes, visibleTypes, selectedDomain]);

  const visibleNodeIdSet = useMemo(() => new Set(filteredNodes.map(n => n.id)), [filteredNodes]);

  const filteredEdges = useMemo(() => {
    return (graphData.edges || []).filter(edge => {
      return visibleNodeIdSet.has(edge.source) && visibleNodeIdSet.has(edge.target);
    });
  }, [graphData.edges, visibleNodeIdSet]);

  // Neighborhood map for highlighting when a node is selected
  const neighborhood = useMemo(() => {
    if (!selectedNode) return null;
    const connectedNodeIds = new Set([selectedNode.id]);
    const connectedEdges = [];

    (graphData.edges || []).forEach(e => {
      if (e.source === selectedNode.id) {
        connectedNodeIds.add(e.target);
        connectedEdges.push(e);
      } else if (e.target === selectedNode.id) {
        connectedNodeIds.add(e.source);
        connectedEdges.push(e);
      }
    });

    return { nodeIds: connectedNodeIds, edges: connectedEdges };
  }, [selectedNode, graphData.edges]);

  // Mouse Handlers for Dragging & Panning
  function handleMouseDown(e) {
    if (e.target.tagName === 'svg' || e.target.id === 'graph-bg') {
      setIsPanning(true);
      setStartPan({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  }

  function handleMouseMove(e) {
    if (isPanning) {
      setPan({ x: e.clientX - startPan.x, y: e.clientY - startPan.y });
    } else if (draggedNode) {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const rawX = (e.clientX - rect.left - pan.x) / zoom;
      const rawY = (e.clientY - rect.top - pan.y) / zoom;
      setPositions(prev => ({
        ...prev,
        [draggedNode]: { x: rawX, y: rawY }
      }));
    }
  }

  function handleMouseUp() {
    setIsPanning(false);
    setDraggedNode(null);
  }

  if (papers.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-12 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto">
          <Network className="w-7 h-7" />
        </div>
        <div className="max-w-md mx-auto space-y-1">
          <h3 className="font-bold text-slate-800 text-lg">No Papers Available for Graph Construction</h3>
          <p className="text-slate-500 text-xs leading-relaxed">
            Please ingest literature via Tab 1 before exploring the NetworkX knowledge graph.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Controls Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2 text-teal-700 text-xs font-semibold uppercase tracking-wider">
              <Network className="w-4 h-4" />
              <span>NetworkX Topological Knowledge Graph</span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              Interactive Literature & Concept Graph
            </h2>
            <p className="text-slate-600 text-sm max-w-2xl">
              Explore verifiable multi-relational connections among scientific papers, domain concepts, methodologies, and author-stated limitations. Node sizes scale proportionally to degree centrality.
            </p>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            <button
              onClick={loadGraph}
              disabled={loading}
              className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center space-x-1.5 transition shadow-sm"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Graph</span>
            </button>
          </div>
        </div>

        {/* Metrics Banner */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-1">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
            <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Total Nodes</p>
            <p className="text-xl font-extrabold text-slate-900 font-mono mt-0.5">{graphData.node_count || 0}</p>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
            <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Verifiable Edges</p>
            <p className="text-xl font-extrabold text-slate-900 font-mono mt-0.5">{graphData.edge_count || 0}</p>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
            <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Graph Density</p>
            <p className="text-xl font-extrabold text-teal-700 font-mono mt-0.5">{graphData.metrics?.density || 0}</p>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
            <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Author Limitations</p>
            <p className="text-xl font-extrabold text-rose-700 font-mono mt-0.5">{graphData.metrics?.limitation_nodes || 0}</p>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
            <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Cross-Domain Bridges</p>
            <p className="text-xl font-extrabold text-indigo-700 font-mono mt-0.5">{bridges.length}</p>
          </div>
        </div>

        {/* Filters and Visibility Toggles */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
          {/* Node Type Toggles */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">Node Layers:</span>
            {Object.entries(TYPE_CONFIG).map(([type, cfg]) => {
              const count = graphData.metrics?.[`${type}_nodes`] ?? (graphData.nodes || []).filter(n => n.type === type).length;
              const isVisible = visibleTypes[type];
              return (
                <button
                  key={type}
                  onClick={() => setVisibleTypes(prev => ({ ...prev, [type]: !prev[type] }))}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition flex items-center space-x-1.5 ${
                    isVisible
                      ? `${cfg.bg} ${cfg.textColor} ${cfg.border}`
                      : 'bg-white border-slate-200 text-slate-400 opacity-60'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cfg.color }} />
                  <span>{cfg.label}</span>
                  <span className="text-[10px] font-mono opacity-80">({count})</span>
                </button>
              );
            })}
          </div>

          {/* Search Node */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Find node by name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-800 bg-slate-50/50 focus:outline-none focus:ring-1 focus:ring-teal-500 w-44"
            />
          </div>
        </div>
      </div>

      {/* Main Interactive Graph Viewport */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Canvas Area (3 cols) */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden relative min-h-[550px] flex flex-col">
          {/* Canvas Controls Toolbar */}
          <div className="absolute top-4 left-4 z-10 flex items-center space-x-1 bg-white/95 backdrop-blur-xs p-1 rounded-xl border border-slate-200 shadow-sm">
            <button
              onClick={() => setZoom(z => Math.min(2.5, z + 0.15))}
              className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-600 transition"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={() => setZoom(z => Math.max(0.4, z - 0.15))}
              className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-600 transition"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}
              className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-600 transition"
              title="Reset View"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {/* Interactive SVG */}
          <svg
            ref={svgRef}
            className="w-full h-[550px] cursor-grab active:cursor-grabbing select-none"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
          >
            <defs>
              <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#f1f5f9" strokeWidth="1" />
              </pattern>
              {/* Arrow Marker */}
              <marker
                id="arrowhead"
                markerWidth="8"
                markerHeight="6"
                refX="18"
                refY="3"
                orient="auto"
              >
                <polygon points="0 0, 8 3, 0 6" fill="#94a3b8" />
              </marker>
              <marker
                id="arrowhead-highlight"
                markerWidth="8"
                markerHeight="6"
                refX="18"
                refY="3"
                orient="auto"
              >
                <polygon points="0 0, 8 3, 0 6" fill="#0d9488" />
              </marker>
            </defs>

            {/* Background */}
            <rect id="graph-bg" width="100%" height="100%" fill="url(#grid)" />

            <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
              {/* Edges */}
              {filteredEdges.map((edge, idx) => {
                const sourcePos = positions[edge.source];
                const targetPos = positions[edge.target];
                if (!sourcePos || !targetPos) return null;

                const isHighlighted = neighborhood?.edges.some(
                  e => (e.source === edge.source && e.target === edge.target) || (e.source === edge.target && e.target === edge.source)
                );
                const isSelectedEdge = selectedEdge === edge;

                return (
                  <g key={`edge-${idx}`} onClick={() => setSelectedEdge(edge)} className="cursor-pointer group">
                    <line
                      x1={sourcePos.x}
                      y1={sourcePos.y}
                      x2={targetPos.x}
                      y2={targetPos.y}
                      stroke={isSelectedEdge ? '#0f766e' : isHighlighted ? '#0d9488' : '#cbd5e1'}
                      strokeWidth={isSelectedEdge ? 3 : isHighlighted ? 2.5 : 1.2}
                      strokeDasharray={edge.is_explicit ? 'none' : '4,4'}
                      markerEnd={isSelectedEdge || isHighlighted ? 'url(#arrowhead-highlight)' : 'url(#arrowhead)'}
                      className="transition-all hover:stroke-teal-500 hover:stroke-2"
                    />
                  </g>
                );
              })}

              {/* Nodes */}
              {filteredNodes.map((node) => {
                const pos = positions[node.id];
                if (!pos) return null;

                const cfg = TYPE_CONFIG[node.type] || TYPE_CONFIG.concept;
                const isSelected = selectedNode?.id === node.id;
                const isNeighbor = neighborhood?.nodeIds.has(node.id);
                const matchesSearch = searchQuery && node.full_label.toLowerCase().includes(searchQuery.toLowerCase());

                const opacity = neighborhood && !isNeighbor ? 0.25 : 1.0;

                return (
                  <g
                    key={node.id}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    opacity={opacity}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      setDraggedNode(node.id);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedNode(isSelected ? null : node);
                      setSelectedEdge(null);
                    }}
                    className="cursor-pointer transition-opacity"
                  >
                    {/* Focus halo */}
                    {(isSelected || matchesSearch) && (
                      <circle
                        r={node.size + 6}
                        fill="none"
                        stroke="#0d9488"
                        strokeWidth="2.5"
                        strokeDasharray="3,3"
                        className="animate-spin"
                        style={{ transformOrigin: '0 0' }}
                      />
                    )}

                    {/* Node circle */}
                    <circle
                      r={node.size}
                      fill={cfg.color}
                      stroke={isSelected ? '#ffffff' : cfg.stroke}
                      strokeWidth={isSelected ? 3 : 1.5}
                      className="shadow-sm hover:brightness-110 transition"
                    />

                    {/* Node Label Text */}
                    <text
                      dy={node.size + 13}
                      textAnchor="middle"
                      className="text-[10px] font-medium fill-slate-700 pointer-events-none select-none font-sans"
                    >
                      {node.label}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {/* Sidebar Inspector Panel (1 col) */}
        <div className="space-y-4">
          {/* Edge Evidence Drawer */}
          {selectedEdge && (
            <div className="bg-white rounded-2xl border border-teal-200/90 shadow-sm p-5 space-y-3 animate-in fade-in">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                  {selectedEdge.relation}
                </span>
                <button onClick={() => setSelectedEdge(null)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Verifiable Evidence Passage:</p>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-800 font-serif leading-relaxed mt-1">
                  "{selectedEdge.evidence}"
                </div>
              </div>

              <div className="text-[11px] text-slate-500 space-y-1">
                <p><strong>Source Paper:</strong> {selectedEdge.source_paper_title}</p>
                {selectedEdge.context_span && <p><strong>Span:</strong> {selectedEdge.context_span}</p>}
                <p className="flex items-center space-x-1 text-emerald-700 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{selectedEdge.is_explicit ? 'Explicitly Stated in Source' : 'Cross-Domain Inferred'}</span>
                </p>
              </div>
            </div>
          )}

          {/* Node Inspector Drawer */}
          {selectedNode ? (
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-4 animate-in fade-in">
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div className="space-y-1">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${TYPE_CONFIG[selectedNode.type]?.bg} ${TYPE_CONFIG[selectedNode.type]?.textColor} ${TYPE_CONFIG[selectedNode.type]?.border}`}>
                    {TYPE_CONFIG[selectedNode.type]?.label || selectedNode.type}
                  </span>
                  <h3 className="font-bold text-slate-900 text-sm leading-snug">
                    {selectedNode.full_label}
                  </h3>
                </div>
                <button onClick={() => setSelectedNode(null)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Node Metrics */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 bg-slate-50 rounded-lg">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Centrality</span>
                  <p className="font-mono font-bold text-slate-800">{selectedNode.centrality}</p>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-lg">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Connections</span>
                  <p className="font-mono font-bold text-slate-800">{selectedNode.degree} edges</p>
                </div>
              </div>

              {/* Connected Neighborhood Entities */}
              {neighborhood && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Connected Entities ({neighborhood.nodeIds.size - 1})
                  </p>
                  <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                    {Array.from(neighborhood.nodeIds)
                      .filter(id => id !== selectedNode.id)
                      .map(neighborId => {
                        const nNode = graphData.nodes.find(n => n.id === neighborId);
                        if (!nNode) return null;
                        const nCfg = TYPE_CONFIG[nNode.type] || TYPE_CONFIG.concept;
                        return (
                          <div
                            key={neighborId}
                            onClick={() => setSelectedNode(nNode)}
                            className="p-2 rounded-lg bg-slate-50 hover:bg-teal-50 cursor-pointer transition text-xs flex items-center justify-between"
                          >
                            <div className="truncate mr-2">
                              <span className="font-medium text-slate-800">{nNode.full_label}</span>
                            </div>
                            <span className={`text-[9px] px-1.5 py-0.2 rounded shrink-0 font-medium ${nCfg.bg} ${nCfg.textColor}`}>
                              {nCfg.label}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 text-center space-y-2 text-slate-500 text-xs">
              <Info className="w-6 h-6 text-teal-600 mx-auto" />
              <p className="font-bold text-slate-700">Explore Graph Entities</p>
              <p className="text-[11px] leading-relaxed">
                Click any node to inspect its degree centrality and connected neighborhood. Click any edge to reveal its verbatim evidence passage.
              </p>
            </div>
          )}

          {/* Cross-Domain Bridges List */}
          {bridges.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-3">
              <div className="flex items-center space-x-2">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Interdisciplinary Bridges</h4>
              </div>
              <p className="text-[11px] text-slate-500">Concepts that bridge across multiple distinct scientific domains:</p>
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {bridges.slice(0, 5).map((b, idx) => (
                  <div key={idx} className="p-2 rounded-lg bg-indigo-50/60 border border-indigo-100 text-xs space-y-1">
                    <p className="font-bold text-indigo-950">{b.concept_name}</p>
                    <div className="flex flex-wrap gap-1">
                      {b.connected_domains.map((d, dIdx) => (
                        <span key={dIdx} className="text-[9px] bg-white px-1.5 py-0.2 rounded border border-indigo-200 text-indigo-800">
                          {d}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
