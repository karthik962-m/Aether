import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import init_db

client = TestClient(app)

def setup_module(module):
    init_db()

def test_rag_hypothesis_generation_from_gap():
    # 1. Create a session, ingest benchmark papers, and detect candidate gaps
    sess_resp = client.post("/api/sessions", json={"topic": "Graph Neural Networks and Hallucination"})
    assert sess_resp.status_code == 200
    session_id = sess_resp.json()["id"]

    # Ingest and process NLP
    client.post(f"/api/ingest/sample/{session_id}")
    client.post(f"/api/nlp/process/{session_id}")
    
    # Run gap detection
    gap_resp = client.post(f"/api/gaps/detect/{session_id}")
    assert gap_resp.status_code == 200
    gaps = gap_resp.json()
    assert len(gaps) > 0

    first_gap = gaps[0]
    gap_id = first_gap["id"]

    # 2. Request hypothesis generation grounded in this gap
    rag_payload = {
        "session_id": session_id,
        "gap_id": gap_id,
        "prompt": "Investigating relational constraints to eliminate hallucination",
        "provider": "builtin"
    }
    gen_resp = client.post("/api/rag/generate", json=rag_payload)
    assert gen_resp.status_code == 200
    data = gen_resp.json()

    # 3. Verify grounded RAG response properties
    assert "id" in data and data["id"] is not None
    assert data["gap_id"] == gap_id
    assert len(data["research_question"]) > 10
    assert len(data["testable_hypothesis"]) > 10
    assert len(data["reasoning"]) > 10
    assert len(data["suggested_methodology"]) > 10
    assert len(data["limitations_and_uncertainties"]) > 10
    assert "distinction_statement" in data and "Epistemic Distinction" in data["distinction_statement"]
    assert "SUFFICIENT" in data["evidence_sufficiency_note"]
    assert len(data["grounded_citations"]) > 0

    # 4. Verify citations are grounded in real literature
    for cit in data["grounded_citations"]:
        assert len(cit["paper_id"]) > 0
        assert len(cit["title"]) > 0
        assert len(cit["cited_passage"]) > 0
        # Check that paper exists in the session
        paper_resp = client.get(f"/api/papers/{cit['paper_id']}")
        assert paper_resp.status_code == 200
        paper_data = paper_resp.json()
        assert paper_data["title"] == cit["title"]

    # 5. Verify retrieval from session hypotheses endpoint
    list_resp = client.get(f"/api/rag/hypotheses/{session_id}")
    assert list_resp.status_code == 200
    all_hypotheses = list_resp.json()
    assert len(all_hypotheses) >= 1
    assert any(h["id"] == data["id"] for h in all_hypotheses)

    # 6. Verify single hypothesis endpoint
    single_resp = client.get(f"/api/rag/hypothesis/{data['id']}")
    assert single_resp.status_code == 200
    single_data = single_resp.json()
    assert single_data["id"] == data["id"]
    assert single_data["research_question"] == data["research_question"]

def test_rag_hypothesis_insufficient_evidence():
    # An empty session with zero papers should report insufficient evidence
    empty_sess = client.post("/api/sessions", json={"topic": "Empty Topic Session"}).json()
    empty_session_id = empty_sess["id"]

    rag_payload = {
        "session_id": empty_session_id,
        "prompt": "Quantum gravity and machine learning convergence",
        "provider": "builtin"
    }
    gen_resp = client.post("/api/rag/generate", json=rag_payload)
    assert gen_resp.status_code == 200
    data = gen_resp.json()
    assert "INSUFFICIENT" in data["evidence_sufficiency_note"]
    assert len(data["grounded_citations"]) == 0
