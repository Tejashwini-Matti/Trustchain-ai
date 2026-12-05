"""Deterministic decision synthesis, evidence graph construction, and replay service."""

import json
import sqlite3
from typing import Any, Dict, List, Optional, Tuple
import uuid

from app.policy_config import PolicyConfig, get_policy
from app.schemas import (
    ApplicationCreateRequest,
    ApplicationDetailResponse,
    ApplicationSummary,
    ConflictItem,
    DecisionResponse,
    DisbursementMarkRequest,
    EvidenceGraphPayload,
    EvidenceItemResponse,
    GraphEdge,
    GraphNode,
    OutcomeAnalysis,
    OutcomeRecordCreateRequest,
    OutcomeRecordResponse,
    PolicyCheckResult,
    PossibleContributor,
    Recommendation,
    ReplayResponse,
    RuleDiffItem,
    SufficiencyBreakdown,
)
from app.services.assessment_service import build_applicant_assessment
from app.services.audit_service import append_audit_event, list_audit_events, utc_now_iso
from app.services.conflict_service import detect_conflicts
from app.services.policy_service import evaluate_policy_rules
from app.services.sufficiency_service import compute_evidence_sufficiency
from app.utils.inr import format_inr

CRITICAL_CREDIT_RULES = {"MIN_MONTHLY_INCOME", "MIN_CREDIT_SCORE", "MAX_EMI_TO_INCOME"}


def synthesize_recommendation(
    policy_checks: List[PolicyCheckResult],
    conflicts: List[ConflictItem],
    sufficiency: SufficiencyBreakdown,
    policy: PolicyConfig,
) -> Tuple[Recommendation, str, str]:
    """Deterministically map rule outcomes and conflicts to APPROVE / REJECT / HUMAN REVIEW."""
    critical_failures = [
        c for c in policy_checks if c.rule_id in CRITICAL_CREDIT_RULES and c.status == "FAIL"
    ]
    missing_checks = [c for c in policy_checks if c.status == "MISSING"]
    unresolved_conflicts = [c for c in conflicts if c.status == "UNRESOLVED"]
    sufficiency_check = next(
        (c for c in policy_checks if c.rule_id == "EVIDENCE_SUFFICIENCY"), None
    )

    if critical_failures:
        failed_names = ", ".join(c.rule_name for c in critical_failures)
        reasons = " ".join(c.explanation for c in critical_failures)
        review_flag = f"Policy breach: {failed_names}"
        explanation = (
            f"Recommended REJECT under policy {policy.version} because critical credit "
            f"threshold(s) failed ({failed_names}). {reasons}"
        )
        return "REJECT", explanation, review_flag

    review_reasons: List[str] = []
    if unresolved_conflicts:
        review_reasons.append(
            f"{len(unresolved_conflicts)} unresolved conflict(s): "
            + " ".join(c.summary for c in unresolved_conflicts)
        )
    if missing_checks:
        review_reasons.append(
            "Missing or unverified required data: "
            + ", ".join(c.observed_display for c in missing_checks)
            + "."
        )
    if sufficiency_check and sufficiency_check.status == "FAIL":
        review_reasons.append(sufficiency_check.explanation)

    if review_reasons:
        if unresolved_conflicts:
            review_flag = "Income or payment information does not match"
        elif missing_checks:
            review_flag = "Missing or unchecked supporting documents"
        else:
            review_flag = f"Limited supporting information ({sufficiency.score_pct}%)"

        explanation = (
            f"Recommended HUMAN REVIEW under rule set {policy.version}. "
            + " ".join(review_reasons)
        )
        return "HUMAN REVIEW", explanation, review_flag

    review_flag = "All example checks met"
    explanation = (
        f"Recommended APPROVE under rule set {policy.version}. All example thresholds passed "
        f"with {sufficiency.score_pct}% information quality and zero unresolved mismatches."
    )
    return "APPROVE", explanation, review_flag


def build_evidence_graph(
    application: Dict[str, Any],
    evidence_items: List[Dict[str, Any]],
    conflicts: List[ConflictItem],
    policy_checks: List[PolicyCheckResult],
    decision: DecisionResponse,
) -> EvidenceGraphPayload:
    """Build a structured node-and-edge graph for interactive visual inspection."""
    nodes: List[GraphNode] = []
    edges: List[GraphEdge] = []

    app_id = application["id"]
    # Column 1: Sources (unique by source_id)
    sources_seen: Dict[str, Dict[str, Any]] = {}
    for ev in evidence_items:
        sid = ev["source_id"]
        if sid not in sources_seen:
            sources_seen[sid] = {
                "id": sid,
                "name": ev["source_name"],
                "type": ev["source_type"],
                "verification_status": ev["verification_status"],
                "document_age_days": ev["document_age_days"],
            }

    # Applicant Node
    nodes.append(
        GraphNode(
            id=f"APP::{app_id}",
            type="applicant",
            label=application["applicant_name"],
            subtitle=f"{app_id} · Req {format_inr(float(application['requested_amount']))}",
            status=decision.recommendation,
            details={
                "Applicant Reference ID": app_id,
                "Synthetic Name": application["applicant_name"],
                "Loan Amount Requested": format_inr(float(application["requested_amount"])),
                "Occupation": application["employment_status"],
                "Monthly Income (Entered)": (
                    f"{format_inr(float(application['monthly_income']))}/month"
                    if application.get("monthly_income") is not None
                    else "Not provided"
                ),
                "Synthetic Credit Score": (
                    str(application["credit_score"])
                    if application.get("credit_score") is not None
                    else "Not provided"
                ),
            },
        )
    )

    # Source Nodes
    for sid, src in sources_seen.items():
        nodes.append(
            GraphNode(
                id=f"SRC::{sid}",
                type="source",
                label=src["name"],
                subtitle=src["type"].replace("_", " ").title(),
                status=src["verification_status"],
                details={
                    "Source ID": sid,
                    "Source Type": src["type"],
                    "Verification": src["verification_status"],
                    "Document Age": f"{src['document_age_days']} days",
                },
            )
        )
        edges.append(
            GraphEdge(
                id=f"edge-app-src-{sid}",
                source=f"APP::{app_id}",
                target=f"SRC::{sid}",
                label="INFLUENCES",
                severity="normal",
            )
        )

    # Evidence Nodes
    conflicted_evidence_ids = {eid for c in conflicts for eid in c.evidence_ids}
    for ev in evidence_items:
        ev_node_id = f"EVID::{ev['id']}"
        nodes.append(
            GraphNode(
                id=ev_node_id,
                type="evidence",
                label=f"{ev['field_name'].replace('_', ' ').title()}: {ev['field_value']}",
                subtitle=f"{ev['category']} · {ev['verification_status']}",
                status=ev["verification_status"],
                details={
                    "Evidence ID": ev["id"],
                    "Category": ev["category"],
                    "Field": ev["field_name"],
                    "Value": ev["field_value"],
                    "Verification": ev["verification_status"],
                    "Source": ev["source_name"],
                    "Age": f"{ev['document_age_days']} days",
                    "Summary": ev["extracted_summary"],
                },
            )
        )
        edges.append(
            GraphEdge(
                id=f"edge-ev-src-{ev['id']}",
                source=ev_node_id,
                target=f"SRC::{ev['source_id']}",
                label="DERIVED_FROM",
                severity="warning" if ev["verification_status"] in {"UNVERIFIED", "MISSING"} else "normal",
            )
        )

    # Conflict Nodes
    for conf in conflicts:
        conf_node_id = f"CONF::{conf.id}"
        nodes.append(
            GraphNode(
                id=conf_node_id,
                type="conflict",
                label=f"Conflict: {conf.field_name.replace('_', ' ').title()}",
                subtitle=(
                    f"{conf.severity} · {conf.variance_pct:.1f}% variance"
                    if conf.variance_pct is not None
                    else conf.severity
                ),
                status=conf.severity,
                details={
                    "Conflict ID": conf.id,
                    "Severity": conf.severity,
                    "Status": conf.status,
                    conf.source_a_label: conf.source_a_value,
                    conf.source_b_label: conf.source_b_value,
                    "Summary": conf.summary,
                },
            )
        )
        for eid in conf.evidence_ids:
            edges.append(
                GraphEdge(
                    id=f"edge-ev-conf-{eid}-{conf.id}",
                    source=f"EVID::{eid}",
                    target=conf_node_id,
                    label="CONTRADICTS",
                    severity="critical" if conf.severity == "CRITICAL" else "warning",
                )
            )
        edges.append(
            GraphEdge(
                id=f"edge-conf-rule-{conf.id}",
                source=conf_node_id,
                target="RULE::NO_UNRESOLVED_CONFLICTS",
                label="INFLUENCES",
                severity="critical" if conf.severity == "CRITICAL" else "warning",
            )
        )

    # Policy Rule Nodes & Evidence->Rule SUPPORTS links
    rule_category_map = {
        "MIN_MONTHLY_INCOME": {"INCOME"},
        "MIN_CREDIT_SCORE": {"CREDIT"},
        "MAX_EMI_TO_INCOME": {"INCOME", "OBLIGATION"},
        "REQ_INFO_PRESENT": {"INCOME", "OBLIGATION", "CREDIT", "EMPLOYMENT"},
        "EVIDENCE_SUFFICIENCY": {"INCOME", "CREDIT"},
    }
    for check in policy_checks:
        rule_node_id = f"RULE::{check.rule_id}"
        nodes.append(
            GraphNode(
                id=rule_node_id,
                type="policy_rule",
                label=check.rule_name,
                subtitle=f"{check.status} · {check.observed_display}",
                status=check.status,
                details={
                    "Rule ID": check.rule_id,
                    "Status": check.status,
                    "Threshold": check.threshold_display,
                    "Observed": check.observed_display,
                    "Critical Rule": "Yes" if check.critical else "Review Gate",
                    "Explanation": check.explanation,
                },
            )
        )
        edges.append(
            GraphEdge(
                id=f"edge-rule-dec-{check.rule_id}",
                source=rule_node_id,
                target=f"DEC::{decision.id}",
                label="INFLUENCES",
                severity=(
                    "critical"
                    if check.status == "FAIL" and check.critical
                    else "warning"
                    if check.status in {"FAIL", "MISSING"}
                    else "positive"
                ),
            )
        )

    for ev in evidence_items:
        ev_node_id = f"EVID::{ev['id']}"
        is_conflicted = ev["id"] in conflicted_evidence_ids
        if is_conflicted:
            continue
        if ev["verification_status"] == "MISSING":
            edges.append(
                GraphEdge(
                    id=f"edge-ev-missing-{ev['id']}",
                    source=ev_node_id,
                    target="RULE::REQ_INFO_PRESENT",
                    label="INFLUENCES",
                    severity="warning",
                )
            )
            continue
        for rule_id, cats in rule_category_map.items():
            if ev["category"] in cats and rule_id in {"MIN_MONTHLY_INCOME", "MIN_CREDIT_SCORE", "MAX_EMI_TO_INCOME"}:
                edges.append(
                    GraphEdge(
                        id=f"edge-ev-rule-{ev['id']}-{rule_id}",
                        source=ev_node_id,
                        target=f"RULE::{rule_id}",
                        label="SUPPORTS",
                        severity="positive" if ev["verification_status"] == "VERIFIED" else "warning",
                    )
                )

    # Decision Node
    nodes.append(
        GraphNode(
            id=f"DEC::{decision.id}",
            type="decision",
            label=decision.recommendation,
            subtitle=f"{decision.policy_version} · Sufficiency {decision.sufficiency.score_pct}%",
            status=decision.recommendation,
            details={
                "Decision ID": decision.id,
                "Recommendation": decision.recommendation,
                "Policy Version": decision.policy_version,
                "Evidence Sufficiency": f"{decision.sufficiency.score_pct}% ({decision.sufficiency.label})",
                "Review Flag": decision.review_flag,
                "Explanation": decision.explanation,
                "Timestamp": decision.created_at,
            },
        )
    )

    return EvidenceGraphPayload(nodes=nodes, edges=edges)


def evaluate_application_snapshot(
    application: Dict[str, Any],
    evidence_items: List[Dict[str, Any]],
    policy_version: str,
) -> Tuple[SufficiencyBreakdown, List[PolicyCheckResult], List[ConflictItem], Recommendation, str, str]:
    """Run all deterministic services cleanly for an application and policy version."""
    policy = get_policy(policy_version)
    conflicts = detect_conflicts(application, evidence_items, policy)
    sufficiency = compute_evidence_sufficiency(application, evidence_items, conflicts, policy)
    policy_checks = evaluate_policy_rules(application, evidence_items, conflicts, sufficiency, policy)
    recommendation, explanation, review_flag = synthesize_recommendation(
        policy_checks, conflicts, sufficiency, policy
    )
    return sufficiency, policy_checks, conflicts, recommendation, explanation, review_flag


def create_application_and_evaluate(
    conn: sqlite3.Connection,
    req: ApplicationCreateRequest,
    custom_evidence: Optional[List[Dict[str, Any]]] = None,
    created_at: Optional[str] = None,
) -> ApplicationDetailResponse:
    """Persist a new application, record evidence, run evaluation, and log audit events."""
    ts = created_at or utc_now_iso()
    app_id = req.id or f"APP-2026-{uuid.uuid4().hex[:4].upper()}"
    policy = get_policy(req.policy_version)

    conn.execute(
        """
        INSERT INTO applications (
            id, applicant_name, monthly_income, existing_monthly_emi, credit_score,
            requested_amount, interest_rate_annual, loan_term_months,
            employment_status, income_source_note, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            app_id,
            req.applicant_name.strip(),
            req.monthly_income,
            req.existing_monthly_emi,
            req.credit_score,
            req.requested_amount,
            req.interest_rate_annual,
            req.loan_term_months,
            req.employment_status.strip(),
            (req.income_source_note or "").strip(),
            ts,
        ),
    )

    append_audit_event(
        conn,
        application_id=app_id,
        event_type="APPLICATION_RECEIVED",
        actor="intake-gateway",
        summary=f"Received synthetic loan application {app_id} for {req.applicant_name} ({format_inr(req.requested_amount)}).",
        payload={
            "applicant_name": req.applicant_name,
            "requested_amount": req.requested_amount,
            "interest_rate_annual": req.interest_rate_annual,
            "loan_term_months": req.loan_term_months,
            "employment_status": req.employment_status,
            "policy_version": policy.version,
        },
        timestamp=ts,
    )

    # Build evidence items either from explicit seed specification or from form input
    evidence_records: List[Dict[str, Any]] = []
    if custom_evidence is not None:
        evidence_records = custom_evidence
    else:
        decl_src_id = f"SRC-DECL-{app_id}"
        if req.monthly_income is not None:
            evidence_records.append(
                {
                    "id": f"EV-{uuid.uuid4().hex[:8].upper()}",
                    "application_id": app_id,
                    "source_id": decl_src_id,
                    "source_name": "Loan Application (Self-Declared)",
                    "source_type": "APPLICANT_DECLARATION",
                    "category": "INCOME",
                    "field_name": "monthly_income",
                    "field_value": f"{format_inr(req.monthly_income)}/month",
                    "numeric_value": float(req.monthly_income),
                    "verification_status": "UNVERIFIED",
                    "document_age_days": 0,
                    "extracted_summary": req.income_source_note or "Monthly income entered by applicant on loan form.",
                    "recorded_at": ts,
                }
            )
        if req.existing_monthly_emi is not None:
            evidence_records.append(
                {
                    "id": f"EV-{uuid.uuid4().hex[:8].upper()}",
                    "application_id": app_id,
                    "source_id": decl_src_id,
                    "source_name": "Loan Application (Self-Declared)",
                    "source_type": "APPLICANT_DECLARATION",
                    "category": "OBLIGATION",
                    "field_name": "existing_monthly_emi",
                    "field_value": f"{format_inr(req.existing_monthly_emi)}/month",
                    "numeric_value": float(req.existing_monthly_emi),
                    "verification_status": "UNVERIFIED",
                    "document_age_days": 0,
                    "extracted_summary": "Existing monthly loan payments (EMIs) entered by applicant.",
                    "recorded_at": ts,
                }
            )
        if req.salary_slip_income is not None:
            evidence_records.append(
                {
                    "id": f"EV-{uuid.uuid4().hex[:8].upper()}",
                    "application_id": app_id,
                    "source_id": f"SRC-SLIP-{app_id}",
                    "source_name": req.pdf_filename or "Salary Slip (Sample Document)",
                    "source_type": "PDF_UPLOAD" if req.pdf_filename else "SALARY_SLIP",
                    "category": "INCOME",
                    "field_name": "monthly_income",
                    "field_value": f"{format_inr(req.salary_slip_income)}/month",
                    "numeric_value": float(req.salary_slip_income),
                    "verification_status": "VERIFIED" if req.salary_slip_verified else "UNVERIFIED",
                    "document_age_days": 14,
                    "extracted_summary": (
                        req.pdf_extracted_text_preview
                        or f"Read net monthly salary of {format_inr(req.salary_slip_income)}/month from salary slip."
                    ),
                    "recorded_at": ts,
                }
            )
        if req.bank_statement_income is not None:
            evidence_records.append(
                {
                    "id": f"EV-{uuid.uuid4().hex[:8].upper()}",
                    "application_id": app_id,
                    "source_id": f"SRC-BANK-{app_id}",
                    "source_name": "Bank Statement (90 days, Synthetic)",
                    "source_type": "BANK_STATEMENT",
                    "category": "INCOME",
                    "field_name": "monthly_income",
                    "field_value": f"{format_inr(req.bank_statement_income)}/month",
                    "numeric_value": float(req.bank_statement_income),
                    "verification_status": "VERIFIED",
                    "document_age_days": 7,
                    "extracted_summary": f"90-day bank credits average {format_inr(req.bank_statement_income)}/month.",
                    "recorded_at": ts,
                }
            )
        if req.itr_income is not None:
            evidence_records.append(
                {
                    "id": f"EV-{uuid.uuid4().hex[:8].upper()}",
                    "application_id": app_id,
                    "source_id": f"SRC-ITR-{app_id}",
                    "source_name": "Form 16 / Income-Tax Return (Synthetic)",
                    "source_type": "FORM_16_ITR",
                    "category": "INCOME",
                    "field_name": "monthly_income",
                    "field_value": f"{format_inr(req.itr_income)}/month",
                    "numeric_value": float(req.itr_income),
                    "verification_status": "VERIFIED",
                    "document_age_days": 30,
                    "extracted_summary": f"Average monthly income from synthetic Form 16 / ITR: {format_inr(req.itr_income)}/month.",
                    "recorded_at": ts,
                }
            )
        if req.credit_score is not None:
            evidence_records.append(
                {
                    "id": f"EV-{uuid.uuid4().hex[:8].upper()}",
                    "application_id": app_id,
                    "source_id": f"SRC-BUREAU-{app_id}" if req.bureau_credit_verified else decl_src_id,
                    "source_name": "Fictional Credit Bureau Report" if req.bureau_credit_verified else "Loan Application (Self-Declared)",
                    "source_type": "CREDIT_BUREAU" if req.bureau_credit_verified else "APPLICANT_DECLARATION",
                    "category": "CREDIT",
                    "field_name": "credit_score",
                    "field_value": str(req.credit_score),
                    "numeric_value": float(req.credit_score),
                    "verification_status": "VERIFIED" if req.bureau_credit_verified else "UNVERIFIED",
                    "document_age_days": 3 if req.bureau_credit_verified else 0,
                    "extracted_summary": (
                        f"Fictional credit report marked checked with score {req.credit_score}."
                        if req.bureau_credit_verified
                        else f"Applicant entered score {req.credit_score}; no credit report attached."
                    ),
                    "recorded_at": ts,
                }
            )

    for ev in evidence_records:
        conn.execute(
            """
            INSERT INTO evidence_items (
                id, application_id, source_id, source_name, source_type, category,
                field_name, field_value, numeric_value, verification_status,
                document_age_days, extracted_summary, recorded_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                ev["id"],
                app_id,
                ev["source_id"],
                ev["source_name"],
                ev["source_type"],
                ev["category"],
                ev["field_name"],
                ev["field_value"],
                ev["numeric_value"],
                ev["verification_status"],
                ev["document_age_days"],
                ev["extracted_summary"],
                ev["recorded_at"],
            ),
        )

    append_audit_event(
        conn,
        application_id=app_id,
        event_type="EVIDENCE_RECORDED",
        actor="evidence-collector",
        summary=f"Recorded {len(evidence_records)} evidence item(s) across provenance sources.",
        payload={
            "evidence_count": len(evidence_records),
            "evidence_ids": [e["id"] for e in evidence_records],
        },
        timestamp=ts,
    )

    app_row = dict(conn.execute("SELECT * FROM applications WHERE id = ?", (app_id,)).fetchone())
    sufficiency, policy_checks, conflicts, recommendation, explanation, review_flag = (
        evaluate_application_snapshot(app_row, evidence_records, policy.version)
    )

    append_audit_event(
        conn,
        application_id=app_id,
        event_type="CONFLICTS_CHECKED",
        actor="conflict-detector",
        summary=(
            f"Detected {len(conflicts)} conflict(s) under {policy.version}."
            if conflicts
            else f"Zero conflicts detected under {policy.version}."
        ),
        payload={
            "conflict_count": len(conflicts),
            "conflict_ids": [c.id for c in conflicts],
        },
        timestamp=ts,
    )

    append_audit_event(
        conn,
        application_id=app_id,
        event_type="POLICIES_EVALUATED",
        actor="policy-engine",
        summary=(
            f"Evaluated {len(policy_checks)} deterministic rules ({policy.version}); "
            f"evidence sufficiency {sufficiency.score_pct}%."
        ),
        payload={
            "policy_version": policy.version,
            "sufficiency_score_pct": sufficiency.score_pct,
            "rule_statuses": {c.rule_id: c.status for c in policy_checks},
        },
        timestamp=ts,
    )

    decision_id = f"DEC-{uuid.uuid4().hex[:8].upper()}"
    conn.execute(
        """
        INSERT INTO decisions (
            id, application_id, policy_version, recommendation, explanation,
            review_flag, sufficiency_score, sufficiency_breakdown_json,
            policy_checks_json, conflicts_json, is_original, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
        """,
        (
            decision_id,
            app_id,
            policy.version,
            recommendation,
            explanation,
            review_flag,
            sufficiency.score,
            sufficiency.model_dump_json(),
            json.dumps([c.model_dump() for c in policy_checks]),
            json.dumps([c.model_dump() for c in conflicts]),
            ts,
        ),
    )

    append_audit_event(
        conn,
        application_id=app_id,
        event_type="DECISION_GENERATED",
        actor="decision-synthesizer",
        summary=f"Generated original recommendation: {recommendation} ({review_flag}).",
        payload={
            "decision_id": decision_id,
            "recommendation": recommendation,
            "policy_version": policy.version,
            "sufficiency_score_pct": sufficiency.score_pct,
        },
        timestamp=ts,
    )

    return get_application_detail(conn, app_id)


def _row_to_decision(
    row: sqlite3.Row,
    application: Dict[str, Any],
    evidence_items: List[Dict[str, Any]],
) -> DecisionResponse:
    sufficiency = SufficiencyBreakdown.model_validate_json(row["sufficiency_breakdown_json"])
    policy_checks = [PolicyCheckResult(**item) for item in json.loads(row["policy_checks_json"])]
    conflicts = [ConflictItem(**item) for item in json.loads(row["conflicts_json"])]
    policy = get_policy(row["policy_version"])
    assessment = build_applicant_assessment(
        application=application,
        evidence_items=evidence_items,
        conflicts=conflicts,
        sufficiency=sufficiency,
        policy_checks=policy_checks,
        policy=policy,
        recommendation=row["recommendation"],
    )
    return DecisionResponse(
        id=row["id"],
        application_id=row["application_id"],
        policy_version=row["policy_version"],
        recommendation=row["recommendation"],
        explanation=row["explanation"],
        review_flag=row["review_flag"],
        sufficiency=sufficiency,
        policy_checks=policy_checks,
        conflicts=conflicts,
        assessment=assessment,
        created_at=row["created_at"],
    )


def _row_to_replay(
    row: sqlite3.Row,
    application: Dict[str, Any],
    evidence_items: List[Dict[str, Any]],
) -> ReplayResponse:
    replay_suff = SufficiencyBreakdown.model_validate_json(row["replay_sufficiency_breakdown_json"])
    replay_checks = [PolicyCheckResult(**item) for item in json.loads(row["replay_policy_checks_json"])]
    replay_conflicts = [ConflictItem(**item) for item in json.loads(row["replay_conflicts_json"])]
    replay_policy = get_policy(row["replay_policy_version"])
    replay_assessment = build_applicant_assessment(
        application=application,
        evidence_items=evidence_items,
        conflicts=replay_conflicts,
        sufficiency=replay_suff,
        policy_checks=replay_checks,
        policy=replay_policy,
        recommendation=row["replay_recommendation"],
    )
    return ReplayResponse(
        id=row["id"],
        application_id=row["application_id"],
        original_decision_id=row["original_decision_id"],
        original_policy_version=row["original_policy_version"],
        replay_policy_version=row["replay_policy_version"],
        original_recommendation=row["original_recommendation"],
        replay_recommendation=row["replay_recommendation"],
        outcome_changed=bool(row["outcome_changed"]),
        change_summary=row["change_summary"],
        rule_diffs=[RuleDiffItem(**item) for item in json.loads(row["rule_diffs_json"])],
        replay_sufficiency=replay_suff,
        replay_policy_checks=replay_checks,
        replay_conflicts=replay_conflicts,
        replay_assessment=replay_assessment,
        created_at=row["created_at"],
    )


def list_applications(conn: sqlite3.Connection) -> List[ApplicationSummary]:
    rows = conn.execute(
        """
        SELECT a.*, d.recommendation, d.review_flag, d.sufficiency_score,
               d.conflicts_json, d.policy_version
        FROM applications a
        JOIN decisions d ON d.application_id = a.id AND d.is_original = 1
        ORDER BY a.created_at DESC, a.id ASC
        """
    ).fetchall()

    summaries: List[ApplicationSummary] = []
    for r in rows:
        latest_replay = conn.execute(
            """
            SELECT *
            FROM decision_replays
            WHERE application_id = ?
            ORDER BY created_at DESC, rowid DESC
            LIMIT 1
            """,
            (r["id"],),
        ).fetchone()

        if latest_replay is not None:
            replay_suff = SufficiencyBreakdown.model_validate_json(
                latest_replay["replay_sufficiency_breakdown_json"]
            )
            replay_checks = [
                PolicyCheckResult(**item)
                for item in json.loads(latest_replay["replay_policy_checks_json"])
            ]
            replay_conflicts = [
                ConflictItem(**item)
                for item in json.loads(latest_replay["replay_conflicts_json"])
            ]
            replay_policy = get_policy(latest_replay["replay_policy_version"])
            _, _, current_flag = synthesize_recommendation(
                replay_checks, replay_conflicts, replay_suff, replay_policy
            )
            current_rec = latest_replay["replay_recommendation"]
            current_policy = latest_replay["replay_policy_version"]
            current_suff_pct = replay_suff.score_pct
            open_conflicts = sum(1 for c in replay_conflicts if c.status == "UNRESOLVED")
            has_replay = True
            orig_rec = r["recommendation"]
            orig_policy = r["policy_version"]
        else:
            conflicts = json.loads(r["conflicts_json"])
            open_conflicts = sum(1 for c in conflicts if c.get("status") == "UNRESOLVED")
            current_rec = r["recommendation"]
            current_flag = r["review_flag"]
            current_policy = r["policy_version"]
            current_suff_pct = int(round(float(r["sufficiency_score"]) * 100))
            has_replay = False
            orig_rec = r["recommendation"]
            orig_policy = r["policy_version"]

        summaries.append(
            ApplicationSummary(
                id=r["id"],
                applicant_name=r["applicant_name"],
                requested_amount=float(r["requested_amount"]),
                monthly_income=float(r["monthly_income"]) if r["monthly_income"] is not None else None,
                credit_score=int(r["credit_score"]) if r["credit_score"] is not None else None,
                employment_status=r["employment_status"],
                recommendation=current_rec,
                review_flag=current_flag,
                sufficiency_score_pct=current_suff_pct,
                open_conflicts_count=open_conflicts,
                policy_version=current_policy,
                has_replay=has_replay,
                original_recommendation=orig_rec,
                original_policy_version=orig_policy,
                disbursement_status=r["disbursement_status"] or "NOT_DISBURSED",
                disbursed_at=r["disbursed_at"],
                created_at=r["created_at"],
            )
        )
    return summaries


def get_application_detail(conn: sqlite3.Connection, application_id: str) -> ApplicationDetailResponse:
    app_row = conn.execute("SELECT * FROM applications WHERE id = ?", (application_id,)).fetchone()
    if not app_row:
        raise KeyError(f"Application '{application_id}' not found.")

    dec_row = conn.execute(
        "SELECT * FROM decisions WHERE application_id = ? AND is_original = 1",
        (application_id,),
    ).fetchone()
    if not dec_row:
        raise KeyError(f"Original decision for '{application_id}' not found.")

    ev_rows = conn.execute(
        "SELECT * FROM evidence_items WHERE application_id = ? ORDER BY recorded_at ASC, id ASC",
        (application_id,),
    ).fetchall()
    evidence_dicts = [dict(r) for r in ev_rows]
    evidence_models = [EvidenceItemResponse(**d) for d in evidence_dicts]

    app_dict = dict(app_row)
    decision = _row_to_decision(dec_row, app_dict, evidence_dicts)
    graph = build_evidence_graph(
        application=app_dict,
        evidence_items=evidence_dicts,
        conflicts=decision.conflicts,
        policy_checks=decision.policy_checks,
        decision=decision,
    )

    replay_rows = conn.execute(
        "SELECT * FROM decision_replays WHERE application_id = ? ORDER BY created_at DESC, rowid DESC",
        (application_id,),
    ).fetchall()
    replays = [_row_to_replay(r, app_dict, evidence_dicts) for r in replay_rows]
    outcome_rows = conn.execute(
        "SELECT * FROM outcome_records WHERE application_id = ? ORDER BY observed_date DESC, recorded_at DESC, rowid DESC",
        (application_id,),
    ).fetchall()
    outcomes = [OutcomeRecordResponse(**dict(r)) for r in outcome_rows]
    audit_events = list_audit_events(conn, application_id)
    outcome_analysis = build_outcome_analysis(
        application=app_dict,
        decision=decision,
        evidence_items=evidence_dicts,
        replays=replays,
        outcomes=outcomes,
    )

    return ApplicationDetailResponse(
        application=dict(app_row),
        decision=decision,
        evidence=evidence_models,
        graph=graph,
        replays=replays,
        audit_events=audit_events,
        outcomes=outcomes,
        outcome_analysis=outcome_analysis,
    )


def build_outcome_analysis(
    application: Dict[str, Any],
    decision: DecisionResponse,
    evidence_items: List[Dict[str, Any]],
    replays: List[ReplayResponse],
    outcomes: List[OutcomeRecordResponse],
) -> OutcomeAnalysis:
    """Build descriptive outcome context and deterministic possible contributing factors from saved records."""
    is_disbursed = application.get("disbursement_status") == "DISBURSED"
    has_outcome = len(outcomes) > 0
    latest_outcome = outcomes[0] if outcomes else None
    has_enough_history = is_disbursed and len(outcomes) >= 1

    if decision.recommendation == "REJECT":
        availability_status = "REJECTED_NOT_ISSUED"
    elif not is_disbursed:
        availability_status = "NOT_DISBURSED"
    elif not has_outcome:
        availability_status = "DISBURSED_NO_OUTCOME"
    else:
        availability_status = "AVAILABLE"

    adverse = bool(
        is_disbursed
        and latest_outcome is not None
        and latest_outcome.outcome_type in {"MISSED_PAYMENT", "DEFAULT_RECORDED"}
    )

    contributors: List[PossibleContributor] = []
    if is_disbursed and has_outcome:
        # 1. Saved missing-field or unchecked-source records from the original decision trace
        for chk in decision.policy_checks:
            if chk.status == "MISSING":
                contributors.append(
                    PossibleContributor(
                        category="evidence",
                        detail_code="MISSING_REQUIRED_FIELD",
                        related_id=chk.rule_id,
                        related_label=chk.rule_name,
                        observed_value=chk.observed_display,
                        threshold_value=chk.threshold_display,
                        explanation=(
                            f"Recorded in original review: {chk.observed_display} was missing "
                            f"for rule {chk.rule_id}."
                        ),
                    )
                )

        # 2. Unchecked supporting sources or uncorroborated declarations in original evidence
        verified_income_docs = [
            e
            for e in evidence_items
            if e["category"] == "INCOME"
            and e["source_type"] != "APPLICANT_DECLARATION"
            and e["verification_status"] == "VERIFIED"
        ]
        unchecked_income_docs = [
            e
            for e in evidence_items
            if e["category"] == "INCOME"
            and e["source_type"] != "APPLICANT_DECLARATION"
            and e["verification_status"] == "UNVERIFIED"
        ]
        if unchecked_income_docs:
            ev = unchecked_income_docs[0]
            contributors.append(
                PossibleContributor(
                    category="evidence",
                    detail_code="INCOME_DOCUMENT_UNCHECKED",
                    related_id=ev["id"],
                    related_label=ev["source_name"],
                    observed_value=ev["field_value"],
                    explanation=(
                        f"Saved source {ev['id']} ({ev['source_name']}) was marked not checked at original decision time."
                    ),
                )
            )
        elif not verified_income_docs:
            decl_inc = next(
                (e for e in evidence_items if e["field_name"] == "monthly_income"),
                None,
            )
            if decl_inc:
                contributors.append(
                    PossibleContributor(
                        category="evidence",
                        detail_code="INCOME_ONLY_SELF_DECLARED",
                        related_id=decl_inc["id"],
                        related_label=decl_inc["source_name"],
                        observed_value=decl_inc["field_value"],
                        explanation=(
                            f"Saved record {decl_inc['id']} had applicant-entered income without a checked supporting document at decision time."
                        ),
                    )
                )

        verified_obligation_docs = [
            e
            for e in evidence_items
            if e["field_name"] == "existing_monthly_emi"
            and e["source_type"] != "APPLICANT_DECLARATION"
            and e["verification_status"] == "VERIFIED"
        ]
        if not verified_obligation_docs:
            decl_emi = next(
                (e for e in evidence_items if e["field_name"] == "existing_monthly_emi"),
                None,
            )
            if decl_emi:
                contributors.append(
                    PossibleContributor(
                        category="evidence",
                        detail_code="OBLIGATION_SOURCE_NOT_CHECKED",
                        related_id=decl_emi["id"],
                        related_label=decl_emi["source_name"],
                        observed_value=decl_emi["field_value"],
                        explanation=(
                            f"Saved record {decl_emi['id']} ({decl_emi['field_value']}) was applicant-entered without a checked repayment statement at decision time."
                        ),
                    )
                )

        credit_ev = next(
            (e for e in evidence_items if e["field_name"] == "credit_score"),
            None,
        )
        if credit_ev and credit_ev["verification_status"] == "UNVERIFIED":
            contributors.append(
                PossibleContributor(
                    category="evidence",
                    detail_code="CREDIT_SOURCE_NOT_CHECKED",
                    related_id=credit_ev["id"],
                    related_label=credit_ev["source_name"],
                    observed_value=credit_ev["field_value"],
                    explanation=(
                        f"Saved record {credit_ev['id']} (score {credit_ev['field_value']}) was not checked against a credit report at decision time."
                    ),
                )
            )

        # 3. Conflicts recorded before the original decision
        for conflict in decision.conflicts:
            contributors.append(
                PossibleContributor(
                    category="conflict",
                    detail_code="PRE_DECISION_CONFLICT",
                    related_id=conflict.id,
                    related_label=conflict.field_name,
                    observed_value=f"{conflict.source_a_value} vs {conflict.source_b_value}",
                    explanation=(
                        f"Recorded conflict {conflict.id} before original decision: "
                        f"{conflict.source_a_label} ({conflict.source_a_value}) vs "
                        f"{conflict.source_b_label} ({conflict.source_b_value})."
                    ),
                )
            )

        # 4. Original policy rules that passed within a narrow margin at the original threshold
        policy = get_policy(decision.policy_version)
        monthly_income = application.get("monthly_income")
        existing_emi = application.get("existing_monthly_emi")
        credit_score = application.get("credit_score")

        for chk in decision.policy_checks:
            if chk.status != "PASS" or not chk.critical:
                continue
            near_threshold = False
            if chk.rule_id == "MAX_EMI_TO_INCOME" and monthly_income and float(monthly_income) > 0 and existing_emi is not None:
                ratio = float(existing_emi) / float(monthly_income)
                near_threshold = ratio >= (policy.max_emi_to_income_ratio - 0.05)
            elif chk.rule_id == "MIN_CREDIT_SCORE" and credit_score is not None:
                near_threshold = int(credit_score) <= (policy.min_credit_score + 40)
            elif chk.rule_id == "MIN_MONTHLY_INCOME" and monthly_income is not None:
                near_threshold = float(monthly_income) <= (policy.min_monthly_income * 1.15)

            if near_threshold:
                contributors.append(
                    PossibleContributor(
                        category="rule_set",
                        detail_code="PASSED_ORIGINAL_NEAR_LIMIT",
                        related_id=chk.rule_id,
                        related_label=chk.rule_name,
                        observed_value=chk.observed_display,
                        threshold_value=chk.threshold_display,
                        explanation=(
                            f"Original rule {chk.rule_id} passed at {chk.observed_display} against original "
                            f"threshold {chk.threshold_display} within a narrow margin."
                        ),
                    )
                )

        if not contributors:
            contributors.append(
                PossibleContributor(
                    category="insufficient",
                    detail_code="NOT_ENOUGH_TRACE_INFO",
                    related_id=decision.id,
                    related_label=decision.policy_version,
                    explanation=(
                        "No supported finding available: all recorded sources in the original review "
                        "were checked without conflicts and met original rule limits with comfortable margins."
                    ),
                )
            )

    return OutcomeAnalysis(
        has_outcome=has_outcome,
        is_disbursed=is_disbursed,
        has_enough_history=has_enough_history,
        availability_status=availability_status,
        latest_outcome=latest_outcome,
        outcome_event_count=len(outcomes),
        attribution_applicable=adverse,
        possible_contributors=contributors,
    )


def list_application_outcomes(
    conn: sqlite3.Connection,
    application_id: str,
) -> List[OutcomeRecordResponse]:
    """Return append-only synthetic post-decision outcome records for an application."""
    app_row = conn.execute("SELECT 1 FROM applications WHERE id = ?", (application_id,)).fetchone()
    if not app_row:
        raise KeyError(f"Application '{application_id}' not found.")
    rows = conn.execute(
        "SELECT * FROM outcome_records WHERE application_id = ? ORDER BY observed_date DESC, recorded_at DESC, rowid DESC",
        (application_id,),
    ).fetchall()
    return [OutcomeRecordResponse(**dict(r)) for r in rows]


def mark_application_disbursed(
    conn: sqlite3.Connection,
    application_id: str,
    payload: DisbursementMarkRequest,
    timestamp: Optional[str] = None,
) -> ApplicationDetailResponse:
    """Explicitly mark a synthetic APPROVED application as disbursed in the demo scenario."""
    app_row = conn.execute("SELECT * FROM applications WHERE id = ?", (application_id,)).fetchone()
    if not app_row:
        raise KeyError(f"Application '{application_id}' not found.")

    if app_row["disbursement_status"] == "DISBURSED":
        raise ValueError("This synthetic loan is already marked as disbursed.")

    dec_row = conn.execute(
        "SELECT recommendation, policy_version FROM decisions WHERE application_id = ? AND is_original = 1",
        (application_id,),
    ).fetchone()
    if not dec_row or dec_row["recommendation"] != "APPROVE":
        raise ValueError(
            "Only applications with an approved synthetic loan decision can be marked as disbursed."
        )

    ts = timestamp or (
        f"{payload.disbursed_date}T10:00:00Z" if payload.disbursed_date else utc_now_iso()
    )
    note = payload.note or "Synthetic loan marked disbursed for demo outcome tracking (not a live bank payout)."

    conn.execute(
        """
        UPDATE applications
        SET disbursement_status = 'DISBURSED',
            disbursed_at = ?,
            disbursement_note = ?
        WHERE id = ?
        """,
        (ts, note, application_id),
    )

    append_audit_event(
        conn,
        application_id=application_id,
        event_type="LOAN_DISBURSED",
        actor="demo-disbursement-tracker",
        summary=(
            f"Marked synthetic loan as disbursed under {dec_row['policy_version']} "
            f"(demo tracking only)."
        ),
        payload={
            "disbursement_status": "DISBURSED",
            "disbursed_at": ts,
            "policy_version": dec_row["policy_version"],
            "note": note,
        },
        timestamp=ts,
    )

    return get_application_detail(conn, application_id)


def record_application_outcome(
    conn: sqlite3.Connection,
    application_id: str,
    payload: OutcomeRecordCreateRequest,
    recorded_at: Optional[str] = None,
) -> OutcomeRecordResponse:
    """Append a fictional post-decision outcome record for a disbursed synthetic loan."""
    app_row = conn.execute(
        "SELECT id, disbursement_status FROM applications WHERE id = ?",
        (application_id,),
    ).fetchone()
    if not app_row:
        raise KeyError(f"Application '{application_id}' not found.")
    if app_row["disbursement_status"] != "DISBURSED":
        raise ValueError(
            "Cannot record a repayment or default outcome because this synthetic application has not been marked as disbursed."
        )

    ts = recorded_at or utc_now_iso()
    outcome_id = f"OUT-{uuid.uuid4().hex[:8].upper()}"
    synthetic_label = "SYNTHETIC_DEMO_UNVERIFIED"

    conn.execute(
        """
        INSERT INTO outcome_records (
            id, application_id, outcome_type, observed_date, recorded_at,
            source_description, note, synthetic_label
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            outcome_id,
            application_id,
            payload.outcome_type,
            payload.observed_date,
            ts,
            payload.source_description,
            payload.note,
            synthetic_label,
        ),
    )

    append_audit_event(
        conn,
        application_id=application_id,
        event_type="OUTCOME_RECORDED",
        actor="demo-outcome-logger",
        summary=(
            f"Recorded synthetic demo outcome ({payload.outcome_type}) observed on "
            f"{payload.observed_date} from {payload.source_description}."
        ),
        payload={
            "outcome_id": outcome_id,
            "outcome_type": payload.outcome_type,
            "observed_date": payload.observed_date,
            "source_description": payload.source_description,
            "note": payload.note,
            "synthetic_label": synthetic_label,
        },
        timestamp=ts,
    )

    row = conn.execute("SELECT * FROM outcome_records WHERE id = ?", (outcome_id,)).fetchone()
    return OutcomeRecordResponse(**dict(row))


def replay_application_decision(
    conn: sqlite3.Connection,
    application_id: str,
    target_policy_version: str,
) -> ReplayResponse:
    """Re-evaluate an existing application snapshot against another policy without modifying original."""
    app_row = conn.execute("SELECT * FROM applications WHERE id = ?", (application_id,)).fetchone()
    if not app_row:
        raise KeyError(f"Application '{application_id}' not found.")

    orig_row = conn.execute(
        "SELECT * FROM decisions WHERE application_id = ? AND is_original = 1",
        (application_id,),
    ).fetchone()
    if not orig_row:
        raise KeyError(f"Original decision for '{application_id}' not found.")

    ev_rows = conn.execute(
        "SELECT * FROM evidence_items WHERE application_id = ? ORDER BY recorded_at ASC, id ASC",
        (application_id,),
    ).fetchall()
    evidence_dicts = [dict(r) for r in ev_rows]
    app_dict = dict(app_row)
    orig_decision = _row_to_decision(orig_row, app_dict, evidence_dicts)

    replay_suff, replay_checks, replay_conflicts, replay_rec, replay_expl, _ = (
        evaluate_application_snapshot(app_dict, evidence_dicts, target_policy_version)
    )

    orig_check_map = {c.rule_id: c for c in orig_decision.policy_checks}
    rule_diffs: List[RuleDiffItem] = []
    changed_rules: List[str] = []
    for rc in replay_checks:
        oc = orig_check_map.get(rc.rule_id)
        orig_status = oc.status if oc else "MISSING"
        orig_thresh = oc.threshold_display if oc else "N/A"
        changed = orig_status != rc.status
        if changed:
            changed_rules.append(f"{rc.rule_name} ({orig_status} -> {rc.status})")
        rule_diffs.append(
            RuleDiffItem(
                rule_id=rc.rule_id,
                rule_name=rc.rule_name,
                original_status=orig_status,
                replay_status=rc.status,
                changed=changed,
                original_threshold=orig_thresh,
                replay_threshold=rc.threshold_display,
                observed_display=rc.observed_display,
            )
        )

    outcome_changed = orig_decision.recommendation != replay_rec
    if outcome_changed:
        change_summary = (
            f"Recommendation changed from {orig_decision.recommendation} ({orig_decision.policy_version}) "
            f"to {replay_rec} ({target_policy_version}). "
            + (
                f"Rules shifted: {', '.join(changed_rules)}. "
                if changed_rules
                else ""
            )
            + replay_expl
        )
    else:
        change_summary = (
            f"Recommendation remained {replay_rec} under {target_policy_version}. "
            + (
                f"Rule status changes observed: {', '.join(changed_rules)}."
                if changed_rules
                else "All rule statuses remained identical."
            )
        )

    replay_id = f"RPL-{uuid.uuid4().hex[:8].upper()}"
    ts = utc_now_iso()
    conn.execute(
        """
        INSERT INTO decision_replays (
            id, application_id, original_decision_id, original_policy_version,
            replay_policy_version, original_recommendation, replay_recommendation,
            outcome_changed, change_summary, rule_diffs_json,
            replay_sufficiency_score, replay_sufficiency_breakdown_json,
            replay_policy_checks_json, replay_conflicts_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            replay_id,
            application_id,
            orig_decision.id,
            orig_decision.policy_version,
            target_policy_version,
            orig_decision.recommendation,
            replay_rec,
            1 if outcome_changed else 0,
            change_summary,
            json.dumps([d.model_dump() for d in rule_diffs]),
            replay_suff.score,
            replay_suff.model_dump_json(),
            json.dumps([c.model_dump() for c in replay_checks]),
            json.dumps([c.model_dump() for c in replay_conflicts]),
            ts,
        ),
    )

    append_audit_event(
        conn,
        application_id=application_id,
        event_type="REPLAY_PERFORMED",
        actor="replay-auditor",
        summary=(
            f"Replayed decision under {target_policy_version}: "
            f"{orig_decision.recommendation} -> {replay_rec}."
        ),
        payload={
            "replay_id": replay_id,
            "original_policy_version": orig_decision.policy_version,
            "replay_policy_version": target_policy_version,
            "outcome_changed": outcome_changed,
            "changed_rules": changed_rules,
        },
        timestamp=ts,
    )

    row = conn.execute("SELECT * FROM decision_replays WHERE id = ?", (replay_id,)).fetchone()
    return _row_to_replay(row, app_dict, evidence_dicts)

