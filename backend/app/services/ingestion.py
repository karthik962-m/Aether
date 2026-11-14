import json
import logging
import re
import urllib.parse
from pathlib import Path
from typing import Optional, Any
import httpx
from sqlalchemy.orm import Session
from app.config import settings
from app import models

logger = logging.getLogger("aether.ingestion")

def reconstruct_abstract(inverted_index: Optional[dict[str, list[int]]]) -> str:
    """
    Reconstructs an abstract paragraph from OpenAlex's inverted index representation.
    Returns empty string if inverted_index is missing or empty.
    """
    if not inverted_index or not isinstance(inverted_index, dict):
        return ""
    try:
        max_idx = max(max(positions) for positions in inverted_index.values() if positions)
        words = [""] * (max_idx + 1)
        for word, positions in inverted_index.items():
            for pos in positions:
                if 0 <= pos <= max_idx:
                    words[pos] = word
        return " ".join(filter(bool, words))
    except Exception as e:
        logger.warning(f"Error reconstructing abstract inverted index: {e}")
        return ""

def normalize_title(title: str) -> str:
    """Normalizes paper title for reliable deduplication."""
    if not title:
        return ""
    return re.sub(r"[^\w\s]", "", title.lower()).strip()

def fetch_openalex_papers(
    query: str,
    limit: int = 10,
    require_abstract: bool = True,
    timeout_sec: float = 12.0
) -> dict[str, Any]:
    """
    Retrieves scientific publications from the OpenAlex API with polite-pool headers.
    Returns a dict with 'papers', 'total_found', 'source', and 'error' if any.
    """
    cleaned_query = query.strip()
    if not cleaned_query:
        return {"papers": [], "total_found": 0, "source": "openalex", "error": "Query cannot be empty"}

    encoded = urllib.parse.quote_plus(cleaned_query)
    filter_param = "&filter=has_abstract:true" if require_abstract else ""
    url = f"{settings.OPENALEX_BASE_URL}/works?search={encoded}{filter_param}&per_page={min(limit, 25)}"
    headers = {"User-Agent": f"mailto:{settings.OPENALEX_EMAIL}"}

    try:
        with httpx.Client(timeout=timeout_sec) as client:
            resp = client.get(url, headers=headers)
            if resp.status_code != 200:
                logger.error(f"OpenAlex returned HTTP {resp.status_code}: {resp.text[:200]}")
                return {
                    "papers": [],
                    "total_found": 0,
                    "source": "openalex",
                    "error": f"OpenAlex API returned status {resp.status_code}"
                }
            
            data = resp.json()
            raw_results = data.get("results", [])
            total_count = data.get("meta", {}).get("count", len(raw_results))

            parsed_papers = []
            seen_titles = set()
            seen_dois = set()

            for item in raw_results:
                title = (item.get("title") or "").strip()
                if not title:
                    continue
                
                norm_title = normalize_title(title)
                doi = (item.get("doi") or "").lower().strip()

                if norm_title in seen_titles or (doi and doi in seen_dois):
                    continue
                seen_titles.add(norm_title)
                if doi:
                    seen_dois.add(doi)

                abstract = reconstruct_abstract(item.get("abstract_inverted_index"))
                has_abstract = bool(abstract and len(abstract) > 20)
                
                # Extract author names
                authors = []
                for a in item.get("authorships", []):
                    name = a.get("author", {}).get("display_name")
                    if name:
                        authors.append(name)

                # Extract concept hierarchy
                concepts = []
                for c in item.get("concepts", [])[:6]:
                    c_name = c.get("display_name")
                    if c_name:
                        concepts.append({
                            "name": c_name,
                            "score": round(float(c.get("score", 0)), 3),
                            "level": c.get("level", 0)
                        })

                primary_loc = item.get("primary_location") or {}
                source_meta = primary_loc.get("source") or {}
                venue = source_meta.get("display_name") or "Peer-Reviewed Publication"

                landing_url = primary_loc.get("landing_page_url") or item.get("doi") or item.get("id")

                paper_id = item.get("id", "").replace("https://openalex.org/", "")
                if not paper_id:
                    paper_id = f"W_{abs(hash(title))}"

                parsed_papers.append({
                    "id": paper_id,
                    "title": title,
                    "authors": authors,
                    "publication_year": item.get("publication_year"),
                    "abstract": abstract if has_abstract else "Abstract not provided in OpenAlex metadata.",
                    "is_abstract_only": True,  # Full text is not ingested yet
                    "has_abstract": has_abstract,
                    "doi": item.get("doi"),
                    "url": landing_url,
                    "venue": venue,
                    "citation_count": item.get("cited_by_count", 0),
                    "concepts": concepts,
                    "is_demo_data": False,
                    "source_label": "Live OpenAlex API"
                })

            return {
                "papers": parsed_papers,
                "total_found": total_count,
                "source": "live_openalex",
                "error": None
            }

    except httpx.TimeoutException:
        logger.warning(f"OpenAlex timeout for query: {query}")
        return {
            "papers": [],
            "total_found": 0,
            "source": "openalex",
            "error": "OpenAlex API timed out. Try again or load offline benchmark papers."
        }
    except Exception as e:
        logger.error(f"OpenAlex retrieval error: {e}", exc_info=True)
        return {
            "papers": [],
            "total_found": 0,
            "source": "openalex",
            "error": f"OpenAlex connection error: {str(e)}"
        }

def load_offline_sample_papers() -> list[dict[str, Any]]:
    """
    Loads curated real benchmark papers cached from OpenAlex for offline demonstration.
    Clearly marked as demo data to maintain scientific reliability.
    """
    sample_file = settings.BASE_DIR / "sample_papers.json"
    if not sample_file.exists():
        logger.warning(f"Sample papers cache not found at {sample_file}")
        return []
    
    try:
        with open(sample_file, "r", encoding="utf-8") as f:
            data = json.load(f)
            # Ensure every item has demo tag
            for item in data:
                item["is_demo_data"] = True
                item["source_label"] = "Curated Benchmark Cache (Offline Fallback)"
            return data
    except Exception as e:
        logger.error(f"Failed to load sample papers: {e}")
        return []

def persist_papers_to_session(
    db: Session,
    session_id: str,
    papers_data: list[dict[str, Any]]
) -> tuple[list[models.Paper], int]:
    """
    Deduplicates and persists a list of paper dicts into the database for the given session.
    Updates the session paper count.
    """
    session_obj = db.query(models.ResearchSession).filter(models.ResearchSession.id == session_id).first()
    if not session_obj:
        raise ValueError(f"Session with ID {session_id} not found")

    existing_papers = db.query(models.Paper).filter(models.Paper.session_id == session_id).all()
    existing_dois = {p.doi.lower().strip() for p in existing_papers if p.doi}
    existing_titles = {normalize_title(p.title) for p in existing_papers}
    existing_ids = {p.id for p in existing_papers}

    added_papers = []
    for p in papers_data:
        raw_id = p["id"]
        row_id = f"{session_id}_{raw_id}"
        doi = (p.get("doi") or "").lower().strip()
        norm_title = normalize_title(p.get("title", ""))

        if row_id in existing_ids or (doi and doi in existing_dois) or (norm_title and norm_title in existing_titles):
            continue

        paper_model = models.Paper(
            id=row_id,
            openalex_id=raw_id,
            session_id=session_id,
            title=p.get("title", "Untitled"),
            authors=p.get("authors", []),
            publication_year=p.get("publication_year"),
            abstract=p.get("abstract"),
            is_abstract_only=p.get("is_abstract_only", True),
            doi=p.get("doi"),
            url=p.get("url"),
            venue=p.get("venue"),
            citation_count=p.get("citation_count", 0),
            concepts=p.get("concepts", []),
            raw_metadata={
                "is_demo_data": p.get("is_demo_data", False),
                "source_label": p.get("source_label", "OpenAlex API")
            }
        )
        db.add(paper_model)
        added_papers.append(paper_model)
        existing_ids.add(row_id)
        if doi:
            existing_dois.add(doi)
        if norm_title:
            existing_titles.add(norm_title)

    db.commit()
    for paper in added_papers:
        db.refresh(paper)

    # Update session paper count
    total_count = db.query(models.Paper).filter(models.Paper.session_id == session_id).count()
    session_obj.paper_count = total_count
    db.commit()
    db.refresh(session_obj)

    return added_papers, len(added_papers)
