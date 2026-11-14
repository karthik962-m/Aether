from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.database import get_db
from app.services.ingestion import (
    fetch_openalex_papers,
    load_offline_sample_papers,
    persist_papers_to_session
)
from app import models, schemas

router = APIRouter(prefix="/api/ingest", tags=["ingest"])

class IngestSearchRequest(BaseModel):
    session_id: str
    query: str = Field(..., min_length=2)
    limit: int = Field(default=10, ge=1, le=25)
    require_abstract: bool = True
    use_offline_fallback: bool = False

@router.post("/search")
def ingest_papers(req: IngestSearchRequest, db: Session = Depends(get_db)):
    session_obj = db.query(models.ResearchSession).filter(models.ResearchSession.id == req.session_id).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Research session not found")

    # If offline fallback requested explicitly
    if req.use_offline_fallback:
        papers_data = load_offline_sample_papers()
        if not papers_data:
            raise HTTPException(status_code=500, detail="Offline benchmark cache is not available")
        added, count_added = persist_papers_to_session(db, req.session_id, papers_data)
        return {
            "session_id": req.session_id,
            "query": req.query,
            "source": "Curated Benchmark Cache (Offline Fallback)",
            "is_demo_data": True,
            "papers_added": count_added,
            "total_session_papers": session_obj.paper_count,
            "papers": [schemas.PaperResponse.model_validate(p) for p in added]
        }

    # Live OpenAlex Search
    result = fetch_openalex_papers(
        query=req.query,
        limit=req.limit,
        require_abstract=req.require_abstract
    )

    if result.get("error"):
        # If live retrieval failed, return informative error
        return {
            "session_id": req.session_id,
            "query": req.query,
            "source": "openalex_error",
            "error": result["error"],
            "suggestion": "OpenAlex network failure or rate limit. You can use the Curated Benchmark fallback.",
            "papers_added": 0,
            "total_session_papers": session_obj.paper_count,
            "papers": []
        }

    raw_papers = result.get("papers", [])
    if not raw_papers:
        return {
            "session_id": req.session_id,
            "query": req.query,
            "source": "live_openalex",
            "papers_added": 0,
            "total_session_papers": session_obj.paper_count,
            "message": "No publications matching this query with complete abstracts were found on OpenAlex.",
            "papers": []
        }

    added, count_added = persist_papers_to_session(db, req.session_id, raw_papers)

    return {
        "session_id": req.session_id,
        "query": req.query,
        "source": "Live OpenAlex API",
        "is_demo_data": False,
        "papers_added": count_added,
        "total_session_papers": session_obj.paper_count,
        "papers": [schemas.PaperResponse.model_validate(p) for p in added]
    }

@router.post("/sample/{session_id}")
def load_sample_to_session(session_id: str, db: Session = Depends(get_db)):
    """Convenience endpoint to load verified benchmark papers into the session."""
    session_obj = db.query(models.ResearchSession).filter(models.ResearchSession.id == session_id).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Research session not found")

    papers_data = load_offline_sample_papers()
    if not papers_data:
        raise HTTPException(status_code=500, detail="Offline benchmark cache is empty")

    added, count_added = persist_papers_to_session(db, session_id, papers_data)

    return {
        "session_id": session_id,
        "source": "Curated Benchmark Cache (Offline Fallback)",
        "is_demo_data": True,
        "papers_added": count_added,
        "total_session_papers": session_obj.paper_count,
        "disclaimer": "These papers are authentic historical OpenAlex publications pre-cached for guaranteed offline evaluation."
    }
