const API_BASE = '/api';

export async function checkHealth() {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error(`Health check failed: ${res.statusText}`);
  return res.json();
}

export async function fetchSessions() {
  const res = await fetch(`${API_BASE}/sessions`);
  if (!res.ok) throw new Error(`Failed to fetch sessions: ${res.statusText}`);
  return res.json();
}

export async function createSession(topic) {
  const res = await fetch(`${API_BASE}/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic }),
  });
  if (!res.ok) throw new Error(`Failed to create session: ${res.statusText}`);
  return res.json();
}

export async function searchPapers(sessionId, query, limit = 10, requireAbstract = true, useOfflineFallback = false) {
  const res = await fetch(`${API_BASE}/ingest/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      session_id: sessionId,
      query,
      limit,
      require_abstract: requireAbstract,
      use_offline_fallback: useOfflineFallback
    }),
  });
  if (!res.ok) throw new Error(`Search failed: ${res.statusText}`);
  return res.json();
}

export async function loadSamplePapers(sessionId) {
  const res = await fetch(`${API_BASE}/ingest/sample/${sessionId}`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(`Sample ingestion failed: ${res.statusText}`);
  return res.json();
}

export async function fetchPapers(sessionId) {
  const res = await fetch(`${API_BASE}/papers?session_id=${sessionId}`);
  if (!res.ok) throw new Error(`Failed to fetch papers: ${res.statusText}`);
  return res.json();
}

export async function deletePaper(paperId) {
  const res = await fetch(`${API_BASE}/papers/${paperId}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(`Failed to delete paper: ${res.statusText}`);
  return res.json();
}

export async function processSessionNLP(sessionId) {
  const res = await fetch(`${API_BASE}/nlp/process/${sessionId}`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(`NLP processing failed: ${res.statusText}`);
  return res.json();
}

export async function fetchExtractedElements(sessionId, elementType = null, isExplicit = null) {
  let url = `${API_BASE}/nlp/elements?session_id=${sessionId}`;
  if (elementType) url += `&element_type=${elementType}`;
  if (isExplicit !== null) url += `&is_explicit=${isExplicit}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch extracted elements: ${res.statusText}`);
  return res.json();
}

export async function indexSessionVectors(sessionId) {
  const res = await fetch(`${API_BASE}/semantic/index/${sessionId}`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(`Vector indexing failed: ${res.statusText}`);
  return res.json();
}

export async function semanticSearch(sessionId, query, topK = 5, filterType = 'all') {
  const res = await fetch(`${API_BASE}/semantic/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      session_id: sessionId,
      query,
      top_k: topK,
      filter_type: filterType,
    }),
  });
  if (!res.ok) throw new Error(`Semantic search failed: ${res.statusText}`);
  return res.json();
}

export async function fetchSemanticStatus(sessionId) {
  const res = await fetch(`${API_BASE}/semantic/status/${sessionId}`);
  if (!res.ok) throw new Error(`Failed to fetch semantic status: ${res.statusText}`);
  return res.json();
}

export async function fetchKnowledgeGraph(sessionId) {
  const res = await fetch(`${API_BASE}/graph/${sessionId}`);
  if (!res.ok) throw new Error(`Failed to fetch knowledge graph: ${res.statusText}`);
  return res.json();
}

export async function fetchNodeNeighborhood(sessionId, nodeId) {
  const res = await fetch(`${API_BASE}/graph/${sessionId}/node/${encodeURIComponent(nodeId)}`);
  if (!res.ok) throw new Error(`Failed to fetch node neighborhood: ${res.statusText}`);
  return res.json();
}

export async function fetchCrossDomainBridges(sessionId) {
  const res = await fetch(`${API_BASE}/graph/${sessionId}/bridges`);
  if (!res.ok) throw new Error(`Failed to fetch cross-domain bridges: ${res.statusText}`);
  return res.json();
}

export async function detectSessionGaps(sessionId) {
  const res = await fetch(`${API_BASE}/gaps/detect/${sessionId}`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(`Gap detection failed: ${res.statusText}`);
  return res.json();
}

export async function fetchSessionGaps(sessionId, gapType = null) {
  let url = `${API_BASE}/gaps/${sessionId}`;
  if (gapType) url += `?gap_type=${gapType}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch gaps: ${res.statusText}`);
  return res.json();
}

export async function fetchContradictions(sessionId) {
  const res = await fetch(`${API_BASE}/gaps/${sessionId}/contradictions`);
  if (!res.ok) throw new Error(`Failed to fetch contradictions: ${res.statusText}`);
  return res.json();
}

export async function generateHypothesis(sessionId, gapId = null, prompt = null, provider = 'builtin') {
  const res = await fetch(`${API_BASE}/rag/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      session_id: sessionId,
      gap_id: gapId,
      prompt: prompt,
      provider: provider
    }),
  });
  if (!res.ok) throw new Error(`Hypothesis generation failed: ${res.statusText}`);
  return res.json();
}

export async function fetchHypotheses(sessionId) {
  const res = await fetch(`${API_BASE}/rag/hypotheses/${sessionId}`);
  if (!res.ok) throw new Error(`Failed to fetch hypotheses: ${res.statusText}`);
  return res.json();
}

export async function fetchHypothesis(hypothesisId) {
  const res = await fetch(`${API_BASE}/rag/hypothesis/${hypothesisId}`);
  if (!res.ok) throw new Error(`Failed to fetch hypothesis: ${res.statusText}`);
  return res.json();
}

export async function submitValidation(payload) {
  const res = await fetch(`${API_BASE}/validation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Validation submission failed: ${res.statusText}`);
  }
  return res.json();
}

export async function updateValidation(reviewId, payload) {
  const res = await fetch(`${API_BASE}/validation/${reviewId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Validation update failed: ${res.statusText}`);
  }
  return res.json();
}

export async function fetchSessionValidations(sessionId) {
  const res = await fetch(`${API_BASE}/validation/session/${sessionId}`);
  if (!res.ok) throw new Error(`Failed to fetch session validations: ${res.statusText}`);
  return res.json();
}

export async function fetchValidationReview(reviewId) {
  const res = await fetch(`${API_BASE}/validation/review/${reviewId}`);
  if (!res.ok) throw new Error(`Failed to fetch validation review: ${res.statusText}`);
  return res.json();
}

export async function deleteValidationReview(reviewId) {
  const res = await fetch(`${API_BASE}/validation/review/${reviewId}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(`Failed to delete validation review: ${res.statusText}`);
  return res.json();
}

export default {
  checkHealth,
  fetchSessions,
  createSession,
  searchPapers,
  loadSamplePapers,
  fetchPapers,
  deletePaper,
  processSessionNLP,
  fetchExtractedElements,
  indexSessionVectors,
  semanticSearch,
  fetchSemanticStatus,
  fetchKnowledgeGraph,
  fetchNodeNeighborhood,
  fetchCrossDomainBridges,
  detectSessionGaps,
  fetchSessionGaps,
  fetchContradictions,
  generateHypothesis,
  fetchHypotheses,
  fetchHypothesis,
  submitValidation,
  updateValidation,
  fetchSessionValidations,
  fetchValidationReview,
  deleteValidationReview,
};






