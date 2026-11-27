import logging
import re
from dataclasses import dataclass
from typing import List, Optional

from app.adapters.embedding_provider import BaseEmbeddingProvider, get_embedding_provider
from app.services.document_parser import PageData

logger = logging.getLogger("talentlens.chunking")


@dataclass
class TextChunk:
    chunk_index: int
    page_number: Optional[int]
    section_name: Optional[str]
    char_start: int
    char_end: int
    chunk_text: str
    embedding: Optional[List[float]] = None


class ChunkingService:
    """Chunks text along paragraph and section boundaries, computing embedding vectors."""

    def __init__(
        self,
        target_chunk_size: int = 400,
        overlap: int = 80,
        embedding_provider: Optional[BaseEmbeddingProvider] = None,
    ):
        self.target_chunk_size = target_chunk_size
        self.overlap = overlap
        self.embedding_provider = embedding_provider or get_embedding_provider()

    def chunk_document(
        self,
        full_text: str,
        pages: Optional[List[PageData]] = None,
        sections: Optional[dict[str, str]] = None,
        generate_embeddings: bool = True,
    ) -> List[TextChunk]:
        if not full_text or not full_text.strip():
            return []

        chunks: List[TextChunk] = []
        text_length = len(full_text)
        current_offset = 0
        chunk_index = 0

        # Sliding window with boundary awareness
        while current_offset < text_length:
            end_offset = min(current_offset + self.target_chunk_size, text_length)

            if end_offset < text_length:
                # Seek natural paragraph or sentence boundary
                boundary = full_text.rfind("\n\n", current_offset, end_offset)
                if boundary == -1 or boundary <= current_offset + 50:
                    boundary = full_text.rfind("\n", current_offset, end_offset)
                if boundary == -1 or boundary <= current_offset + 50:
                    boundary = full_text.rfind(". ", current_offset, end_offset)
                if boundary == -1 or boundary <= current_offset + 50:
                    boundary = full_text.rfind(" ", current_offset, end_offset)

                if boundary > current_offset + 50:
                    end_offset = boundary + 1

            chunk_text = full_text[current_offset:end_offset].strip()

            if chunk_text:
                page_num = self._find_page_number(current_offset, pages)
                sec_name = self._find_section_name(
                    current_offset, end_offset, sections, full_text
                )

                chunks.append(
                    TextChunk(
                        chunk_index=chunk_index,
                        page_number=page_num,
                        section_name=sec_name,
                        char_start=current_offset,
                        char_end=end_offset,
                        chunk_text=chunk_text,
                    )
                )
                chunk_index += 1

            next_offset = end_offset - self.overlap
            if next_offset <= current_offset:
                next_offset = end_offset
            current_offset = next_offset

        # Generate embeddings batch
        if generate_embeddings and chunks and self.embedding_provider:
            texts = [c.chunk_text for c in chunks]
            vectors = self.embedding_provider.embed_documents(texts)
            for chunk, vec in zip(chunks, vectors):
                chunk.embedding = vec

        return chunks

    def _find_page_number(
        self, offset: int, pages: Optional[List[PageData]]
    ) -> Optional[int]:
        if not pages:
            return 1
        for page in pages:
            if page.char_start <= offset <= page.char_end:
                return page.page_number
        return pages[-1].page_number if pages else 1

    def _find_section_name(
        self,
        char_start: int,
        char_end: int,
        sections: Optional[dict[str, str]],
        full_text: str,
    ) -> Optional[str]:
        if not sections:
            return None
        snippet = full_text[char_start : min(char_start + 60, char_end)].strip()
        for sec, content in sections.items():
            if snippet in content:
                return sec
        return None
