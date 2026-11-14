import logging
from typing import Optional, Any
from pathlib import Path
import chromadb
from chromadb.config import Settings as ChromaSettings
from sqlalchemy.orm import Session
from app.config import settings
from app.services.embeddings import (
    generate_embedding,
    generate_embeddings_batch,
    is_embedding_fallback
)
from app import models

logger = logging.getLogger("aether.vector_store")

_CHROMA_CLIENT = None
_COLLECTION_NAME = "aether_corpus"

def get_chroma_client() -> chromadb.PersistentClient:
    """Singleton getter for the persistent ChromaDB client."""
    global _CHROMA_CLIENT
    if _CHROMA_CLIENT is None:
        persist_path = Path(settings.CHROMA_PERSIST_DIR)
        persist_path.mkdir(parents=True, exist_ok=True)
        logger.info(f"Initializing persistent ChromaDB at {persist_path}")
        _CHROMA_CLIENT = chromadb.PersistentClient(
            path=str(persist_path),
            settings=ChromaSettings(anonymized_telemetry=False)
        )
    return _CHROMA_CLIENT

def get_or_create_collection():
    """Gets or creates the persistent aether_corpus collection configured with cosine distance."""
    client = get_chroma_client()
    return client.get_or_create_collection(
        name=_COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"}
    )

def index_paper_and_elements(
    paper: models.Paper,
    elements: list[models.ExtractedElement]
) -> int:
    """
    Indexes a paper's abstract and its extracted rhetorical sections into ChromaDB.
    Uses deterministic IDs and upsert to avoid duplicates.
    """
    if not paper.abstract and not elements:
        return 0

    collection = get_or_create_collection()

    ids: list[str] = []
    documents: list[str] = []
    metadatas: list[dict[str, Any]] = []

    # 1. Index full abstract if available
    if paper.abstract and len(paper.abstract.strip()) > 30:
        doc_id = f"{paper.id}_abstract"
        doc_text = f"Title: {paper.title}\nAbstract: {paper.abstract.strip()}"
        ids.append(doc_id)
        documents.append(doc_text)
        metadatas.append({
            "session_id": str(paper.session_id),
            "paper_id": str(paper.id),
            "paper_title": str(paper.title)[:200],
            "year": int(paper.publication_year or 0),
            "venue": str(paper.venue or "Publication")[:100],
            "doi": str(paper.doi or "")[:100],
            "item_type": "paper",
            "is_explicit": True,
            "context_span": "Full Abstract"
        })

    # 2. Index each extracted element (limitation, finding, method, objective)
    for elem in elements:
        if not elem.text or len(elem.text.strip()) < 15:
            continue
        doc_id = f"elem_{elem.id}"
        doc_text = f"Paper: {paper.title}\n{elem.element_type.capitalize()}: {elem.text.strip()}"
        ids.append(doc_id)
        documents.append(doc_text)
        metadatas.append({
            "session_id": str(paper.session_id),
            "paper_id": str(paper.id),
            "paper_title": str(paper.title)[:200],
            "year": int(paper.publication_year or 0),
            "venue": str(paper.venue or "Publication")[:100],
            "doi": str(paper.doi or "")[:100],
            "item_type": str(elem.element_type),
            "is_explicit": bool(elem.is_explicit),
            "context_span": str(elem.context_span or "")
        })

    if not ids:
        return 0

    embeddings = generate_embeddings_batch(documents)
    collection.upsert(
        ids=ids,
        documents=documents,
        embeddings=embeddings,
        metadatas=metadatas
    )

    return len(ids)

def index_all_session_papers(db: Session, session_id: str) -> dict[str, Any]:
    """
    Indexes all papers and their extracted elements for a given research session into ChromaDB.
    """
    papers = db.query(models.Paper).filter(models.Paper.session_id == session_id).all()
    if not papers:
        return {"session_id": session_id, "indexed_count": 0, "papers_count": 0}

    total_indexed = 0
    for paper in papers:
        elements = db.query(models.ExtractedElement).filter(models.ExtractedElement.paper_id == paper.id).all()
        count = index_paper_and_elements(paper, elements)
        total_indexed += count

    return {
        "session_id": session_id,
        "indexed_count": total_indexed,
        "papers_count": len(papers),
        "is_fallback": is_embedding_fallback(),
        "model": "all-MiniLM-L6-v2" if not is_embedding_fallback() else "scikit-learn tfidf fallback"
    }

def generate_retrieval_rationale(item_type: str, score: float, text: str, query: str) -> str:
    """Synthesizes an authentic explanation string describing why this passage was retrieved."""
    pct = int(score * 100)
    if item_type == "limitation":
        return f"Semantic match ({pct}%): Surfaces an explicit author-stated roadblock or methodological limitation directly addressing aspects of '{query}'."
    elif item_type == "finding":
        return f"Semantic match ({pct}%): Highlights an empirical research outcome or experimental validation conceptually aligned with '{query}'."
    elif item_type == "method":
        return f"Semantic match ({pct}%): Identifies an architectural approach, pipeline, or algorithmic technique related to '{query}'."
    elif item_type == "objective":
        return f"Semantic match ({pct}%): Identifies a declared research intent or problem framing that matches '{query}'."
    else:
        return f"Semantic match ({pct}%): Demonstrates overall thematic and contextual embedding proximity across the publication's abstract."

def query_semantic_search(
    session_id: str,
    query: str,
    top_k: int = 5,
    filter_type: Optional[str] = None
) -> dict[str, Any]:
    """
    Executes a vector similarity search in ChromaDB.
    Converts cosine distance to similarity score and formats transparent results with explanations.
    """
    cleaned_query = query.strip()
    if not cleaned_query:
        return {
            "query": "",
            "results": [],
            "total_retrieved": 0,
            "disclaimer": "Semantic similarity reflects embedding vector proximity and does not constitute proof of scientific quality or novelty."
        }

    collection = get_or_create_collection()
    query_vector = generate_embedding(cleaned_query)

    # Build Chroma where clause
    where_clause: dict[str, Any]
    if filter_type and filter_type.lower() != "all":
        where_clause = {
            "$and": [
                {"session_id": session_id},
                {"item_type": filter_type.lower()}
            ]
        }
    else:
        where_clause = {"session_id": session_id}

    try:
        raw_results = collection.query(
            query_embeddings=[query_vector],
            n_results=min(max(top_k, 1), 25),
            where=where_clause,
            include=["documents", "metadatas", "distances"]
        )
    except Exception as e:
        logger.error(f"ChromaDB search query failed: {e}", exc_info=True)
        return {
            "query": cleaned_query,
            "results": [],
            "total_retrieved": 0,
            "error": f"Vector search error: {str(e)}",
            "disclaimer": "Semantic similarity reflects embedding vector proximity and does not constitute proof of scientific quality or novelty."
        }

    ids = raw_results.get("ids", [[]])[0]
    docs = raw_results.get("documents", [[]])[0]
    metas = raw_results.get("metadatas", [[]])[0]
    distances = raw_results.get("distances", [[]])[0]

    items = []
    for doc_id, doc_text, meta, dist in zip(ids, docs, metas, distances):
        # Convert cosine distance to cosine similarity: sim = 1.0 - dist
        similarity = max(0.0, round(float(1.0 - dist), 3))
        item_type = meta.get("item_type", "paper")
        
        # Clean doc text if it has a prefix
        display_text = doc_text
        if "\nAbstract: " in display_text:
            display_text = display_text.split("\nAbstract: ", 1)[1]
        elif ": " in display_text and display_text.startswith("Paper: "):
            parts = display_text.split("\n", 1)
            if len(parts) > 1:
                display_text = parts[1]

        rationale = generate_retrieval_rationale(item_type, similarity, display_text, cleaned_query)

        items.append({
            "id": doc_id,
            "score": similarity,
            "type": item_type,
            "text": display_text,
            "paper_id": meta.get("paper_id", ""),
            "paper_title": meta.get("paper_title", "Untitled Publication"),
            "paper_doi": meta.get("doi", ""),
            "paper_year": meta.get("year", None),
            "paper_venue": meta.get("venue", ""),
            "is_explicit": meta.get("is_explicit", True),
            "context_span": meta.get("context_span", ""),
            "retrieval_rationale": rationale
        })

    # Sort descending by similarity score
    items.sort(key=lambda x: x["score"], reverse=True)

    return {
        "query": cleaned_query,
        "results": items,
        "total_retrieved": len(items),
        "is_fallback": is_embedding_fallback(),
        "disclaimer": "Semantic similarity reflects embedding vector proximity and does not constitute proof of scientific quality or novelty."
    }
