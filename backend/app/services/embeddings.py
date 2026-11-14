
import logging
import numpy as np

logger = logging.getLogger("aether.embeddings")

_EMBEDDING_MODEL = None
_MODEL_LOAD_ATTEMPTED = False
_IS_FALLBACK = False


class FallbackEmbeddingModel:
    """Lightweight fallback embedding model."""

    def __init__(self, dimension=384):
        self.dimension = dimension
        self.is_fallback = True

    def encode(self, texts, **kwargs):
        from sklearn.feature_extraction.text import HashingVectorizer

        if isinstance(texts, str):
            texts = [texts]

        vectorizer = HashingVectorizer(
            n_features=self.dimension,
            alternate_sign=False,
            norm="l2",
        )
        return vectorizer.transform(texts).toarray().astype(np.float32)


def get_embedding_model():
    """Load SentenceTransformer, falling back if necessary."""
    global _EMBEDDING_MODEL, _MODEL_LOAD_ATTEMPTED, _IS_FALLBACK

    if _EMBEDDING_MODEL is not None:
        return _EMBEDDING_MODEL, _IS_FALLBACK

    try:
        from sentence_transformers import SentenceTransformer
        from app.config import settings

        logger.info("Loading embedding model: %s", settings.EMBEDDING_MODEL)

        _EMBEDDING_MODEL = SentenceTransformer(
            settings.EMBEDDING_MODEL,
            device=settings.DEVICE,
        )
        _IS_FALLBACK = False
        _MODEL_LOAD_ATTEMPTED = True

        logger.info("SentenceTransformer loaded successfully.")
        return _EMBEDDING_MODEL, _IS_FALLBACK

    except Exception:
        logger.exception("SentenceTransformer failed to load.")

        try:
            fallback = FallbackEmbeddingModel()
            fallback.encode(["startup test"])

            _EMBEDDING_MODEL = fallback
            _IS_FALLBACK = True
            _MODEL_LOAD_ATTEMPTED = True

            logger.warning("Using fallback embeddings.")
            return _EMBEDDING_MODEL, _IS_FALLBACK

        except Exception:
            logger.exception("Fallback embedding initialization failed.")
            _MODEL_LOAD_ATTEMPTED = False
            raise RuntimeError(
                "Could not initialize SentenceTransformer or fallback embeddings."
            )


def generate_embedding(text: str) -> list[float]:
    """Generate one embedding vector."""
    if not text or not text.strip():
        return [0.0] * 384

    model, _ = get_embedding_model()
    embedding = model.encode(
        text.strip(),
        show_progress_bar=False,
    )

    if isinstance(embedding, np.ndarray):
        if embedding.ndim > 1:
            embedding = embedding[0]
        return embedding.tolist()

    return list(embedding)


def generate_embeddings_batch(texts: list[str]) -> list[list[float]]:
    """Generate embeddings for multiple texts."""
    if not texts:
        return []

    cleaned_texts = [
        text.strip() if text and text.strip() else "empty text"
        for text in texts
    ]

    model, _ = get_embedding_model()
    embeddings = model.encode(
        cleaned_texts,
        batch_size=32,
        show_progress_bar=False,
    )

    if isinstance(embeddings, np.ndarray):
        return embeddings.tolist()

    return [list(embedding) for embedding in embeddings]


def is_embedding_fallback() -> bool:
    """Check whether fallback embeddings are active."""
    _, fallback = get_embedding_model()
    return fallback
