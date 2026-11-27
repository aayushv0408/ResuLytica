from fastapi import APIRouter, Depends, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, validate_job_access
from app.db.models.job import Job
from app.db.models.user import User
from app.db.session import get_db
from app.schemas.export import ExportPreviewResponse, ExportRequest
from app.services.audit_service import record_audit_event
from app.services.export_service import ExportService

router = APIRouter()
export_service = ExportService()


@router.post(
    "/{job_id}/export/preview",
    response_model=ExportPreviewResponse,
    summary="Preview workbook scope, included sheets, and candidate count before downloading",
)
async def preview_export(
    job_id: str,
    export_req: ExportRequest,
    job: Job = Depends(validate_job_access),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    preview = await export_service.preview_export(
        job_id=job.id,
        request=export_req,
        session=db,
    )

    await record_audit_event(
        db=db,
        actor_user_id=current_user.id,
        event_type="EXPORT_WORKBOOK_PREVIEWED",
        target_type="ScreeningRun",
        target_id=export_req.screening_run_id,
        job_id=job.id,
        screening_run_id=export_req.screening_run_id,
        metadata={
            "workbook_type": export_req.workbook_type,
            "scope": export_req.scope,
            "candidate_count": preview.candidate_count,
        },
    )

    return preview


@router.post(
    "/{job_id}/export/download",
    summary="Download Excel workbook (.xlsx) with formula-sanitized candidate rankings and evidence",
)
async def download_excel_export(
    job_id: str,
    export_req: ExportRequest,
    job: Job = Depends(validate_job_access),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    excel_stream = await export_service.generate_excel(
        job_id=job.id,
        request=export_req,
        session=db,
        user_id=current_user.id,
    )

    await record_audit_event(
        db=db,
        actor_user_id=current_user.id,
        event_type="EXPORT_WORKBOOK_DOWNLOADED",
        target_type="ScreeningRun",
        target_id=export_req.screening_run_id,
        job_id=job.id,
        screening_run_id=export_req.screening_run_id,
        metadata={
            "job_code": job.job_code,
            "workbook_type": export_req.workbook_type,
            "scope": export_req.scope,
            "include_contact_info": export_req.include_contact_info,
        },
    )

    clean_scope = export_req.scope.lower()
    clean_type = export_req.workbook_type.lower()
    filename = f"TalentLens_{job.job_code}_{clean_type}_{clean_scope}.xlsx"

    return StreamingResponse(
        excel_stream,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-cache, no-store, must-revalidate",
            "Pragma": "no-cache",
            "Expires": "0",
        },
    )
