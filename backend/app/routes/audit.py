"""FastAPI routes for audit trail listing and cryptographic integrity verification."""

from typing import List
from fastapi import APIRouter, HTTPException

from app.database import db_session
from app.schemas import AuditEventResponse, AuditVerificationResult
from app.services.audit_service import list_audit_events, verify_audit_chain

router = APIRouter(prefix="/api/audit", tags=["audit"])


@router.get("/verify", response_model=AuditVerificationResult)
def verify_global_audit_chain() -> AuditVerificationResult:
    with db_session() as conn:
        return verify_audit_chain(conn, application_id=None)


@router.get("/{application_id}", response_model=List[AuditEventResponse])
def get_application_audit_events(application_id: str) -> List[AuditEventResponse]:
    with db_session() as conn:
        exists = conn.execute("SELECT 1 FROM applications WHERE id = ?", (application_id,)).fetchone()
        if not exists:
            raise HTTPException(status_code=404, detail=f"Application '{application_id}' not found.")
        return list_audit_events(conn, application_id)


@router.get("/{application_id}/verify", response_model=AuditVerificationResult)
def verify_application_audit_chain(application_id: str) -> AuditVerificationResult:
    with db_session() as conn:
        exists = conn.execute("SELECT 1 FROM applications WHERE id = ?", (application_id,)).fetchone()
        if not exists:
            raise HTTPException(status_code=404, detail=f"Application '{application_id}' not found.")
        return verify_audit_chain(conn, application_id=application_id)

