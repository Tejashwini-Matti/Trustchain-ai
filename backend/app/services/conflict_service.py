"""Deterministic mismatch detection across application and supporting sources."""

from typing import Any, Dict, List

from app.policy_config import PolicyConfig
from app.schemas import ConflictItem
from app.utils.inr import format_inr


def detect_conflicts(
    application: Dict[str, Any],
    evidence_items: List[Dict[str, Any]],
    policy: PolicyConfig,
) -> List[ConflictItem]:
    """Compare applicant-entered values against supporting documents deterministically."""
    conflicts: List[ConflictItem] = []

    # 1. Income mismatches: applicant-entered income vs salary slip / bank statement / Form 16 or ITR / PDF
    declared_income_items = [
        e for e in evidence_items
        if e["category"] == "INCOME"
        and e["source_type"] == "APPLICANT_DECLARATION"
        and e["numeric_value"] is not None
    ]
    supporting_income_items = [
        e for e in evidence_items
        if e["category"] == "INCOME"
        and e["source_type"] in {"SALARY_SLIP", "BANK_STATEMENT", "FORM_16_ITR", "PDF_UPLOAD"}
        and e["numeric_value"] is not None
        and e["verification_status"] != "MISSING"
    ]

    if declared_income_items and supporting_income_items:
        declared = declared_income_items[0]
        declared_val = float(declared["numeric_value"])
        for idx, doc_item in enumerate(supporting_income_items, start=1):
            doc_val = float(doc_item["numeric_value"])
            baseline = declared_val if declared_val > 0 else max(doc_val, 1.0)
            variance_ratio = abs(doc_val - declared_val) / baseline
            if variance_ratio > policy.income_conflict_tolerance_pct:
                variance_pct = round(variance_ratio * 100, 1)
                severity = "CRITICAL" if variance_ratio >= 0.15 else "MODERATE"
                direction = "lower" if doc_val < declared_val else "higher"
                conflicts.append(
                    ConflictItem(
                        id=f"CONF-INC-{idx}",
                        field_name="monthly_income",
                        severity=severity,
                        status="UNRESOLVED",
                        source_a_label=declared["source_name"],
                        source_a_value=f"{format_inr(declared_val)}/month",
                        source_b_label=doc_item["source_name"],
                        source_b_value=f"{format_inr(doc_val)}/month",
                        variance_pct=variance_pct,
                        summary=(
                            f"{doc_item['source_name']} shows {format_inr(doc_val)}/month, which is "
                            f"{variance_pct:.1f}% {direction} than the {format_inr(declared_val)}/month "
                            f"entered on the application (allowed difference: "
                            f"±{policy.income_conflict_tolerance_pct * 100:.0f}%)."
                        ),
                        evidence_ids=[declared["id"], doc_item["id"]],
                    )
                )

    # 2. Existing monthly loan payment (EMI) mismatches
    declared_emi_items = [
        e for e in evidence_items
        if e["category"] == "OBLIGATION"
        and e["source_type"] == "APPLICANT_DECLARATION"
        and e["numeric_value"] is not None
    ]
    supporting_emi_items = [
        e for e in evidence_items
        if e["category"] == "OBLIGATION"
        and e["source_type"] in {"CREDIT_BUREAU", "BANK_STATEMENT", "REPAYMENT_RECORD"}
        and e["numeric_value"] is not None
    ]
    if declared_emi_items and supporting_emi_items:
        decl_emi = declared_emi_items[0]
        decl_val = float(decl_emi["numeric_value"])
        for idx, b_item in enumerate(supporting_emi_items, start=1):
            b_val = float(b_item["numeric_value"])
            diff = abs(b_val - decl_val)
            baseline = max(decl_val, b_val, 1.0)
            variance_ratio = diff / baseline
            if diff > 5000.0 and variance_ratio > 0.15:
                variance_pct = round(variance_ratio * 100, 1)
                conflicts.append(
                    ConflictItem(
                        id=f"CONF-EMI-{idx}",
                        field_name="existing_monthly_emi",
                        severity="CRITICAL" if diff >= 15000.0 else "MODERATE",
                        status="UNRESOLVED",
                        source_a_label=decl_emi["source_name"],
                        source_a_value=f"{format_inr(decl_val)}/month",
                        source_b_label=b_item["source_name"],
                        source_b_value=f"{format_inr(b_val)}/month",
                        variance_pct=variance_pct,
                        summary=(
                            f"{b_item['source_name']} shows existing monthly loan payments of "
                            f"{format_inr(b_val)}/month versus {format_inr(decl_val)}/month "
                            f"entered on the application ({variance_pct:.1f}% difference)."
                        ),
                        evidence_ids=[decl_emi["id"], b_item["id"]],
                    )
                )

    # 3. Contradicted non-numeric items (e.g., occupation/employment mismatch)
    contradicted_items = [
        e for e in evidence_items
        if e["verification_status"] == "CONTRADICTED"
    ]
    for idx, item in enumerate(contradicted_items, start=1):
        if any(item["id"] in c.evidence_ids for c in conflicts):
            continue
        conflicts.append(
            ConflictItem(
                id=f"CONF-VER-{idx}",
                field_name=item["field_name"],
                severity="CRITICAL",
                status="UNRESOLVED",
                source_a_label="Loan Application",
                source_a_value=str(application.get("employment_status", "Declared")),
                source_b_label=item["source_name"],
                source_b_value=item["field_value"],
                variance_pct=None,
                summary=item["extracted_summary"] or f"Mismatch on {item['field_name']}.",
                evidence_ids=[item["id"]],
            )
        )

    return conflicts
