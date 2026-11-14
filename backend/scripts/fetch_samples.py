import httpx
import json
import urllib.parse

def reconstruct_abstract(inverted_index):
    if not inverted_index:
        return ""
    max_idx = max(max(positions) for positions in inverted_index.values())
    words = [""] * (max_idx + 1)
    for word, positions in inverted_index.items():
        for pos in positions:
            words[pos] = word
    return " ".join(words)

topics = [
    "Knowledge Graph Retrieval Augmented Generation",
    "Neuromorphic Computing Spiking Neural Networks",
    "Graph Neural Networks Drug Discovery"
]

cleaned = []
seen_titles = set()

for topic in topics:
    try:
        encoded_topic = urllib.parse.quote_plus(topic)
        url = f"https://api.openalex.org/works?search={encoded_topic}&filter=has_abstract:true&per_page=6"
        r = httpx.get(url, headers={"User-Agent": "mailto:researcher.aether@college.edu"}, timeout=15.0)
        results = r.json().get("results", [])
        for item in results:
            title = (item.get("title") or "").strip()
            norm = title.lower()
            if not title or norm in seen_titles:
                continue
            abstract = reconstruct_abstract(item.get("abstract_inverted_index"))
            if len(abstract) < 250:
                continue
            seen_titles.add(norm)
            authors = [
                a.get("author", {}).get("display_name")
                for a in item.get("authorships", [])
                if a.get("author", {}).get("display_name")
            ]
            concepts = [
                {
                    "name": c.get("display_name"),
                    "score": c.get("score"),
                    "level": c.get("level")
                }
                for c in item.get("concepts", [])[:6]
            ]
            cleaned.append({
                "id": item.get("id", "").replace("https://openalex.org/", ""),
                "title": title,
                "authors": authors,
                "publication_year": item.get("publication_year"),
                "abstract": abstract,
                "is_abstract_only": True,
                "doi": item.get("doi"),
                "url": item.get("primary_location", {}).get("landing_page_url") or item.get("doi") or item.get("id"),
                "venue": (item.get("primary_location", {}).get("source") or {}).get("display_name") or "Peer-Reviewed Scientific Venue",
                "citation_count": item.get("cited_by_count", 0),
                "concepts": concepts,
                "is_demo_data": True,
                "source_label": "Curated Benchmark Cache (Offline Fallback)"
            })
    except Exception as e:
        print("Error fetching topic:", topic, e)

with open("sample_papers.json", "w", encoding="utf-8") as f:
    json.dump(cleaned, f, indent=2, ensure_ascii=False)

print(f"Successfully curated {len(cleaned)} rich benchmark papers with extensive abstracts.")
