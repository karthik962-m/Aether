from typing import Optional, Any
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.services.gap_detector import run_all_gap_detection_algorithms
from app import models, schemas

router = APIRouter(prefix="/api/gaps", tags=["gaps"])

@router.post("/detect/{session_id}", response_model=list[schemas.CandidateGapResponse])
def detect_session_gaps(session_id: str, db: Session = Depends(get_db)):
    session_obj = db.query(models.ResearchSession).filter(models.ResearchSession.id == session_id).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Research session not found")
    
    gaps = run_all_gap_detection_algorithms(db, session_id)
    return gaps

@router.get("/{session_id}", response_model=list[schemas.CandidateGapResponse])
def get_session_gaps(
    session_id: str,
    gap_type: Optional[str] = Query(None, description="Filter: recurring_limitation, contradiction, structural_hole, sparse_combination"),
    db: Session = Depends(get_db)
):
    session_obj = db.query(models.ResearchSession).filter(models.ResearchSession.id == session_id).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Research session not found")

    query = db.query(models.CandidateGap).filter(models.CandidateGap.session_id == session_id)
    if gap_type:
        query = query.filter(models.CandidateGap.gap_type == gap_type)

    gaps = query.order_by(models.CandidateGap.priority_score.desc()).all()
    
    # If no gaps yet computed and session has papers, automatically compute
    if not gaps and session_obj.paper_count > 0:
        gaps = run_all_gap_detection_algorithms(db, session_id)
        if gap_type:
            gaps = [g for g in gaps if g.gap_type == gap_type]

    return gaps

@router.get("/{session_id}/contradictions", response_model=list[schemas.CandidateGapResponse])
def get_contradictions(session_id: str, db: Session = Depends(get_db)):
    return get_session_gaps(session_id, gap_type="contradiction", db=db)
