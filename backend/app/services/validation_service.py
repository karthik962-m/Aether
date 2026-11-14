import logging
import uuid
from typing import Optional
from sqlalchemy.orm import Session
from app import models, schemas
from app.models import utcnow

logger = logging.getLogger("aether.validation")

def submit_or_update_review(
    db: Session,
    payload: schemas.ValidationSubmit
) -> models.ValidationReview:
    """
    Submits a new validation review or updates an existing review for a candidate gap
    or synthesized hypothesis in the active session.
    Prevents accidental duplicate reviews.
    """
    if not payload.gap_id and not payload.hypothesis_id:
        raise ValueError("Either gap_id or hypothesis_id must be provided to validate.")

    # 1. Verify session
    session_obj = db.query(models.ResearchSession).filter(
        models.ResearchSession.id == payload.session_id
    ).first()
    if not session_obj:
        raise ValueError(f"Research session with ID {payload.session_id} not found.")

    # 2. Verify target existence
    if payload.gap_id:
        gap_obj = db.query(models.CandidateGap).filter(
            models.CandidateGap.id == payload.gap_id
        ).first()
        if not gap_obj:
            raise ValueError(f"Candidate gap with ID {payload.gap_id} not found.")

    if payload.hypothesis_id:
        hyp_obj = db.query(models.GeneratedHypothesis).filter(
            models.GeneratedHypothesis.id == payload.hypothesis_id
        ).first()
        if not hyp_obj:
            raise ValueError(f"Generated hypothesis with ID {payload.hypothesis_id} not found.")
        if not payload.gap_id and hyp_obj.gap_id:
            payload.gap_id = hyp_obj.gap_id

    # 3. Check for existing review to prevent accidental duplicates
    existing_review = None
    if payload.hypothesis_id:
        existing_review = db.query(models.ValidationReview).filter(
            models.ValidationReview.session_id == payload.session_id,
            models.ValidationReview.hypothesis_id == payload.hypothesis_id
        ).first()

    if not existing_review and payload.gap_id:
        existing_review = db.query(models.ValidationReview).filter(
            models.ValidationReview.session_id == payload.session_id,
            models.ValidationReview.gap_id == payload.gap_id
        ).first()

    # 4. Update existing or create new
    if existing_review:
        existing_review.novelty_score = payload.novelty_score
        existing_review.significance_score = payload.significance_score
        existing_review.feasibility_score = payload.feasibility_score
        existing_review.evidence_quality_score = payload.evidence_quality_score
        existing_review.status = payload.status
        existing_review.researcher_notes = payload.researcher_notes
        if payload.reviewer_name:
            existing_review.reviewer_name = payload.reviewer_name
        if payload.gap_id and not existing_review.gap_id:
            existing_review.gap_id = payload.gap_id
        if payload.hypothesis_id and not existing_review.hypothesis_id:
            existing_review.hypothesis_id = payload.hypothesis_id
        existing_review.updated_at = utcnow()
        db.commit()
        db.refresh(existing_review)
        logger.info(f"Updated existing validation review {existing_review.id}")
        return existing_review
    else:
        review_id = str(uuid.uuid4())
        new_review = models.ValidationReview(
            id=review_id,
            session_id=payload.session_id,
            gap_id=payload.gap_id,
            hypothesis_id=payload.hypothesis_id,
            novelty_score=payload.novelty_score,
            significance_score=payload.significance_score,
            feasibility_score=payload.feasibility_score,
            evidence_quality_score=payload.evidence_quality_score,
            status=payload.status,
            researcher_notes=payload.researcher_notes,
            reviewer_name=payload.reviewer_name or "Lead Researcher",
            updated_at=utcnow()
        )
        db.add(new_review)
        db.commit()
        db.refresh(new_review)
        logger.info(f"Created new validation review {new_review.id}")
        return new_review

def update_review_by_id(
    db: Session,
    review_id: str,
    payload: schemas.ValidationUpdate
) -> models.ValidationReview:
    """
    Updates an existing validation review by ID.
    """
    review = db.query(models.ValidationReview).filter(
        models.ValidationReview.id == review_id
    ).first()
    if not review:
        raise ValueError(f"Validation review with ID {review_id} not found.")

    if payload.novelty_score is not None:
        review.novelty_score = payload.novelty_score
    if payload.significance_score is not None:
        review.significance_score = payload.significance_score
    if payload.feasibility_score is not None:
        review.feasibility_score = payload.feasibility_score
    if payload.evidence_quality_score is not None:
        review.evidence_quality_score = payload.evidence_quality_score
    if payload.status is not None:
        review.status = payload.status
    if payload.researcher_notes is not None:
        review.researcher_notes = payload.researcher_notes
    if payload.reviewer_name is not None:
        review.reviewer_name = payload.reviewer_name

    review.updated_at = utcnow()
    db.commit()
    db.refresh(review)
    return review

def get_reviews_for_session(
    db: Session,
    session_id: str
) -> list[models.ValidationReview]:
    """
    Returns all validation reviews recorded for a specific research session.
    """
    return db.query(models.ValidationReview).filter(
        models.ValidationReview.session_id == session_id
    ).order_by(models.ValidationReview.updated_at.desc()).all()

def get_review_by_id(
    db: Session,
    review_id: str
) -> Optional[models.ValidationReview]:
    """
    Retrieves a single validation review by its ID.
    """
    return db.query(models.ValidationReview).filter(
        models.ValidationReview.id == review_id
    ).first()

def delete_review_by_id(
    db: Session,
    review_id: str
) -> bool:
    """
    Deletes a review record.
    """
    review = db.query(models.ValidationReview).filter(
        models.ValidationReview.id == review_id
    ).first()
    if not review:
        return False
    db.delete(review)
    db.commit()
    return True
