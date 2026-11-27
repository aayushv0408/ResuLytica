import io
import pytest
from app.adapters.embedding_provider import SemanticHashingEmbeddingProvider
from app.db.models.document import Document, DocumentChunk
from app.services.chunking_service import ChunkingService
from app.services.document_parser import DocumentParser
from app.services.evidence_retriever import EvidenceRetriever


# 1. Document Parser Tests
def test_document_parser_txt_and_sections():
    parser = DocumentParser()
    content = (
        "Sarah Jenkins\n"
        "sarah.jenkins@example.com | (555) 345-6789 | github.com/sjenkins\n\n"
        "EXPERIENCE\n"
        "Senior Backend Engineer at TechCorp\n"
        "Architected distributed data pipelines using Python, FastAPI, and PostgreSQL.\n\n"
        "SKILLS\n"
        "Python, FastAPI, PostgreSQL, Docker, Kubernetes, AWS\n\n"
        "EDUCATION\n"
        "B.S. in Computer Science, State University\n"
    ).encode("utf-8")

    result = parser.parse(file_bytes=content, filename="sarah_resume.txt")

    assert result.parse_status == "PARSED"
    assert result.contact_info.email == "sarah.jenkins@example.com"
    assert result.contact_info.phone == "(555) 345-6789"
    assert result.contact_info.github_url == "https://github.com/sjenkins"
    assert "EXPERIENCE" in result.sections
    assert "SKILLS" in result.sections
    assert len(result.pages) == 1


def test_document_parser_empty_and_oversized():
    parser = DocumentParser()

    # Empty file
    empty_result = parser.parse(file_bytes=b"", filename="empty.pdf")
    assert empty_result.parse_status == "EMPTY"
    assert empty_result.size_bytes == 0

    # Oversized file (>15MB)
    huge_bytes = b"0" * (16 * 1024 * 1024)
    huge_result = parser.parse(file_bytes=huge_bytes, filename="huge.pdf")
    assert huge_result.parse_status == "PARSE_ERROR"
    assert "exceeds maximum allowed limit" in (huge_result.error_message or "")


def test_document_parser_unsupported_format():
    parser = DocumentParser()
    res = parser.parse(file_bytes=b"dummy executable bytes", filename="malicious.exe")
    assert res.parse_status == "PARSE_ERROR"
    assert "Unsupported document format" in (res.error_message or "")


# 2. Chunking & Embedding Tests
def test_chunking_with_offsets_and_embeddings():
    embedder = SemanticHashingEmbeddingProvider()
    chunker = ChunkingService(target_chunk_size=200, overlap=40, embedding_provider=embedder)

    sample_text = (
        "Principal Architect with 8 years of experience building cloud native systems.\n\n"
        "Extensive production expertise with Python, FastAPI, and distributed caching with Redis.\n\n"
        "Designed and implemented high-throughput vector search pipelines using PostgreSQL and pgvector."
    )

    chunks = chunker.chunk_document(sample_text, generate_embeddings=True)

    assert len(chunks) >= 1
    for c in chunks:
        assert c.char_start >= 0
        assert c.char_end > c.char_start
        assert c.embedding is not None
        assert len(c.embedding) == 384


def test_semantic_embedding_cosine_similarity():
    embedder = SemanticHashingEmbeddingProvider()

    query_vec = embedder.embed_query("Python FastAPI asynchronous backend API")
    match_vec = embedder.embed_query("Engineered high throughput REST APIs using Python and FastAPI")
    unrelated_vec = embedder.embed_query("18th century European renaissance oil painting and sculpture")

    def cosine(v1, v2):
        return sum(a * b for a, b in zip(v1, v2))

    score_match = cosine(query_vec, match_vec)
    score_unrelated = cosine(query_vec, unrelated_vec)

    assert score_match > score_unrelated
    assert score_match > 0.40


# 3. Hybrid RRF Retrieval & Strict Candidate Isolation Tests
def test_hybrid_retrieval_and_strict_candidate_isolation():
    embedder = SemanticHashingEmbeddingProvider()
    retriever = EvidenceRetriever(embedding_provider=embedder)

    # Candidate A chunks
    chunk_a = DocumentChunk(
        id="chunk-a-1",
        document_id="doc-a",
        chunk_index=0,
        page_number=1,
        section_name="EXPERIENCE",
        char_start=0,
        char_end=56,
        chunk_text="Alice: Expert in Python and FastAPI backend development.",
        embedding=embedder.embed_query("Alice: Expert in Python and FastAPI backend development."),
    )

    # Candidate B chunks
    chunk_b = DocumentChunk(
        id="chunk-b-1",
        document_id="doc-b",
        chunk_index=0,
        page_number=1,
        section_name="EXPERIENCE",
        char_start=0,
        char_end=68,
        chunk_text="Bob: Specializes in React, Next.js, and Tailwind CSS design systems.",
        embedding=embedder.embed_query("Bob: Specializes in React, Next.js, and Tailwind CSS design systems."),
    )

    # Query Candidate A for "Python FastAPI"
    results_a = retriever.rank_chunks(
        chunks=[chunk_a],
        candidate_id="candidate-A",
        requirement_text="Python FastAPI backend",
        top_k=3,
    )
    assert len(results_a) == 1
    assert results_a[0].chunk_id == "chunk-a-1"
    assert "FastAPI" in results_a[0].text
    assert results_a[0].hybrid_score > 0.0

    # Strict isolation check: When ranking candidate B's chunks, candidate A's chunks are never present
    results_b = retriever.rank_chunks(
        chunks=[chunk_b],
        candidate_id="candidate-B",
        requirement_text="Python FastAPI backend",
        top_k=3,
    )
    assert len(results_b) == 1
    assert results_b[0].chunk_id == "chunk-b-1"
    assert results_b[0].chunk_id != "chunk-a-1"
