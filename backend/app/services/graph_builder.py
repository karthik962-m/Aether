import logging
import re
from typing import Optional, Any
import networkx as nx
from sqlalchemy.orm import Session
from app import models

logger = logging.getLogger("aether.graph")

def normalize_node_name(name: str) -> str:
    """Normalizes an entity name into a slug for deterministic node IDs."""
    if not name:
        return "unknown"
    return re.sub(r"[^\w\s-]", "", name.lower()).strip().replace(" ", "_")

def build_session_knowledge_graph(db: Session, session_id: str) -> dict[str, Any]:
    """
    Constructs an authentic multi-relational Knowledge Graph for a research session using NetworkX.
    Nodes represent Papers, Scientific Domains, Concepts, Methodologies, Author Limitations, and Findings.
    Edges contain explicit supporting evidence and source paper citations.
    """
    papers = db.query(models.Paper).filter(models.Paper.session_id == session_id).all()
    if not papers:
        return {
            "nodes": [],
            "edges": [],
            "node_count": 0,
            "edge_count": 0,
            "domains": [],
            "metrics": {
                "density": 0.0,
                "node_count": 0,
                "edge_count": 0,
                "paper_nodes": 0,
                "concept_nodes": 0,
                "limitation_nodes": 0,
                "method_nodes": 0,
                "finding_nodes": 0,
                "domain_nodes": 0
            }
        }

    G = nx.DiGraph()
    domains_set = set()
    concept_papers: dict[str, list[str]] = {}

    type_counts = {
        "paper": 0,
        "domain": 0,
        "concept": 0,
        "method": 0,
        "limitation": 0,
        "finding": 0
    }

    for paper in papers:
        # 1. Add Paper Node
        paper_node_id = paper.id
        if not G.has_node(paper_node_id):
            title_preview = paper.title[:55] + ("..." if len(paper.title) > 55 else "")
            G.add_node(
                paper_node_id,
                label=title_preview,
                full_label=paper.title,
                type="paper",
                year=paper.publication_year,
                venue=paper.venue or "Publication",
                doi=paper.doi or "",
                citations=paper.citation_count or 0,
                is_abstract_only=paper.is_abstract_only,
                source_label=paper.raw_metadata.get("source_label", "OpenAlex")
            )
            type_counts["paper"] += 1

        # 2. Extract Domains & Concepts from OpenAlex taxonomy
        for c in (paper.concepts or []):
            c_name = c.get("name")
            if not c_name:
                continue
            c_level = c.get("level", 1)
            c_score = c.get("score", 0.5)

            if c_level == 0:
                # High-level Scientific Domain (e.g. Computer Science, Medicine, Biology)
                domain_id = f"domain_{normalize_node_name(c_name)}"
                domains_set.add(c_name)
                if not G.has_node(domain_id):
                    G.add_node(
                        domain_id,
                        label=c_name,
                        full_label=c_name,
                        type="domain",
                        domain=c_name
                    )
                    type_counts["domain"] += 1

                # Paper -> Domain edge
                G.add_edge(
                    paper_node_id,
                    domain_id,
                    relation="BELONGS_TO_DOMAIN",
                    weight=round(float(c_score), 2),
                    evidence=f"Publication classified in primary field '{c_name}' by OpenAlex taxonomy.",
                    is_explicit=True,
                    source_paper_title=paper.title,
                    source_paper_id=paper.id
                )
            else:
                # Granular Scientific Concept
                concept_id = f"concept_{normalize_node_name(c_name)}"
                concept_papers.setdefault(concept_id, []).append(paper.title)

                if not G.has_node(concept_id):
                    G.add_node(
                        concept_id,
                        label=c_name,
                        full_label=c_name,
                        type="concept",
                        level=c_level,
                        relevance=c_score
                    )
                    type_counts["concept"] += 1

                # Paper -> Concept edge
                G.add_edge(
                    paper_node_id,
                    concept_id,
                    relation="STUDIES_CONCEPT",
                    weight=round(float(c_score), 2),
                    evidence=f"Publication investigates '{c_name}' (taxonomic relevance score: {round(float(c_score), 2)}).",
                    is_explicit=True,
                    source_paper_title=paper.title,
                    source_paper_id=paper.id
                )

        # 3. Extract Elements (Limitations, Methods, Findings) from SQLite
        elements = db.query(models.ExtractedElement).filter(models.ExtractedElement.paper_id == paper.id).all()
        for elem in elements:
            if not elem.text or len(elem.text.strip()) < 15:
                continue

            elem_id = f"{elem.element_type}_{elem.id}"
            elem_text_preview = elem.text[:50] + ("..." if len(elem.text) > 50 else "")

            if not G.has_node(elem_id):
                G.add_node(
                    elem_id,
                    label=elem_text_preview,
                    full_label=elem.text,
                    type=elem.element_type,
                    is_explicit=elem.is_explicit,
                    context_span=elem.context_span or "",
                    confidence=elem.confidence,
                    paper_title=paper.title
                )
                type_counts[elem.element_type] = type_counts.get(elem.element_type, 0) + 1

            # Determine explicit edge relation
            relation_map = {
                "limitation": "IDENTIFIES_LIMITATION",
                "method": "APPLIES_METHOD",
                "finding": "REPORTS_FINDING",
                "objective": "DECLARES_OBJECTIVE",
                "future_work": "PROPOSES_FUTURE_WORK"
            }
            rel = relation_map.get(elem.element_type, "ASSOCIATED_WITH")

            G.add_edge(
                paper_node_id,
                elem_id,
                relation=rel,
                weight=round(float(elem.confidence or 1.0), 2),
                evidence=elem.text,
                is_explicit=elem.is_explicit,
                context_span=elem.context_span,
                source_paper_title=paper.title,
                source_paper_id=paper.id
            )

    # 4. Synthesize Co-Occurrence edges between concepts that appear together in multiple papers
    concept_list = list(concept_papers.keys())
    for i in range(len(concept_list)):
        for j in range(i + 1, len(concept_list)):
            c1 = concept_list[i]
            c2 = concept_list[j]
            shared_papers = set(concept_papers[c1]).intersection(set(concept_papers[c2]))
            if len(shared_papers) >= 2:  # Shared across at least 2 distinct papers
                c1_label = G.nodes[c1].get("full_label", c1)
                c2_label = G.nodes[c2].get("full_label", c2)
                G.add_edge(
                    c1,
                    c2,
                    relation="CO_OCCURS_WITH",
                    weight=len(shared_papers),
                    evidence=f"Concepts '{c1_label}' and '{c2_label}' co-occur across {len(shared_papers)} independent publications: {'; '.join(list(shared_papers)[:2])}.",
                    is_explicit=True,
                    source_paper_title=f"{len(shared_papers)} Publications",
                    source_paper_id="co_occurrence"
                )

    # 5. Compute Network Analytics & Centrality
    centralities = nx.degree_centrality(G) if G.number_of_nodes() > 0 else {}
    density = round(nx.density(G), 4) if G.number_of_nodes() > 1 else 0.0

    # Format nodes
    nodes_payload = []
    for node_id, attrs in G.nodes(data=True):
        centrality = centralities.get(node_id, 0.0)
        degree = G.degree(node_id)
        # Scaled radius: minimum 8px, scaling up to 26px for hubs
        node_size = max(8, min(28, int(8 + (centrality * 40) + (degree * 0.8))))

        nodes_payload.append({
            "id": node_id,
            "label": attrs.get("label", node_id),
            "full_label": attrs.get("full_label", attrs.get("label", node_id)),
            "type": attrs.get("type", "concept"),
            "size": node_size,
            "centrality": round(centrality, 3),
            "degree": degree,
            "properties": attrs
        })

    # Format edges
    edges_payload = []
    for u, v, attrs in G.edges(data=True):
        edges_payload.append({
            "source": u,
            "target": v,
            "relation": attrs.get("relation", "CONNECTED_TO"),
            "weight": attrs.get("weight", 1.0),
            "evidence": attrs.get("evidence", ""),
            "is_explicit": attrs.get("is_explicit", True),
            "context_span": attrs.get("context_span", ""),
            "source_paper_title": attrs.get("source_paper_title", ""),
            "source_paper_id": attrs.get("source_paper_id", "")
        })

    return {
        "nodes": nodes_payload,
        "edges": edges_payload,
        "node_count": len(nodes_payload),
        "edge_count": len(edges_payload),
        "domains": sorted(list(domains_set)),
        "metrics": {
            "density": density,
            "node_count": len(nodes_payload),
            "edge_count": len(edges_payload),
            "paper_nodes": type_counts["paper"],
            "concept_nodes": type_counts["concept"],
            "limitation_nodes": type_counts["limitation"],
            "method_nodes": type_counts["method"],
            "finding_nodes": type_counts["finding"],
            "domain_nodes": type_counts["domain"]
        }
    }
