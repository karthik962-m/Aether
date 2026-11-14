import logging
import uuid
from typing import Optional, Any
import numpy as np
from sqlalchemy.orm import Session
from app import models
from app.services.embeddings import generate_embedding, generate_embeddings_batch
from app.services.graph_builder import build_session_knowledge_graph

logger = logging.getLogger("aether.gap_detector")

def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    """Computes cosine similarity between two float vectors."""
    a = np.array(vec_a, dtype=np.float32)
    b = np.array(vec_b, dtype=np.float32)
    norm_a = np.linalg.norm(a)
    norm_b = np.linalg.norm(b)
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return float(np.dot(a, b) / (norm_a * norm_b))

def detect_recurring_limitations(
    db: Session,
    session_id: str,
    similarity_threshold: float = 0.65
) -> list[dict[str, Any]]:
    """
    Algorithm 1: Discovers recurring unresolved limitations across independent publications.
    Gathers author limitations, generates embeddings, clusters similar roadblocks,
    and flags systemic bottlenecks where 2 or more distinct papers state similar problems.
    """
    limitations = (
        db.query(models.ExtractedElement, models.Paper)
        .join(models.Paper, models.ExtractedElement.paper_id == models.Paper.id)
        .filter(models.Paper.session_id == session_id)
        .filter(models.ExtractedElement.element_type == "limitation")
        .all()
    )

    if len(limitations) < 2:
        return []

    texts = [elem.text for elem, _ in limitations]
    embeddings = generate_embeddings_batch(texts)

    clusters: list[list[int]] = []
    visited = set()

    # Simple greedy agglomerative clustering based on cosine similarity
    for i in range(len(limitations)):
        if i in visited:
            continue
        cluster = [i]
        visited.add(i)
        for j in range(i + 1, len(limitations)):
            if j not in visited:
                sim = cosine_similarity(embeddings[i], embeddings[j])
                if sim >= similarity_threshold:
                    cluster.append(j)
                    visited.add(j)
        clusters.append(cluster)

    candidate_gaps = []
    for cluster in clusters:
        # Check if cluster spans at least 2 distinct papers
        cluster_elements = [limitations[idx] for idx in cluster]
        distinct_paper_ids = list({paper.id for _, paper in cluster_elements})
        
        if len(distinct_paper_ids) >= 2:
            lead_elem, lead_paper = cluster_elements[0]
            supporting_papers = []
            evidence_passages = []
            
            for elem, paper in cluster_elements:
                supporting_papers.append(paper.id)
                evidence_passages.append({
                    "paper_id": paper.id,
                    "paper_title": paper.title,
                    "passage": elem.text,
                    "context_span": elem.context_span,
                    "is_explicit": elem.is_explicit
                })

            # Synthesize clean gap title & description
            title = f"Recurring Roadblock: {lead_elem.text[:70]}..." if len(lead_elem.text) > 70 else f"Recurring Roadblock: {lead_elem.text}"
            desc = (
                f"Multiple independent studies identify a recurring technical limitation or bottleneck: "
                f"'{lead_elem.text}'. Across {len(distinct_paper_ids)} analyzed publications, authors explicitly cite "
                f"unresolved constraints in this area."
            )
            rationale = (
                f"Flagged because {len(distinct_paper_ids)} distinct scientific papers reported semantically converging "
                f"limitations (similarity >= {similarity_threshold}). This indicates a persistent problem not yet resolved by individual approaches."
            )
            uncertainties = (
                "Author statements are derived from published abstracts. Differences in experimental datasets, "
                "evaluation metrics, or benchmark tasks across these papers may influence the manifestation of this limitation."
            )
            next_steps = (
                "Formulate a targeted benchmark comparing the performance of proposed methods under this specific failure mode. "
                "Investigate whether hybrid architectures or complementary knowledge representations mitigate this recurring constraint."
            )

            candidate_gaps.append({
                "gap_type": "recurring_limitation",
                "title": title,
                "description": desc,
                "rationale": rationale,
                "supporting_paper_ids": supporting_papers,
                "evidence_passages": evidence_passages,
                "conflicting_paper_ids": [],
                "conflicting_evidence": [],
                "uncertainties": uncertainties,
                "suggested_next_steps": next_steps,
                "priority_score": min(1.0, round(0.5 + 0.15 * len(distinct_paper_ids), 2))
            })

    return candidate_gaps

def detect_contradictory_findings(
    db: Session,
    session_id: str,
    concept_similarity_threshold: float = 0.60
) -> list[dict[str, Any]]:
    """
    Algorithm 2: Identifies contradictory or divergent findings between scientific studies.
    Pairs findings from papers investigating the same or similar concept that exhibit
    antonymous polarity or divergent outcomes (e.g., success vs degradation/drawback).
    """
    findings = (
        db.query(models.ExtractedElement, models.Paper)
        .join(models.Paper, models.ExtractedElement.paper_id == models.Paper.id)
        .filter(models.Paper.session_id == session_id)
        .filter(models.ExtractedElement.element_type == "finding")
        .all()
    )

    limitations = (
        db.query(models.ExtractedElement, models.Paper)
        .join(models.Paper, models.ExtractedElement.paper_id == models.Paper.id)
        .filter(models.Paper.session_id == session_id)
        .filter(models.ExtractedElement.element_type == "limitation")
        .all()
    )

    if not findings or not limitations:
        return []

    finding_texts = [f.text for f, _ in findings]
    limitation_texts = [l.text for l, _ in limitations]

    f_embeddings = generate_embeddings_batch(finding_texts)
    l_embeddings = generate_embeddings_batch(limitation_texts)

    candidate_gaps = []
    seen_pairs = set()

    # Compare positive findings with negative limitations on the same topic
    for i, (f_elem, f_paper) in enumerate(findings):
        for j, (l_elem, l_paper) in enumerate(limitations):
            if f_paper.id == l_paper.id:
                continue  # Within the same paper, it's a trade-off, not a cross-study contradiction

            pair_key = tuple(sorted([f_paper.id, l_paper.id]))
            if pair_key in seen_pairs:
                continue

            sim = cosine_similarity(f_embeddings[i], l_embeddings[j])
            # High conceptual overlap between finding and limitation implies divergent claims
            if sim >= concept_similarity_threshold:
                seen_pairs.add(pair_key)

                title = f"Divergent Outcomes: Efficacy vs Roadblock regarding '{f_paper.concepts[0]['name'] if f_paper.concepts else 'shared concept'}'"
                desc = (
                    f"A divergence in scientific findings exists between '{f_paper.title}' and '{l_paper.title}'. "
                    f"While one study demonstrates effective performance ('{f_elem.text[:80]}...'), "
                    f"another study notes that vanilla implementations face notable roadblocks ('{l_elem.text[:80]}...')."
                )
                rationale = (
                    f"Flagged because paper '{f_paper.title[:40]}...' reports positive empirical validation, "
                    f"whereas '{l_paper.title[:40]}...' highlights failure modes on overlapping conceptual space "
                    f"(semantic alignment: {int(sim*100)}%)."
                )
                uncertainties = (
                    "Divergent claims often stem from unstated moderator variables, such as dataset domain, "
                    "parameter scales, evaluation metrics, or differing baseline implementations rather than direct empirical conflict."
                )
                next_steps = (
                    "Perform a controlled ablation study evaluating both techniques under identical experimental benchmarks. "
                    "Identify the boundary conditions and contextual factors determining when the positive finding holds vs when the limitation dominates."
                )

                candidate_gaps.append({
                    "gap_type": "contradiction",
                    "title": title,
                    "description": desc,
                    "rationale": rationale,
                    "supporting_paper_ids": [f_paper.id],
                    "evidence_passages": [{
                        "paper_id": f_paper.id,
                        "paper_title": f_paper.title,
                        "passage": f_elem.text,
                        "context_span": f_elem.context_span,
                        "is_explicit": f_elem.is_explicit,
                        "claim_type": "Positive Finding"
                    }],
                    "conflicting_paper_ids": [l_paper.id],
                    "conflicting_evidence": [{
                        "paper_id": l_paper.id,
                        "paper_title": l_paper.title,
                        "passage": l_elem.text,
                        "context_span": l_elem.context_span,
                        "is_explicit": l_elem.is_explicit,
                        "claim_type": "Reported Limitation / Roadblock"
                    }],
                    "uncertainties": uncertainties,
                    "suggested_next_steps": next_steps,
                    "priority_score": 0.85
                })

    return candidate_gaps

def detect_structural_holes_and_bridges(
    db: Session,
    session_id: str
) -> list[dict[str, Any]]:
    """
    Algorithm 3: Identifies cross-domain structural holes (underexplored connections).
    Analyzes the NetworkX graph for pairs of concepts with high individual importance
    that bridge across disparate domains but have no direct co-occurrence edge.
    """
    graph_data = build_session_knowledge_graph(db, session_id)
    nodes = graph_data.get("nodes", [])
    edges = graph_data.get("edges", [])

    concept_nodes = [n for n in nodes if n["type"] == "concept"]
    if len(concept_nodes) < 3:
        return []

    # Map existing direct connections
    existing_edges = set()
    for e in edges:
        existing_edges.add((e["source"], e["target"]))
        existing_edges.add((e["target"], e["source"]))

    # Sort concepts by centrality (most influential first)
    concept_nodes.sort(key=lambda n: n["centrality"], reverse=True)
    top_concepts = concept_nodes[:6]

    candidate_gaps = []
    seen_pairs = set()

    for i in range(len(top_concepts)):
        for j in range(i + 1, len(top_concepts)):
            c1 = top_concepts[i]
            c2 = top_concepts[j]
            pair_key = tuple(sorted([c1["id"], c2["id"]]))

            if pair_key in seen_pairs:
                continue
            seen_pairs.add(pair_key)

            # Check if there is NO direct edge between them
            if (c1["id"], c2["id"]) not in existing_edges:
                title = f"Underexplored Connection: '{c1['full_label']}' and '{c2['full_label']}'"
                desc = (
                    f"Although both '{c1['full_label']}' (centrality: {c1['centrality']}) and "
                    f"'{c2['full_label']}' (centrality: {c2['centrality']}) are prominent concepts in the active corpus, "
                    f"there is no direct co-occurrence edge linking them across the analyzed publications."
                )
                rationale = (
                    f"Flagged by topological graph analysis as a structural hole. Both concepts represent high-centrality hubs "
                    f"within their respective sub-communities, yet their intersection remains unexamined in this literature collection."
                )
                uncertainties = (
                    "This topological gap reflects the current ingested corpus. Wider global literature may contain niche "
                    "studies not captured in this query."
                )
                next_steps = (
                    f"Investigate the theoretical feasibility of transferring principles or algorithms from {c1['full_label']} "
                    f"to address open problems in {c2['full_label']}."
                )

                candidate_gaps.append({
                    "gap_type": "structural_hole",
                    "title": title,
                    "description": desc,
                    "rationale": rationale,
                    "supporting_paper_ids": [],
                    "evidence_passages": [{
                        "concept_a": c1["full_label"],
                        "centrality_a": c1["centrality"],
                        "concept_b": c2["full_label"],
                        "centrality_b": c2["centrality"]
                    }],
                    "conflicting_paper_ids": [],
                    "conflicting_evidence": [],
                    "uncertainties": uncertainties,
                    "suggested_next_steps": next_steps,
                    "priority_score": 0.70
                })
                if len(candidate_gaps) >= 3:
                    break
        if len(candidate_gaps) >= 3:
            break

    return candidate_gaps

def detect_sparse_method_combinations(
    db: Session,
    session_id: str
) -> list[dict[str, Any]]:
    """
    Algorithm 4: Detects potentially missing combinations of methods and concepts.
    Finds methodologies successfully evaluated on one problem class that have not yet
    been applied to other active concepts in the session.
    """
    methods = (
        db.query(models.ExtractedElement, models.Paper)
        .join(models.Paper, models.ExtractedElement.paper_id == models.Paper.id)
        .filter(models.Paper.session_id == session_id)
        .filter(models.ExtractedElement.element_type == "method")
        .all()
    )

    papers = db.query(models.Paper).filter(models.Paper.session_id == session_id).all()
    all_concepts = list({c["name"] for p in papers for c in (p.concepts or []) if c.get("level", 0) >= 1})

    if not methods or len(all_concepts) < 2:
        return []

    candidate_gaps = []
    seen = set()

    for elem, paper in methods[:4]:
        # Identify concepts studied in this paper
        paper_concepts = {c["name"] for c in (paper.concepts or [])}
        untested_concepts = [c for c in all_concepts if c not in paper_concepts]

        if untested_concepts:
            target_concept = untested_concepts[0]
            pair_key = (elem.id, target_concept)
            if pair_key in seen:
                continue
            seen.add(pair_key)

            title = f"Unapplied Methodological Combination: '{elem.text[:45]}...' on '{target_concept}'"
            desc = (
                f"The methodology '{elem.text[:80]}...' developed in '{paper.title}' has been evaluated on "
                f"{', '.join(list(paper_concepts)[:2])}, but has not been tested on '{target_concept}' in the analyzed corpus."
            )
            rationale = (
                f"Flagged because method formulation from paper '{paper.title[:35]}...' shows efficacy, "
                f"creating a methodological opportunity for application to '{target_concept}'."
            )
            uncertainties = (
                f"Assumptions underlying this method may not trivially generalize to {target_concept}. "
                f"Differences in data representations, graph sparsity, or latency constraints must be evaluated."
            )
            next_steps = (
                f"Design an experimental pipeline adapting '{elem.text[:40]}...' to the {target_concept} benchmark."
            )

            candidate_gaps.append({
                "gap_type": "sparse_combination",
                "title": title,
                "description": desc,
                "rationale": rationale,
                "supporting_paper_ids": [paper.id],
                "evidence_passages": [{
                    "paper_id": paper.id,
                    "paper_title": paper.title,
                    "method_passage": elem.text,
                    "tested_concepts": list(paper_concepts),
                    "untested_concept": target_concept
                }],
                "conflicting_paper_ids": [],
                "conflicting_evidence": [],
                "uncertainties": uncertainties,
                "suggested_next_steps": next_steps,
                "priority_score": 0.65
            })
            if len(candidate_gaps) >= 2:
                break

    return candidate_gaps

def run_all_gap_detection_algorithms(db: Session, session_id: str) -> list[models.CandidateGap]:
    """
    Orchestrates all 4 opportunity discovery algorithms, clears previous candidate gaps for the session,
    persists new candidate opportunities to SQLite, and returns the models.
    """
    session_obj = db.query(models.ResearchSession).filter(models.ResearchSession.id == session_id).first()
    if not session_obj:
        raise ValueError(f"Session with ID {session_id} not found")

    # 1. Gather all candidates across algorithms
    candidates: list[dict[str, Any]] = []
    candidates.extend(detect_recurring_limitations(db, session_id))
    candidates.extend(detect_contradictory_findings(db, session_id))
    candidates.extend(detect_structural_holes_and_bridges(db, session_id))
    candidates.extend(detect_sparse_method_combinations(db, session_id))

    # 2. Clean previous gaps for this session for idempotency
    db.query(models.CandidateGap).filter(models.CandidateGap.session_id == session_id).delete()

    # 3. Persist new candidate gaps
    saved_models = []
    for c in candidates:
        gap_model = models.CandidateGap(
            id=str(uuid.uuid4()),
            session_id=session_id,
            gap_type=c["gap_type"],
            title=c["title"],
            description=c["description"],
            rationale=c["rationale"],
            supporting_paper_ids=c.get("supporting_paper_ids", []),
            evidence_passages=c.get("evidence_passages", []),
            conflicting_paper_ids=c.get("conflicting_paper_ids", []),
            conflicting_evidence=c.get("conflicting_evidence", []),
            uncertainties=c.get("uncertainties", ""),
            suggested_next_steps=c.get("suggested_next_steps", ""),
            priority_score=c.get("priority_score", 0.5)
        )
        db.add(gap_model)
        saved_models.append(gap_model)

    db.commit()
    for m in saved_models:
        db.refresh(m)

    # Sort descending by priority score
    saved_models.sort(key=lambda g: g.priority_score, reverse=True)
    return saved_models
