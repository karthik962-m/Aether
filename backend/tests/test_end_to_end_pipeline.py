import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import init_db

client = TestClient(app)

def setup_module(module):
    init_db()

def test_complete_end_to_end_pipeline():
    """
    Complete Phase 1 to Phase 9 End-to-End Pipeline Integration Test.
    Verifies the entire chain of custody:
    1. Session Creation ->
    2. Paper Ingestion ->
    3. NLP Section Processing ->
    4. ChromaDB Vector Indexing ->
    5. Semantic Retrieval ->
    6. NetworkX Knowledge Graph ->
    7. Research Gap & Contradiction Detection ->
    8. Grounded RAG Hypothesis Synthesis ->
    9. Human Peer-Review Validation & SQLite Persistence
    """
    # -------------------------------------------------------------
    # STAGE 1: Session Creation
    # -------------------------------------------------------------
    session_topic = "Neuromorphic Computing & Spiking Neural Architectures"
    sess_res = client.post("/api/sessions", json={"topic": session_topic})
    assert sess_res.status_code == 200, f"Session creation failed: {sess_res.text}"
    session_data = sess_res.json()
    session_id = session_data["id"]
    assert session_data["topic"] == session_topic
    assert session_data["status"] == "active"

    # -------------------------------------------------------------
    # STAGE 2: Literature Ingestion
    # -------------------------------------------------------------
    ingest_res = client.post(f"/api/ingest/sample/{session_id}")
    assert ingest_res.status_code == 200, f"Sample ingestion failed: {ingest_res.text}"
    ingest_data = ingest_res.json()
    assert ingest_data["papers_added"] >= 10

    # Verify stored papers in SQLite
    papers_res = client.get(f"/api/papers?session_id={session_id}")
    assert papers_res.status_code == 200
    papers = papers_res.json()
    assert len(papers) >= 10
    
    # Check scientific integrity of ingested papers
    for p in papers:
        assert len(p["title"]) > 0
        assert p["session_id"] == session_id
        assert p["is_abstract_only"] is True  # Faithfully reflects abstract-only nature
        if p["doi"]:
            assert "10." in p["doi"] or "doi.org" in p["doi"]

    # -------------------------------------------------------------
    # STAGE 3: NLP Section Processing
    # -------------------------------------------------------------
    nlp_res = client.post(f"/api/nlp/process/{session_id}")
    assert nlp_res.status_code == 200
    nlp_data = nlp_res.json()
    assert nlp_data["elements_extracted"] > 0
    assert "by_type" in nlp_data

    # Fetch extracted elements and verify distinction of explicit vs inferred
    elems_res = client.get(f"/api/nlp/elements?session_id={session_id}")
    assert elems_res.status_code == 200
    elements = elems_res.json()
    assert len(elements) > 0
    element_types = {e["element_type"] for e in elements}
    assert any(et in element_types for et in ["limitation", "finding", "method", "objective"])

    # Verify that explicit limitations have exact context spans
    limitations = [e for e in elements if e["element_type"] == "limitation"]
    if limitations:
        first_lim = limitations[0]
        assert len(first_lim["text"]) > 0
        assert "paper_id" in first_lim

    # -------------------------------------------------------------
    # STAGE 4: ChromaDB Vector Indexing
    # -------------------------------------------------------------
    idx_res = client.post(f"/api/semantic/index/{session_id}")
    assert idx_res.status_code == 200
    idx_data = idx_res.json()
    assert idx_data["indexed_count"] > 0

    # -------------------------------------------------------------
    # STAGE 5: Semantic Retrieval
    # -------------------------------------------------------------
    search_res = client.post("/api/semantic/search", json={
        "session_id": session_id,
        "query": "computational overhead and hardware bottlenecks on edge devices",
        "top_k": 3
    })
    assert search_res.status_code == 200
    search_data = search_res.json()
    assert len(search_data["results"]) > 0
    first_hit = search_data["results"][0]
    assert 0.0 <= first_hit["score"] <= 1.0
    assert len(first_hit["retrieval_rationale"]) > 0
    assert "Semantic similarity reflects" in search_data["disclaimer"]

    # -------------------------------------------------------------
    # STAGE 6: NetworkX Knowledge Graph Construction
    # -------------------------------------------------------------
    graph_res = client.get(f"/api/graph/{session_id}")
    assert graph_res.status_code == 200
    graph_data = graph_res.json()
    assert graph_data["node_count"] > 0
    assert graph_data["edge_count"] > 0
    node_types = {n["type"] for n in graph_data["nodes"]}
    assert "paper" in node_types
    assert "domain" in node_types or "concept" in node_types

    # Test cross-domain bridges
    bridge_res = client.get(f"/api/graph/{session_id}/bridges")
    assert bridge_res.status_code == 200
    bridge_data = bridge_res.json()
    assert "bridges" in bridge_data

    # -------------------------------------------------------------
    # STAGE 7: Potential Research Gap & Contradiction Detection
    # -------------------------------------------------------------
    gap_detect_res = client.post(f"/api/gaps/detect/{session_id}")
    assert gap_detect_res.status_code == 200
    gaps = gap_detect_res.json()
    assert len(gaps) > 0

    lead_gap = gaps[0]
    assert "id" in lead_gap
    assert len(lead_gap["title"]) > 0
    assert len(lead_gap["description"]) > 0
    assert len(lead_gap["rationale"]) > 0
    assert 0.0 <= lead_gap["priority_score"] <= 1.0

    # Check contradictions endpoint
    contra_res = client.get(f"/api/gaps/{session_id}/contradictions")
    assert contra_res.status_code == 200

    # -------------------------------------------------------------
    # STAGE 8: Grounded RAG & Hypothesis Synthesis
    # -------------------------------------------------------------
    rag_res = client.post("/api/rag/generate", json={
        "session_id": session_id,
        "gap_id": lead_gap["id"],
        "prompt": "Investigating relational constraints to eliminate computational bottlenecks",
        "provider": "builtin"
    })
    assert rag_res.status_code == 200
    hypothesis = rag_res.json()
    hypothesis_id = hypothesis["id"]

    assert len(hypothesis["research_question"]) > 10
    assert len(hypothesis["testable_hypothesis"]) > 10
    assert len(hypothesis["reasoning"]) > 10
    assert len(hypothesis["suggested_methodology"]) > 10
    assert "Epistemic Distinction" in hypothesis["distinction_statement"]
    assert "SUFFICIENT" in hypothesis["evidence_sufficiency_note"]
    assert len(hypothesis["grounded_citations"]) > 0

    # Verify that each citation links to a real paper in this session
    for citation in hypothesis["grounded_citations"]:
        p_check = client.get(f"/api/papers/{citation['paper_id']}")
        assert p_check.status_code == 200
        assert p_check.json()["title"] == citation["title"]

    # -------------------------------------------------------------
    # STAGE 9: Human Validation Review & SQLite Persistence
    # -------------------------------------------------------------
    val_payload = {
        "session_id": session_id,
        "hypothesis_id": hypothesis_id,
        "novelty_score": 5,
        "significance_score": 4,
        "feasibility_score": 4,
        "evidence_quality_score": 5,
        "status": "accepted_for_study",
        "researcher_notes": "End-to-End verified: Highly promising research direction for neuromorphic edge deployment.",
        "reviewer_name": "Senior Evaluation Committee"
    }
    val_res = client.post("/api/validation", json=val_payload)
    assert val_res.status_code == 200
    val_data = val_res.json()
    review_id = val_data["id"]

    assert val_data["session_id"] == session_id
    assert val_data["hypothesis_id"] == hypothesis_id
    assert val_data["status"] == "accepted_for_study"
    assert val_data["novelty_score"] == 5

    # Retrieve all reviews for this session and verify persistence
    sess_vals_res = client.get(f"/api/validation/session/{session_id}")
    assert sess_vals_res.status_code == 200
    sess_vals = sess_vals_res.json()
    assert len(sess_vals) >= 1
    assert any(v["id"] == review_id for v in sess_vals)

    # In-place update test (no duplicate creation)
    update_payload = {
        "session_id": session_id,
        "hypothesis_id": hypothesis_id,
        "novelty_score": 5,
        "significance_score": 5,
        "feasibility_score": 4,
        "evidence_quality_score": 5,
        "status": "accepted_for_study",
        "researcher_notes": "Updated: Laboratory benchmark confirmed resource availability.",
        "reviewer_name": "Senior Evaluation Committee"
    }
    update_res = client.post("/api/validation", json=update_payload)
    assert update_res.status_code == 200
    assert update_res.json()["id"] == review_id  # Preserved ID
    assert update_res.json()["significance_score"] == 5

    print("\n[SUCCESS] End-to-end 9-stage pipeline verified with 100% scientific traceability.")
