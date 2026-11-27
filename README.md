# TalentLens — Explainable AI Decision Support System for Resume Screening

[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688.svg?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-18/19-61DAFB.svg?logo=react&logoColor=black)](https://reactjs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%20%2B%20pgvector-336791.svg?logo=postgresql&logoColor=white)](https://github.com/pgvector/pgvector)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-3.4+-38B2AC.svg?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Tests](https://img.shields.io/badge/Pytest-43%20Passed-brightgreen.svg)]()

> A production-grade AI decision-support system featuring **Explainable Resume Screening**, **Potential-Based Candidate Ranking**, and **Uncertainty-Aware Review Diagnostics**. Built for academic evaluation, technical defense, and modern recruitment workflows.

---

## 🌟 The Three Key Differentiators

1. **Explainable Resume Screening AI:**
   * Eliminates hallucination through **Evidence Before Explanation**. Every factual match claim links directly to verbatim resume excerpts verified in deterministic application code.
   * Click any evidence card to automatically highlight the corresponding passage in the interactive split-screen resume viewer.
2. **Potential-Based Candidate Ranking:**
   * Decouples Direct Fit $D(c)$ (proven, verified experience) from Potential Fit $P(c)$ (transferable skills, adjacent technologies, project depth, and learning velocity).
   * Potential is prominently labeled as *Tentative Potential* and generates targeted interview questions to verify adjacent competencies.
3. **Uncertainty-Aware Resume Screening:**
   * Absence of evidence in a resume is classified as `INSUFFICIENT_INFORMATION` ($UNKNOWN$), never automatically zeroed out.
   * Assessment reliability is evaluated on an independent axis and is **never multiplied into suitability scores**. Explicit alerts flag low evidence coverage, ungrounded quotes, or missing mandatory criteria.

---

## 📐 System Architecture

```
Browser (React + TypeScript + Tailwind CSS)
        │
        │ HTTPS / REST / Multipart Uploads
        ▼
FastAPI Application (Modular Monolith)
  ├── Authentication & Workspace Access Control (JWT + BCrypt)
  ├── Document Parser (PyMuPDF for PDF, python-docx for DOCX, TXT)
  ├── Sliding-Window Chunker (Character Offsets & Page Tracking)
  ├── Hybrid Evidence Retriever (pgvector Cosine Search + BM25 Lexical + RRF)
  ├── GenAI Evidence Extraction (Gemini 2.5 Flash / Offline Deterministic Mock)
  ├── Deterministic Verbatim Quote Validator (Exact Substring & Fuzzy Matching)
  ├── Decoupled Scoring Engine (Direct Fit D(c), Potential Fit P(c), Coverage)
  ├── Uncertainty Engine & Diagnostic Flags
  ├── Human Recruiter Decision Ledger & Overrides
  └── Excel Export Generator (openpyxl + CWE-1236 Formula-Injection Sanitization)
        │
        ├── PostgreSQL 16 + pgvector / SQLite (Relational Data & Vectors)
        └── Private Private Document Storage (data/storage/resumes)
```

---

## 🚀 Quick Start Guide

### Option 1: Local Development (Recommended for Fast Evaluation)

#### 1. Backend Setup (Python 3.11+)

```powershell
# Navigate to workspace root
cd "d:\Antigravity Projects\RES Screener"

# Activate Python virtual environment
.\.venv\Scripts\Activate.ps1

# Seed demo database with recruiter user and sample AI Systems Engineer workspace
$env:PYTHONPATH="backend"
python -m app.db.seed

# Start FastAPI server on port 8000
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
* **Swagger API Docs:** [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
* **Health Check:** [http://127.0.0.1:8000/health](http://127.0.0.1:8000/health)

#### 2. Frontend Setup (Node.js 18+)

```powershell
# Navigate to frontend folder
cd "d:\Antigravity Projects\RES Screener\frontend"

# Launch development server
npm run dev
```
* **Web Application:** [http://localhost:5173](http://localhost:5173)

---

### Option 2: Docker Compose (Full Stack with PostgreSQL + pgvector)

```bash
# Copy environment configuration
cp .env.example .env

# Build and start all containers
docker compose up --build
```
* **Frontend:** [http://localhost:5173](http://localhost:5173)
* **Backend:** [http://localhost:8000](http://localhost:8000)

---

## 🔑 Demonstration Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Lead Recruiter** | `recruiter@talentlens.ai` | `demo-talentlens-2026` |

*(You can also click **Fill Demo Credentials** on the login page for one-click access).*

---

## 📂 Documentation & Evaluation Resources

* **[12-Step Demonstration Script](docs/DEMO_GUIDE.md):** Complete step-by-step presentation script for faculty evaluators covering login, job creation, RAG screening, evidence inspection, and Excel export.
* **[Pipeline Technical Specification](docs/PIPELINE_EXPLANATION.md):** Detailed technical breakdown of where RAG, GenAI, embeddings, vector search, evidence validation, and scoring algorithms are used.
* **[System Architecture Guide](docs/ARCHITECTURE.md):** Deep dive into the modular monolith, data models, entity relationships, and security controls.
* **[REST API Documentation](docs/API_DOCUMENTATION.md):** Complete reference of REST endpoints, schemas, authentication headers, and error codes.
* **[Synthetic Demo Dataset](demo_dataset/README.md):** Overview of the 5 synthetic candidate resumes (`01_alex_vance`, `02_marcus_thorne`, etc.) and sample job descriptions.

---

## 🧪 Automated Testing & Verification

Run the full backend test suite:
```powershell
.\.venv\Scripts\pytest.exe -c backend\pytest.ini backend\app\tests\unit -v
```
* **Result:** `43 passed in 11.03s` (100% pass rate).

Run the frontend type check and production build:
```powershell
cd frontend
npm run build
```
* **Result:** `tsc && vite build` completes with code 0.
