# TalentLens 12-Step Final-Year Demonstration Script

This document provides a step-by-step walkthrough for demonstrating **TalentLens** to faculty evaluators.

---

## Pre-Flight Setup Checklist

Before starting the presentation:
1. Ensure the backend FastAPI server is running:
   ```powershell
   $env:PYTHONPATH="backend"
   .\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload
   ```
2. Ensure the Vite frontend dev server is running:
   ```powershell
   cd frontend
   npm run dev
   ```
3. Open the browser at [http://localhost:5173](http://localhost:5173).
4. Have the synthetic resumes folder open: `demo_dataset/synthetic_resumes/`.

---

## 12-Step Demonstration Walkthrough

```mermaid
flowchart TD
    S1["1. Login"] --> S2["2. Create Job"]
    S2 --> S3["3. Upload JD"]
    S3 --> S4["4. Approve Requirements"]
    S4 --> S5["5. Batch Upload Resumes"]
    S5 --> S6["6. Configure & Run Screening"]
    S6 --> S7["7. View Ranked Table"]
    S7 --> S8["8. Inspect Grounded Evidence"]
    S8 --> S9["9. Review Potential Fit"]
    S9 --> S10["10. Inspect Uncertainty Flag"]
    S10 --> S11["11. Record Recruiter Decision"]
    S11 --> S12["12. Download Excel Report"]
```

### Step 1: Login
* **Action:** Navigate to `http://localhost:5173/login`.
* **Presenter Script:** *"TalentLens is an explainable decision-support platform for technical recruitment. We begin by logging in as an authorized corporate recruiter."*
* **Step:** Click **Fill Demo Credentials** (`recruiter@talentlens.ai` / `demo-talentlens-2026`) and click **Sign In to Workspace**.
* **Observation:** The app navigates to the Recruiter Dashboard. Notice the green `● Live Backend API` badge in the header.

---

### Step 2: Create a Job Workspace
* **Action:** Click **Create Job Workspace** (+ button on top right of Dashboard).
* **Presenter Script:** *"Recruiters manage requisitions as isolated workspaces to prevent cross-requisition data leakage."*
* **Step:**
  * Role Title: `Staff AI Platform & Systems Engineer`
  * Department: `AI Research & Engineering`
  * Seniority: `Staff / Principal (8+ years)`
  * Work Arrangement: `Hybrid`
* **Observation:** Stepper moves to Step 3.

---

### Step 3: Upload / Paste Job Description
* **Action:** In Step 3 of the modal, click **Auto-fill Sample Role Data** (or paste text from `demo_dataset/sample_jds/jd_staff_ai_systems_engineer.txt`).
* **Presenter Script:** *"The canonical JD text is ingested and hashed with SHA-256 for audit immutability."*
* **Step:** Click **Create & Open Studio →**.
* **Observation:** The system redirects to `/jobs/:jobId/requirements` (Requirements Studio).

---

### Step 4: Review and Approve Requirements
* **Action:** In the Requirements Studio:
  * Show the left pane containing the hashed source text.
  * Show the right pane containing the extracted hiring criteria:
    * `req-001`: Python Backend Architecture (Mandatory, 30%)
    * `req-002`: Vector Databases & Hybrid Search (Mandatory, 30%)
    * `req-003`: Docker & Container Orchestration (Preferred, 25%)
    * `req-004`: Computer Science Degree or Equivalent (Preferred, 15%)
* **Presenter Script:** *"Notice the Weight Normalization Meter at the top. The total weight must strictly sum to 100%. Recruiters have full control to adjust weights or toggle mandatory requirements before any screening occurs."*
* **Step:** Click **Approve & Freeze Snapshot v1.0 →**.
* **Observation:** The version is frozen and the user is guided to the **Candidate Resumes** upload page (`/jobs/:jobId/resumes`).

---

### Step 5: Upload Synthetic Resumes
* **Action:** On the Batch Resume Ingestion page:
  * Either drag and drop the 5 PDF files from `demo_dataset/synthetic_resumes/` into the dropzone.
  * OR click **Load 5 Synthetic Demo Resumes**.
* **Presenter Script:** *"Our ingestion service uses PyMuPDF and python-docx to parse layout text, compute SHA-256 hashes, detect duplicates, and extract contact coordinates."*
* **Observation:** The Real-time Ingestion Ledger displays all 5 resumes with file sizes, hashes, candidate identities, and `Text Extracted` status.

---

### Step 6: Configure & Run Screening
* **Action:** Click **Screen Candidates (5) →** (or **Review & Launch Screening Run →**).
* **Presenter Script:** *"Here we configure the screening hyper-parameters. Notice the slider governing Direct Fit ($\alpha$) versus Potential Fit ($\beta$). By default, we place 80% weight on proven direct experience and 20% on transferable potential."*
* **Step:** Leave at default (80/20) and click **Launch Explainable Screening Run**.
* **Observation:** The system triggers hybrid vector/lexical retrieval, LLM assessment, quote validation, and deterministic scoring, then opens the **Screening Results Table**.

---

### Step 7: View the Ranked Candidate Table
* **Action:** On `/jobs/:jobId/runs/:runId/results`:
* **Presenter Script:** *"Here is the deterministic leaderboard. Notice that every candidate displays three decoupled metrics: Overall Score, Direct Fit Score, and Potential Fit Score, alongside an Evidence Coverage Gauge."*
* **Highlight:**
  * **Alex Vance:** Rank #1 (Overall ~91%, Direct 90%, Potential 94%, Coverage 100%).
  * **Marcus Thorne:** High Potential Fit (~88%) despite lower direct Python experience.
  * **Elena Rostova:** Flagged for human review due to missing mandatory criteria.
  * **Jordan Reed:** Prompt injection was neutralized; scores reflect actual verified evidence only.

---

### Step 8: Inspect Evidence Supporting a Match
* **Action:** Click on **Alex Vance** to open their dossier.
* **Step:** Under the **Skills & Evidence Matrix** tab, click on the **Python Backend Architecture** evidence card.
* **Presenter Script:** *"Notice what happens on the right side of the screen. The interactive resume viewer immediately jumps to the exact line and highlights the verbatim quote in yellow. The badge confirms `VALIDATED` with exact character offsets."*

---

### Step 9: Review a Potential-Fit Hypothesis
* **Action:** Click **Return to Screening Results Table**, then click on **Marcus Thorne**.
* **Step:** Switch to the **Potential Fit Explorer** tab.
* **Presenter Script:** *"Marcus Thorne has deep Go and C++ distributed storage experience, but the role asks for Python. TalentLens evaluates adjacent skill transferability: Go systems concepts transfer with 90% affinity to Python asynchronous architecture. Crucially, notice the prominent label: 'TENTATIVE POTENTIAL — Does not represent confirmed competence'."*
* **Observation:** Recommended technical interview questions are provided for the recruiter to verify during screening.

---

### Step 10: Inspect an Uncertainty Flag
* **Action:** Click **Return to Screening Results Table**, then click on **Elena Rostova** (Ranked with `LOW` reliability and amber `Flagged for Review` badge).
* **Step:** Switch to the **Reliability & Diagnostics** tab.
* **Presenter Script:** *"Elena is missing the mandatory 4+ years requirement because she only has 1.5 years experience. Notice the explicit diagnostic alert: 'MISSING_MANDATORY_CRITERIA'. In conventional tools, this would secretly zero out her entire score or be lost in an LLM hallucination. In TalentLens, uncertainty is separated into an explicit human review flag."*

---

### Step 11: Record a Recruiter Decision
* **Action:** While viewing Elena's profile, click **Edit Decision / Notes** (or the decision badge).
* **Step:**
  * Select decision: `FLAGGED_FOR_REVIEW` (or `REJECTED`).
  * Enter notes: *"Strong candidate for junior opening; does not meet 4+ year mandatory tenure for Staff role."*
  * Click **Save Recruiter Decision**.
* **Observation:** The badge updates immediately to `FLAGGED_FOR_REVIEW` and the audit event is logged.

---

### Step 12: Export the Excel Report
* **Action:** Return to the Results Table and click **Export to Excel**.
* **Step:**
  * Select: **Detailed Screening Report (7 Sheets)**.
  * Select Scope: **All Candidates (5)**.
  * Verify **Formula Injection Protection** note is shown.
  * Click **Download Excel Workbook (.xlsx)**.
* **Presenter Script:** *"The generated Excel workbook contains 7 structured worksheets. Every cell is protected against formula injection (CWE-1236), headers are frozen at row 2, and numeric scores are formatted for calculation."*
* **Observation:** File downloads cleanly as `TalentLens_Screening_Detailed_Report_JOB-2026-0001_run-001.xlsx`.
