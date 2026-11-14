import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import init_db
from app.services.ingestion import reconstruct_abstract, normalize_title

client = TestClient(app)

def setup_module(module):
    init_db()

def test_reconstruct_abstract():
    inverted_index = {
        "Knowledge": [0],
        "graphs": [1],
        "enhance": [2],
        "reasoning": [3]
    }
    reconstructed = reconstruct_abstract(inverted_index)
    assert reconstructed == "Knowledge graphs enhance reasoning"

def test_reconstruct_abstract_empty():
    assert reconstruct_abstract(None) == ""
    assert reconstruct_abstract({}) == ""

def test_normalize_title():
    t1 = "Knowledge Graphs: Opportunities and Challenges!"
    t2 = "knowledge graphs opportunities and challenges"
    assert normalize_title(t1) == normalize_title(t2)

def test_ingest_sample_papers_and_list():
    # 1. Create a session
    sess_resp = client.post("/api/sessions", json={"topic": "Knowledge Graph RAG Test"})
    assert sess_resp.status_code == 200
    session_id = sess_resp.json()["id"]

    # 2. Ingest curated sample papers
    sample_resp = client.post(f"/api/ingest/sample/{session_id}")
    assert sample_resp.status_code == 200
    data = sample_resp.json()
    assert data["papers_added"] > 0
    assert data["is_demo_data"] is True

    # 3. List papers for this session
    papers_resp = client.get(f"/api/papers?session_id={session_id}")
    assert papers_resp.status_code == 200
    papers = papers_resp.json()
    assert len(papers) == data["papers_added"]
    assert len(papers[0]["title"]) > 0
    assert papers[0]["is_abstract_only"] is True

    # 4. Fetch specific paper detail
    first_paper_id = papers[0]["id"]
    detail_resp = client.get(f"/api/papers/{first_paper_id}")
    assert detail_resp.status_code == 200
    assert detail_resp.json()["id"] == first_paper_id

def test_ingest_duplicate_prevention():
    sess_resp = client.post("/api/sessions", json={"topic": "Deduplication Test"})
    session_id = sess_resp.json()["id"]

    # Ingest once
    resp1 = client.post(f"/api/ingest/sample/{session_id}")
    count1 = resp1.json()["papers_added"]
    assert count1 > 0

    # Ingest again - duplicate papers should not be re-added
    resp2 = client.post(f"/api/ingest/sample/{session_id}")
    count2 = resp2.json()["papers_added"]
    assert count2 == 0

def test_live_openalex_search():
    sess_resp = client.post("/api/sessions", json={"topic": "Live Search Test"})
    session_id = sess_resp.json()["id"]

    search_resp = client.post("/api/ingest/search", json={
        "session_id": session_id,
        "query": "Retrieval Augmented Generation",
        "limit": 3,
        "require_abstract": True,
        "use_offline_fallback": False
    })
    assert search_resp.status_code == 200
    data = search_resp.json()
    assert data["session_id"] == session_id
    # Either live papers were returned or a graceful error was captured (e.g. if network blip)
    if data.get("source") == "Live OpenAlex API":
        assert data["papers_added"] > 0
        assert data["is_demo_data"] is False
    else:
        assert "error" in data or "message" in data

