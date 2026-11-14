import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import init_db

client = TestClient(app)

def setup_module(module):
    init_db()

def test_health_check():
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "version" in data
    assert data["database"] == "connected"

def test_root_endpoint():
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["project"] == "AETHER"

def test_create_and_list_session():
    # Create session
    create_resp = client.post("/api/sessions", json={"topic": "Knowledge Graph Enhanced RAG"})
    assert create_resp.status_code == 200
    session_data = create_resp.json()
    assert session_data["topic"] == "Knowledge Graph Enhanced RAG"
    assert "id" in session_data
    
    # List sessions
    list_resp = client.get("/api/sessions")
    assert list_resp.status_code == 200
    sessions = list_resp.json()
    assert len(sessions) >= 1
    assert any(s["id"] == session_data["id"] for s in sessions)
