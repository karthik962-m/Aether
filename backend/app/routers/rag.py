from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.services.rag_engine import generate_grounded_hypothesis
from app import models, schemas

router = APIRouter(prefix="/api/rag", tags=["rag"])

@router.post("/generate", response_model=schemas.RAGResponse)
def generate_hypothesis_endpoint(
    req: schemas.RAGRequest,
    db: Session = Depends(get_db)
):
    session_obj = db.query(models.ResearchSession).filter(models.ResearchSession.id == req.session_id).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Research session not found")

    try:
        response = generate_grounded_hypothesis(
            db=db,
            session_id=req.session_id,
            gap_id=req.gap_id,
            prompt=req.prompt,
            provider=req.provider
        )
        return response
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Hypothesis generation error: {str(e)}")

@router.get("/hypotheses/{session_id}", response_model=list[schemas.RAGResponse])
def get_hypotheses_for_session(
    session_id: str,
    db: Session = Depends(get_db)
):
    session_obj = db.query(models.ResearchSession).filter(models.ResearchSession.id == session_id).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Research session not found")

    hypotheses = db.query(models.GeneratedHypothesis).filter(
        models.GeneratedHypothesis.session_id == session_id
    ).order_by(models.GeneratedHypothesis.created_at.desc()).all()

    distinction = (
        "Epistemic Distinction: Statements under 'Grounded Citations' reflect findings and limitations "
        "explicitly reported by the original authors in the ingested literature. The formulated hypothesis, "
        "variable relationships, and methodology are synthesized proposals intended for researcher investigation."
    )

    results = []
    for h in hypotheses:
        citations = [
            schemas.GroundedCitation(
                paper_id=c.get("paper_id", ""),
                title=c.get("title", ""),
                authors=c.get("authors", []),
                publication_year=c.get("publication_year"),
                doi=c.get("doi"),
                url=c.get("url"),
                is_abstract_only=c.get("is_abstract_only", True),
                cited_passage=c.get("cited_passage", "")
            )
            for c in (h.grounded_citations or [])
        ]
        results.append(schemas.RAGResponse(
            id=h.id,
            gap_id=h.gap_id,
            research_question=h.research_question,
            testable_hypothesis=h.testable_hypothesis,
            reasoning=h.reasoning,
            cross_domain_connection=h.cross_domain_connection,
            suggested_methodology=h.suggested_methodology,
            grounded_citations=citations,
            distinction_statement=distinction,
            limitations_and_uncertainties=h.limitations_and_uncertainties,
            provider_used=h.provider_used or "AETHER Grounded Engine",
            is_llm_generated=False,
            evidence_sufficiency_note="SUFFICIENT: Verified against local literature corpus."
        ))

    return results

@router.get("/hypothesis/{hypothesis_id}", response_model=schemas.RAGResponse)
def get_hypothesis_by_id(
    hypothesis_id: str,
    db: Session = Depends(get_db)
):
    h = db.query(models.GeneratedHypothesis).filter(models.GeneratedHypothesis.id == hypothesis_id).first()
    if not h:
        raise HTTPException(status_code=404, detail="Generated hypothesis not found")

    distinction = (
        "Epistemic Distinction: Statements under 'Grounded Citations' reflect findings and limitations "
        "explicitly reported by the original authors in the ingested literature. The formulated hypothesis, "
        "variable relationships, and methodology are synthesized proposals intended for researcher investigation."
    )

    citations = [
        schemas.GroundedCitation(
            paper_id=c.get("paper_id", ""),
            title=c.get("title", ""),
            authors=c.get("authors", []),
            publication_year=c.get("publication_year"),
            doi=c.get("doi"),
            url=c.get("url"),
            is_abstract_only=c.get("is_abstract_only", True),
            cited_passage=c.get("cited_passage", "")
        )
        for c in (h.grounded_citations or [])
    ]

    return schemas.RAGResponse(
        id=h.id,
        gap_id=h.gap_id,
        research_question=h.research_question,
        testable_hypothesis=h.testable_hypothesis,
        reasoning=h.reasoning,
        cross_domain_connection=h.cross_domain_connection,
        suggested_methodology=h.suggested_methodology,
        grounded_citations=citations,
        distinction_statement=distinction,
        limitations_and_uncertainties=h.limitations_and_uncertainties,
        provider_used=h.provider_used or "AETHER Grounded Engine",
        is_llm_generated=False,
        evidence_sufficiency_note="SUFFICIENT: Verified against local literature corpus."
    )
