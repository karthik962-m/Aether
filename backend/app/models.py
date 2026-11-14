import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Integer, Float, Boolean, Text, JSON, DateTime, ForeignKey
)
from sqlalchemy.orm import relationship
from app.database import Base

def generate_uuid() -> str:
    return str(uuid.uuid4())

def utcnow():
    return datetime.now(timezone.utc)

class ResearchSession(Base):
    __tablename__ = "research_sessions"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    topic = Column(String(500), nullable=False)
    created_at = Column(DateTime, default=utcnow)
    paper_count = Column(Integer, default=0)
    status = Column(String(50), default="active")
    
    # Relationships
    papers = relationship("Paper", back_populates="session", cascade="all, delete-orphan")
    gaps = relationship("CandidateGap", back_populates="session", cascade="all, delete-orphan")
    hypotheses = relationship("GeneratedHypothesis", back_populates="session", cascade="all, delete-orphan")
    validations = relationship("ValidationReview", back_populates="session", cascade="all, delete-orphan")

class Paper(Base):
    __tablename__ = "papers"

    id = Column(String(150), primary_key=True)  # session_id + paper_id unique row key
    openalex_id = Column(String(100), nullable=True)  # Native OpenAlex ID
    session_id = Column(String(36), ForeignKey("research_sessions.id"), nullable=False)
    title = Column(String(1000), nullable=False)
    authors = Column(JSON, default=list)  # list of author names
    publication_year = Column(Integer, nullable=True)
    abstract = Column(Text, nullable=True)
    is_abstract_only = Column(Boolean, default=True)  # True if full-text is not available
    doi = Column(String(500), nullable=True)
    url = Column(String(1000), nullable=True)
    venue = Column(String(500), nullable=True)
    citation_count = Column(Integer, default=0)
    concepts = Column(JSON, default=list)  # OpenAlex concepts/domains
    raw_metadata = Column(JSON, default=dict)
    created_at = Column(DateTime, default=utcnow)

    session = relationship("ResearchSession", back_populates="papers")
    extracted_elements = relationship("ExtractedElement", back_populates="paper", cascade="all, delete-orphan")

class ExtractedElement(Base):
    __tablename__ = "extracted_elements"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    paper_id = Column(String(150), ForeignKey("papers.id"), nullable=False)
    element_type = Column(String(50), nullable=False)  # objective, method, finding, limitation, future_work
    text = Column(Text, nullable=False)
    context_span = Column(String(200), nullable=True)
    is_explicit = Column(Boolean, default=True)  # Stated explicitly by authors vs AI-inferred
    confidence = Column(Float, default=1.0)
    keywords = Column(JSON, default=list)
    created_at = Column(DateTime, default=utcnow)

    paper = relationship("Paper", back_populates="extracted_elements")

class CandidateGap(Base):
    __tablename__ = "candidate_gaps"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    session_id = Column(String(36), ForeignKey("research_sessions.id"), nullable=False)
    gap_type = Column(String(50), nullable=False)  # recurring_limitation, contradiction, structural_hole, sparse_combination, emerging_signal
    title = Column(String(500), nullable=False)
    description = Column(Text, nullable=False)
    rationale = Column(Text, nullable=False)  # Why was this flagged
    supporting_paper_ids = Column(JSON, default=list)
    evidence_passages = Column(JSON, default=list)  # Exact quotes & passages
    conflicting_paper_ids = Column(JSON, default=list)
    conflicting_evidence = Column(JSON, default=list)
    uncertainties = Column(Text, nullable=True)
    suggested_next_steps = Column(Text, nullable=True)
    priority_score = Column(Float, default=0.5)
    created_at = Column(DateTime, default=utcnow)

    session = relationship("ResearchSession", back_populates="gaps")
    validations = relationship("ValidationReview", back_populates="gap", cascade="all, delete-orphan")

class ValidationReview(Base):
    __tablename__ = "validation_reviews"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    session_id = Column(String(36), ForeignKey("research_sessions.id"), nullable=True)
    gap_id = Column(String(36), ForeignKey("candidate_gaps.id"), nullable=True)
    hypothesis_id = Column(String(36), ForeignKey("generated_hypotheses.id"), nullable=True)
    novelty_score = Column(Integer, default=3)  # 1 to 5
    significance_score = Column(Integer, default=3)  # 1 to 5
    feasibility_score = Column(Integer, default=3)  # 1 to 5
    evidence_quality_score = Column(Integer, default=3)  # 1 to 5
    status = Column(String(50), default="requires_investigation")  # requires_investigation, accepted_for_study, rejected
    researcher_notes = Column(Text, nullable=True)
    reviewer_name = Column(String(100), default="Lead Researcher")
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    session = relationship("ResearchSession", back_populates="validations")
    gap = relationship("CandidateGap", back_populates="validations")
    hypothesis = relationship("GeneratedHypothesis", back_populates="validations")

class GeneratedHypothesis(Base):
    __tablename__ = "generated_hypotheses"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    session_id = Column(String(36), ForeignKey("research_sessions.id"), nullable=False)
    gap_id = Column(String(36), nullable=True)
    research_question = Column(Text, nullable=False)
    testable_hypothesis = Column(Text, nullable=False)
    reasoning = Column(Text, nullable=True)
    cross_domain_connection = Column(Text, nullable=True)
    suggested_methodology = Column(Text, nullable=True)
    limitations_and_uncertainties = Column(Text, nullable=True)
    grounded_citations = Column(JSON, default=list)  # Verified papers cited
    provider_used = Column(String(50), default="builtin")
    created_at = Column(DateTime, default=utcnow)

    session = relationship("ResearchSession", back_populates="hypotheses")
    validations = relationship("ValidationReview", back_populates="hypothesis", cascade="all, delete-orphan")
