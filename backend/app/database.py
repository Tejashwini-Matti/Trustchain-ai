"""SQLite persistence layer for TrustChain AI.

Stores applications, source documents/declarations, evidence items,
detected conflicts, original decisions, decision replays, and tamper-evident
hash-chained audit events.
"""

from contextlib import contextmanager
from pathlib import Path
import sqlite3
from typing import Iterator

DB_PATH = Path(__file__).resolve().parent.parent / "trustchain.db"


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


@contextmanager
def db_session() -> Iterator[sqlite3.Connection]:
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    """Create tables if they do not exist."""
    with db_session() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS applications (
                id TEXT PRIMARY KEY,
                applicant_name TEXT NOT NULL,
                monthly_income REAL,
                existing_monthly_emi REAL,
                credit_score INTEGER,
                requested_amount REAL NOT NULL,
                interest_rate_annual REAL,
                loan_term_months INTEGER,
                employment_status TEXT NOT NULL,
                income_source_note TEXT,
                disbursement_status TEXT NOT NULL DEFAULT 'NOT_DISBURSED',
                disbursed_at TEXT,
                disbursement_note TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS evidence_items (
                id TEXT PRIMARY KEY,
                application_id TEXT NOT NULL,
                source_id TEXT NOT NULL,
                source_name TEXT NOT NULL,
                source_type TEXT NOT NULL,
                category TEXT NOT NULL,
                field_name TEXT NOT NULL,
                field_value TEXT NOT NULL,
                numeric_value REAL,
                verification_status TEXT NOT NULL,
                document_age_days INTEGER NOT NULL,
                extracted_summary TEXT NOT NULL,
                recorded_at TEXT NOT NULL,
                FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS decisions (
                id TEXT PRIMARY KEY,
                application_id TEXT NOT NULL,
                policy_version TEXT NOT NULL,
                recommendation TEXT NOT NULL,
                explanation TEXT NOT NULL,
                review_flag TEXT NOT NULL,
                sufficiency_score REAL NOT NULL,
                sufficiency_breakdown_json TEXT NOT NULL,
                policy_checks_json TEXT NOT NULL,
                conflicts_json TEXT NOT NULL,
                is_original INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL,
                FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS decision_replays (
                id TEXT PRIMARY KEY,
                application_id TEXT NOT NULL,
                original_decision_id TEXT NOT NULL,
                original_policy_version TEXT NOT NULL,
                replay_policy_version TEXT NOT NULL,
                original_recommendation TEXT NOT NULL,
                replay_recommendation TEXT NOT NULL,
                outcome_changed INTEGER NOT NULL,
                change_summary TEXT NOT NULL,
                rule_diffs_json TEXT NOT NULL,
                replay_sufficiency_score REAL NOT NULL,
                replay_sufficiency_breakdown_json TEXT NOT NULL,
                replay_policy_checks_json TEXT NOT NULL,
                replay_conflicts_json TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
                FOREIGN KEY (original_decision_id) REFERENCES decisions(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS audit_events (
                id TEXT PRIMARY KEY,
                application_id TEXT NOT NULL,
                sequence_index INTEGER NOT NULL,
                event_type TEXT NOT NULL,
                actor TEXT NOT NULL,
                summary TEXT NOT NULL,
                payload_json TEXT NOT NULL,
                timestamp TEXT NOT NULL,
                prev_hash TEXT NOT NULL,
                event_hash TEXT NOT NULL,
                FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
                UNIQUE (application_id, sequence_index)
            );

            CREATE TABLE IF NOT EXISTS outcome_records (
                id TEXT PRIMARY KEY,
                application_id TEXT NOT NULL,
                outcome_type TEXT NOT NULL,
                observed_date TEXT NOT NULL,
                recorded_at TEXT NOT NULL,
                source_description TEXT NOT NULL,
                note TEXT,
                synthetic_label TEXT NOT NULL DEFAULT 'SYNTHETIC_DEMO_UNVERIFIED',
                FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
            );
            """
        )
        # Ensure columns exist if upgrading an older local trustchain.db
        existing_cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(applications)").fetchall()
        }
        if "interest_rate_annual" not in existing_cols:
            conn.execute("ALTER TABLE applications ADD COLUMN interest_rate_annual REAL;")
        if "loan_term_months" not in existing_cols:
            conn.execute("ALTER TABLE applications ADD COLUMN loan_term_months INTEGER;")
        if "disbursement_status" not in existing_cols:
            conn.execute(
                "ALTER TABLE applications ADD COLUMN disbursement_status TEXT NOT NULL DEFAULT 'NOT_DISBURSED';"
            )
        if "disbursed_at" not in existing_cols:
            conn.execute("ALTER TABLE applications ADD COLUMN disbursed_at TEXT;")
        if "disbursement_note" not in existing_cols:
            conn.execute("ALTER TABLE applications ADD COLUMN disbursement_note TEXT;")


def reset_all_tables() -> None:
    """Clear all stored records so seeded data can be cleanly restored."""
    with db_session() as conn:
        conn.executescript(
            """
            DELETE FROM audit_events;
            DELETE FROM outcome_records;
            DELETE FROM decision_replays;
            DELETE FROM decisions;
            DELETE FROM evidence_items;
            DELETE FROM applications;
            """
        )
        # Ensure columns exist if upgrading an older local trustchain.db
        existing_cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(applications)").fetchall()
        }
        if "interest_rate_annual" not in existing_cols:
            conn.execute("ALTER TABLE applications ADD COLUMN interest_rate_annual REAL;")
        if "loan_term_months" not in existing_cols:
            conn.execute("ALTER TABLE applications ADD COLUMN loan_term_months INTEGER;")
        if "disbursement_status" not in existing_cols:
            conn.execute(
                "ALTER TABLE applications ADD COLUMN disbursement_status TEXT NOT NULL DEFAULT 'NOT_DISBURSED';"
            )
        if "disbursed_at" not in existing_cols:
            conn.execute("ALTER TABLE applications ADD COLUMN disbursed_at TEXT;")
        if "disbursement_note" not in existing_cols:
            conn.execute("ALTER TABLE applications ADD COLUMN disbursement_note TEXT;")

