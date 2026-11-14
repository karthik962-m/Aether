import re
import logging
from typing import Optional, Any
from sqlalchemy.orm import Session
from app import models

logger = logging.getLogger("aether.nlp")

# Regex to safely split academic text into sentences without splitting on common abbreviations
ACADEMIC_ABBREVIATIONS = (
    r"(?:e\.g\.|i\.e\.|et al\.|vs\.|fig\.|ref\.|dr\.|prof\.|approx\.|vol\.|no\.)"
)

def segment_sentences(text: str) -> list[str]:
    """
    Splits academic text into sentences while protecting abbreviations and numbers.
    """
    if not text or not text.strip():
        return []
    
    cleaned = text.strip().replace("\n", " ")
    
    # Temporarily substitute periods in common abbreviations
    protected = cleaned
    replacements = {}
    for i, match in enumerate(re.finditer(ACADEMIC_ABBREVIATIONS, cleaned, re.IGNORECASE)):
        token = match.group(0)
        placeholder = f"__ABBR_{i}__"
        replacements[placeholder] = token
        protected = protected.replace(token, placeholder)

    # Split on sentence boundaries: period/exclamation/question followed by space and capital letter or end of string
    raw_sentences = re.split(r'(?<=[.!?])\s+(?=[A-Z0-9"“])', protected)
    
    sentences = []
    for s in raw_sentences:
        # Restore placeholders
        for placeholder, original in replacements.items():
            s = s.replace(placeholder, original)
        s_clean = s.strip()
        if len(s_clean) > 15:  # Filter out trivial fragments
            sentences.append(s_clean)
            
    return sentences

# --- Linguistic Cue Patterns ---

OBJECTIVE_PATTERNS = [
    (r"\b(?:we|this paper|this study|this work)\s+(?:propose|proposes|present|presents|introduce|introduces|develop|develops)\b", 0.95),
    (r"\b(?:our\s+(?:goal|objective|purpose|aim)\s+is\s+to)\b", 0.95),
    (r"\b(?:we\s+(?:investigate|explore|examine|aim\s+to|focus\s+on))\b", 0.90),
    (r"\b(?:to\s+(?:address|solve|tackle|overcome)\s+this\s+(?:issue|limitation|problem|challenge),\s+we)\b", 0.95),
    (r"\b(?:this\s+(?:paper|article|work)\s+addresses)\b", 0.90),
]

METHOD_PATTERNS = [
    (r"\b(?:we\s+(?:employ|utilize|use|adopt|apply|formulate|design))\b", 0.90),
    (r"\b(?:framework|architecture|algorithm|pipeline|benchmark|neural\s+network|transformer|graph\s+neural)\b", 0.85),
    (r"\b(?:we\s+(?:evaluate|test|train|fine-tune)\s+(?:our|the)\s+(?:model|framework|approach|system))\b", 0.90),
    (r"\b(?:based\s+on|leveraging|incorporating|integrating|via\s+a)\b", 0.80),
]

FINDING_PATTERNS = [
    (r"\b(?:results?\s+(?:demonstrate|show|indicate|reveal|confirm))\b", 0.95),
    (r"\b(?:experimental\s+results?\s+(?:show|confirm|demonstrate))\b", 0.95),
    (r"\b(?:we\s+find\s+that|our\s+findings?\s+(?:suggest|indicate))\b", 0.95),
    (r"\b(?:outperforms?|achieves?|surpasses?|state-of-the-art|significant\s+improvement)\b", 0.90),
    (r"\b(?:effectively\s+(?:reduces?|enhances?|improves?|mitigates?))\b", 0.90),
    (r"\b(?:demonstrates?\s+(?:superior|competitive)\s+performance)\b", 0.90),
]

LIMITATION_PATTERNS = [
    (r"\b(?:however|nevertheless|nonetheless),\b", 0.90),
    (r"\b(?:despite\s+(?:these|recent|its)\s+(?:advancements?|success|progress))\b", 0.95),
    (r"\b(?:face[s]?\s+inherent\s+limitations?|inherent\s+drawback[s]?)\b", 0.98),
    (r"\b(?:limited\s+by|suffers?\s+from|constrained\s+by|restricting\s+their)\b", 0.95),
    (r"\b(?:bottleneck|vulnerability|vulnerable\s+to|degrades?\s+when)\b", 0.90),
    (r"\b(?:neglect[s]?\s+structural|issues?\s+of\s+hallucinations?|noise\s+and\s+neglect)\b", 0.95),
    (r"\b(?:remains?\s+(?:a\s+challenge|unresolved|unclear|difficult|elusive))\b", 0.95),
    (r"\b(?:lack\s+of\s+(?:up-to-date|domain-specific|labeled|structured))\b", 0.95),
    (r"\b(?:cannot\s+easily|fails?\s+to|inability\s+to)\b", 0.85),
    (r"\b(?:computational\s+(?:complexity|overhead|cost)|scalability\s+issues?)\b", 0.90),
]

FUTURE_WORK_PATTERNS = [
    (r"\b(?:future\s+(?:work|research|directions?|studies))\b", 0.95),
    (r"\b(?:we\s+leave\s+(?:this|further|exploration)\s+for\s+future\s+work)\b", 0.95),
    (r"\b(?:promising\s+avenue\s+for\s+future|warrants?\s+further\s+investigation)\b", 0.95),
    (r"\b(?:could\s+be\s+extended\s+to|future\s+efforts\s+will\s+focus)\b", 0.90),
]

def match_sentence_patterns(sentence: str, patterns: list[tuple[str, float]]) -> Optional[tuple[float, list[str]]]:
    """Checks if a sentence matches any of the compiled regex patterns."""
    matched_keywords = []
    max_confidence = 0.0
    for pattern, conf in patterns:
        m = re.search(pattern, sentence, re.IGNORECASE)
        if m:
            matched_keywords.append(m.group(0))
            if conf > max_confidence:
                max_confidence = conf
    if matched_keywords:
        return max_confidence, matched_keywords
    return None

def extract_elements_from_abstract(
    abstract_text: str,
    paper_id: str,
    paper_title: str = "",
    concepts: Optional[list[dict]] = None
) -> list[dict[str, Any]]:
    """
    Parses a paper's abstract to extract rhetorical elements:
    - Objectives
    - Methods
    - Findings
    - Author-stated Limitations
    - Future Work suggestions
    
    Distinguishes explicit source statements from AI/heuristic inferred claims.
    """
    if not abstract_text or len(abstract_text.strip()) < 30:
        return []

    sentences = segment_sentences(abstract_text)
    total_sentences = len(sentences)
    if total_sentences == 0:
        return []

    extracted: list[dict[str, Any]] = []

    for idx, sentence in enumerate(sentences):
        span_label = f"Abstract Sentence {idx + 1} of {total_sentences}"
        
        # 1. Check for Explicit Author Limitations (Highest priority for AETHER)
        limitation_match = match_sentence_patterns(sentence, LIMITATION_PATTERNS)
        if limitation_match:
            conf, keywords = limitation_match
            extracted.append({
                "paper_id": paper_id,
                "element_type": "limitation",
                "text": sentence,
                "context_span": span_label,
                "is_explicit": True,  # Author explicitly wrote this limitation
                "confidence": conf,
                "keywords": keywords
            })
            # If a limitation is found, we don't treat it as a finding
            continue

        # 2. Check for Future Work
        future_match = match_sentence_patterns(sentence, FUTURE_WORK_PATTERNS)
        if future_match:
            conf, keywords = future_match
            extracted.append({
                "paper_id": paper_id,
                "element_type": "future_work",
                "text": sentence,
                "context_span": span_label,
                "is_explicit": True,
                "confidence": conf,
                "keywords": keywords
            })
            continue

        # 3. Check for Findings / Results
        finding_match = match_sentence_patterns(sentence, FINDING_PATTERNS)
        if finding_match:
            conf, keywords = finding_match
            extracted.append({
                "paper_id": paper_id,
                "element_type": "finding",
                "text": sentence,
                "context_span": span_label,
                "is_explicit": True,
                "confidence": conf,
                "keywords": keywords
            })
            continue

        # 4. Check for Objectives / Goals
        objective_match = match_sentence_patterns(sentence, OBJECTIVE_PATTERNS)
        if objective_match:
            conf, keywords = objective_match
            extracted.append({
                "paper_id": paper_id,
                "element_type": "objective",
                "text": sentence,
                "context_span": span_label,
                "is_explicit": True,
                "confidence": conf,
                "keywords": keywords
            })
            continue

        # 5. Check for Methods / Implementation
        method_match = match_sentence_patterns(sentence, METHOD_PATTERNS)
        if method_match:
            conf, keywords = method_match
            extracted.append({
                "paper_id": paper_id,
                "element_type": "method",
                "text": sentence,
                "context_span": span_label,
                "is_explicit": True,
                "confidence": conf,
                "keywords": keywords
            })

    # Heuristic Inferred Fallbacks if explicit statements were missing:
    # If no objective was explicitly matched, typically the first or second sentence outlines the topic/objective
    has_objective = any(e["element_type"] == "objective" for e in extracted)
    if not has_objective and total_sentences > 0:
        extracted.append({
            "paper_id": paper_id,
            "element_type": "objective",
            "text": sentences[0],
            "context_span": "Abstract Sentence 1 (Inferred Context)",
            "is_explicit": False,  # NLP-inferred contextual goal
            "confidence": 0.70,
            "keywords": ["contextual_inferred_objective"]
        })

    # If concepts were passed, tag domain scientific methodology if not already identified
    has_method = any(e["element_type"] == "method" for e in extracted)
    if not has_method and concepts:
        method_concepts = [c["name"] for c in concepts if c.get("level", 0) >= 1][:3]
        if method_concepts:
            extracted.append({
                "paper_id": paper_id,
                "element_type": "method",
                "text": f"Paper employs domain methodology and concepts: {', '.join(method_concepts)}.",
                "context_span": "OpenAlex Concept Taxonomy (Inferred)",
                "is_explicit": False,  # Concept taxonomy inference
                "confidence": 0.75,
                "keywords": method_concepts
            })

    return extracted

def process_and_persist_paper_elements(
    db: Session,
    paper: models.Paper
) -> list[models.ExtractedElement]:
    """
    Runs text processing on a paper, removes any stale extractions for this paper,
    and saves newly extracted elements to the SQLite database.
    """
    if not paper.abstract:
        return []

    # Clean previous elements for idempotency
    db.query(models.ExtractedElement).filter(models.ExtractedElement.paper_id == paper.id).delete()

    elements_data = extract_elements_from_abstract(
        abstract_text=paper.abstract,
        paper_id=paper.id,
        paper_title=paper.title,
        concepts=paper.concepts or []
    )

    models_to_add = []
    for elem in elements_data:
        m = models.ExtractedElement(
            paper_id=elem["paper_id"],
            element_type=elem["element_type"],
            text=elem["text"],
            context_span=elem["context_span"],
            is_explicit=elem["is_explicit"],
            confidence=elem["confidence"],
            keywords=elem["keywords"]
        )
        db.add(m)
        models_to_add.append(m)

    db.commit()
    for m in models_to_add:
        db.refresh(m)

    return models_to_add

def process_all_session_papers(db: Session, session_id: str) -> dict[str, Any]:
    """
    Processes all papers in a session, extracting sections and limitations.
    Returns counts of extractions by type.
    """
    papers = db.query(models.Paper).filter(models.Paper.session_id == session_id).all()
    
    total_processed = 0
    type_counts: dict[str, int] = {
        "objective": 0,
        "method": 0,
        "finding": 0,
        "limitation": 0,
        "future_work": 0
    }
    explicit_count = 0
    inferred_count = 0

    for paper in papers:
        extracted = process_and_persist_paper_elements(db, paper)
        total_processed += 1
        for elem in extracted:
            type_counts[elem.element_type] = type_counts.get(elem.element_type, 0) + 1
            if elem.is_explicit:
                explicit_count += 1
            else:
                inferred_count += 1

    return {
        "session_id": session_id,
        "papers_processed": total_processed,
        "elements_extracted": sum(type_counts.values()),
        "by_type": type_counts,
        "explicit_statements_count": explicit_count,
        "inferred_statements_count": inferred_count
    }
