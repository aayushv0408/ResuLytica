import logging
import math
import re
from dataclasses import dataclass
from typing import Any, Dict, List, Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.adapters.embedding_provider import BaseEmbeddingProvider, get_embedding_provider
from app.db.models.document import Document, DocumentChunk

logger = logging.getLogger("talentlens.retriever")


@dataclass
class RetrievedPassage:
    chunk_id: str
    document_id: str
    candidate_id: str
    chunk_index: int
    page_number: Optional[int]
    section_name: Optional[str]
    char_start: int
    char_end: int
    text: str
    dense_score: float
    lexical_score: float
    hybrid_score: float


class EvidenceRetriever:
    """Performs hybrid vector and lexical retrieval over candidate resume chunks.

    Guarantees strict tenant and candidate workspace isolation.
    """

    def __init__(self, embedding_provider: Optional[BaseEmbeddingProvider] = None):
        self.embedding_provider = embedding_provider or get_embedding_provider()

    def _cosine_similarity(self, vec1: List[float], vec2: List[float]) -> float:
        if not vec1 or not vec2 or len(vec1) != len(vec2):
            return 0.0
        dot = sum(a * b for a, b in zip(vec1, vec2))
        norm1 = math.sqrt(sum(a * a for a, b in zip(vec1, vec2)))
        norm2 = math.sqrt(sum(b * b for a, b in zip(vec1, vec2)))
        if norm1 > 0 and norm2 > 0:
            return dot / (norm1 * norm2)
        return dot

    def _lexical_similarity(self, query_terms: List[str], chunk_text: str) -> float:
        if not query_terms or not chunk_text:
            return 0.0
        lower_text = chunk_text.lower()
        chunk_tokens = set(re.findall(r"\w+", lower_text))
        if not chunk_tokens:
            return 0.0

        matches = sum(1 for term in query_terms if term in chunk_tokens or term in lower_text)
        return min(1.0, matches / max(1, len(query_terms)))

    def rank_chunks(
        self,
        chunks: List[Any],
        candidate_id: str,
        requirement_text: str,
        top_k: int = 4,
    ) -> List[RetrievedPassage]:
        """Performs reciprocal rank fusion (RRF) combining dense vector search and BM25/lexical matching."""
        if not chunks:
            return []

        # 1. Dense Vector Scoring
        query_vector = self.embedding_provider.embed_query(requirement_text)
        dense_scores = []
        for ch in chunks:
            emb = getattr(ch, "embedding", None)
            if emb:
                score = self._cosine_similarity(query_vector, emb)
            else:
                score = 0.0
            dense_scores.append((ch, score))

        dense_scores.sort(key=lambda x: x[1], reverse=True)
        dense_rank_map = {getattr(ch, "id", str(rank)): rank for rank, (ch, _) in enumerate(dense_scores)}

        # 2. Lexical Keyword Scoring
        terms = [
            t.lower()
            for t in re.findall(r"\w+", requirement_text)
            if len(t) > 2 and t.lower() not in {"and", "for", "with", "the", "experience", "required"}
        ]

        lexical_scores = []
        for ch in chunks:
            text = getattr(ch, "chunk_text", "")
            score = self._lexical_similarity(terms, text)
            lexical_scores.append((ch, score))

        lexical_scores.sort(key=lambda x: x[1], reverse=True)
        lexical_rank_map = {getattr(ch, "id", str(rank)): rank for rank, (ch, _) in enumerate(lexical_scores)}

        # 3. Reciprocal Rank Fusion (RRF)
        rrf_results = []
        for i, ch in enumerate(chunks):
            ch_id = getattr(ch, "id", str(i))
            r_dense = dense_rank_map.get(ch_id, 999)
            r_lexical = lexical_rank_map.get(ch_id, 999)
            rrf_score = (1.0 / (60.0 + r_dense)) + (1.0 / (60.0 + r_lexical))

            d_score = next((s for c, s in dense_scores if getattr(c, "id", None) == ch_id), 0.0)
            l_score = next((s for c, s in lexical_scores if getattr(c, "id", None) == ch_id), 0.0)

            text = getattr(ch, "chunk_text", "")
            rrf_results.append(
                RetrievedPassage(
                    chunk_id=ch_id,
                    document_id=getattr(ch, "document_id", ""),
                    candidate_id=candidate_id,
                    chunk_index=getattr(ch, "chunk_index", 0),
                    page_number=getattr(ch, "page_number", 1) or 1,
                    section_name=getattr(ch, "section_name", None),
                    char_start=getattr(ch, "char_start", 0) or 0,
                    char_end=getattr(ch, "char_end", len(text)) or len(text),
                    text=text,
                    dense_score=round(d_score, 4),
                    lexical_score=round(l_score, 4),
                    hybrid_score=round(rrf_score, 6),
                )
            )

        rrf_results.sort(key=lambda x: x.hybrid_score, reverse=True)
        return rrf_results[:top_k]

    async def retrieve_candidate_evidence(
        self,
        job_id: str,
        candidate_id: str,
        requirement_text: str,
        session: AsyncSession,
        top_k: int = 4,
    ) -> List[RetrievedPassage]:
        """Retrieves top-k relevant chunks for a specific candidate and requirement query."""
        stmt = (
            select(DocumentChunk)
            .join(Document, DocumentChunk.document_id == Document.id)
            .where(
                Document.job_id == job_id,
                Document.candidate_id == candidate_id,
            )
            .order_by(DocumentChunk.chunk_index.asc())
        )
        res = await session.execute(stmt)
        chunks = list(res.scalars().all())

        return self.rank_chunks(
            chunks=chunks,
            candidate_id=candidate_id,
            requirement_text=requirement_text,
            top_k=top_k,
        )
