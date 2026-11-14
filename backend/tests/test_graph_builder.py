import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import init_db
from app.services.graph_builder import build_session_knowledge_graph, normalize_node_name

client = TestClient(app)

def setup_module(module):
    init_db()

def test_normalize_node_name():
    assert normalize_node_name("Knowledge Graph!") == "knowledge_graph"
    assert normalize_node_name("Machine Learning (AI)") == "machine_learning_ai"

def test_build_empty_graph():
    sess_resp = client.post("/api/sessions", json={"topic": "Empty Graph Test"})
    session_id = sess_resp.json()["id"]

    res = client.get(f"/api/graph/{session_id}")
    assert res.status_code == 200
    data = res.json()
    assert data["node_count"] == 0
    assert data["edge_count"] == 0
    assert data["nodes"] == []
    assert data["edges"] == []

def test_build_knowledge_graph_with_papers_and_elements():
    # 1. Create session, ingest benchmark papers, and extract NLP sections
    sess_resp = client.post("/api/sessions", json={"topic": "Knowledge Graph Construction Test"})
    assert sess_resp.status_code == 200
    session_id = sess_resp.json()["id"]

    client.post(f"/api/ingest/sample/{session_id}")
    client.post(f"/api/nlp/process/{session_id}")

    # 2. Retrieve graph from API
    graph_resp = client.get(f"/api/graph/{session_id}")
    assert graph_resp.status_code == 200
    graph = graph_resp.json()

    # Assert node counts and types
    assert graph["node_count"] > 10
    assert graph["edge_count"] > 10
    
    node_types = {n["type"] for n in graph["nodes"]}
    assert "paper" in node_types
    assert "concept" in node_types
    assert "limitation" in node_types

    # Assert node attributes
    first_node = graph["nodes"][0]
    assert "id" in first_node
    assert "label" in first_node
    assert "centrality" in first_node
    assert "size" in first_node
    assert first_node["size"] >= 8

    # Assert edge relationships and explicit evidence
    edge_relations = {e["relation"] for e in graph["edges"]}
    assert "STUDIES_CONCEPT" in edge_relations
    assert "IDENTIFIES_LIMITATION" in edge_relations

    first_lim_edge = next(e for e in graph["edges"] if e["relation"] == "IDENTIFIES_LIMITATION")
    assert len(first_lim_edge["evidence"]) > 0
    assert len(first_lim_edge["source_paper_title"]) > 0

    # 3. Test node neighborhood inspection endpoint
    paper_node = next(n for n in graph["nodes"] if n["type"] == "paper")
    node_resp = client.get(f"/api/graph/{session_id}/node/{paper_node['id']}")
    assert node_resp.status_code == 200
    node_data = node_resp.json()
    assert node_data["node"]["id"] == paper_node["id"]
    assert len(node_data["connected_edges"]) > 0
    assert len(node_data["neighbors"]) > 0

    # 4. Test cross-domain bridges endpoint
    bridges_resp = client.get(f"/api/graph/{session_id}/bridges")
    assert bridges_resp.status_code == 200
    bridges_data = bridges_resp.json()
    assert "bridges" in bridges_data
    assert "bridge_count" in bridges_data
