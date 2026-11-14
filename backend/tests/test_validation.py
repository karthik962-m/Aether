import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import init_db

client = TestClient(app)

def setup_module(module):
    init_db()

def test_submit_and_retrieve_validation_for_gap():
    # 1. Setup session and candidate gap
    sess_resp = client.post("/api/sessions", json={"topic": "Validation Pipeline Test"})
    assert sess_resp.status_code == 200
    session_id = sess_resp.json()["id"]

    client.post(f"/api/ingest/sample/{session_id}")
    client.post(f"/api/nlp/process/{session_id}")
    gap_resp = client.post(f"/api/gaps/detect/{session_id}")
    assert gap_resp.status_code == 200
    gaps = gap_resp.json()
    assert len(gaps) > 0
    target_gap = gaps[0]

    # 2. Submit validation review for gap
    payload = {
        "session_id": session_id,
        "gap_id": target_gap["id"],
        "novelty_score": 4,
        "significance_score": 5,
        "feasibility_score": 3,
        "evidence_quality_score": 4,
        "status": "accepted_for_study",
        "researcher_notes": "High priority opportunity with strong empirical grounding.",
        "reviewer_name": "Dr. Alan Turing"
    }
    submit_resp = client.post("/api/validation", json=payload)
    assert submit_resp.status_code == 200
    review_data = submit_resp.json()

    assert "id" in review_data
    assert review_data["session_id"] == session_id
    assert review_data["gap_id"] == target_gap["id"]
    assert review_data["novelty_score"] == 4
    assert review_data["significance_score"] == 5
    assert review_data["feasibility_score"] == 3
    assert review_data["evidence_quality_score"] == 4
    assert review_data["status"] == "accepted_for_study"
    assert review_data["researcher_notes"] == "High priority opportunity with strong empirical grounding."
    assert review_data["reviewer_name"] == "Dr. Alan Turing"

    review_id = review_data["id"]

    # 3. Retrieve session reviews
    list_resp = client.get(f"/api/validation/session/{session_id}")
    assert list_resp.status_code == 200
    reviews_list = list_resp.json()
    assert len(reviews_list) >= 1
    assert any(r["id"] == review_id for r in reviews_list)

    # 4. Retrieve single review by ID
    single_resp = client.get(f"/api/validation/review/{review_id}")
    assert single_resp.status_code == 200
    assert single_resp.json()["id"] == review_id

def test_submit_and_update_validation_for_hypothesis():
    # 1. Setup session and generate hypothesis
    sess_resp = client.post("/api/sessions", json={"topic": "Hypothesis Validation Test"})
    assert sess_resp.status_code == 200
    session_id = sess_resp.json()["id"]

    client.post(f"/api/ingest/sample/{session_id}")
    client.post(f"/api/nlp/process/{session_id}")
    client.post(f"/api/gaps/detect/{session_id}")

    gen_resp = client.post("/api/rag/generate", json={
        "session_id": session_id,
        "prompt": "Investigating neuromorphic architectures for Edge AI",
        "provider": "builtin"
    })
    assert gen_resp.status_code == 200
    hyp_data = gen_resp.json()
    hypothesis_id = hyp_data["id"]

    # 2. Submit initial review
    payload = {
        "session_id": session_id,
        "hypothesis_id": hypothesis_id,
        "novelty_score": 3,
        "significance_score": 3,
        "feasibility_score": 2,
        "evidence_quality_score": 3,
        "status": "requires_investigation",
        "researcher_notes": "Needs pilot experiments before full study.",
        "reviewer_name": "Senior Reviewer"
    }
    resp1 = client.post("/api/validation", json=payload)
    assert resp1.status_code == 200
    review_id = resp1.json()["id"]

    # 3. Re-submit review for same hypothesis -> must update existing review in-place (no duplicates)
    updated_payload = {
        "session_id": session_id,
        "hypothesis_id": hypothesis_id,
        "novelty_score": 5,
        "significance_score": 5,
        "feasibility_score": 4,
        "evidence_quality_score": 5,
        "status": "accepted_for_study",
        "researcher_notes": "Pilot benchmark confirmed feasibility. Approved for full study.",
        "reviewer_name": "Senior Reviewer"
    }
    resp2 = client.post("/api/validation", json=updated_payload)
    assert resp2.status_code == 200
    review_data2 = resp2.json()

    # Must preserve the same review ID (no duplicate created)
    assert review_data2["id"] == review_id
    assert review_data2["status"] == "accepted_for_study"
    assert review_data2["novelty_score"] == 5

    # 4. Partial update via PUT /api/validation/{review_id}
    put_resp = client.put(f"/api/validation/{review_id}", json={
        "status": "rejected",
        "researcher_notes": "Redundant with newly published work."
    })
    assert put_resp.status_code == 200
    assert put_resp.json()["status"] == "rejected"
    assert put_resp.json()["researcher_notes"] == "Redundant with newly published work."
    # Scores should remain untouched
    assert put_resp.json()["novelty_score"] == 5

def test_validation_input_errors():
    sess_resp = client.post("/api/sessions", json={"topic": "Validation Error Test"})
    session_id = sess_resp.json()["id"]

    # Missing both gap_id and hypothesis_id -> 400
    bad_payload = {
        "session_id": session_id,
        "novelty_score": 3,
        "significance_score": 3,
        "feasibility_score": 3,
        "evidence_quality_score": 3,
        "status": "requires_investigation"
    }
    resp = client.post("/api/validation", json=bad_payload)
    assert resp.status_code == 400

    # Non-existent session -> 400
    fake_sess_payload = {
        "session_id": "non-existent-session-id",
        "gap_id": "some-gap-id",
        "novelty_score": 3,
        "significance_score": 3,
        "feasibility_score": 3,
        "evidence_quality_score": 3,
        "status": "requires_investigation"
    }
    resp2 = client.post("/api/validation", json=fake_sess_payload)
    assert resp2.status_code == 400

    # Invalid score (out of 1-5 range) -> 422
    out_of_range = {
        "session_id": session_id,
        "gap_id": "some-gap-id",
        "novelty_score": 7,  # invalid
        "significance_score": 3,
        "feasibility_score": 3,
        "evidence_quality_score": 3,
        "status": "requires_investigation"
    }
    resp3 = client.post("/api/validation", json=out_of_range)
    assert resp3.status_code == 422

    # Invalid status string -> 422
    invalid_status = {
        "session_id": session_id,
        "gap_id": "some-gap-id",
        "novelty_score": 3,
        "significance_score": 3,
        "feasibility_score": 3,
        "evidence_quality_score": 3,
        "status": "pending_maybe"  # invalid
    }
    resp4 = client.post("/api/validation", json=invalid_status)
    assert resp4.status_code == 422

def test_delete_validation_review():
    sess_resp = client.post("/api/sessions", json={"topic": "Delete Validation Test"})
    session_id = sess_resp.json()["id"]

    client.post(f"/api/ingest/sample/{session_id}")
    client.post(f"/api/nlp/process/{session_id}")
    gap_resp = client.post(f"/api/gaps/detect/{session_id}")
    target_gap = gap_resp.json()[0]

    create_resp = client.post("/api/validation", json={
        "session_id": session_id,
        "gap_id": target_gap["id"],
        "novelty_score": 3,
        "significance_score": 3,
        "feasibility_score": 3,
        "evidence_quality_score": 3,
        "status": "requires_investigation"
    })
    review_id = create_resp.json()["id"]

    # Delete
    del_resp = client.delete(f"/api/validation/review/{review_id}")
    assert del_resp.status_code == 200

    # Verify 404
    get_resp = client.get(f"/api/validation/review/{review_id}")
    assert get_resp.status_code == 404
