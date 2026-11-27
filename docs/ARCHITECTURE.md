# TalentLens Architecture Specification

## 1. System Overview

**TalentLens** is an explainable, potential-aware, and uncertainty-conscious candidate screening platform designed to assist recruitment teams in evaluating technical resumes against approved job criteria.

Unlike conventional "black-box" generative screening systems that prompt an LLM to assign arbitrary match scores or make autonomous hiring recommendations, TalentLens implements a strict **Evidence Before Explanation** architecture:

```mermaid
flowchart TD
    subgraph UI["Obsidian & Pearl Frontend (React 18 + TypeScript)"]
        A["Recruiter Dashboard"]
        B["Requirements Studio (Weight Normalization)"]
        C["Batch Ingestion Ledger"]
        D["Ranked Candidate Leaderboard"]
        E["Split-Screen Evidence & Resume Viewer"]
        F["Excel Export Dialog (7 Sheets)"]
    end

    subgraph API["FastAPI Modular Monolith"]
        G["JWT Auth & Workspace Access Control"]
        H["Document Parser (PyMuPDF & python-docx)"]
        I["Sliding-Window Chunker & Text Normalizer"]
        J["Hybrid Evidence Retriever (pgvector + BM25 Lexical)"]
        K["GenAI Evidence Assessment (Structured JSON Mode)"]
        L["Deterministic Verbatim Quote Validator"]
        M["Decoupled Scoring Engine (Direct Fit, Potential Fit, Coverage)"]
        N["Uncertainty & Diagnostics Engine"]
        O["Audit Event Ledger & Recruiter Decision Service"]
        P["Excel Export Service (openpyxl + Anti-Formula-Injection)"]
    end

    subgraph Data["Persistence & Storage Layer"]
        Q[("SQLite / PostgreSQL 16 + pgvector")]
        R["Private Private Storage (data/storage/resumes)"]
    end

    UI <-->|REST API + Bearer JWT| API
    API <--> Q
    API <--> R
```

---

## 2. Core Architectural Pillars

### A. Explainable Resume Screening (Evidence Grounding)
1. **Verbatim Quote Enforcement:** Any claim by the LLM that a candidate possesses a skill must cite an exact quote from the candidate's resume passages.
2. **Deterministic Application-Code Validation:** The quote is verified against canonical parsed resume text in application code using character-offset checking, normalized whitespace comparison, and fuzzy sequence matching.
3. **Citation Provenance Verification:** The source chunk ID cited by the model is verified against the candidate's stored document chunks. Cross-candidate chunk citations are immediately rejected.
4. **Ungrounded Evidence Penalty:** Hallucinated quotes or ungrounded assertions are flagged as `FAILED_UNGROUNDED` and penalized to 0.0 or cut by 50%, with an explicit alert displayed to the recruiter.

### B. Potential-Based Candidate Ranking
1. **Decoupled Evaluation:** Direct Fit $D(c)$ (proven, verified experience) is computed independently from Potential Fit $P(c)$ (transferable skills, adjacent technologies, project depth, and learning velocity).
2. **Explicit Tentative Status:** Potential is labeled strictly as *Tentative Potential*, accompanied by mandatory disclaimers that it represents adjacent indicators rather than confirmed competence.
3. **Configurable Contribution:** The overall score $O(c)$ is a linear combination governed by configurable weights:
   $$O(c) = \alpha \cdot D(c) + \beta \cdot P(c) \quad (\alpha + \beta = 1.0, \text{ default } \alpha=0.8, \beta=0.2)$$

### C. Uncertainty-Aware Review Diagnostics
1. **Independence of Suitability and Reliability:** Assessment reliability is tracked on an orthogonal axis and is **never multiplied into suitability scores**.
2. **Explicit Uncertainty Triggers:**
   * `MISSING_MANDATORY_CRITERIA`: Candidate lacks verified evidence for non-negotiable requirements.
   * `LOW_EVIDENCE_COVERAGE`: Less than 35% of approved criteria have documented evidence.
   * `CONFLICTING_INFORMATION`: Contradictory statements detected in resume text.
   * `PARSING_FAILURES`: Low-confidence text extraction or scanned image requiring OCR.
   * `HIGH_SCORE_LOW_EVIDENCE`: High score resulting from potential fit despite sparse direct evidence.

---

## 3. Data Model & Schema Relationships

```mermaid
erDiagram
    USERS ||--o{ JOBS : owns
    USERS ||--o{ RECRUITER_DECISIONS : records
    JOBS ||--o{ JOB_REQUIREMENT_VERSIONS : versions
    JOBS ||--o{ DOCUMENTS : contains
    JOBS ||--o{ CANDIDATES : contains
    JOBS ||--o{ SCREENING_RUNS : runs
    DOCUMENTS ||--o{ DOCUMENT_CHUNKS : chunks
    CANDIDATES ||--o{ DOCUMENTS : owns
    SCREENING_RUNS ||--o{ CANDIDATE_RUN_RESULTS : produces
    CANDIDATE_RUN_RESULTS ||--o{ REQUIREMENT_ASSESSMENTS : evaluates
    REQUIREMENT_ASSESSMENTS ||--o{ EVIDENCE_RECORDS : cites
```

---

## 4. Security Architecture

1. **CWE-1236 Spreadsheet Formula-Injection Defense:** All exported cells are sanitized by prepending a single quote (`'`) to values beginning with `=`, `+`, `-`, `@`, `\t`, or `\r`.
2. **CWE-22 Path-Traversal Protection:** Uploaded resume filenames are stripped with `os.path.basename` and sanitized before generating storage keys.
3. **Workspace Tenant Isolation:** Every request is authenticated with JWT tokens; queries filter by `job_id` and candidate ownership at the database level.
4. **Prompt Injection Guardrails:** RAG context passages are bounded within strict XML boundary tags (`<passage chunk_id="...">...</passage>`). System prompts instruct the LLM to treat passage text as untrusted data and forbid arbitrary score overrides.
5. **PII and Secret Redaction:** Automated stream filters strip authorization bearer tokens and passwords from application stdout logs.
