import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import init_db
from app.services.text_processor import (
    segment_sentences,
    extract_elements_from_abstract,
    process_all_session_papers
)

client = TestClient(app)

def setup_module(module):
    init_db()

def test_segment_sentences_with_abbreviations():
    sample = "Recent works (e.g., Wang et al., 2024) explore Graph RAG. However, scalability remains limited. We propose a solution."
    sentences = segment_sentences(sample)
    # Must NOT split on "e.g." or "al."
    assert len(sentences) == 3
    assert "e.g., Wang et al., 2024" in sentences[0]
    assert sentences[1].startswith("However, scalability remains limited.")
    assert sentences[2].startswith("We propose a solution.")

def test_extract_explicit_limitations_and_objectives():
    abstract = (
        "Large language models excel at generation. "
        "However, existing vanilla RAG methods suffer from hallucinations and noise in retrieved contexts. "
        "To address this issue, we propose Graph-RAG, a novel framework leveraging knowledge graphs. "
        "Experimental results show that our approach achieves state-of-the-art performance across benchmarks. "
        "Future work will explore multi-modal knowledge graph extensions."
    )
    elements = extract_elements_from_abstract(abstract, paper_id="test_p1")
    
    # Check that we extracted all categories
    types = {e["element_type"] for e in elements}
    assert "limitation" in types
    assert "objective" in types
    assert "finding" in types
    assert "future_work" in types

    # Check explicit flag
    for e in elements:
        assert e["is_explicit"] is True
        assert "context_span" in e
        assert len(e["keywords"]) > 0

    limitation_elem = next(e for e in elements if e["element_type"] == "limitation")
    assert "suffer from hallucinations" in limitation_elem["text"]

def test_no_hallucination_when_limitations_absent():
    # An abstract with no limitation keywords
    clean_abstract = (
        "We present a fast algorithm for matrix inversion. "
        "Our method utilizes block decomposition. "
        "Experimental results demonstrate an order of magnitude speedup over standard LAPACK routines."
    )
    elements = extract_elements_from_abstract(clean_abstract, paper_id="test_p2")
    limitations = [e for e in elements if e["element_type"] == "limitation"]
    # MUST NOT invent limitations!
    assert len(limitations) == 0

def test_missing_abstract_graceful_handling():
    elements_none = extract_elements_from_abstract("", paper_id="test_p3")
    assert elements_none == []

def test_nlp_api_endpoints():
    # 1. Create session and ingest sample papers
    sess_resp = client.post("/api/sessions", json={"topic": "NLP Processing Test"})
    assert sess_resp.status_code == 200
    session_id = sess_resp.json()["id"]

    sample_resp = client.post(f"/api/ingest/sample/{session_id}")
    assert sample_resp.status_code == 200

    # 2. Trigger NLP extraction across session papers
    process_resp = client.post(f"/api/nlp/process/{session_id}")
    assert process_resp.status_code == 200
    summary = process_resp.json()
    assert summary["papers_processed"] > 0
    assert summary["elements_extracted"] > 0
    assert summary["by_type"]["limitation"] > 0
    assert summary["explicit_statements_count"] > 0

    # 3. Retrieve extracted elements list with paper metadata join
    elements_resp = client.get(f"/api/nlp/elements?session_id={session_id}&element_type=limitation")
    assert elements_resp.status_code == 200
    elements = elements_resp.json()
    assert len(elements) > 0
    first = elements[0]
    assert first["element_type"] == "limitation"
    assert len(first["paper_title"]) > 0
    assert "Abstract Sentence" in first["context_span"]
    assert first["is_abstract_only"] is True
