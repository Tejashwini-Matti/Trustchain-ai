"""Deterministic Applicant Assessment builder for TrustChain AI (India prototype).

Derives four explainable assessment dimensions strictly from stored application
fields, recorded supporting details, existing mismatch checks, information quality,
and configured rule sets—never inventing missing figures or altering outcomes.
"""

from typing import Any, Dict, List

from app.policy_config import PolicyConfig
from app.schemas import (
    ApplicantAssessment,
    AssessmentDimension,
    AssessmentMetricItem,
    ConflictItem,
    PolicyCheckResult,
    Recommendation,
    SufficiencyBreakdown,
)
from app.utils.inr import compute_reducing_balance_emi, format_inr

ASSESSMENT_DISCLAIMER = (
    "Prototype recommendation based on the selected example rule set. "
    "Supports staff review only; not approved for real lending or RBI compliance."
)


def _unique_preserve_order(items: List[str]) -> List[str]:
    seen = set()
    out: List[str] = []
    for item in items:
        if item and item not in seen:
            seen.add(item)
            out.append(item)
    return out


def _source_status_label(source_type: str, verification_status: str) -> str:
    if verification_status == "MISSING":
        return "Not provided"
    if verification_status == "CONTRADICTED":
        return "Does not match another source"
    if source_type == "APPLICANT_DECLARATION":
        return "Applicant entered"
    if source_type == "PDF_UPLOAD":
        return "Read from uploaded document"
    if verification_status == "VERIFIED":
        return "Document checked"
    return "Not checked"


def build_applicant_assessment(
    application: Dict[str, Any],
    evidence_items: List[Dict[str, Any]],
    conflicts: List[ConflictItem],
    sufficiency: SufficiencyBreakdown,
    policy_checks: List[PolicyCheckResult],
    policy: PolicyConfig,
    recommendation: Recommendation,
) -> ApplicantAssessment:
    """Build the 4-dimension explainable assessment from a saved snapshot."""
    check_map = {c.rule_id: c for c in policy_checks}

    # 1. Payment affordability
    monthly_income = application.get("monthly_income")
    existing_emi = application.get("existing_monthly_emi")
    requested_amount = float(application["requested_amount"])
    interest_rate = application.get("interest_rate_annual")
    loan_term_months = application.get("loan_term_months")

    afford_sources = _unique_preserve_order(
        [
            e["source_name"]
            for e in evidence_items
            if e["category"] in {"INCOME", "OBLIGATION"} and e["verification_status"] != "MISSING"
        ]
    ) or ["Not provided"]

    income_check = check_map.get("MIN_MONTHLY_INCOME")
    emi_check = check_map.get("MAX_EMI_TO_INCOME")

    proposed_emi = compute_reducing_balance_emi(
        principal=requested_amount,
        annual_rate_pct=float(interest_rate) if interest_rate is not None else None,
        term_months=int(loan_term_months) if loan_term_months is not None else None,
    )

    if monthly_income is not None and float(monthly_income) > 0 and existing_emi is not None:
        inc_val = float(monthly_income)
        emi_val = float(existing_emi)
        existing_share_pct = (emi_val / inc_val) * 100.0
        observed_afford = (
            f"{existing_share_pct:.1f}% of monthly income "
            f"({format_inr(emi_val)} / {format_inr(inc_val)})"
        )
        afford_calc_text = (
            f"Existing monthly loan payments ({format_inr(emi_val)}) divided by monthly income "
            f"({format_inr(inc_val)}) = {existing_share_pct:.1f}%."
        )
    else:
        existing_share_pct = None
        observed_afford = "Not enough information"
        afford_calc_text = (
            "Monthly income or existing monthly loan payments was not provided."
        )

    if proposed_emi is not None:
        proposed_payment_text = (
            f"{format_inr(proposed_emi)}/month "
            f"({format_inr(requested_amount)} at {float(interest_rate):.1f}% p.a. for {int(loan_term_months)} months)"
        )
        if monthly_income is not None and float(monthly_income) > 0 and existing_emi is not None:
            total_share = ((float(existing_emi) + proposed_emi) / float(monthly_income)) * 100.0
            post_share_text = (
                f"{total_share:.1f}% "
                f"({format_inr(float(existing_emi) + proposed_emi)} / {format_inr(float(monthly_income))})"
            )
        else:
            post_share_text = "Cannot be estimated (monthly income or existing EMI missing)"
        proposed_note = (
            f"Estimated proposed monthly instalment (EMI) is {format_inr(proposed_emi)}/month "
            f"using loan amount {format_inr(requested_amount)}, {float(interest_rate):.1f}% annual interest, and {int(loan_term_months)} months."
        )
    else:
        proposed_payment_text = "Cannot be estimated (loan term or interest rate missing)"
        post_share_text = "Cannot be estimated"
        proposed_note = "We cannot estimate the proposed EMI because the loan term or interest rate is missing."

    if (
        (income_check and income_check.status == "MISSING")
        or (emi_check and emi_check.status == "MISSING")
        or existing_share_pct is None
    ):
        afford_status = "Not provided"
        afford_tone = "warning"
        afford_impact = "Missing income or existing payment data flagged the case for staff review."
    elif (income_check and income_check.status == "FAIL") or (
        emi_check and emi_check.status == "FAIL"
    ):
        afford_status = "Does not meet requirement"
        afford_tone = "critical"
        failed_parts = []
        if income_check and income_check.status == "FAIL":
            failed_parts.append(
                f"monthly income ({format_inr(float(monthly_income))}) is under {format_inr(policy.min_monthly_income)}"
            )
        if emi_check and emi_check.status == "FAIL":
            failed_parts.append(
                f"existing payment share ({existing_share_pct:.1f}%) exceeds {policy.max_emi_to_income_ratio * 100:.0f}%"
            )
        afford_impact = "Failed affordability check (" + " and ".join(failed_parts) + "), leading to Reject."
    else:
        afford_status = "Meets requirement"
        afford_tone = "positive"
        afford_impact = "Passed the example minimum monthly income and existing payment-share limits."

    afford_metrics = [
        AssessmentMetricItem(
            label="Monthly income",
            value=f"{format_inr(float(monthly_income))}/month" if monthly_income is not None else "Not provided",
        ),
        AssessmentMetricItem(
            label="Existing monthly loan payments",
            value=f"{format_inr(float(existing_emi))}/month" if existing_emi is not None else "Not provided",
        ),
        AssessmentMetricItem(
            label="Share of monthly income used for existing loan payments",
            secondary_label="EMI-to-income ratio / FOIR",
            value=f"{existing_share_pct:.1f}%" if existing_share_pct is not None else "Not enough information",
        ),
        AssessmentMetricItem(
            label="Estimated proposed monthly instalment (EMI)",
            value=proposed_payment_text,
        ),
        AssessmentMetricItem(
            label="Share after including proposed EMI",
            value=post_share_text,
        ),
    ]

    afford_dimension = AssessmentDimension(
        key="payment_affordability",
        title="Payment affordability",
        status=afford_status,
        tone=afford_tone,
        observed_value=observed_afford,
        sources=afford_sources,
        comparison=(
            f"Example rule: Income >= {format_inr(policy.min_monthly_income)}/month; "
            f"existing payment share <= {policy.max_emi_to_income_ratio * 100:.0f}%"
        ),
        explanation=f"{afford_calc_text} {proposed_note}",
        impact_summary=afford_impact,
        metrics=afford_metrics,
        technical_rule_ids=["MIN_MONTHLY_INCOME", "MAX_EMI_TO_INCOME"],
    )

    # 2. Income match
    declared_income_items = [
        e
        for e in evidence_items
        if e["category"] == "INCOME"
        and e["source_type"] == "APPLICANT_DECLARATION"
        and e["numeric_value"] is not None
    ]
    supporting_income_items = [
        e
        for e in evidence_items
        if e["category"] == "INCOME"
        and e["source_type"] in {"SALARY_SLIP", "BANK_STATEMENT", "FORM_16_ITR", "PDF_UPLOAD"}
        and e["numeric_value"] is not None
        and e["verification_status"] != "MISSING"
    ]
    income_conflicts = [c for c in conflicts if c.field_name == "monthly_income"]
    income_sources = _unique_preserve_order(
        [e["source_name"] for e in (declared_income_items + supporting_income_items)]
    ) or ["Not provided"]

    income_metrics: List[AssessmentMetricItem] = []
    for item in declared_income_items + supporting_income_items:
        income_metrics.append(
            AssessmentMetricItem(
                label=item["source_name"],
                value=item["field_value"].replace("/mo", "/month"),
                secondary_label=_source_status_label(
                    item["source_type"], item["verification_status"]
                ),
            )
        )

    tol_pct = int(round(policy.income_conflict_tolerance_pct * 100))
    if not declared_income_items or not supporting_income_items:
        consistency_status = "Not enough information"
        consistency_tone = "warning"
        observed_consistency = (
            declared_income_items[0]["field_value"].replace("/mo", "/month")
            + " (no supporting income document)"
            if declared_income_items
            else "Not enough information"
        )
        consistency_expl = (
            "No salary slip, bank statement, or Form 16/ITR income is available to compare against the application."
        )
        consistency_impact = "Missing supporting income proof flagged the application for staff review."
    elif income_conflicts:
        consistency_status = "Does not match another source"
        consistency_tone = "critical"
        decl_val = declared_income_items[0]["field_value"].replace("/mo", "/month")
        doc_parts = [
            f"{d['source_name']}: {d['field_value'].replace('/mo', '/month')}"
            for d in supporting_income_items
        ]
        observed_consistency = f"Application: {decl_val} vs. " + "; ".join(doc_parts)
        consistency_expl = (
            f"Income differs beyond the example ±{tol_pct}% tolerance. Check the income shown on the application against the salary slip and bank statement."
        )
        consistency_impact = (
            "Income mismatch prevented automated approval and flagged the case for staff review."
            if recommendation != "REJECT"
            else "Income mismatch was recorded, though failed threshold rules caused Reject."
        )
    else:
        consistency_status = "Matches"
        consistency_tone = "positive"
        observed_consistency = (
            f"All {len(income_sources)} sources match within ±{tol_pct}%"
        )
        consistency_expl = (
            f"Application income matches the supporting document(s) within ±{tol_pct}%."
        )
        consistency_impact = "Income figures matched across the application and supporting documents."

    consistency_dimension = AssessmentDimension(
        key="income_consistency",
        title="Income match",
        status=consistency_status,
        tone=consistency_tone,
        observed_value=observed_consistency,
        sources=income_sources,
        comparison=f"Example rule: difference between application and documents <= ±{tol_pct}%",
        explanation=consistency_expl,
        impact_summary=consistency_impact,
        metrics=income_metrics,
        technical_rule_ids=["NO_UNRESOLVED_CONFLICTS", "REQ_INFO_PRESENT"],
    )

    # 3. Credit information
    credit_score = application.get("credit_score")
    credit_check = check_map.get("MIN_CREDIT_SCORE")
    credit_items = [
        e
        for e in evidence_items
        if e["category"] == "CREDIT" and e["verification_status"] != "MISSING"
    ]
    credit_sources = _unique_preserve_order(
        [
            f"{e['source_name']} ({_source_status_label(e['source_type'], e['verification_status'])})"
            for e in credit_items
        ]
    ) or ["Not provided"]
    checked_bureau = any(
        e["source_type"] == "CREDIT_BUREAU" and e["verification_status"] == "VERIFIED"
        for e in credit_items
    )

    if credit_score is None:
        credit_status = "Not provided"
        credit_tone = "warning"
        observed_credit = "Not provided"
        credit_expl = (
            "No synthetic credit score was provided. One score alone does not determine a lending decision."
        )
        credit_impact = "Missing credit score flagged the application for staff review."
    elif credit_check and credit_check.status == "FAIL":
        credit_status = "Does not meet requirement"
        credit_tone = "critical"
        observed_credit = (
            f"{credit_score} ({'Document checked' if checked_bureau else 'Applicant entered — not checked'})"
        )
        credit_expl = (
            f"Synthetic credit score: {credit_score}. Example rule requires at least {policy.min_credit_score}, so this check does not pass. One score alone does not determine creditworthiness."
        )
        credit_impact = "Score fell below the example rule-set minimum, leading to Reject."
    elif not checked_bureau:
        credit_status = "Not checked"
        credit_tone = "warning"
        observed_credit = f"{credit_score} (Applicant entered — not checked)"
        credit_expl = (
            f"Applicant entered synthetic score {credit_score} (above {policy.min_credit_score}), but no checked fictional credit report is attached."
        )
        credit_impact = "Unchecked credit score flagged the application for staff review."
    else:
        credit_status = "Document checked"
        credit_tone = "positive"
        observed_credit = f"{credit_score} (Document checked)"
        credit_expl = (
            f"Synthetic credit score {credit_score} meets the example minimum of {policy.min_credit_score}. No live bureau API is connected, and one score alone does not determine a lending decision."
        )
        credit_impact = "Passed the example minimum credit score check with a checked fictional report."

    credit_metrics = [
        AssessmentMetricItem(
            label="Synthetic credit score",
            value=str(credit_score) if credit_score is not None else "Not provided",
        ),
        AssessmentMetricItem(
            label="Example rule-set minimum",
            value=f"At least {policy.min_credit_score}",
        ),
        AssessmentMetricItem(
            label="Source status",
            value=(
                "Document checked (fictional bureau report)"
                if checked_bureau
                else ("Applicant entered (not checked)" if credit_score is not None else "Not provided")
            ),
        ),
    ]

    credit_dimension = AssessmentDimension(
        key="credit_information",
        title="Credit information",
        status=credit_status,
        tone=credit_tone,
        observed_value=observed_credit,
        sources=credit_sources,
        comparison=f"Example rule: credit score >= {policy.min_credit_score} with checked report",
        explanation=credit_expl,
        impact_summary=credit_impact,
        metrics=credit_metrics,
        technical_rule_ids=["MIN_CREDIT_SCORE", "REQ_INFO_PRESENT"],
    )

    # 4. Information quality
    suff_check = check_map.get("EVIDENCE_SUFFICIENCY")
    req_check = check_map.get("REQ_INFO_PRESENT")

    missing_count = sum(1 for e in evidence_items if e["verification_status"] == "MISSING")
    unverified_docs_count = sum(
        1
        for e in evidence_items
        if e["verification_status"] == "UNVERIFIED" and e["source_type"] != "APPLICANT_DECLARATION"
    )
    unverified_any_count = sum(
        1 for e in evidence_items if e["verification_status"] == "UNVERIFIED"
    )
    outdated_count = sum(
        1
        for e in evidence_items
        if e["verification_status"] != "MISSING"
        and e["source_type"] != "APPLICANT_DECLARATION"
        and int(e["document_age_days"]) > policy.max_document_age_days
    )
    conflict_count = len(conflicts)

    issue_notes: List[str] = []
    if missing_count:
        issue_notes.append(f"{missing_count} missing document/item")
    if unverified_docs_count:
        issue_notes.append(f"{unverified_docs_count} unchecked document(s)")
    elif unverified_any_count and missing_count == 0 and conflict_count == 0:
        issue_notes.append(f"{unverified_any_count} applicant-entered item(s)")
    if outdated_count:
        issue_notes.append(f"{outdated_count} document(s) older than {policy.max_document_age_days} days")
    if conflict_count:
        issue_notes.append(f"{conflict_count} mismatched item(s)")

    min_suff_pct = int(round(policy.min_evidence_sufficiency * 100))
    if (suff_check and suff_check.status == "FAIL") or (
        req_check and req_check.status == "MISSING"
    ) or conflict_count > 0 or outdated_count > 0:
        ev_status = "Needs staff review"
        ev_tone = "warning" if conflict_count == 0 else "critical"
    else:
        ev_status = "Meets requirement"
        ev_tone = "positive"

    ev_sources = _unique_preserve_order(
        [e["source_name"] for e in evidence_items if e["verification_status"] != "MISSING"]
    ) or ["No supporting records"]

    issue_sentence = (
        "Needs attention: " + ", ".join(issue_notes) + "."
        if issue_notes
        else "All required sample records are present, recent, and consistent."
    )

    ev_impact = (
        f"Information quality ({sufficiency.score_pct}%) is below {min_suff_pct}% or missing documents, so staff review is needed."
        if (suff_check and suff_check.status == "FAIL") or (req_check and req_check.status == "MISSING")
        else (
            f"Information quality scored {sufficiency.score_pct}% (meets {min_suff_pct}%), but mismatched items still require staff review."
            if conflict_count > 0
            else f"Information quality ({sufficiency.score_pct}%) met the {min_suff_pct}% requirement."
        )
    )

    ev_metrics = [
        AssessmentMetricItem(
            label="How complete and well-supported the information is",
            secondary_label="Evidence strength",
            value=f"{sufficiency.score_pct}%",
        ),
        AssessmentMetricItem(
            label="Missing documents / items",
            value=str(missing_count),
        ),
        AssessmentMetricItem(
            label="Unchecked / applicant-entered items",
            value=str(unverified_any_count),
        ),
        AssessmentMetricItem(
            label=f"Old documents (>{policy.max_document_age_days} days)",
            value=str(outdated_count),
        ),
        AssessmentMetricItem(
            label="Mismatched items",
            value=str(conflict_count),
        ),
    ]

    ev_dimension = AssessmentDimension(
        key="evidence_quality",
        title="Information quality",
        status=ev_status,
        tone=ev_tone,
        observed_value=f"{sufficiency.score_pct}% complete & supported",
        sources=ev_sources,
        comparison=f"Example rule: at least {min_suff_pct}% with complete, recent, matching records",
        explanation=(
            f"{issue_sentence} Measures completeness and support for the available information only—not repayment likelihood."
        ),
        impact_summary=ev_impact,
        metrics=ev_metrics,
        technical_rule_ids=["EVIDENCE_SUFFICIENCY", "REQ_INFO_PRESENT"],
    )

    return ApplicantAssessment(
        policy_version=policy.version,
        disclaimer=ASSESSMENT_DISCLAIMER,
        dimensions=[
            afford_dimension,
            consistency_dimension,
            credit_dimension,
            ev_dimension,
        ],
    )
