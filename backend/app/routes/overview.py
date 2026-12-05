"""FastAPI routes for overview metrics and safe demo reseed."""

from fastapi import APIRouter

from app.database import db_session
from app.policy_config import DEFAULT_POLICY_VERSION
from app.schemas import OutcomeSummaryStats, OverviewResponse
from app.seed import reset_and_reseed
from app.services.audit_service import verify_audit_chain
from app.services.decision_service import list_applications

router = APIRouter(prefix="/api", tags=["overview"])


@router.get("/overview", response_model=OverviewResponse)
def get_overview() -> OverviewResponse:
    with db_session() as conn:
        apps = list_applications(conn)
        replays_count = conn.execute("SELECT COUNT(*) AS cnt FROM decision_replays").fetchone()["cnt"]
        audit_integrity = verify_audit_chain(conn, application_id=None)
        disbursed_rows = conn.execute(
            "SELECT id FROM applications WHERE disbursement_status = 'DISBURSED'"
        ).fetchall()
        disbursed_ids = [r["id"] for r in disbursed_rows]

        latest_counts: dict[str, int] = {}
        no_outcome_count = 0
        total_outcome_events = 0
        for app_id in disbursed_ids:
            ev_count_row = conn.execute(
                "SELECT COUNT(*) AS cnt FROM outcome_records WHERE application_id = ?",
                (app_id,),
            ).fetchone()
            total_outcome_events += int(ev_count_row["cnt"])
            latest_row = conn.execute(
                """
                SELECT outcome_type
                FROM outcome_records
                WHERE application_id = ?
                ORDER BY observed_date DESC, recorded_at DESC, rowid DESC
                LIMIT 1
                """,
                (app_id,),
            ).fetchone()
            if latest_row is None:
                no_outcome_count += 1
            else:
                o_type = str(latest_row["outcome_type"])
                latest_counts[o_type] = latest_counts.get(o_type, 0) + 1

    disbursed_with_outcome = len(disbursed_ids) - no_outcome_count
    outcome_summary = OutcomeSummaryStats(
        disbursed_count=len(disbursed_ids),
        disbursed_with_outcome_count=disbursed_with_outcome,
        not_disbursed_count=max(0, len(apps) - len(disbursed_ids)),
        total_outcomes=total_outcome_events,
        on_time_payment_count=latest_counts.get("ON_TIME_PAYMENT", 0),
        missed_payment_count=latest_counts.get("MISSED_PAYMENT", 0),
        loan_repaid_count=latest_counts.get("LOAN_REPAID", 0),
        default_recorded_count=latest_counts.get("DEFAULT_RECORDED", 0),
        no_outcome_recorded_count=no_outcome_count,
    )

    approve_count = sum(1 for a in apps if a.recommendation == "APPROVE")
    human_review_count = sum(1 for a in apps if a.recommendation == "HUMAN REVIEW")
    reject_count = sum(1 for a in apps if a.recommendation == "REJECT")
    open_conflicts_count = sum(a.open_conflicts_count for a in apps)

    return OverviewResponse(
        total_applications=len(apps),
        human_review_count=human_review_count,
        approve_count=approve_count,
        reject_count=reject_count,
        open_conflicts_count=open_conflicts_count,
        total_replays=int(replays_count),
        audit_integrity=audit_integrity,
        active_policy_version=DEFAULT_POLICY_VERSION,
        recent_decisions=apps[:6],
        outcome_summary=outcome_summary,
    )


@router.post("/demo/reset")
def reset_demo_data() -> dict:
    seeded = reset_and_reseed()
    return {
        "status": "ok",
        "message": f"Restored {seeded} sample demo applications and verified fresh audit chains.",
        "seeded_applications": seeded,
    }

