from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app import models, schemas

router = APIRouter(prefix="/api/sessions", tags=["sessions"])

@router.get("", response_model=list[schemas.SessionResponse])
def list_sessions(db: Session = Depends(get_db)):
    sessions = db.query(models.ResearchSession).order_by(models.ResearchSession.created_at.desc()).all()
    return sessions

@router.post("", response_model=schemas.SessionResponse)
def create_session(payload: schemas.SessionCreate, db: Session = Depends(get_db)):
    topic_cleaned = payload.topic.strip()
    if not topic_cleaned:
        raise HTTPException(status_code=400, detail="Research topic cannot be empty")
    
    session = models.ResearchSession(
        topic=topic_cleaned,
        paper_count=0,
        status="active"
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session

@router.get("/{session_id}", response_model=schemas.SessionResponse)
def get_session(session_id: str, db: Session = Depends(get_db)):
    session = db.query(models.ResearchSession).filter(models.ResearchSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return session
