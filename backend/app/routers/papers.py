from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app import models, schemas

router = APIRouter(prefix="/api/papers", tags=["papers"])

@router.get("", response_model=list[schemas.PaperResponse])
def list_papers(session_id: str = Query(..., description="ID of the research session"), db: Session = Depends(get_db)):
    session_obj = db.query(models.ResearchSession).filter(models.ResearchSession.id == session_id).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Research session not found")
    
    papers = db.query(models.Paper).filter(models.Paper.session_id == session_id).order_by(models.Paper.citation_count.desc()).all()
    return papers

@router.get("/{paper_id}", response_model=schemas.PaperResponse)
def get_paper(paper_id: str, db: Session = Depends(get_db)):
    paper = db.query(models.Paper).filter(models.Paper.id == paper_id).first()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")
    return paper

@router.delete("/{paper_id}")
def delete_paper(paper_id: str, db: Session = Depends(get_db)):
    paper = db.query(models.Paper).filter(models.Paper.id == paper_id).first()
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")
    
    session_id = paper.session_id
    db.delete(paper)
    db.commit()
    
    # Update session paper count
    count = db.query(models.Paper).filter(models.Paper.session_id == session_id).count()
    session_obj = db.query(models.ResearchSession).filter(models.ResearchSession.id == session_id).first()
    if session_obj:
        session_obj.paper_count = count
        db.commit()
        
    return {"status": "deleted", "paper_id": paper_id, "remaining_count": count}
