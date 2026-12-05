"""Deterministic rule-set evaluation against a versioned PolicyConfig."""

from typing import Any, Dict, List

from app.policy_config import PolicyConfig
from app.schemas import ConflictItem, PolicyCheckResult, SufficiencyBreakdown
from app.utils.inr import format_inr


def evaluate_policy_rules(
    application: Dict[str, Any],
    evidence_items: List[Dict[str, Any]],
    conflicts: List[ConflictItem],
    sufficiency: SufficiencyBreakdown,
    policy: PolicyConfig,
) -> List[PolicyCheckResult]:
    """Evaluate all configured rules and return deterministic pass/fail/missing statuses."""
    results: List[PolicyCheckResult] = []

    monthly_income = application.get("monthly_income")
    existing_emi = application.get("existing_monthly_emi")
    credit_score = application.get("credit_score")
    requested_amount = application.get("requested_amount")
    employment_status = application.get("employment_status")

    # Rule 1: Required Information & Supporting Documents Present
    missing_items: List[str] = []
    if monthly_income is None:
        missing_items.append("monthly income")
    if existing_emi is None:
        missing_items.append("existing monthly loan payments")
    if credit_score is None:
        missing_items.append("credit score")
    if requested_amount is None or float(requested_amount) <= 0:
        missing_items.append("requested loan amount")
    if not employment_status:
        missing_items.append("occupation / employment type")

    income_supporting_docs = [
        e for e in evidence_items
        if e["category"] == "INCOME"
        and e["source_type"] in {"SALARY_SLIP", "BANK_STATEMENT", "FORM_16_ITR", "PDF_UPLOAD"}
        and e["verification_status"] != "MISSING"
    ]
    if policy.require_income_corroboration and not income_supporting_docs:
        missing_items.append("income proof (salary slip, bank statement, or Form 16/ITR)")

    credit_bureau_docs = [
        e for e in evidence_items
        if e["category"] == "CREDIT"
        and e["source_type"] == "CREDIT_BUREAU"
        and e["verification_status"] == "VERIFIED"
    ]
    if credit_score is not None and not credit_bureau_docs:
        missing_items.append("checked credit report")

    if missing_items:
        results.append(
            PolicyCheckResult(
                rule_id="REQ_INFO_PRESENT",
                rule_name="Required Information Present",
                status="MISSING",
                threshold_display="All required details + supporting documents",
                observed_display=f"Missing: {', '.join(missing_items)}",
                explanation=(
                    f"Cannot finish completeness check because {', '.join(missing_items)} "
                    f"{'is' if len(missing_items) == 1 else 'are'} missing or not checked."
                ),
                critical=False,
            )
        )
    else:
        results.append(
            PolicyCheckResult(
                rule_id="REQ_INFO_PRESENT",
                rule_name="Required Information Present",
                status="PASS",
                threshold_display="All required details + supporting documents",
                observed_display="All required details and documents present",
                explanation="All required details and supporting sample documents were supplied.",
                critical=False,
            )
        )

    # Rule 2: Minimum Monthly Income
    if monthly_income is None:
        results.append(
            PolicyCheckResult(
                rule_id="MIN_MONTHLY_INCOME",
                rule_name="Minimum Monthly Income",
                status="MISSING",
                threshold_display=f">= {format_inr(policy.min_monthly_income)}/month",
                observed_display="Not provided",
                explanation="Monthly income was not provided.",
                critical=True,
            )
        )
    else:
        inc_val = float(monthly_income)
        passed = inc_val >= policy.min_monthly_income
        results.append(
            PolicyCheckResult(
                rule_id="MIN_MONTHLY_INCOME",
                rule_name="Minimum Monthly Income",
                status="PASS" if passed else "FAIL",
                threshold_display=f">= {format_inr(policy.min_monthly_income)}/month",
                observed_display=f"{format_inr(inc_val)}/month",
                explanation=(
                    f"Monthly income ({format_inr(inc_val)}) meets the "
                    f"{format_inr(policy.min_monthly_income)}/month minimum."
                    if passed
                    else f"Monthly income ({format_inr(inc_val)}) is below the "
                         f"{format_inr(policy.min_monthly_income)}/month minimum."
                ),
                critical=True,
            )
        )

    # Rule 3: Minimum Credit Score
    if credit_score is None:
        results.append(
            PolicyCheckResult(
                rule_id="MIN_CREDIT_SCORE",
                rule_name="Minimum Credit Score",
                status="MISSING",
                threshold_display=f">= {policy.min_credit_score}",
                observed_display="Not provided",
                explanation="Credit score was not provided.",
                critical=True,
            )
        )
    else:
        score_val = int(credit_score)
        passed = score_val >= policy.min_credit_score
        results.append(
            PolicyCheckResult(
                rule_id="MIN_CREDIT_SCORE",
                rule_name="Minimum Credit Score",
                status="PASS" if passed else "FAIL",
                threshold_display=f">= {policy.min_credit_score}",
                observed_display=str(score_val),
                explanation=(
                    f"Credit score ({score_val}) meets the {policy.min_credit_score} minimum."
                    if passed
                    else f"Credit score ({score_val}) is below the {policy.min_credit_score} minimum."
                ),
                critical=True,
            )
        )

    # Rule 4: Maximum Share of Monthly Income Used for Existing Loan Payments
    if monthly_income is None or float(monthly_income) <= 0 or existing_emi is None:
        results.append(
            PolicyCheckResult(
                rule_id="MAX_EMI_TO_INCOME",
                rule_name="Share of Monthly Income Used for Existing Loan Payments",
                status="MISSING",
                threshold_display=f"<= {policy.max_emi_to_income_ratio * 100:.0f}%",
                observed_display="Not enough income/EMI data",
                explanation="Need both monthly income and existing monthly loan payments to calculate this share.",
                critical=True,
            )
        )
    else:
        ratio = float(existing_emi) / float(monthly_income)
        passed = ratio <= policy.max_emi_to_income_ratio
        results.append(
            PolicyCheckResult(
                rule_id="MAX_EMI_TO_INCOME",
                rule_name="Share of Monthly Income Used for Existing Loan Payments",
                status="PASS" if passed else "FAIL",
                threshold_display=f"<= {policy.max_emi_to_income_ratio * 100:.0f}%",
                observed_display=f"{ratio * 100:.1f}% ({format_inr(float(existing_emi))} / {format_inr(float(monthly_income))})",
                explanation=(
                    f"Existing loan payment share ({ratio * 100:.1f}%) is within the "
                    f"{policy.max_emi_to_income_ratio * 100:.0f}% limit."
                    if passed
                    else f"Existing loan payment share ({ratio * 100:.1f}%) exceeds the "
                         f"{policy.max_emi_to_income_ratio * 100:.0f}% limit."
                ),
                critical=True,
            )
        )

    # Rule 5: Information Quality Floor
    suff_passed = sufficiency.score >= policy.min_evidence_sufficiency
    results.append(
        PolicyCheckResult(
            rule_id="EVIDENCE_SUFFICIENCY",
            rule_name="Information Quality Floor",
            status="PASS" if suff_passed else "FAIL",
            threshold_display=f">= {int(round(policy.min_evidence_sufficiency * 100))}%",
            observed_display=f"{sufficiency.score_pct}% ({sufficiency.label})",
            explanation=(
                f"Information completeness and support ({sufficiency.score_pct}%) meets the "
                f"{int(round(policy.min_evidence_sufficiency * 100))}% minimum."
                if suff_passed
                else f"Information completeness and support ({sufficiency.score_pct}%) is below the "
                     f"{int(round(policy.min_evidence_sufficiency * 100))}% minimum, so staff review is needed."
            ),
            critical=False,
        )
    )

    # Rule 6: Information Matches Across Sources
    unresolved = [c for c in conflicts if c.status == "UNRESOLVED"]
    conflicts_passed = len(unresolved) == 0
    results.append(
        PolicyCheckResult(
            rule_id="NO_UNRESOLVED_CONFLICTS",
            rule_name="Information Matches Across Sources",
            status="PASS" if conflicts_passed else "FAIL",
            threshold_display="0 mismatches",
            observed_display=(
                "0 mismatches"
                if conflicts_passed
                else f"{len(unresolved)} mismatch(es)"
            ),
            explanation=(
                "All compared values match within the rule set's allowed difference."
                if conflicts_passed
                else f"Found {len(unresolved)} mismatch(es): "
                     + "; ".join(c.summary for c in unresolved)
            ),
            critical=False,
        )
    )

    return results
