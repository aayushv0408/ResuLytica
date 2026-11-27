# TalentLens Pipeline Technical Specification

This document provides a technical walkthrough explaining where **Retrieval-Augmented Generation (RAG)**, **Generative AI (GenAI)**, **Dense Embeddings**, **Vector Search**, **Evidence Validation**, and **Deterministic Scoring** are applied across the TalentLens architecture.

```mermaid
flowchart TD
    subgraph S1["1. Ingestion & Preprocessing"]
        A["PDF / DOCX Upload"] --> B["PyMuPDF Layout Parsing"]
        B --> C["Sliding-Window Chunker (400 chars, 80 overlap)"]
        C --> D["Character Offset Mapping [char_start, char_end]"]
    end

    subgraph S2["2. Dense Embedding & Indexing"]
        D --> E["Embedding Provider (all-MiniLM-L6-v2)"]
        E --> F["PostgreSQL pgvector / SQLite Array Index"]
    end

    subgraph S3["3. Hybrid Retrieval (RAG)"]
        G["Approved Requirement Text"] --> H["Query Dense Vector"]
        H --> I["Cosine Similarity Search"]
        G --> J["BM25 Lexical Keyword Extraction"]
        I & J --> K["Reciprocal Rank Fusion (RRF)"]
        K --> L["Top-4 Ranked Candidate Passages"]
    end

    subgraph S4["4. GenAI Evidence Assessment"]
        L --> M["Gemini 2.5 Flash Structured JSON Adapter"]
        M --> N["Candidate Claim Extraction & Quoting"]
        M --> O["Transferable Competency & Trajectory Analysis"]
    end

    subgraph S5["5. Grounding & Quote Validation"]
        N --> P["Python Verbatim Quote Validator"]
        P -->|Exact Match / Fuzzy Sequence| Q["VALIDATED (char_start, chunk_id verified)"]
        P -->|Hallucination / Cross-Chunk| R["FAILED_UNGROUNDED (Score penalized, Alert raised)"]
    end

    subgraph S6["6. Deterministic Scoring Engine"]
        Q & R --> S["Direct Fit Formula D(c)"]
        O --> T["Potential Fit Formula P(c) (Tentative)"]
        S & T --> U["Overall Score O(c) = α·D(c) + β·P(c)"]
        U --> V["Deterministic 4-Tier Tie Breaking Cascade"]
    end

    subgraph S7["7. Uncertainty Analysis"]
        V --> W["Uncertainty Diagnostic Flags"]
        W --> X["Reliability Level: HIGH / MEDIUM / LOW"]
    end
```

---

## 1. Where RAG (Retrieval-Augmented Generation) Is Used
* **Location:** `backend/app/services/evidence_retriever.py` and `backend/app/services/screening_service.py`.
* **Purpose:** Instead of dumping an entire 10-page resume into an LLM context window (which causes prompt bloat, attention loss, and hallucination), TalentLens implements a targeted RAG pipeline:
  1. For each approved job requirement (e.g., *"4+ years experience with Vector Databases"*), the requirement serves as a targeted query.
  2. The retriever queries only that specific candidate's chunk index.
  3. The top 4 most relevant resume passages are selected and bounded in XML tags `<passage chunk_id="...">...</passage>`.
  4. The LLM is strictly instructed to extract evidence **only** from the retrieved passages.

---

## 2. Where Dense Embeddings Are Used
* **Location:** `backend/app/adapters/embedding_provider.py` and `backend/app/services/chunking_service.py`.
* **Model:** Default embedding model `all-MiniLM-L6-v2` (384-dimensional vector space) or high-fidelity simulated embeddings for offline testing.
* **Purpose:** When resumes are ingested, sliding-window text chunks (400 characters with 80 character overlap) are transformed into dense vector embeddings. This allows the system to recognize semantic relationships that keyword matching would miss (e.g., linking *"ANN index with pgvector"* to *"vector retrieval experience"*).

---

## 3. Where Vector Search & Hybrid Retrieval Are Used
* **Location:** `backend/app/services/evidence_retriever.py` (`rank_chunks` method).
* **Technique:** **Reciprocal Rank Fusion (RRF)** combining:
  1. **Dense Vector Search:** Measures cosine similarity between the requirement embedding vector and chunk vectors:
     $$\text{Cosine}(q, c) = \frac{q \cdot c}{\|q\| \|c\|}$$
  2. **Lexical Keyword Search:** BM25/token overlap scoring over requirement key terms.
  3. **Fusion Formula:**
     $$\text{RRF Score}(c) = \frac{1}{60 + \text{Rank}_{\text{dense}}(c)} + \frac{1}{60 + \text{Rank}_{\text{lexical}}(c)}$$
* **Tenant & Candidate Isolation:** The retrieval query enforces `Document.job_id == job_id` AND `Document.candidate_id == candidate_id`, guaranteeing cross-candidate isolation.

---

## 4. Where GenAI (Large Language Models) Is Used
* **Location:** `backend/app/adapters/llm_provider.py`.
* **Provider:** Google Gemini 2.5 Flash (`GeminiLLMProvider`) with schema-enforced JSON generation; deterministic `MockLLMProvider` fallback for offline testing.
* **Roles of the GenAI Model:**
  1. **Job Description Requirement Extraction:** Analyzes unstructured job descriptions and extracts 4–8 measurable criteria with categories and suggested importance weights.
  2. **Structured Entailment Evaluation:** Reads the retrieved candidate passages and determines whether the evidence supports, partially supports, or contradicts the requirement.
  3. **Potential Fit Analysis:** Identifies transferable skills (e.g., Go/C++ storage transferred to Python/vector retrieval), evaluates project depth, and suggests technical interview probe questions.
* **Strict Negative Constraint:** The GenAI model is **explicitly forbidden from making autonomous hiring decisions**. It acts exclusively as an evidence extractor and summarizer.

---

## 5. Where Evidence Validation Is Used (Anti-Hallucination)
* **Location:** `backend/app/services/evidence_validator.py`.
* **Execution Environment:** Ordinary Python application code (**deterministic, non-LLM**).
* **Algorithm:**
  1. **Exact Substring Search:** Scans canonical parsed resume text for the exact quote.
  2. **Normalized Whitespace Match:** Normalizes line breaks and whitespace before checking.
  3. **Fuzzy Sequence Matching:** Uses `difflib.SequenceMatcher` (threshold 0.85) to catch minor punctuation or formatting differences.
  4. **Source Chunk Ownership Check:** Verifies that the cited `chunk_id` belongs to the candidate's chunks.
* **Consequences of Validation Failure:**
  * If a quote cannot be grounded, it is classified as `FAILED_UNGROUNDED`.
  * The requirement match score is penalized (reduced to 0.0 or halved).
  * An ungrounded evidence flag is raised in the candidate's diagnostic report.

---

## 6. Where Deterministic Scoring Is Used
* **Location:** `backend/app/services/scoring_engine.py`.
* **Formulas:**
  * **Direct Fit $D(c)$:** Evaluated strictly across assessable requirements $K_c$ with verified evidence:
    $$D(c) = 100 \times \frac{\sum_{i \in K_c} (w_i \cdot m_{ci})}{\sum_{i \in K_c} w_i}$$
  * **Evidence Coverage:** Percentage of approved criteria that have documented evidence:
    $$\text{Coverage}(c) = 100 \times \frac{\sum_{i \in K_c} w_i}{\sum_{i} w_i}$$
  * **Potential Fit $P(c)$:** Documented transferable competency index, labeled *Tentative Potential*.
  * **Overall Composite Score $O(c)$:**
    $$O(c) = \alpha \cdot D(c) + \beta \cdot P(c) \quad (\alpha=0.80, \beta=0.20 \text{ by default})$$
* **Deterministic 4-Tier Tie-Breaking Cascade:**
  1. Higher Overall Score $O(c)$ (descending).
  2. Higher Direct Fit Score $D(c)$ (descending).
  3. Higher Evidence Coverage (descending).
  4. Stable lexicographical Candidate ID (ascending).
