import hashlib
import io
import logging
import re
from dataclasses import dataclass, field
from typing import Dict, List, Optional

logger = logging.getLogger("talentlens.parser")


@dataclass
class PageData:
    page_number: int
    text: str
    char_start: int
    char_end: int


@dataclass
class CandidateContactInfo:
    display_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    github_url: Optional[str] = None
    linkedin_url: Optional[str] = None
    portfolio_url: Optional[str] = None


@dataclass
class ParsedDocumentResult:
    original_filename: str
    mime_type: str
    size_bytes: int
    content_hash: str
    text: str
    pages: List[PageData] = field(default_factory=list)
    sections: Dict[str, str] = field(default_factory=dict)
    contact_info: CandidateContactInfo = field(default_factory=CandidateContactInfo)
    parse_status: str = "PARSED"  # PARSED, PARSE_ERROR, ENCRYPTED, EMPTY, SCANNED_NEEDS_OCR
    is_scanned: bool = False
    error_message: Optional[str] = None


class DocumentParser:
    """Robust extractor for PDF and DOCX files with corruption detection, encryption checks, and OCR readiness."""

    MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024  # 15 MB limit

    EMAIL_REGEX = re.compile(r"[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+")
    PHONE_REGEX = re.compile(
        r"(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}"
    )
    GITHUB_REGEX = re.compile(r"github\.com/([a-zA-Z0-9_-]+)", re.IGNORECASE)
    LINKEDIN_REGEX = re.compile(r"linkedin\.com/in/([a-zA-Z0-9_-]+)", re.IGNORECASE)
    PORTFOLIO_REGEX = re.compile(
        r"https?://(?:www\.)?([a-zA-Z0-9_-]+\.(?:io|dev|me|tech|com|org))",
        re.IGNORECASE,
    )

    SECTION_HEADERS = [
        "SUMMARY",
        "OBJECTIVE",
        "PROFESSIONAL SUMMARY",
        "EXPERIENCE",
        "WORK EXPERIENCE",
        "EMPLOYMENT HISTORY",
        "EDUCATION",
        "SKILLS",
        "TECHNICAL SKILLS",
        "PROJECTS",
        "KEY PROJECTS",
        "CERTIFICATIONS",
        "HONORS",
        "AWARDS",
        "PUBLICATIONS",
    ]

    def parse(
        self,
        file_bytes: bytes,
        filename: str,
        mime_type: Optional[str] = None,
        enable_ocr: bool = False,
    ) -> ParsedDocumentResult:
        size_bytes = len(file_bytes)
        content_hash = hashlib.sha256(file_bytes).hexdigest()
        lower_name = filename.lower()

        # 1. Size Validation
        if size_bytes == 0:
            return ParsedDocumentResult(
                original_filename=filename,
                mime_type=mime_type or "application/octet-stream",
                size_bytes=0,
                content_hash=content_hash,
                text="",
                parse_status="EMPTY",
                error_message="Uploaded document is completely empty (0 bytes).",
            )

        if size_bytes > self.MAX_FILE_SIZE_BYTES:
            return ParsedDocumentResult(
                original_filename=filename,
                mime_type=mime_type or "application/octet-stream",
                size_bytes=size_bytes,
                content_hash=content_hash,
                text="",
                parse_status="PARSE_ERROR",
                error_message=f"File size ({size_bytes / (1024*1024):.1f}MB) exceeds maximum allowed limit of 15MB.",
            )

        # 2. MIME Resolution
        if mime_type is None:
            if lower_name.endswith(".pdf"):
                mime_type = "application/pdf"
            elif lower_name.endswith(".docx"):
                mime_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            elif lower_name.endswith(".txt"):
                mime_type = "text/plain"
            else:
                mime_type = "application/octet-stream"

        pages: List[PageData] = []
        full_text = ""
        parse_status = "PARSED"
        is_scanned = False
        error_message = None

        try:
            if "pdf" in mime_type or lower_name.endswith(".pdf"):
                full_text, pages, is_encrypted, is_scanned_doc = self._parse_pdf(file_bytes, enable_ocr)
                if is_encrypted:
                    return ParsedDocumentResult(
                        original_filename=filename,
                        mime_type=mime_type,
                        size_bytes=size_bytes,
                        content_hash=content_hash,
                        text="",
                        parse_status="ENCRYPTED",
                        error_message="Document is password protected or encrypted and cannot be parsed.",
                    )
                is_scanned = is_scanned_doc
                if is_scanned and len(full_text.strip()) < 30:
                    parse_status = "SCANNED_NEEDS_OCR"
                    error_message = "Document appears to be a scanned image without extractable text."

            elif "word" in mime_type or "docx" in mime_type or lower_name.endswith(".docx"):
                full_text, pages = self._parse_docx(file_bytes)
            elif "text" in mime_type or lower_name.endswith(".txt"):
                full_text = file_bytes.decode("utf-8", errors="replace")
                pages = [
                    PageData(
                        page_number=1,
                        text=full_text,
                        char_start=0,
                        char_end=len(full_text),
                    )
                ]
            else:
                # Unsupported format
                return ParsedDocumentResult(
                    original_filename=filename,
                    mime_type=mime_type,
                    size_bytes=size_bytes,
                    content_hash=content_hash,
                    text="",
                    parse_status="PARSE_ERROR",
                    error_message=f"Unsupported document format '{filename}'. Allowed: PDF, DOCX, TXT.",
                )
        except Exception as e:
            logger.error(f"Failed parsing document {filename}: {e}")
            return ParsedDocumentResult(
                original_filename=filename,
                mime_type=mime_type,
                size_bytes=size_bytes,
                content_hash=content_hash,
                text="",
                parse_status="PARSE_ERROR",
                error_message=f"Corrupt or unreadable document: {str(e)}",
            )

        cleaned_text = re.sub(r"\r\n|\r", "\n", full_text)
        sections = self._extract_sections(cleaned_text)
        contact_info = self._extract_contact_info(cleaned_text, filename)

        return ParsedDocumentResult(
            original_filename=filename,
            mime_type=mime_type,
            size_bytes=size_bytes,
            content_hash=content_hash,
            text=cleaned_text,
            pages=pages,
            sections=sections,
            contact_info=contact_info,
            parse_status=parse_status,
            is_scanned=is_scanned,
            error_message=error_message,
        )

    def _parse_pdf(self, file_bytes: bytes, enable_ocr: bool) -> tuple[str, List[PageData], bool, bool]:
        """Parses PDF text with PyMuPDF, checking for encryption and scanned image content."""
        import fitz  # PyMuPDF
        doc = fitz.open(stream=file_bytes, filetype="pdf")

        if doc.is_encrypted:
            return "", [], True, False

        pages: List[PageData] = []
        full_text_parts: List[str] = []
        current_offset = 0
        total_text_chars = 0

        for i, page in enumerate(doc):
            page_text = page.get_text() or ""
            p_len = len(page_text)
            total_text_chars += p_len
            pages.append(
                PageData(
                    page_number=i + 1,
                    text=page_text,
                    char_start=current_offset,
                    char_end=current_offset + p_len,
                )
            )
            full_text_parts.append(page_text)
            current_offset += p_len + 1

        is_scanned = len(doc) > 0 and (total_text_chars / max(1, len(doc))) < 35

        # If document is scanned and OCR is requested
        if is_scanned and enable_ocr:
            try:
                # OCR extraction via fitz get_textpage_ocr if available
                ocr_parts = []
                current_offset = 0
                pages = []
                for i, page in enumerate(doc):
                    tp = page.get_textpage_ocr(flags=0, language="eng")
                    p_text = tp.extractText() or ""
                    p_len = len(p_text)
                    pages.append(
                        PageData(
                            page_number=i + 1,
                            text=p_text,
                            char_start=current_offset,
                            char_end=current_offset + p_len,
                        )
                    )
                    ocr_parts.append(p_text)
                    current_offset += p_len + 1
                return "\n".join(ocr_parts), pages, False, True
            except Exception as ocr_err:
                logger.warning(f"OCR execution skipped/failed: {ocr_err}")

        return "\n".join(full_text_parts), pages, False, is_scanned

    def _parse_docx(self, file_bytes: bytes) -> tuple[str, List[PageData]]:
        import docx
        doc = docx.Document(io.BytesIO(file_bytes))
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        full_text = "\n\n".join(paragraphs)
        pages = [
            PageData(
                page_number=1,
                text=full_text,
                char_start=0,
                char_end=len(full_text),
            )
        ]
        return full_text, pages

    def _extract_contact_info(
        self, text: str, filename: str
    ) -> CandidateContactInfo:
        email_match = self.EMAIL_REGEX.search(text)
        email = email_match.group(0) if email_match else None

        phone_match = self.PHONE_REGEX.search(text)
        phone = phone_match.group(0) if phone_match else None

        github_match = self.GITHUB_REGEX.search(text)
        github_url = f"https://github.com/{github_match.group(1)}" if github_match else None

        linkedin_match = self.LINKEDIN_REGEX.search(text)
        linkedin_url = f"https://linkedin.com/in/{linkedin_match.group(1)}" if linkedin_match else None

        portfolio_match = self.PORTFOLIO_REGEX.search(text)
        portfolio_url = portfolio_match.group(0) if portfolio_match else None

        display_name = None
        lines = [line.strip() for line in text.split("\n") if line.strip()]
        for line in lines[:4]:
            if (
                "@" not in line
                and not any(char.isdigit() for char in line[:5])
                and len(line.split()) <= 4
                and len(line) < 40
            ):
                display_name = line
                break

        if not display_name:
            base_name = filename.rsplit(".", 1)[0]
            base_name = re.sub(r"[_\-]", " ", base_name)
            base_name = re.sub(r"resume|cv", "", base_name, flags=re.IGNORECASE).strip()
            if base_name:
                display_name = base_name.title()

        return CandidateContactInfo(
            display_name=display_name,
            email=email,
            phone=phone,
            github_url=github_url,
            linkedin_url=linkedin_url,
            portfolio_url=portfolio_url,
        )

    def _extract_sections(self, text: str) -> Dict[str, str]:
        sections: Dict[str, str] = {}
        lines = text.split("\n")
        current_section = "GENERAL"
        current_lines: List[str] = []

        for line in lines:
            trimmed = line.strip().upper()
            matched_header = None
            for header in self.SECTION_HEADERS:
                if trimmed == header or trimmed.startswith(header + ":"):
                    matched_header = header
                    break

            if matched_header:
                if current_lines:
                    sections[current_section] = "\n".join(current_lines).strip()
                    current_lines = []
                current_section = matched_header
            else:
                current_lines.append(line)

        if current_lines:
            sections[current_section] = "\n".join(current_lines).strip()

        return sections
