"""Versioned example rule-set configurations for TrustChain AI (India prototype).

All numeric thresholds live here so rule evaluation and rechecks remain
transparent, versioned, and configurable. These are example hackathon prototype
thresholds—not real bank or RBI-mandated credit rules.
"""

from dataclasses import dataclass
from typing import Dict


@dataclass(frozen=True)
class PolicyConfig:
    version: str
    name: str
    description: str
    min_monthly_income: float
    min_credit_score: int
    max_emi_to_income_ratio: float
    min_evidence_sufficiency: float
    income_conflict_tolerance_pct: float
    max_document_age_days: int
    require_income_corroboration: bool


POLICY_VERSIONS: Dict[str, PolicyConfig] = {
    "v1.0-baseline": PolicyConfig(
        version="v1.0-baseline",
        name="Example Personal Loan Rule Set (Baseline)",
        description=(
            "Example prototype rule set: ₹40,000 minimum monthly income, 650 synthetic "
            "credit score, 45% max existing payment share, ±10% income match tolerance, "
            "and 65% minimum information quality."
        ),
        min_monthly_income=40000.0,
        min_credit_score=650,
        max_emi_to_income_ratio=0.45,
        min_evidence_sufficiency=0.65,
        income_conflict_tolerance_pct=0.10,
        max_document_age_days=90,
        require_income_corroboration=True,
    ),
    "v2.0-strict": PolicyConfig(
        version="v2.0-strict",
        name="Example Personal Loan Rule Set (Stricter)",
        description=(
            "Example stricter rule set: ₹60,000 minimum monthly income, 720 synthetic "
            "credit score, 35% max existing payment share, ±5% income match tolerance, "
            "and 75% minimum information quality."
        ),
        min_monthly_income=60000.0,
        min_credit_score=720,
        max_emi_to_income_ratio=0.35,
        min_evidence_sufficiency=0.75,
        income_conflict_tolerance_pct=0.05,
        max_document_age_days=60,
        require_income_corroboration=True,
    ),
    "v1.1-flexible": PolicyConfig(
        version="v1.1-flexible",
        name="Example Personal Loan Rule Set (Flexible)",
        description=(
            "Example relaxed rule set: ₹30,000 minimum monthly income, 620 synthetic "
            "credit score, 50% max existing payment share, ±15% income match tolerance, "
            "and 60% minimum information quality."
        ),
        min_monthly_income=30000.0,
        min_credit_score=620,
        max_emi_to_income_ratio=0.50,
        min_evidence_sufficiency=0.60,
        income_conflict_tolerance_pct=0.15,
        max_document_age_days=120,
        require_income_corroboration=False,
    ),
}

DEFAULT_POLICY_VERSION = "v1.0-baseline"


def get_policy(version: str) -> PolicyConfig:
    """Return a PolicyConfig by version ID or raise KeyError."""
    if version not in POLICY_VERSIONS:
        raise KeyError(f"Unknown policy version: {version}")
    return POLICY_VERSIONS[version]
