from typing import Optional, Any
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.database import get_db
from app.services.text_processor import (
    process_all_session_papers,
    process_and_persist_paper_elements
)
from app import models, schemas

router = APIRouter(prefix="/api/nlp", tags=["nlp"])

class ExtractedElementWithPaper(schemas.ExtractedElementResponse):
    paper_title: str
    paper_doi: Optional[str] = None
    paper_year: Optional[int] = None
    paper_url: Optional[str] = None
    is_abstract_only: bool = True

@router.post("/process/{session_id}")
def process_session_nlp(session_id: str, db: Session = Depends(get_db)):
    session_obj = db.query(models.ResearchSession).filter(models.ResearchSession.id == session_id).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Session not found")
    
    summary = process_all_session_papers(db, session_id)
    return summary

@router.get("/elements", response_model=list[ExtractedElementWithPaper])
def list_extracted_elements(
    session_id: str = Query(..., description="Active session ID"),
    element_type: Optional[str] = Query(None, description="Filter: objective, method, finding, limitation, future_work"),
    paper_id: Optional[str] = Query(None, description="Filter by specific paper ID"),
    is_explicit: Optional[bool] = Query(None, description="Filter by explicit vs inferred"),
    db: Session = Depends(get_db)
):
    query = (
        db.query(models.ExtractedElement, models.Paper)
        .join(models.Paper, models.ExtractedElement.paper_id == models.Paper.id)
        .filter(models.Paper.session_id == session_id)
    )

    if element_type:
        query = query.filter(models.ExtractedElement.element_type == element_type)
    if paper_id:
        query = query.filter(models.ExtractedElement.paper_id == paper_id)
    if is_explicit is not None:
        query = query.filter(models.ExtractedElement.is_explicit == is_explicit)

    results = query.order_by(models.ExtractedElement.created_at.desc()).all()

    output = []
    for elem, paper in results:
        output.append(
            ExtractedElementWithPaper(
                id=elem.id,
                paper_id=elem.paper_id,
                element_type=elem.element_type,
                text=elem.text,
                context_span=elem.context_span,
                is_explicit=elem.is_explicit,
                confidence=elem.confidence,
                keywords=elem.keywords or [],
                paper_title=paper.title,
                paper_doi=paper.doi,
                paper_year=paper.publication_year,
                paper_url=paper.url,
                is_abstract_only=paper.is_abstract_only
            )
        )
    return output

@router.get("/paper/{paper_id}")
def get_paper_extracted_elements(paper_id: str, db: Session = Depends(get_db)):
    paper = db.query(models.Paper).filter(models.Paper.id == paper_id).first()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")
    
    elements = db.query(models.ExtractedElement).filter(models.ExtractedElement.paper_id == paper_id).all()
    
    # If not yet processed, process on demand
    if not elements and paper.abstract:
        elements = process_and_persist_paper_elements(db, paper)

    grouped = {
        "objective": [],
        "method": [],
        "finding": [],
        "limitation": [],
        "future_work": []
    }
    for elem in elements:
        if elem.element_type in grouped:
            grouped[elem.element_type].append(schemas.ExtractedElementResponse.model_validate(elem))

    return {
        "paper_id": paper.id,
        "title": paper.title,
        "is_abstract_only": paper.is_abstract_only,
        "elements_by_type": grouped,
        "total_extracted": len(elements)
    }
