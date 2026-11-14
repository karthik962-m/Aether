from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.services import validation_service
from app import models, schemas

router = APIRouter(prefix="/api/validation", tags=["validation"])

@router.post("", response_model=schemas.ValidationResponse)
def submit_review_endpoint(
    payload: schemas.ValidationSubmit,
    db: Session = Depends(get_db)
):
    """
    Submits or updates a human validation review for a candidate gap or hypothesis.
    Prevents duplicate review rows by updating existing evaluations in-place.
    """
    try:
        review = validation_service.submit_or_update_review(db, payload)
        return review
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to record review: {str(e)}")

@router.put("/{review_id}", response_model=schemas.ValidationResponse)
def update_review_endpoint(
    review_id: str,
    payload: schemas.ValidationUpdate,
    db: Session = Depends(get_db)
):
    """
    Updates an existing human validation review by ID.
    """
    try:
        review = validation_service.update_review_by_id(db, review_id, payload)
        return review
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to update review: {str(e)}")

@router.get("/session/{session_id}", response_model=list[schemas.ValidationResponse])
def get_session_reviews_endpoint(
    session_id: str,
    db: Session = Depends(get_db)
):
    """
    Retrieves all human validation reviews recorded for a specific research session.
    """
    session_obj = db.query(models.ResearchSession).filter(
        models.ResearchSession.id == session_id
    ).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Research session not found")

    reviews = validation_service.get_reviews_for_session(db, session_id)
    return reviews

@router.get("/review/{review_id}", response_model=schemas.ValidationResponse)
def get_review_endpoint(
    review_id: str,
    db: Session = Depends(get_db)
):
    """
    Retrieves a single validation review by its ID.
    """
    review = validation_service.get_review_by_id(db, review_id)
    if not review:
        raise HTTPException(status_code=404, detail="Validation review not found")
    return review

@router.delete("/review/{review_id}")
def delete_review_endpoint(
    review_id: str,
    db: Session = Depends(get_db)
):
    """
    Deletes a validation review by its ID.
    """
    success = validation_service.delete_review_by_id(db, review_id)
    if not success:
        raise HTTPException(status_code=404, detail="Validation review not found")
    return {"status": "deleted", "id": review_id}
