"""FastAPI routes for versioned policy configurations."""

from typing import List
from fastapi import APIRouter

from app.policy_config import POLICY_VERSIONS
from app.schemas import PolicyVersionInfo

router = APIRouter(prefix="/api/policies", tags=["policies"])


@router.get("", response_model=List[PolicyVersionInfo])
def list_policies() -> List[PolicyVersionInfo]:
    return [
        PolicyVersionInfo(
            version=p.version,
            name=p.name,
            description=p.description,
            min_monthly_income=p.min_monthly_income,
            min_credit_score=p.min_credit_score,
            max_emi_to_income_ratio=p.max_emi_to_income_ratio,
            min_evidence_sufficiency=p.min_evidence_sufficiency,
            income_conflict_tolerance_pct=p.income_conflict_tolerance_pct,
            max_document_age_days=p.max_document_age_days,
            require_income_corroboration=p.require_income_corroboration,
        )
        for p in POLICY_VERSIONS.values()
    ]

