# TalentLens REST API Documentation

Base URL: `http://localhost:8000/api/v1`  
Interactive Swagger Documentation: `http://localhost:8000/docs`  
OpenAPI JSON Schema: `http://localhost:8000/openapi.json`  

---

## 1. Authentication & Security Headers

All protected endpoints require a JWT Bearer Token in the `Authorization` header:
```http
Authorization: Bearer <jwt_access_token>
```

Tokens are valid for 24 hours (`1440` minutes) and signed using HS256.

---

## 2. API Endpoints Reference

### A. Authentication (`/auth`)
* `POST /auth/register` — Register a new recruiter account.
  * *Request Body:* `{"email": "string", "password": "string", "full_name": "string"}`
  * *Response (201):* `{"id": "uuid", "email": "string", "role": "RECRUITER"}`
* `POST /auth/login` — Authenticate and receive JWT access token.
  * *Request Body:* `{"email": "string", "password": "string"}`
  * *Response (200):* `{"access_token": "string", "token_type": "bearer", "user": {...}}`
* `GET /auth/me` — Retrieve signed-in recruiter profile.

---

### B. Job Requisition Workspaces (`/jobs`)
* `GET /jobs` — List all active job workspaces for current user.
  * *Query Params:* `skip` (default 0), `limit` (default 50), `status` (optional)
* `POST /jobs` — Create a new job requisition workspace.
  * *Request Body:* `{"title": "string", "department": "string", "jd_raw_text": "string"}`
* `GET /jobs/{job_id}` — Get single job workspace details and candidate counts.
* `PATCH /jobs/{job_id}/jd` — Update job description raw text.
* `POST /jobs/{job_id}/extract-requirements` — Trigger GenAI requirement extraction from JD text.
* `GET /jobs/{job_id}/requirements` — Retrieve latest approved requirement snapshot.
* `POST /jobs/{job_id}/requirements/approve` — Approve and freeze an immutable requirement snapshot (`v1.0`).

---

### C. Document Ingestion (`/jobs/{job_id}/resumes` & `/documents`)
* `POST /jobs/{job_id}/resumes/upload` — Multipart batch upload of resumes (PDF, DOCX, TXT).
  * *Form Data:* `files` (array of uploaded binary files)
  * *Response:* `{"total_uploaded": 5, "successful_parses": 5, "failed_parses": 0, "documents": [...]}`
* `GET /jobs/{job_id}/documents` — List all uploaded resumes in workspace with SHA-256 hashes and parse status.
* `GET /jobs/{job_id}/documents/{document_id}/status` — Check parsing and chunking status for a specific file.
* `POST /jobs/{job_id}/documents/{document_id}/retry` — Retry parsing for a failed or scanned document (with OCR enabled).

---

### D. Screening Pipeline (`/jobs/{job_id}/screening`)
* `POST /jobs/{job_id}/screening/runs` — Trigger explainable screening run.
  * *Request Body:* `{"alpha": 0.80, "beta": 0.20, "model_name": "gemini-2.5-flash"}`
  * *Response:* `ScreeningRunResponse` with status `QUEUED` / `PROCESSING`.
* `GET /jobs/{job_id}/screening/runs` — List all historical screening runs for a job.
* `GET /jobs/{job_id}/screening/runs/{run_id}` — Retrieve screening run status and candidate ranked results.
* `GET /jobs/{job_id}/screening/runs/{run_id}/candidates/{candidate_id}` — Full candidate evaluation dossier:
  * Overall, Direct, Potential scores and Evidence Coverage.
  * Requirement assessments with verified quotes, page numbers, and chunk references.
  * Decoupled potential fit analysis and transferable skills.
  * Uncertainty flags and diagnostics report.

---

### E. Recruiter Decisions & Overrides (`/jobs/{job_id}/screening/runs/{run_id}/candidates/{candidate_id}/decisions`)
* `POST .../decisions` — Record human recruiter decision (`SHORTLISTED`, `FLAGGED_FOR_REVIEW`, `REJECTED`) and notes.
* `POST .../override` — Record human override for a requirement assessment with mandatory reason justification.

---

### F. Excel Export Engine (`/exports`)
* `POST /exports/preview` — Get candidate count and preview metadata for export scope.
  * *Request Body:* `{"job_id": "string", "run_id": "string", "scope": "ALL | SHORTLISTED | FLAGGED | FILTERED", "candidate_ids": [...]}`
* `POST /exports/generate` — Generate and stream `.xlsx` workbook.
  * *Request Body:* `{"job_id": "string", "run_id": "string", "export_type": "DETAILED | CONTACT_LIST", "scope": "...", "include_contact_info": true}`
  * *Response (200):* Binary streaming response (`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`).

---

## 3. Standard API Error Response Structure

All errors adhere to a uniform, structured envelope:
```json
{
  "error": {
    "code": "FORBIDDEN_WORKSPACE_ACCESS",
    "message": "User does not have access to this job workspace.",
    "status_code": 403,
    "details": null
  }
}
```

### Common Error Codes
* `AUTHENTICATION_REQUIRED` (401) — Missing or expired JWT token.
* `FORBIDDEN_WORKSPACE_ACCESS` (403) — User attempted to access a job belonging to another recruiter.
* `JOB_NOT_FOUND` (404) — Specified job ID does not exist.
* `DOCUMENT_NOT_FOUND` (404) — Specified document ID does not exist.
* `UNSUPPORTED_FILE_TYPE` (400) — Uploaded file is not PDF, DOCX, or TXT.
* `FILE_TOO_LARGE` (400) — Uploaded file exceeds 15MB limit.
