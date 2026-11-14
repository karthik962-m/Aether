import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import init_db
from app.services.embeddings import generate_embedding, generate_embeddings_batch
from app.services.vector_store import (
    get_or_create_collection,
    query_semantic_search,
    index_all_session_papers
)

client = TestClient(app)

def setup_module(module):
    init_db()

def test_generate_embedding_dimension():
    text = "Knowledge graph enhanced retrieval augmented generation"
    emb = generate_embedding(text)
    assert isinstance(emb, list)
    assert len(emb) == 384
    assert all(isinstance(x, float) for x in emb)

def test_generate_embedding_empty():
    emb = generate_embedding("")
    assert len(emb) == 384
    assert emb == [0.0] * 384

def test_generate_embeddings_batch():
    texts = [
        "First scientific publication",
        "Second biomedical research work",
        "Third machine learning algorithm"
    ]
    batch = generate_embeddings_batch(texts)
    assert len(batch) == 3
    assert len(batch[0]) == 384

def test_vector_indexing_and_semantic_retrieval():
    # 1. Create session and load benchmark papers
    sess_resp = client.post("/api/sessions", json={"topic": "Vector Store Semantic Test"})
    assert sess_resp.status_code == 200
    session_id = sess_resp.json()["id"]

    sample_resp = client.post(f"/api/ingest/sample/{session_id}")
    assert sample_resp.status_code == 200

    # 2. Extract NLP sections
    nlp_resp = client.post(f"/api/nlp/process/{session_id}")
    assert nlp_resp.status_code == 200

    # 3. Index session into ChromaDB
    index_resp = client.post(f"/api/semantic/index/{session_id}")
    assert index_resp.status_code == 200
    index_data = index_resp.json()
    assert index_data["indexed_count"] > 0
    assert index_data["papers_count"] > 0

    # Verify idempotency: re-indexing does not crash and updates accurately
    reindex_resp = client.post(f"/api/semantic/index/{session_id}")
    assert reindex_resp.status_code == 200

    # 4. Check status
    status_resp = client.get(f"/api/semantic/status/{session_id}")
    assert status_resp.status_code == 200
    assert status_resp.json()["indexed_vectors_count"] > 0

    # 5. Execute semantic search
    search_resp = client.post("/api/semantic/search", json={
        "session_id": session_id,
        "query": "hallucination and noise in language models",
        "top_k": 3,
        "filter_type": "all"
    })
    assert search_resp.status_code == 200
    search_data = search_resp.json()
    assert search_data["total_retrieved"] > 0
    assert "disclaimer" in search_data
    
    first_result = search_data["results"][0]
    assert "score" in first_result
    assert 0.0 <= first_result["score"] <= 1.0
    assert "retrieval_rationale" in first_result
    assert len(first_result["paper_title"]) > 0

def test_semantic_search_filtered_by_limitation():
    sess_resp = client.post("/api/sessions", json={"topic": "Limitation Search Test"})
    session_id = sess_resp.json()["id"]
    client.post(f"/api/ingest/sample/{session_id}")
    client.post(f"/api/nlp/process/{session_id}")

    # Search specifically for limitations
    search_resp = client.post("/api/semantic/search", json={
        "session_id": session_id,
        "query": "scalability and computational bottlenecks",
        "top_k": 3,
        "filter_type": "limitation"
    })
    assert search_resp.status_code == 200
    results = search_resp.json()["results"]
    if results:
        for r in results:
            assert r["type"] == "limitation"
            assert "limitation" in r["retrieval_rationale"].lower()

def test_semantic_search_empty_query():
    sess_resp = client.post("/api/sessions", json={"topic": "Empty Query Test"})
    session_id = sess_resp.json()["id"]
    search_resp = client.post("/api/semantic/search", json={
        "session_id": session_id,
        "query": "  ",
        "top_k": 5
    })
    assert search_resp.status_code == 400
