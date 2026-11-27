import io
import openpyxl
import pytest
from httpx import AsyncClient

from app.services.export_service import ExportService


def test_formula_injection_sanitization_logic():
    """Unit test for ExportService formula injection sanitization logic."""
    # 1. Dangerous formula prefixes on untrusted text must be escaped
    assert ExportService.sanitize_cell("=cmd|' /C calc'!A0") == "'=cmd|' /C calc'!A0"
    assert ExportService.sanitize_cell("+1+cmd|' /C calc'!A0") == "'+1+cmd|' /C calc'!A0"
    assert ExportService.sanitize_cell("@SUM(A1:A10)") == "'@SUM(A1:A10)"
    assert ExportService.sanitize_cell("-2+3+cmd|' /C calc'!A0") == "'-2+3+cmd|' /C calc'!A0"
    assert ExportService.sanitize_cell("\t=1+1") == "'\t=1+1"
    assert ExportService.sanitize_cell("@attacker_lead") == "'@attacker_lead"

    # 2. Legitimate numeric values (positive or negative) must remain numeric
    assert ExportService.sanitize_cell(85.5) == 85.5
    assert isinstance(ExportService.sanitize_cell(85.5), float)
    assert ExportService.sanitize_cell(-5.0) == -5.0
    assert ExportService.sanitize_cell(100) == 100
    assert isinstance(ExportService.sanitize_cell(100), int)
    assert ExportService.sanitize_cell("-10.5") == -10.5
    assert ExportService.sanitize_cell("+25") == 25

    # 3. Standard safe text, None, and booleans
    assert ExportService.sanitize_cell("Alice Chen") == "Alice Chen"
    assert ExportService.sanitize_cell("Senior Distributed Systems Engineer") == "Senior Distributed Systems Engineer"
    assert ExportService.sanitize_cell(None) == ""
    assert ExportService.sanitize_cell(True) == "Yes"
    assert ExportService.sanitize_cell(False) == "No"


@pytest.mark.asyncio
async def test_export_detailed_and_contact_workbooks(client: AsyncClient):
    """
    Integration test verifying:
    1. Full lifecycle from job creation -> candidate upload -> screening run -> decisions
    2. Detailed 7-sheet workbook generation with frozen panes, numeric cells, and filters
    3. Contact list workbook generation
    4. Scope filtering (ALL, SHORTLISTED, FLAGGED, FILTERED)
    5. Tenant isolation (access denied for other users)
    6. Contact info redaction toggle
    """
    # 1. Register User A & User B
    reg_a = await client.post(
        "/api/v1/auth/register",
        json={"email": "recruiter.a@enterprise.com", "password": "SecurePassword123!"},
    )
    assert reg_a.status_code == 201

    login_a = await client.post(
        "/api/v1/auth/login",
        json={"email": "recruiter.a@enterprise.com", "password": "SecurePassword123!"},
    )
    assert login_a.status_code == 200
    token_a = login_a.json()["access_token"]
    headers_a = {"Authorization": f"Bearer {token_a}"}

    reg_b = await client.post(
        "/api/v1/auth/register",
        json={"email": "recruiter.b@otherorg.com", "password": "SecurePassword123!"},
    )
    assert reg_b.status_code == 201

    login_b = await client.post(
        "/api/v1/auth/login",
        json={"email": "recruiter.b@otherorg.com", "password": "SecurePassword123!"},
    )
    assert login_b.status_code == 200
    token_b = login_b.json()["access_token"]
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # 2. User A creates Job Workspace
    job_res = await client.post(
        "/api/v1/jobs",
        headers=headers_a,
        json={
            "title": "Principal Distributed Systems Architect",
            "department": "Infrastructure",
            "jd_raw_text": "Requirements: Go distributed microservices, Kubernetes, Kafka streaming.",
        },
    )
    assert job_res.status_code == 201
    job_id = job_res.json()["id"]

    # 3. Approve Requirements
    req_res = await client.post(
        f"/api/v1/jobs/{job_id}/requirements",
        headers=headers_a,
        json={
            "requirements": [
                {
                    "skill_name": "Go Distributed Services",
                    "category": "SKILL",
                    "mandatory": True,
                    "weight": 50.0,
                    "description": "Production Go systems",
                },
                {
                    "skill_name": "Kafka Event Streaming",
                    "category": "SKILL",
                    "mandatory": False,
                    "weight": 50.0,
                    "description": "High-throughput messaging",
                },
            ]
        },
    )
    assert req_res.status_code == 201

    # 4. Upload 3 Candidates
    # Candidate 1: High fit
    cv1 = (
        "=cmd|' /C calc'!A0\n"  # Formula injection attempt in candidate name!
        "Principal Systems Engineer\n"
        "alex@systems.io | 555-111-2222 | linkedin.com/in/alex\n"
        "EXPERIENCE\n"
        "Senior Go engineer building distributed microservices and Kafka event streaming for 6 years.\n"
    ).encode("utf-8")

    # Candidate 2: Partial fit
    cv2 = (
        "Dana Vance\n"
        "Software Engineer\n"
        "dana@cloud.com | 555-333-4444\n"
        "EXPERIENCE\n"
        "Go backend developer for 2 years with basic event broker exposure.\n"
    ).encode("utf-8")

    # Candidate 3: Low fit
    cv3 = (
        "Evan Wright\n"
        "Frontend Developer\n"
        "evan@ui.io\n"
        "EXPERIENCE\n"
        "React and CSS developer.\n"
    ).encode("utf-8")

    upload_res = await client.post(
        f"/api/v1/jobs/{job_id}/resumes/upload",
        headers=headers_a,
        files=[
            ("files", ("alex_resume.txt", io.BytesIO(cv1), "text/plain")),
            ("files", ("dana_resume.txt", io.BytesIO(cv2), "text/plain")),
            ("files", ("evan_resume.txt", io.BytesIO(cv3), "text/plain")),
        ],
    )
    assert upload_res.status_code == 200
    assert upload_res.json()["total_uploaded"] == 3

    # Fetch candidates list
    cands_res = await client.get(f"/api/v1/jobs/{job_id}/candidates", headers=headers_a)
    assert cands_res.status_code == 200
    candidates = cands_res.json()
    assert len(candidates) == 3
    cand_map = {c["display_name"]: c["id"] for c in candidates}

    # 5. Trigger Screening Run
    run_res = await client.post(
        f"/api/v1/jobs/{job_id}/runs",
        headers=headers_a,
        json={"alpha": 0.8, "beta": 0.2, "model_provider": "mock", "model_name": "mock-llm-v1"},
    )
    assert run_res.status_code == 200
    run_id = run_res.json()["id"]

    # 6. Record Decisions
    # Shortlist Candidate 1
    c1_id = candidates[0]["id"]
    c2_id = candidates[1]["id"]
    c3_id = candidates[2]["id"]

    dec_res = await client.post(
        f"/api/v1/jobs/{job_id}/runs/{run_id}/candidates/{c1_id}/decision",
        headers=headers_a,
        json={
            "decision": "SHORTLISTED",
            "notes": "=SUM(1+1) Excellent Go systems background",  # Formula injection attempt in notes!
        },
    )
    assert dec_res.status_code == 200

    # Flag Candidate 2
    await client.post(
        f"/api/v1/jobs/{job_id}/runs/{run_id}/candidates/{c2_id}/decision",
        headers=headers_a,
        json={"decision": "FLAGGED_FOR_REVIEW", "notes": "Verify Kafka production depth"},
    )

    # 7. Test Previews for All Scopes
    # Scope ALL
    prev_all = await client.post(
        f"/api/v1/jobs/{job_id}/export/preview",
        headers=headers_a,
        json={"screening_run_id": run_id, "workbook_type": "DETAILED", "scope": "ALL"},
    )
    assert prev_all.status_code == 200
    assert prev_all.json()["candidate_count"] == 3
    assert len(prev_all.json()["included_sheets"]) == 7

    # Scope SHORTLISTED
    prev_short = await client.post(
        f"/api/v1/jobs/{job_id}/export/preview",
        headers=headers_a,
        json={"screening_run_id": run_id, "workbook_type": "DETAILED", "scope": "SHORTLISTED"},
    )
    assert prev_short.status_code == 200
    assert prev_short.json()["candidate_count"] == 1

    # Scope FLAGGED
    prev_flagged = await client.post(
        f"/api/v1/jobs/{job_id}/export/preview",
        headers=headers_a,
        json={"screening_run_id": run_id, "workbook_type": "DETAILED", "scope": "FLAGGED"},
    )
    assert prev_flagged.status_code == 200
    assert prev_flagged.json()["candidate_count"] >= 1

    # Scope FILTERED
    prev_filt = await client.post(
        f"/api/v1/jobs/{job_id}/export/preview",
        headers=headers_a,
        json={
            "screening_run_id": run_id,
            "workbook_type": "DETAILED",
            "scope": "FILTERED",
            "candidate_ids": [c1_id, c3_id],
        },
    )
    assert prev_filt.status_code == 200
    assert prev_filt.json()["candidate_count"] == 2

    # 8. Test Detailed Workbook Download & Inspection
    detailed_res = await client.post(
        f"/api/v1/jobs/{job_id}/export/download",
        headers=headers_a,
        json={"screening_run_id": run_id, "workbook_type": "DETAILED", "scope": "ALL", "include_contact_info": True},
    )
    assert detailed_res.status_code == 200
    assert "application/vnd.openxmlformats" in detailed_res.headers["content-type"]

    # Load workbook using openpyxl
    wb_detailed = openpyxl.load_workbook(io.BytesIO(detailed_res.content))
    expected_sheets = [
        "Candidate Rankings",
        "Candidate Details",
        "Requirement Assessment",
        "Evidence & Explanations",
        "Uncertainty & Review",
        "Recruiter Decisions",
        "Run Metadata",
    ]
    assert wb_detailed.sheetnames == expected_sheets

    # Inspect Candidate Rankings Sheet
    ws_rank = wb_detailed["Candidate Rankings"]
    assert ws_rank.freeze_panes == "A2"
    assert ws_rank.auto_filter.ref is not None

    # Check that score cells are numeric (data_type == 'n')
    found_score = False
    for row in ws_rank.iter_rows(min_row=2, max_row=4, min_col=4, max_col=7):
        for cell in row:
            if cell.value is not None:
                assert cell.data_type == "n", f"Cell {cell.coordinate} value {cell.value} should be numeric"
                found_score = True
    assert found_score is True

    # Inspect Formula Injection Sanitization in Candidate Rankings / Decisions
    ws_dec = wb_detailed["Recruiter Decisions"]
    assert ws_dec.freeze_panes == "A2"
    for row in ws_dec.iter_rows(min_row=2, max_col=7):
        notes_val = str(row[3].value or "")
        if "SUM" in notes_val:
            # Must be escaped with an apostrophe!
            assert notes_val.startswith("'="), f"Formula injection not escaped: {notes_val}"

    # Inspect Run Metadata Sheet
    ws_meta = wb_detailed["Run Metadata"]
    assert ws_meta.freeze_panes == "A2"
    meta_dict = {str(row[0].value): str(row[1].value) for row in ws_meta.iter_rows(min_row=2, max_col=2)}
    assert "Job Code" in meta_dict
    assert "Screening Run ID" in meta_dict
    assert "Scoring Weight Ratio" in meta_dict
    assert "Candidates Exported Count" in meta_dict

    # 9. Test Candidate Contact & Status List Workbook
    contact_res = await client.post(
        f"/api/v1/jobs/{job_id}/export/download",
        headers=headers_a,
        json={"screening_run_id": run_id, "workbook_type": "CONTACT_LIST", "scope": "SHORTLISTED", "include_contact_info": True},
    )
    assert contact_res.status_code == 200
    wb_contact = openpyxl.load_workbook(io.BytesIO(contact_res.content))
    assert wb_contact.sheetnames == ["Candidate Contact & Status List"]
    ws_contact = wb_contact["Candidate Contact & Status List"]
    assert ws_contact.freeze_panes == "A2"
    assert ws_contact.max_row == 2  # 1 header + 1 shortlisted candidate

    # 10. Test Contact Info Redaction
    redacted_res = await client.post(
        f"/api/v1/jobs/{job_id}/export/download",
        headers=headers_a,
        json={"screening_run_id": run_id, "workbook_type": "CONTACT_LIST", "scope": "ALL", "include_contact_info": False},
    )
    assert redacted_res.status_code == 200
    wb_redacted = openpyxl.load_workbook(io.BytesIO(redacted_res.content))
    ws_redacted = wb_redacted["Candidate Contact & Status List"]
    # Verify emails and phones are redacted
    for row in ws_redacted.iter_rows(min_row=2, max_col=4):
        email_val = str(row[2].value or "")
        phone_val = str(row[3].value or "")
        assert email_val == "[REDACTED]"
        assert phone_val == "[REDACTED]"

    # 11. Test Tenant Isolation & Access Control (User B cannot export User A's job)
    forbidden_preview = await client.post(
        f"/api/v1/jobs/{job_id}/export/preview",
        headers=headers_b,
        json={"screening_run_id": run_id, "workbook_type": "DETAILED", "scope": "ALL"},
    )
    assert forbidden_preview.status_code == 403
    assert forbidden_preview.json()["error"]["code"] == "FORBIDDEN_WORKSPACE_ACCESS"

    forbidden_download = await client.post(
        f"/api/v1/jobs/{job_id}/export/download",
        headers=headers_b,
        json={"screening_run_id": run_id, "workbook_type": "DETAILED", "scope": "ALL"},
    )
    assert forbidden_download.status_code == 403
    assert forbidden_download.json()["error"]["code"] == "FORBIDDEN_WORKSPACE_ACCESS"
