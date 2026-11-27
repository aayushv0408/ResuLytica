from typing import Any, Dict, Optional
from fastapi import HTTPException, status


class TalentLensException(HTTPException):
    """Base exception for TalentLens domain errors."""
    def __init__(
        self,
        status_code: int,
        detail: str,
        error_code: str,
        extra: Optional[Dict[str, Any]] = None,
    ):
        super().__init__(status_code=status_code, detail=detail)
        self.error_code = error_code
        self.extra = extra or {}


class NotFoundException(TalentLensException):
    def __init__(self, message: str, error_code: str = "NOT_FOUND"):
        super().__init__(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=message,
            error_code=error_code,
        )


class ForbiddenException(TalentLensException):
    def __init__(self, message: str, error_code: str = "FORBIDDEN_WORKSPACE_ACCESS"):
        super().__init__(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=message,
            error_code=error_code,
        )


class BadRequestException(TalentLensException):
    def __init__(self, message: str, error_code: str = "BAD_REQUEST"):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=message,
            error_code=error_code,
        )


class EntityNotFoundException(NotFoundException):
    def __init__(self, entity_name: str, entity_id: str):
        super().__init__(
            message=f"{entity_name} with identifier '{entity_id}' was not found.",
            error_code="ENTITY_NOT_FOUND",
        )


class UnauthorizedWorkspaceAccessException(ForbiddenException):
    def __init__(self, workspace_id: str):
        super().__init__(
            message=f"Access denied to workspace '{workspace_id}'.",
            error_code="UNAUTHORIZED_WORKSPACE_ACCESS",
        )


class InvalidCredentialsException(TalentLensException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            error_code="INVALID_CREDENTIALS",
        )


class DuplicateEntityException(TalentLensException):
    def __init__(self, entity_name: str, field_name: str, value: str):
        super().__init__(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"{entity_name} with {field_name} '{value}' already exists.",
            error_code="DUPLICATE_ENTITY",
        )


class RequirementValidationException(TalentLensException):
    def __init__(self, detail: str):
        super().__init__(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=detail,
            error_code="REQUIREMENT_VALIDATION_ERROR",
        )
