from datetime import datetime
from typing import Optional, Any
from pydantic import BaseModel, Field, ConfigDict

# --- Research Session Schemas ---
class SessionCreate(BaseModel):
    topic: str = Field(..., min_length=2, max_length=500, description="Research topic or question")

class SessionResponse(BaseModel):
    id: str
    topic: str
    created_at: datetime
    paper_count: int
    status: str

    model_config = ConfigDict(from_attributes=True)

# --- Paper Schemas ---
class PaperConcept(BaseModel):
    id: Optional[str] = None
    name: str
    score: Optional[float] = None
    level: Optional[int] = None

class PaperBase(BaseModel):
    id: str
    openalex_id: Optional[str] = None
    title: str
    authors: list[str] = []
    publication_year: Optional[int] = None
    abstract: Optional[str] = None
    is_abstract_only: bool = True
    doi: Optional[str] = None
    url: Optional[str] = None
    venue: Optional[str] = None
    citation_count: int = 0
    concepts: list[Any] = []

class PaperResponse(PaperBase):
    session_id: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

# --- Extracted Element Schemas ---
class ExtractedElementResponse(BaseModel):
    id: str
    paper_id: str
    element_type: str  # objective, method, finding, limitation, future_work
    text: str
    context_span: Optional[str] = None
    is_explicit: bool
    confidence: float
    keywords: list[str] = []

    model_config = ConfigDict(from_attributes=True)

# --- Candidate Gap Schemas ---
class CandidateGapResponse(BaseModel):
    id: str
    session_id: str
    gap_type: str
    title: str
    description: str
    rationale: str
    supporting_paper_ids: list[str] = []
    evidence_passages: list[Any] = []
    conflicting_paper_ids: list[str] = []
    conflicting_evidence: list[Any] = []
    uncertainties: Optional[str] = None
    suggested_next_steps: Optional[str] = None
    priority_score: float
    created_at: datetime
    validations: list[Any] = []

    model_config = ConfigDict(from_attributes=True)

# --- Validation Review Schemas ---
class ValidationSubmit(BaseModel):
    session_id: str
    gap_id: Optional[str] = None
    hypothesis_id: Optional[str] = None
    novelty_score: int = Field(3, ge=1, le=5)
    significance_score: int = Field(3, ge=1, le=5)
    feasibility_score: int = Field(3, ge=1, le=5)
    evidence_quality_score: int = Field(3, ge=1, le=5)
    status: str = Field("requires_investigation", pattern="^(requires_investigation|accepted_for_study|rejected)$")
    researcher_notes: Optional[str] = None
    reviewer_name: Optional[str] = "Lead Researcher"

class ValidationUpdate(BaseModel):
    novelty_score: Optional[int] = Field(None, ge=1, le=5)
    significance_score: Optional[int] = Field(None, ge=1, le=5)
    feasibility_score: Optional[int] = Field(None, ge=1, le=5)
    evidence_quality_score: Optional[int] = Field(None, ge=1, le=5)
    status: Optional[str] = Field(None, pattern="^(requires_investigation|accepted_for_study|rejected)$")
    researcher_notes: Optional[str] = None
    reviewer_name: Optional[str] = None

class ValidationResponse(BaseModel):
    id: str
    session_id: Optional[str] = None
    gap_id: Optional[str] = None
    hypothesis_id: Optional[str] = None
    novelty_score: int
    significance_score: int
    feasibility_score: int
    evidence_quality_score: int
    status: str
    researcher_notes: Optional[str] = None
    reviewer_name: str
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

# --- Semantic Search Schemas ---
class SemanticSearchRequest(BaseModel):
    session_id: str
    query: str
    top_k: int = 5
    filter_type: Optional[str] = None  # None, "paper", "limitation", "finding", "method"

class SemanticSearchResultItem(BaseModel):
    id: str
    score: float
    type: str
    text: str
    paper_id: str
    paper_title: str
    retrieval_rationale: str

class SemanticSearchResponse(BaseModel):
    query: str
    results: list[SemanticSearchResultItem]
    total_retrieved: int
    disclaimer: str = "Semantic similarity reflects linguistic closeness and does not prove scientific quality or novelty."

# --- Knowledge Graph Schemas ---
class GraphNode(BaseModel):
    id: str
    label: str
    type: str  # paper, concept, method, domain, limitation
    properties: dict[str, Any] = {}

class GraphEdge(BaseModel):
    source: str
    target: str
    relation: str  # STUDIES, APPLIES, IDENTIFIES, BELONGS_TO, CORRELATES_WITH
    weight: float = 1.0
    evidence: Optional[str] = None

class KnowledgeGraphResponse(BaseModel):
    nodes: list[GraphNode]
    edges: list[GraphEdge]
    node_count: int
    edge_count: int
    domains: list[str]

# --- RAG Schemas ---
class RAGRequest(BaseModel):
    session_id: str
    gap_id: Optional[str] = None
    prompt: Optional[str] = None
    focus_domain: Optional[str] = None
    provider: Optional[str] = None  # "builtin", "openai", "gemini", "ollama"

class GroundedCitation(BaseModel):
    paper_id: str
    title: str
    authors: list[str] = []
    publication_year: Optional[int] = None
    doi: Optional[str] = None
    url: Optional[str] = None
    is_abstract_only: bool = True
    cited_passage: str

class RAGResponse(BaseModel):
    id: Optional[str] = None
    gap_id: Optional[str] = None
    research_question: str
    testable_hypothesis: str
    reasoning: Optional[str] = None
    cross_domain_connection: Optional[str] = None
    suggested_methodology: Optional[str] = None
    grounded_citations: list[GroundedCitation] = []
    distinction_statement: Optional[str] = None
    limitations_and_uncertainties: Optional[str] = None
    provider_used: str
    is_llm_generated: bool = False
    evidence_sufficiency_note: str


# --- Metrics Schemas ---
class MetricsResponse(BaseModel):
    total_papers: int
    total_abstracts_analyzed: int
    abstract_only_count: int
    recurring_limitations_detected: int
    contradictory_findings_detected: int
    candidate_gaps_generated: int
    reviewed_gaps_count: int
    accepted_gaps_count: int
    rejected_gaps_count: int
    cross_domain_bridges_identified: int
    session_topic: str
