import logging
import os
import uuid
from typing import List, Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.errors import BadRequestException, NotFoundException
from app.db.models.candidate import Candidate
from app.db.models.document import Document, DocumentChunk
from app.services.chunking_service import ChunkingService
from app.services.document_parser import DocumentParser, ParsedDocumentResult

logger = logging.getLogger("talentlens.documents")


class DocumentService:
    """Manages document uploads, deduplication, parsing, chunk persistence, and retries."""

    def __init__(self):
        self.parser = DocumentParser()
        self.chunker = ChunkingService(target_chunk_size=400, overlap=80)

    async def process_resume_upload(
        self,
        job_id: str,
        file_bytes: bytes,
        filename: str,
        mime_type: Optional[str],
        session: AsyncSession,
        enable_ocr: bool = False,
    ) -> Document:
        # 1. Parse document text and metadata
        parsed: ParsedDocumentResult = self.parser.parse(
            file_bytes=file_bytes,
            filename=filename,
            mime_type=mime_type,
            enable_ocr=enable_ocr,
        )

        # 2. Check for duplicate upload in this job (Idempotent upload)
        dup_query = select(Document).where(
            Document.job_id == job_id,
            Document.content_hash == parsed.content_hash,
        )
        dup_result = await session.execute(dup_query)
        existing_doc = dup_result.scalars().first()

        if existing_doc:
            logger.info(
                f"Duplicate document detected (hash: {parsed.content_hash}) for job {job_id}."
            )
            return existing_doc

        # 3. Save physical file to private storage directory (sanitizing filename against path traversal CWE-22)
        storage_dir = os.path.join(settings.STORAGE_DIR, "resumes", job_id)
        os.makedirs(storage_dir, exist_ok=True)
        safe_filename = os.path.basename(filename).replace("/", "_").replace("\\", "_")
        storage_filename = f"{uuid.uuid4()}_{safe_filename}"
        storage_path = os.path.join(storage_dir, storage_filename)

        with open(storage_path, "wb") as f:
            f.write(file_bytes)

        # 4. Create or associate Candidate record
        contact = parsed.contact_info
        candidate = Candidate(
            job_id=job_id,
            display_name=contact.display_name or filename.rsplit(".", 1)[0],
            email=contact.email,
            phone=contact.phone,
            github_url=contact.github_url,
            linkedin_url=contact.linkedin_url,
            portfolio_url=contact.portfolio_url,
            profile_json={
                "sections": list(parsed.sections.keys()),
                "source_file": filename,
                "is_scanned": parsed.is_scanned,
            },
        )
        session.add(candidate)
        await session.flush()

        # 5. Create Document record
        document = Document(
            job_id=job_id,
            candidate_id=candidate.id,
            document_type="RESUME",
            original_filename=filename,
            storage_key=storage_path,
            content_hash=parsed.content_hash,
            mime_type=parsed.mime_type,
            size_bytes=parsed.size_bytes,
            parse_status=parsed.parse_status,
            parsed_text=parsed.text,
        )
        session.add(document)
        await session.flush()

        # 6. Generate and save document chunks with embeddings
        if parsed.parse_status == "PARSED" and parsed.text:
            text_chunks = self.chunker.chunk_document(
                full_text=parsed.text,
                pages=parsed.pages,
                sections=parsed.sections,
                generate_embeddings=True,
            )

            for tc in text_chunks:
                chunk = DocumentChunk(
                    document_id=document.id,
                    chunk_index=tc.chunk_index,
                    page_number=tc.page_number,
                    section_name=tc.section_name,
                    char_start=tc.char_start,
                    char_end=tc.char_end,
                    chunk_text=tc.chunk_text,
                    embedding=tc.embedding,
                )
                session.add(chunk)

        await session.commit()
        await session.refresh(document)
        return document

    async def retry_failed_document(
        self,
        job_id: str,
        document_id: str,
        session: AsyncSession,
        enable_ocr: bool = True,
    ) -> Document:
        """Idempotently re-attempts parsing and indexing for a previously failed or unparsed document."""
        stmt = (
            select(Document)
            .where(Document.id == document_id, Document.job_id == job_id)
            .options(selectinload(Document.chunks))
        )
        res = await session.execute(stmt)
        doc = res.scalars().first()

        if not doc:
            raise NotFoundException("Document not found in this job workspace", "DOCUMENT_NOT_FOUND")

        if not os.path.exists(doc.storage_key):
            raise BadRequestException("Original document file no longer exists in storage", "FILE_NOT_FOUND")

        with open(doc.storage_key, "rb") as f:
            file_bytes = f.read()

        parsed = self.parser.parse(
            file_bytes=file_bytes,
            filename=doc.original_filename,
            mime_type=doc.mime_type,
            enable_ocr=enable_ocr,
        )

        doc.parse_status = parsed.parse_status
        doc.parsed_text = parsed.text

        # Delete old chunks if any
        for old_ch in doc.chunks:
            await session.delete(old_ch)

        # Generate new chunks
        if parsed.parse_status == "PARSED" and parsed.text:
            text_chunks = self.chunker.chunk_document(
                full_text=parsed.text,
                pages=parsed.pages,
                sections=parsed.sections,
                generate_embeddings=True,
            )
            for tc in text_chunks:
                chunk = DocumentChunk(
                    document_id=doc.id,
                    chunk_index=tc.chunk_index,
                    page_number=tc.page_number,
                    section_name=tc.section_name,
                    char_start=tc.char_start,
                    char_end=tc.char_end,
                    chunk_text=tc.chunk_text,
                    embedding=tc.embedding,
                )
                session.add(chunk)

        await session.commit()
        await session.refresh(doc)
        return doc

    async def list_documents_for_job(
        self, job_id: str, session: AsyncSession
    ) -> List[Document]:
        stmt = (
            select(Document)
            .where(Document.job_id == job_id)
            .order_by(Document.created_at.desc())
        )
        result = await session.execute(stmt)
        return list(result.scalars().all())
