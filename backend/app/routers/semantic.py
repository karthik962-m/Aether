from typing import Optional, Any
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.database import get_db
from app.services.vector_store import (
    index_all_session_papers,
    query_semantic_search,
    get_or_create_collection
)
from app.services.embeddings import is_embedding_fallback
from app import models, schemas

router = APIRouter(prefix="/api/semantic", tags=["semantic"])

class SemanticSearchRequest(BaseModel):
    session_id: str
    query: str = Field(..., min_length=2, description="Semantic concept or natural language query")
    top_k: int = Field(default=5, ge=1, le=25)
    filter_type: Optional[str] = "all"  # "all", "paper", "limitation", "finding", "method"

@router.post("/index/{session_id}")
def index_session(session_id: str, db: Session = Depends(get_db)):
    session_obj = db.query(models.ResearchSession).filter(models.ResearchSession.id == session_id).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Research session not found")
    
    result = index_all_session_papers(db, session_id)
    return result

@router.post("/search")
def search_semantic(req: SemanticSearchRequest, db: Session = Depends(get_db)):
    session_obj = db.query(models.ResearchSession).filter(models.ResearchSession.id == req.session_id).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Research session not found")

    if not req.query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty")

    # Check if this session has indexed vectors; if not, index automatically
    col = get_or_create_collection()
    session_vectors = col.get(where={"session_id": req.session_id}, limit=1)
    if not session_vectors.get("ids"):
        index_all_session_papers(db, req.session_id)

    search_result = query_semantic_search(
        session_id=req.session_id,
        query=req.query,
        top_k=req.top_k,
        filter_type=req.filter_type
    )

    return search_result

@router.get("/status/{session_id}")
def get_semantic_status(session_id: str):
    col = get_or_create_collection()
    data = col.get(where={"session_id": session_id})
    count = len(data.get("ids", []))
    
    return {
        "session_id": session_id,
        "indexed_vectors_count": count,
        "is_fallback": is_embedding_fallback(),
        "embedding_model": "all-MiniLM-L6-v2" if not is_embedding_fallback() else "scikit-learn tfidf fallback",
        "persistent_storage": "ChromaDB (Local Persistent Engine)"
    }
