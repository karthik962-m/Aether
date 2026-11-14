from typing import Optional, Any
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.services.graph_builder import build_session_knowledge_graph
from app import models, schemas

router = APIRouter(prefix="/api/graph", tags=["graph"])

@router.get("/{session_id}")
def get_knowledge_graph(session_id: str, db: Session = Depends(get_db)):
    session_obj = db.query(models.ResearchSession).filter(models.ResearchSession.id == session_id).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Research session not found")
    
    graph_data = build_session_knowledge_graph(db, session_id)
    return graph_data

@router.get("/{session_id}/node/{node_id}")
def get_node_neighborhood(session_id: str, node_id: str, db: Session = Depends(get_db)):
    session_obj = db.query(models.ResearchSession).filter(models.ResearchSession.id == session_id).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Research session not found")
    
    graph_data = build_session_knowledge_graph(db, session_id)
    
    # Find matching node
    target_node = next((n for n in graph_data["nodes"] if n["id"] == node_id), None)
    if not target_node:
        raise HTTPException(status_code=404, detail=f"Node '{node_id}' not found in knowledge graph")

    # Find connected edges
    connected_edges = [
        e for e in graph_data["edges"]
        if e["source"] == node_id or e["target"] == node_id
    ]

    neighbor_ids = set()
    for e in connected_edges:
        if e["source"] == node_id:
            neighbor_ids.add(e["target"])
        else:
            neighbor_ids.add(e["source"])

    neighbors = [n for n in graph_data["nodes"] if n["id"] in neighbor_ids]

    return {
        "node": target_node,
        "connected_edges": connected_edges,
        "neighbors": neighbors,
        "degree": len(connected_edges)
    }

@router.get("/{session_id}/bridges")
def get_cross_domain_bridges(session_id: str, db: Session = Depends(get_db)):
    session_obj = db.query(models.ResearchSession).filter(models.ResearchSession.id == session_id).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Research session not found")

    graph_data = build_session_knowledge_graph(db, session_id)
    nodes = graph_data["nodes"]
    edges = graph_data["edges"]

    # Identify concepts linked to multiple distinct domains via papers
    # Build concept -> domain map
    concept_domains: dict[str, set[str]] = {}
    paper_domains: dict[str, set[str]] = {}

    for e in edges:
        if e["relation"] == "BELONGS_TO_DOMAIN":
            paper_domains.setdefault(e["source"], set()).add(e["target"])

    for e in edges:
        if e["relation"] == "STUDIES_CONCEPT":
            paper_id = e["source"]
            concept_id = e["target"]
            domains = paper_domains.get(paper_id, set())
            if domains:
                concept_domains.setdefault(concept_id, set()).update(domains)

    bridges = []
    for concept_id, domains in concept_domains.items():
        if len(domains) >= 2:
            node = next((n for n in nodes if n["id"] == concept_id), None)
            if node:
                bridges.append({
                    "concept_id": concept_id,
                    "concept_name": node["full_label"],
                    "connected_domains": list(domains),
                    "domain_count": len(domains),
                    "centrality": node["centrality"]
                })

    bridges.sort(key=lambda b: b["domain_count"], reverse=True)
    return {
        "session_id": session_id,
        "bridge_count": len(bridges),
        "bridges": bridges
    }
