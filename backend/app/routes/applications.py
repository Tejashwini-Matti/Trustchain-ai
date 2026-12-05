"""FastAPI routes for loan applications, creation, detail trace, and replay."""

import sqlite3
from typing import List
from fastapi import APIRouter, File, HTTPException, UploadFile

from app.database import db_session
from app.policy_config import POLICY_VERSIONS
from app.schemas import (
    ApplicationCreateRequest,
    ApplicationDetailResponse,
    ApplicationSummary,
    DisbursementMarkRequest,
    OutcomeRecordCreateRequest,
    OutcomeRecordResponse,
    PdfExtractionResponse,
    ReplayRequest,
    ReplayResponse,
)
from app.services.decision_service import (
    create_application_and_evaluate,
    get_application_detail,
    list_application_outcomes,
    list_applications,
    mark_application_disbursed,
    record_application_outcome,
    replay_application_decision,
)
from app.services.pdf_service import extract_pdf_evidence

router = APIRouter(prefix="/api/applications", tags=["applications"])


@router.get("", response_model=List[ApplicationSummary])
def get_applications() -> List[ApplicationSummary]:
    with db_session() as conn:
        return list_applications(conn)


@router.post("", response_model=ApplicationDetailResponse, status_code=201)
def create_application(payload: ApplicationCreateRequest) -> ApplicationDetailResponse:
    if payload.policy_version not in POLICY_VERSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported policy version '{payload.policy_version}'.",
        )
    if payload.id:
        with db_session() as conn:
            exists = conn.execute("SELECT 1 FROM applications WHERE id = ?", (payload.id,)).fetchone()
            if exists:
                raise HTTPException(
                    status_code=409,
                    detail=f"Application ID '{payload.id}' already exists.",
                )
    try:
        with db_session() as conn:
            return create_application_and_evaluate(conn, payload)
    except sqlite3.IntegrityError as exc:
        raise HTTPException(status_code=409, detail="Application ID conflict.") from exc


@router.post("/extract-pdf", response_model=PdfExtractionResponse)
async def extract_pdf(file: UploadFile = File(...)) -> PdfExtractionResponse:
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Please upload a .pdf file.")
    content = await file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="PDF file exceeds the 5 MB prototype limit.")
    try:
        return extract_pdf_evidence(file.filename, content)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get("/{application_id}", response_model=ApplicationDetailResponse)
def get_application(application_id: str) -> ApplicationDetailResponse:
    try:
        with db_session() as conn:
            return get_application_detail(conn, application_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/{application_id}/replay", response_model=ReplayResponse)
def replay_decision(application_id: str, payload: ReplayRequest) -> ReplayResponse:
    if payload.policy_version not in POLICY_VERSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported policy version '{payload.policy_version}'.",
        )
    try:
        with db_session() as conn:
            return replay_application_decision(conn, application_id, payload.policy_version)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/{application_id}/disburse", response_model=ApplicationDetailResponse)
def disburse_application(
    application_id: str,
    payload: DisbursementMarkRequest = DisbursementMarkRequest(),
) -> ApplicationDetailResponse:
    try:
        with db_session() as conn:
            return mark_application_disbursed(conn, application_id, payload)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/{application_id}/outcomes", response_model=List[OutcomeRecordResponse])
def get_application_outcomes(application_id: str) -> List[OutcomeRecordResponse]:
    try:
        with db_session() as conn:
            return list_application_outcomes(conn, application_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/{application_id}/outcomes", response_model=OutcomeRecordResponse, status_code=201)
def create_application_outcome(
    application_id: str,
    payload: OutcomeRecordCreateRequest,
) -> OutcomeRecordResponse:
    try:
        with db_session() as conn:
            return record_application_outcome(conn, application_id, payload)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

