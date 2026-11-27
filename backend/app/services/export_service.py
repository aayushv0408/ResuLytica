import io
import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.errors import NotFoundException
from app.db.models.candidate import Candidate
from app.db.models.decision import RecruiterDecision
from app.db.models.job import Job, JobRequirementVersion
from app.db.models.screening import CandidateRunResult, RequirementAssessment, ScreeningRun, EvidenceItem
from app.schemas.export import ExportPreviewResponse, ExportRequest

logger = logging.getLogger("talentlens.export")


class ExportService:
    """Generates sanitized, multi-sheet Excel reports (.xlsx) with formulas escaped and styled layouts."""

    DANGEROUS_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")

    @classmethod
    def sanitize_cell(cls, value: Any) -> Any:
        """
        Sanitizes untrusted text to prevent CSV/XLSX formula injection.
        Numeric values (int, float) and booleans are preserved.
        Untrusted strings starting with formula characters (=, +, -, @, \t, \r) are prepended with an apostrophe.
        """
        if value is None:
            return ""
        if isinstance(value, bool):
            return "Yes" if value else "No"
        if isinstance(value, (int, float)):
            return value

        str_val = str(value)
        stripped = str_val.strip()
        if stripped.startswith(cls.DANGEROUS_FORMULA_PREFIXES):
            # Check if it is a legitimate pure number, e.g. "-5.5" or "+10"
            try:
                float(stripped)
                if "." in stripped:
                    return float(stripped)
                return int(stripped)
            except ValueError:
                # Malicious or untrusted formula string
                return f"'{str_val}"
        return str_val

    async def preview_export(
        self,
        job_id: str,
        request: ExportRequest,
        session: AsyncSession,
    ) -> ExportPreviewResponse:
        candidates = await self._get_scoped_candidates(job_id, request, session)

        if request.workbook_type == "CONTACT_LIST":
            sheets = ["Candidate Contact & Status List"]
        else:
            sheets = [
                "Candidate Rankings",
                "Candidate Details",
                "Requirement Assessment",
                "Evidence & Explanations",
                "Uncertainty & Review",
                "Recruiter Decisions",
                "Run Metadata",
            ]

        return ExportPreviewResponse(
            screening_run_id=request.screening_run_id,
            workbook_type=request.workbook_type,
            scope=request.scope,
            candidate_count=len(candidates),
            included_sheets=sheets,
            has_contact_info=request.include_contact_info,
        )

    async def generate_excel(
        self,
        job_id: str,
        request: ExportRequest,
        session: AsyncSession,
        user_id: Optional[str] = None,
    ) -> io.BytesIO:
        import openpyxl
        from openpyxl.styles import Alignment, Border, Font, PatternFill, Side

        run_stmt = (
            select(ScreeningRun)
            .where(
                ScreeningRun.id == request.screening_run_id,
                ScreeningRun.job_id == job_id,
            )
            .options(
                selectinload(ScreeningRun.requirement_version),
                selectinload(ScreeningRun.job),
            )
        )
        run_res = await session.execute(run_stmt)
        run = run_res.scalars().first()
        if not run:
            raise NotFoundException("Screening run not found", "RUN_NOT_FOUND")

        results = await self._get_scoped_candidates(job_id, request, session)

        # Build requirement lookup from frozen requirements version snapshot
        req_map: Dict[str, Dict[str, Any]] = {}
        if run.requirement_version and run.requirement_version.requirements_json:
            for item in run.requirement_version.requirements_json.get("items", []):
                req_id = item.get("id") or item.get("skill_name")
                if req_id:
                    req_map[str(req_id)] = item

        wb = openpyxl.Workbook()
        # Remove default empty sheet
        wb.remove(wb.active)

        # Style Definitions (Obsidian & Pearl palette)
        header_font = Font(name="Segoe UI", size=11, bold=True, color="FFFFFF")
        accent_header_font = Font(name="Segoe UI", size=11, bold=True, color="FFFFFF")
        data_font = Font(name="Segoe UI", size=10, color="0F172A")
        bold_data_font = Font(name="Segoe UI", size=10, bold=True, color="0F172A")

        header_fill = PatternFill(start_color="0F172A", end_color="0F172A", fill_type="solid")  # Dark Slate
        accent_fill = PatternFill(start_color="312E81", end_color="312E81", fill_type="solid")  # Deep Indigo
        zebra_fill = PatternFill(start_color="F8FAFC", end_color="F8FAFC", fill_type="solid")   # Light Pearl

        thin_border = Border(
            bottom=Side(style="thin", color="E2E8F0"),
            top=Side(style="thin", color="F1F5F9"),
            left=Side(style="thin", color="F1F5F9"),
            right=Side(style="thin", color="F1F5F9"),
        )

        align_left = Alignment(horizontal="left", vertical="center")
        align_right = Alignment(horizontal="right", vertical="center")
        align_center = Alignment(horizontal="center", vertical="center")
        align_wrap_top = Alignment(horizontal="left", vertical="top", wrap_text=True)

        if request.workbook_type == "CONTACT_LIST":
            # =========================================================
            # WORKBOOK 2: Candidate Contact & Status List
            # =========================================================
            ws = wb.create_sheet(title="Candidate Contact & Status List")
            headers = [
                "Candidate ID",
                "Candidate Name",
            ]
            if request.include_contact_info:
                headers.extend(["Email", "Phone", "LinkedIn", "GitHub", "Portfolio"])
            else:
                headers.extend(["Email", "Phone"])

            headers.extend([
                "Rank",
                "Overall Score (%)",
                "Direct Fit (%)",
                "Potential Fit (%)",
                "Screening Status",
                "Recruiter Decision",
                "Review Notes",
                "Last Updated",
            ])

            ws.append(headers)
            ws.row_dimensions[1].height = 28

            for col_idx, cell in enumerate(ws[1], start=1):
                cell.font = header_font
                cell.fill = header_fill
                cell.alignment = align_left

            for row_idx, r in enumerate(results, start=2):
                c = r.candidate
                dec = r.recruiter_decision
                c_name = c.display_name if c and c.display_name else "Candidate"
                row_vals = [
                    self.sanitize_cell(r.candidate_id),
                    self.sanitize_cell(c_name),
                ]
                if request.include_contact_info:
                    row_vals.extend([
                        self.sanitize_cell(c.email if c and c.email else ""),
                        self.sanitize_cell(c.phone if c and c.phone else ""),
                        self.sanitize_cell(c.linkedin_url if c and c.linkedin_url else ""),
                        self.sanitize_cell(c.github_url if c and c.github_url else ""),
                        self.sanitize_cell(c.portfolio_url if c and c.portfolio_url else ""),
                    ])
                else:
                    row_vals.extend(["[REDACTED]", "[REDACTED]"])

                row_vals.extend([
                    self.sanitize_cell(r.rank),
                    self.sanitize_cell(r.overall_score),
                    self.sanitize_cell(r.direct_fit_score),
                    self.sanitize_cell(r.potential_fit_score),
                    self.sanitize_cell(r.screening_status),
                    self.sanitize_cell(dec.decision if dec else "NOT_REVIEWED"),
                    self.sanitize_cell(dec.notes if dec and dec.notes else ""),
                    self.sanitize_cell(
                        dec.updated_at.strftime("%Y-%m-%d %H:%M:%S UTC")
                        if dec and dec.updated_at
                        else (r.created_at.strftime("%Y-%m-%d %H:%M:%S UTC") if r.created_at else "")
                    ),
                ])
                ws.append(row_vals)
                row_cells = ws[row_idx]
                is_even = (row_idx % 2 == 0)

                for cell in row_cells:
                    cell.font = data_font
                    cell.border = thin_border
                    if is_even:
                        cell.fill = zebra_fill
                    if isinstance(cell.value, float):
                        cell.number_format = "0.0"
                        cell.alignment = align_right
                    elif isinstance(cell.value, int):
                        cell.number_format = "0"
                        cell.alignment = align_right
                    else:
                        cell.alignment = align_left

            ws.freeze_panes = "A2"
            if len(results) > 0:
                ws.auto_filter.ref = ws.dimensions

        else:
            # =========================================================
            # WORKBOOK 1: Detailed Screening Report (7 Sheets)
            # =========================================================

            # ---------------------------------------------------------
            # Sheet 1: Candidate Rankings
            # ---------------------------------------------------------
            ws_rankings = wb.create_sheet(title="Candidate Rankings")
            rank_headers = [
                "Rank",
                "Candidate ID",
                "Candidate Name",
                "Overall Score (%)",
                "Direct Fit (%)",
                "Potential Fit (%)",
                "Evidence Coverage (%)",
                "Reliability Level",
                "Review Required",
                "Screening Status",
                "Recruiter Decision",
                "Review Notes",
            ]
            ws_rankings.append(rank_headers)
            ws_rankings.row_dimensions[1].height = 28
            for cell in ws_rankings[1]:
                cell.font = header_font
                cell.fill = header_fill
                cell.alignment = align_left

            for row_idx, r in enumerate(results, start=2):
                c = r.candidate
                dec = r.recruiter_decision
                c_name = c.display_name if c and c.display_name else "Candidate"
                row_vals = [
                    self.sanitize_cell(r.rank),
                    self.sanitize_cell(r.candidate_id),
                    self.sanitize_cell(c_name),
                    self.sanitize_cell(r.overall_score),
                    self.sanitize_cell(r.direct_fit_score),
                    self.sanitize_cell(r.potential_fit_score),
                    self.sanitize_cell(r.evidence_coverage),
                    self.sanitize_cell(r.reliability_level),
                    "Yes" if r.review_required else "No",
                    self.sanitize_cell(r.screening_status),
                    self.sanitize_cell(dec.decision if dec else "NOT_REVIEWED"),
                    self.sanitize_cell(dec.notes if dec and dec.notes else ""),
                ]
                ws_rankings.append(row_vals)
                for cell in ws_rankings[row_idx]:
                    cell.font = data_font
                    cell.border = thin_border
                    if row_idx % 2 == 0:
                        cell.fill = zebra_fill
                    if isinstance(cell.value, float):
                        cell.number_format = "0.0"
                        cell.alignment = align_right
                    elif isinstance(cell.value, int):
                        cell.number_format = "0"
                        cell.alignment = align_right
                    else:
                        cell.alignment = align_left

            ws_rankings.freeze_panes = "A2"
            if len(results) > 0:
                ws_rankings.auto_filter.ref = ws_rankings.dimensions

            # ---------------------------------------------------------
            # Sheet 2: Candidate Details
            # ---------------------------------------------------------
            ws_details = wb.create_sheet(title="Candidate Details")
            detail_headers = [
                "Candidate ID",
                "Candidate Name",
                "Email",
                "Phone",
                "LinkedIn",
                "GitHub",
                "Portfolio",
                "Education",
                "Experience Summary",
                "Skills Summary",
                "Projects Summary",
            ]
            ws_details.append(detail_headers)
            ws_details.row_dimensions[1].height = 28
            for cell in ws_details[1]:
                cell.font = header_font
                cell.fill = header_fill
                cell.alignment = align_left

            for row_idx, r in enumerate(results, start=2):
                c = r.candidate
                c_name = c.display_name if c and c.display_name else "Candidate"
                profile = (c.profile_json if c and isinstance(c.profile_json, dict) else {})

                # Extract profile fields
                education = profile.get("education") or profile.get("degrees") or "Documented in CV"
                if isinstance(education, list):
                    education = "; ".join(str(e) for e in education)

                experience = profile.get("experience") or profile.get("headline") or "Relevant industry experience"
                if isinstance(experience, list):
                    experience = "; ".join(str(e) for e in experience)

                skills = profile.get("skills") or "Extracted technical skills"
                if isinstance(skills, list):
                    skills = ", ".join(str(s) for s in skills)

                projects = profile.get("projects") or "Commercial & platform projects"
                if isinstance(projects, list):
                    projects = "; ".join(str(p) for p in projects)

                row_vals = [
                    self.sanitize_cell(r.candidate_id),
                    self.sanitize_cell(c_name),
                    self.sanitize_cell(c.email if c and request.include_contact_info and c.email else ("[REDACTED]" if not request.include_contact_info else "")),
                    self.sanitize_cell(c.phone if c and request.include_contact_info and c.phone else ("[REDACTED]" if not request.include_contact_info else "")),
                    self.sanitize_cell(c.linkedin_url if c and request.include_contact_info and c.linkedin_url else ("[REDACTED]" if not request.include_contact_info else "")),
                    self.sanitize_cell(c.github_url if c and request.include_contact_info and c.github_url else ("[REDACTED]" if not request.include_contact_info else "")),
                    self.sanitize_cell(c.portfolio_url if c and request.include_contact_info and c.portfolio_url else ("[REDACTED]" if not request.include_contact_info else "")),
                    self.sanitize_cell(str(education)),
                    self.sanitize_cell(str(experience)),
                    self.sanitize_cell(str(skills)),
                    self.sanitize_cell(str(projects)),
                ]
                ws_details.append(row_vals)
                for cell in ws_details[row_idx]:
                    cell.font = data_font
                    cell.border = thin_border
                    if row_idx % 2 == 0:
                        cell.fill = zebra_fill
                    cell.alignment = align_left

            ws_details.freeze_panes = "A2"
            if len(results) > 0:
                ws_details.auto_filter.ref = ws_details.dimensions

            # ---------------------------------------------------------
            # Sheet 3: Requirement Assessment
            # ---------------------------------------------------------
            ws_assessments = wb.create_sheet(title="Requirement Assessment")
            assess_headers = [
                "Candidate ID",
                "Candidate Name",
                "Requirement ID",
                "Requirement Description",
                "Category",
                "Weight (%)",
                "Match Score",
                "Match Status",
                "Weighted Contribution (%)",
            ]
            ws_assessments.append(assess_headers)
            ws_assessments.row_dimensions[1].height = 28
            for cell in ws_assessments[1]:
                cell.font = header_font
                cell.fill = accent_fill
                cell.alignment = align_left

            cur_row = 2
            for r in results:
                c_name = r.candidate.display_name if r.candidate and r.candidate.display_name else "Candidate"
                for a in r.assessments:
                    req_info = req_map.get(str(a.requirement_id), {})
                    req_desc = req_info.get("text") or req_info.get("description") or a.requirement_id
                    req_cat = req_info.get("category") or "REQUIRED"
                    weight_val = req_info.get("weight") or 0.0

                    # Calculate weighted contribution
                    match_score_val = a.match_score
                    if match_score_val is not None:
                        contribution = round(float(match_score_val) * float(weight_val), 2)
                    else:
                        contribution = 0.0

                    row_vals = [
                        self.sanitize_cell(r.candidate_id),
                        self.sanitize_cell(c_name),
                        self.sanitize_cell(a.requirement_id),
                        self.sanitize_cell(req_desc),
                        self.sanitize_cell(req_cat),
                        self.sanitize_cell(weight_val),
                        self.sanitize_cell(match_score_val if match_score_val is not None else ""),
                        self.sanitize_cell(a.match_status),
                        self.sanitize_cell(contribution),
                    ]
                    ws_assessments.append(row_vals)
                    for cell in ws_assessments[cur_row]:
                        cell.font = data_font
                        cell.border = thin_border
                        if cur_row % 2 == 0:
                            cell.fill = zebra_fill
                        if isinstance(cell.value, float):
                            cell.number_format = "0.0"
                            cell.alignment = align_right
                        elif isinstance(cell.value, int):
                            cell.number_format = "0"
                            cell.alignment = align_right
                        else:
                            cell.alignment = align_left
                    cur_row += 1

            ws_assessments.freeze_panes = "A2"
            if cur_row > 2:
                ws_assessments.auto_filter.ref = ws_assessments.dimensions

            # ---------------------------------------------------------
            # Sheet 4: Evidence & Explanations
            # ---------------------------------------------------------
            ws_evidence = wb.create_sheet(title="Evidence & Explanations")
            ev_headers = [
                "Candidate ID",
                "Candidate Name",
                "Requirement ID",
                "Requirement Description",
                "Evidence Excerpt",
                "Source Page",
                "Source Section",
                "Explanation",
                "Evidence Validation Result",
            ]
            ws_evidence.append(ev_headers)
            ws_evidence.row_dimensions[1].height = 28
            for cell in ws_evidence[1]:
                cell.font = header_font
                cell.fill = accent_fill
                cell.alignment = align_left

            cur_row = 2
            for r in results:
                c_name = r.candidate.display_name if r.candidate and r.candidate.display_name else "Candidate"
                for a in r.assessments:
                    req_info = req_map.get(str(a.requirement_id), {})
                    req_desc = req_info.get("text") or req_info.get("description") or a.requirement_id

                    if a.evidence_items:
                        for ev in a.evidence_items:
                            row_vals = [
                                self.sanitize_cell(r.candidate_id),
                                self.sanitize_cell(c_name),
                                self.sanitize_cell(a.requirement_id),
                                self.sanitize_cell(req_desc),
                                self.sanitize_cell(ev.quote_text),
                                self.sanitize_cell(ev.page_number or 1),
                                self.sanitize_cell(ev.section_name or "Experience"),
                                self.sanitize_cell(a.explanation),
                                self.sanitize_cell(ev.validation_status),
                            ]
                            ws_evidence.append(row_vals)
                            for cell in ws_evidence[cur_row]:
                                cell.font = data_font
                                cell.border = thin_border
                                if cur_row % 2 == 0:
                                    cell.fill = zebra_fill
                                if cell.column in (5, 8):  # Excerpt and explanation wrap
                                    cell.alignment = align_wrap_top
                                else:
                                    cell.alignment = align_left
                            cur_row += 1
                    else:
                        # Assessment without direct quote
                        row_vals = [
                            self.sanitize_cell(r.candidate_id),
                            self.sanitize_cell(c_name),
                            self.sanitize_cell(a.requirement_id),
                            self.sanitize_cell(req_desc),
                            "[No verbatim quote retrieved]",
                            1,
                            "General",
                            self.sanitize_cell(a.explanation),
                            self.sanitize_cell(a.validation_status),
                        ]
                        ws_evidence.append(row_vals)
                        for cell in ws_evidence[cur_row]:
                            cell.font = data_font
                            cell.border = thin_border
                            if cur_row % 2 == 0:
                                cell.fill = zebra_fill
                            if cell.column in (5, 8):
                                cell.alignment = align_wrap_top
                            else:
                                cell.alignment = align_left
                        cur_row += 1

            ws_evidence.freeze_panes = "A2"
            if cur_row > 2:
                ws_evidence.auto_filter.ref = ws_evidence.dimensions

            # ---------------------------------------------------------
            # Sheet 5: Uncertainty & Review
            # ---------------------------------------------------------
            ws_uncertainty = wb.create_sheet(title="Uncertainty & Review")
            unc_headers = [
                "Candidate ID",
                "Candidate Name",
                "Reliability Level",
                "Review Required",
                "Uncertainty Type / Flag",
                "Missing / Conflicting Information",
                "Parsing Warnings",
                "Review Reason",
                "Suggested Follow-up Action",
            ]
            ws_uncertainty.append(unc_headers)
            ws_uncertainty.row_dimensions[1].height = 28
            for cell in ws_uncertainty[1]:
                cell.font = header_font
                cell.fill = header_fill
                cell.alignment = align_left

            for row_idx, r in enumerate(results, start=2):
                c_name = r.candidate.display_name if r.candidate and r.candidate.display_name else "Candidate"
                
                # Aggregate uncertainty details across assessments
                flag_types = []
                missing_info = []
                parsing_warnings = []
                reasons = []

                if r.reliability_level == "LOW":
                    flag_types.append("LOW_ASSESSMENT_RELIABILITY")
                if (r.evidence_coverage or 0) < 50.0:
                    flag_types.append("LOW_EVIDENCE_COVERAGE")

                for a in r.assessments:
                    if a.validation_status == "FAILED_UNGROUNDED":
                        flag_types.append("UNGROUNDED_EVIDENCE_CITATION")
                        reasons.append(f"Requirement {a.requirement_id} quote failed grounded check.")
                    if a.match_status == "INSUFFICIENT_INFORMATION":
                        missing_info.append(f"{a.requirement_id}: Insufficient resume evidence.")
                    if a.match_status == "PARSING_PROBLEM":
                        parsing_warnings.append(f"{a.requirement_id}: Document formatting ambiguity.")
                    if a.uncertainty_json:
                        u_reasons = a.uncertainty_json.get("reasons", [])
                        if isinstance(u_reasons, list):
                            reasons.extend(u_reasons)

                follow_up = "Targeted interview probe on unproven requirements; inspect source document." if r.review_required else "Verified with grounded evidence claims."

                row_vals = [
                    self.sanitize_cell(r.candidate_id),
                    self.sanitize_cell(c_name),
                    self.sanitize_cell(r.reliability_level),
                    "Yes" if r.review_required else "No",
                    self.sanitize_cell("; ".join(set(flag_types)) if flag_types else "NONE"),
                    self.sanitize_cell("; ".join(missing_info) if missing_info else "None"),
                    self.sanitize_cell("; ".join(parsing_warnings) if parsing_warnings else "None"),
                    self.sanitize_cell("; ".join(set(reasons)) if reasons else "Standard assessment"),
                    self.sanitize_cell(follow_up),
                ]
                ws_uncertainty.append(row_vals)
                for cell in ws_uncertainty[row_idx]:
                    cell.font = data_font
                    cell.border = thin_border
                    if row_idx % 2 == 0:
                        cell.fill = zebra_fill
                    if cell.column in (5, 6, 8, 9):
                        cell.alignment = align_wrap_top
                    else:
                        cell.alignment = align_left

            ws_uncertainty.freeze_panes = "A2"
            if len(results) > 0:
                ws_uncertainty.auto_filter.ref = ws_uncertainty.dimensions

            # ---------------------------------------------------------
            # Sheet 6: Recruiter Decisions
            # ---------------------------------------------------------
            ws_decisions = wb.create_sheet(title="Recruiter Decisions")
            dec_headers = [
                "Candidate ID",
                "Candidate Name",
                "Recruiter Decision",
                "Review Notes",
                "Reviewer ID",
                "Decision Timestamp",
                "Override Reason",
            ]
            ws_decisions.append(dec_headers)
            ws_decisions.row_dimensions[1].height = 28
            for cell in ws_decisions[1]:
                cell.font = header_font
                cell.fill = header_fill
                cell.alignment = align_left

            for row_idx, r in enumerate(results, start=2):
                c_name = r.candidate.display_name if r.candidate and r.candidate.display_name else "Candidate"
                dec = r.recruiter_decision
                row_vals = [
                    self.sanitize_cell(r.candidate_id),
                    self.sanitize_cell(c_name),
                    self.sanitize_cell(dec.decision if dec else "NOT_REVIEWED"),
                    self.sanitize_cell(dec.notes if dec and dec.notes else ""),
                    self.sanitize_cell(dec.reviewer_user_id if dec and dec.reviewer_user_id else ""),
                    self.sanitize_cell(
                        dec.updated_at.strftime("%Y-%m-%d %H:%M:%S UTC")
                        if dec and dec.updated_at
                        else ""
                    ),
                    self.sanitize_cell(dec.override_reason if dec and dec.override_reason else ""),
                ]
                ws_decisions.append(row_vals)
                for cell in ws_decisions[row_idx]:
                    cell.font = data_font
                    cell.border = thin_border
                    if row_idx % 2 == 0:
                        cell.fill = zebra_fill
                    if cell.column in (4, 7):
                        cell.alignment = align_wrap_top
                    else:
                        cell.alignment = align_left

            ws_decisions.freeze_panes = "A2"
            if len(results) > 0:
                ws_decisions.auto_filter.ref = ws_decisions.dimensions

            # ---------------------------------------------------------
            # Sheet 7: Run Metadata
            # ---------------------------------------------------------
            ws_meta = wb.create_sheet(title="Run Metadata")
            meta_headers = ["Metadata Field", "Value"]
            ws_meta.append(meta_headers)
            ws_meta.row_dimensions[1].height = 28
            for cell in ws_meta[1]:
                cell.font = header_font
                cell.fill = header_fill
                cell.alignment = align_left

            alpha_pct = int(run.scoring_config_json.get("alpha", 0.8) * 100) if run.scoring_config_json else 80
            beta_pct = int(run.scoring_config_json.get("beta", 0.2) * 100) if run.scoring_config_json else 20

            meta_rows = [
                ("Job ID", run.job_id),
                ("Job Code", run.job.job_code if run.job else "JOB"),
                ("Role Title", run.job.title if run.job else "Role"),
                ("Department", run.job.department if run.job and run.job.department else "General"),
                ("Screening Run ID", run.id),
                ("Run Number", run.run_number),
                ("Run Status", run.status),
                (
                    "Run Started At",
                    run.started_at.strftime("%Y-%m-%d %H:%M:%S UTC") if run.started_at else "",
                ),
                (
                    "Run Completed At",
                    run.completed_at.strftime("%Y-%m-%d %H:%M:%S UTC") if run.completed_at else "",
                ),
                ("Requirements Version ID", run.requirement_version_id),
                (
                    "Requirements Version Number",
                    run.requirement_version.version_number if run.requirement_version else 1,
                ),
                (
                    "Requirements Snapshot SHA-256",
                    run.requirement_version.source_jd_hash if run.requirement_version else "",
                ),
                ("Scoring Weight Ratio", f"Direct Fit (α): {alpha_pct}%, Potential Fit (β): {beta_pct}%"),
                ("Scoring Formula", "Overall = α * DirectFit + β * PotentialFit"),
                ("Model Provider", run.model_provider),
                ("Model Name", run.model_name),
                ("Prompt Version", run.prompt_version),
                ("Pipeline Version", run.pipeline_version),
                ("Candidate Scope Exported", request.scope),
                ("Candidates Exported Count", len(results)),
                ("Export Generated At", datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")),
                ("Export Requested By User ID", user_id or "System"),
            ]

            for row_idx, (k, v) in enumerate(meta_rows, start=2):
                ws_meta.append([self.sanitize_cell(k), self.sanitize_cell(v)])
                ws_meta[row_idx][0].font = bold_data_font
                ws_meta[row_idx][0].border = thin_border
                ws_meta[row_idx][1].font = data_font
                ws_meta[row_idx][1].border = thin_border
                if row_idx % 2 == 0:
                    ws_meta[row_idx][0].fill = zebra_fill
                    ws_meta[row_idx][1].fill = zebra_fill

            ws_meta.freeze_panes = "A2"

        # Auto-adjust column widths for all worksheets
        for ws in wb.worksheets:
            for col in ws.columns:
                max_len = 0
                for cell in col:
                    val_str = str(cell.value or "")
                    if val_str.startswith("'"):
                        val_str = val_str[1:]
                    max_len = max(max_len, len(val_str))
                col_letter = col[0].column_letter
                ws.column_dimensions[col_letter].width = min(55, max(12, max_len + 3))

        output = io.BytesIO()
        wb.save(output)
        output.seek(0)
        return output

    async def _get_scoped_candidates(
        self,
        job_id: str,
        request: ExportRequest,
        session: AsyncSession,
    ) -> List[CandidateRunResult]:
        stmt = (
            select(CandidateRunResult)
            .where(CandidateRunResult.screening_run_id == request.screening_run_id)
            .options(
                selectinload(CandidateRunResult.candidate),
                selectinload(CandidateRunResult.assessments).selectinload(
                    RequirementAssessment.evidence_items
                ),
            )
            .order_by(CandidateRunResult.rank.asc())
        )
        res = await session.execute(stmt)
        all_results = list(res.scalars().all())

        # Load recruiter decisions map
        dec_stmt = select(RecruiterDecision).where(
            RecruiterDecision.screening_run_id == request.screening_run_id
        )
        dec_res = await session.execute(dec_stmt)
        dec_map = {d.candidate_id: d for d in dec_res.scalars().all()}

        # Attach decisions to result objects
        for r in all_results:
            r.recruiter_decision = dec_map.get(r.candidate_id)

        # Filter according to scope
        if request.scope == "SHORTLISTED":
            return [
                r
                for r in all_results
                if r.recruiter_decision
                and r.recruiter_decision.decision == "SHORTLISTED"
            ]
        elif request.scope == "FLAGGED":
            return [
                r
                for r in all_results
                if r.review_required
                or r.reliability_level == "LOW"
                or (r.recruiter_decision and r.recruiter_decision.decision == "FLAGGED_FOR_REVIEW")
            ]
        elif request.scope == "FILTERED" and request.candidate_ids:
            cand_set = set(request.candidate_ids)
            return [r for r in all_results if r.candidate_id in cand_set]

        return all_results
