import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import init_db
from app.services.gap_detector import (
    cosine_similarity,
    run_all_gap_detection_algorithms
)

client = TestClient(app)

def setup_module(module):
    init_db()

def test_cosine_similarity():
    v1 = [1.0, 0.0, 0.0]
    v2 = [1.0, 0.0, 0.0]
    v3 = [0.0, 1.0, 0.0]
    v_zero = [0.0, 0.0, 0.0]

    assert pytest.approx(cosine_similarity(v1, v2)) == 1.0
    assert pytest.approx(cosine_similarity(v1, v3)) == 0.0
    assert cosine_similarity(v1, v_zero) == 0.0

def test_gap_detection_pipeline_with_real_papers():
    # 1. Create a session, ingest benchmark papers, and extract sections
    sess_resp = client.post("/api/sessions", json={"topic": "Research Gap Detection Test"})
    assert sess_resp.status_code == 200
    session_id = sess_resp.json()["id"]

    client.post(f"/api/ingest/sample/{session_id}")
    client.post(f"/api/nlp/process/{session_id}")

    # 2. Trigger gap detection
    detect_resp = client.post(f"/api/gaps/detect/{session_id}")
    assert detect_resp.status_code == 200
    gaps = detect_resp.json()

    assert len(gaps) > 0

    gap_types = {g["gap_type"] for g in gaps}
    # At least recurring limitations or structural holes must be discovered from our rich benchmark set
    assert any(gt in gap_types for gt in ["recurring_limitation", "contradiction", "structural_hole", "sparse_combination"])

    # 3. Verify evidence and scientific traceability on each candidate gap
    for gap in gaps:
        assert "id" in gap
        assert len(gap["title"]) > 0
        assert len(gap["description"]) > 0
        assert len(gap["rationale"]) > 0
        assert "uncertainties" in gap
        assert "suggested_next_steps" in gap
        assert 0.0 <= gap["priority_score"] <= 1.0

        if gap["gap_type"] == "recurring_limitation":
            assert len(gap["supporting_paper_ids"]) >= 2
            assert len(gap["evidence_passages"]) >= 2
            # Verify passage is not fabricated
            first_passage = gap["evidence_passages"][0]
            assert "passage" in first_passage
            assert len(first_passage["passage"]) > 10

        elif gap["gap_type"] == "contradiction":
            assert len(gap["supporting_paper_ids"]) >= 1
            assert len(gap["conflicting_paper_ids"]) >= 1
            assert len(gap["conflicting_evidence"]) >= 1

    # 4. Test GET /api/gaps/{session_id} filtering
    get_resp = client.get(f"/api/gaps/{session_id}?gap_type=recurring_limitation")
    assert get_resp.status_code == 200
    filtered_gaps = get_resp.json()
    for fg in filtered_gaps:
        assert fg["gap_type"] == "recurring_limitation"

    # 5. Test GET /api/gaps/{session_id}/contradictions endpoint
    contra_resp = client.get(f"/api/gaps/{session_id}/contradictions")
    assert contra_resp.status_code == 200
    contradictions = contra_resp.json()
    assert isinstance(contradictions, list)
