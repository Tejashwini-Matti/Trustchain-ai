"""Measurable, transparent Information Quality (Evidence Sufficiency) scoring.

Explicitly scores the completeness and source support of available records—
never repayment probability or recommendation correctness.
"""

from typing import Any, Dict, List

from app.policy_config import PolicyConfig
from app.schemas import ConflictItem, SufficiencyBreakdown, SufficiencyFactor


SUFFICIENCY_DISCLAIMER = (
    "Information quality measures completeness, document checking, support from other "
    "sources, matching values, and recency—NOT repayment likelihood or whether a recommendation is correct."
)


def compute_evidence_sufficiency(
    application: Dict[str, Any],
    evidence_items: List[Dict[str, Any]],
    conflicts: List[ConflictItem],
    policy: PolicyConfig,
) -> SufficiencyBreakdown:
    """Compute weighted information quality score from 5 observable factors."""

    # 1. Completeness (0.30): core fields populated
    required_fields = [
        ("applicant_name", application.get("applicant_name")),
        ("monthly_income", application.get("monthly_income")),
        ("existing_monthly_emi", application.get("existing_monthly_emi")),
        ("credit_score", application.get("credit_score")),
        ("requested_amount", application.get("requested_amount")),
        ("employment_status", application.get("employment_status")),
    ]
    present = [name for name, val in required_fields if val is not None and str(val).strip() != ""]
    missing = [name for name, val in required_fields if val is None or str(val).strip() == ""]
    completeness_raw = len(present) / len(required_fields)
    completeness_rationale = (
        "All 6 core application fields are filled in."
        if not missing
        else f"Missing {len(missing)} core field(s): {', '.join(missing)}."
    )

    # 2. Verification / Document checking (0.25)
    active_items = [e for e in evidence_items if e["verification_status"] != "MISSING"]
    if not evidence_items:
        verification_raw = 0.0
        verification_rationale = "No supporting items recorded."
    else:
        total_points = 0.0
        checked_count = 0
        for item in evidence_items:
            status = item["verification_status"]
            if status == "VERIFIED":
                total_points += 1.0
                checked_count += 1
            elif status == "UNVERIFIED":
                total_points += 0.35
            else:
                total_points += 0.0
        verification_raw = total_points / len(evidence_items)
        verification_rationale = (
            f"{checked_count} of {len(evidence_items)} recorded item(s) come from checked sample documents."
        )

    # 3. Corroboration / Support from other sources (0.20)
    income_docs = [
        e for e in active_items
        if e["category"] == "INCOME"
        and e["source_type"] in {"SALARY_SLIP", "BANK_STATEMENT", "FORM_16_ITR", "PDF_UPLOAD"}
    ]
    credit_docs = [
        e for e in active_items
        if e["category"] == "CREDIT" and e["source_type"] == "CREDIT_BUREAU"
    ]
    corrob_score = 0.0
    corrob_notes: List[str] = []
    if any(d["verification_status"] == "VERIFIED" for d in income_docs):
        corrob_score += 0.5
        corrob_notes.append("income supported by checked document")
    elif income_docs:
        corrob_score += 0.25
        corrob_notes.append("income document provided but not yet checked")
    else:
        corrob_notes.append("no supporting income document")

    if any(d["verification_status"] == "VERIFIED" for d in credit_docs):
        corrob_score += 0.5
        corrob_notes.append("fictional credit report marked checked")
    elif credit_docs:
        corrob_score += 0.25
        corrob_notes.append("credit record not yet checked")
    else:
        corrob_notes.append("no credit report attached")

    corroboration_raw = corrob_score
    corroboration_rationale = "; ".join(corrob_notes).capitalize() + "."

    # 4. Consistency / Matching values (0.15)
    unresolved = [c for c in conflicts if c.status == "UNRESOLVED"]
    critical_conflicts = [c for c in unresolved if c.severity == "CRITICAL"]
    if not unresolved:
        consistency_raw = 1.0
        consistency_rationale = "All information matches across sources."
    elif critical_conflicts:
        consistency_raw = 0.15
        consistency_rationale = (
            f"{len(critical_conflicts)} major mismatch(es) found between application and documents."
        )
    else:
        consistency_raw = 0.55
        consistency_rationale = (
            f"{len(unresolved)} mismatch(es) found beyond allowed tolerance."
        )

    # 5. Recency (0.10): supporting documents within policy max_document_age_days
    doc_items = [
        e for e in active_items
        if e["source_type"] != "APPLICANT_DECLARATION"
    ]
    if not doc_items:
        recency_raw = 0.25
        recency_rationale = "Only self-declared entries exist; no dated supporting documents."
    else:
        recent_docs = [d for d in doc_items if d["document_age_days"] <= policy.max_document_age_days]
        recency_raw = len(recent_docs) / len(doc_items)
        recency_rationale = (
            f"{len(recent_docs)} of {len(doc_items)} supporting document(s) are within "
            f"the {policy.max_document_age_days}-day recency window."
        )

    factors = [
        SufficiencyFactor(
            factor="Completeness",
            weight=0.30,
            raw_score=round(completeness_raw, 4),
            weighted_contribution=round(0.30 * completeness_raw, 4),
            rationale=completeness_rationale,
        ),
        SufficiencyFactor(
            factor="Verification",
            weight=0.25,
            raw_score=round(verification_raw, 4),
            weighted_contribution=round(0.25 * verification_raw, 4),
            rationale=verification_rationale,
        ),
        SufficiencyFactor(
            factor="Corroboration",
            weight=0.20,
            raw_score=round(corroboration_raw, 4),
            weighted_contribution=round(0.20 * corroboration_raw, 4),
            rationale=corroboration_rationale,
        ),
        SufficiencyFactor(
            factor="Consistency",
            weight=0.15,
            raw_score=round(consistency_raw, 4),
            weighted_contribution=round(0.15 * consistency_raw, 4),
            rationale=consistency_rationale,
        ),
        SufficiencyFactor(
            factor="Recency",
            weight=0.10,
            raw_score=round(recency_raw, 4),
            weighted_contribution=round(0.10 * recency_raw, 4),
            rationale=recency_rationale,
        ),
    ]

    total_score = round(min(1.0, max(0.0, sum(f.weighted_contribution for f in factors))), 4)
    score_pct = int(round(total_score * 100))

    if total_score >= 0.80:
        label = "Strong support"
    elif total_score >= 0.65:
        label = "Adequate support"
    elif total_score >= 0.45:
        label = "Partial support"
    else:
        label = "Limited support"

    return SufficiencyBreakdown(
        score=total_score,
        score_pct=score_pct,
        label=label,
        disclaimer=SUFFICIENCY_DISCLAIMER,
        factors=factors,
    )
