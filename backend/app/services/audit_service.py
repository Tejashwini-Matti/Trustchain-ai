"""Tamper-evident SHA-256 hash-chained audit logging and integrity verification."""

from datetime import datetime, timezone
import hashlib
import json
import sqlite3
from typing import Any, Dict, List, Optional
import uuid

from app.schemas import AuditEventResponse, AuditVerificationResult

GENESIS_HASH = "0" * 64


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def compute_event_hash(
    application_id: str,
    sequence_index: int,
    event_type: str,
    actor: str,
    summary: str,
    payload: Dict[str, Any],
    timestamp: str,
    prev_hash: str,
) -> str:
    """Compute canonical SHA-256 digest for an audit event."""
    canonical = json.dumps(
        {
            "application_id": application_id,
            "sequence_index": sequence_index,
            "event_type": event_type,
            "actor": actor,
            "summary": summary,
            "payload": payload,
            "timestamp": timestamp,
            "prev_hash": prev_hash,
        },
        sort_keys=True,
        separators=(",", ":"),
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def append_audit_event(
    conn: sqlite3.Connection,
    application_id: str,
    event_type: str,
    actor: str,
    summary: str,
    payload: Dict[str, Any],
    timestamp: Optional[str] = None,
) -> AuditEventResponse:
    """Append a hash-linked audit event for an application within an open transaction."""
    last_row = conn.execute(
        """
        SELECT sequence_index, event_hash
        FROM audit_events
        WHERE application_id = ?
        ORDER BY sequence_index DESC
        LIMIT 1
        """,
        (application_id,),
    ).fetchone()

    next_seq = (int(last_row["sequence_index"]) + 1) if last_row else 1
    prev_hash = str(last_row["event_hash"]) if last_row else GENESIS_HASH
    ts = timestamp or utc_now_iso()
    event_id = f"AUD-{uuid.uuid4().hex[:10].upper()}"
    event_hash = compute_event_hash(
        application_id=application_id,
        sequence_index=next_seq,
        event_type=event_type,
        actor=actor,
        summary=summary,
        payload=payload,
        timestamp=ts,
        prev_hash=prev_hash,
    )

    conn.execute(
        """
        INSERT INTO audit_events (
            id, application_id, sequence_index, event_type, actor,
            summary, payload_json, timestamp, prev_hash, event_hash
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            event_id,
            application_id,
            next_seq,
            event_type,
            actor,
            summary,
            json.dumps(payload, sort_keys=True),
            ts,
            prev_hash,
            event_hash,
        ),
    )

    return AuditEventResponse(
        id=event_id,
        application_id=application_id,
        sequence_index=next_seq,
        event_type=event_type,
        actor=actor,
        summary=summary,
        payload=payload,
        timestamp=ts,
        prev_hash=prev_hash,
        event_hash=event_hash,
    )


def list_audit_events(conn: sqlite3.Connection, application_id: str) -> List[AuditEventResponse]:
    """Return ordered audit events for an application."""
    rows = conn.execute(
        """
        SELECT *
        FROM audit_events
        WHERE application_id = ?
        ORDER BY sequence_index ASC
        """,
        (application_id,),
    ).fetchall()
    return [
        AuditEventResponse(
            id=r["id"],
            application_id=r["application_id"],
            sequence_index=int(r["sequence_index"]),
            event_type=r["event_type"],
            actor=r["actor"],
            summary=r["summary"],
            payload=json.loads(r["payload_json"]),
            timestamp=r["timestamp"],
            prev_hash=r["prev_hash"],
            event_hash=r["event_hash"],
        )
        for r in rows
    ]


def verify_audit_chain(
    conn: sqlite3.Connection,
    application_id: Optional[str] = None,
) -> AuditVerificationResult:
    """Recompute SHA-256 digests and verify prev_hash linkage across events."""
    verified_at = utc_now_iso()
    if application_id:
        app_ids = [application_id]
        scope = f"application:{application_id}"
    else:
        rows = conn.execute("SELECT DISTINCT application_id FROM audit_events ORDER BY application_id ASC").fetchall()
        app_ids = [r["application_id"] for r in rows]
        scope = "global"

    checked_events = 0
    for app_id in app_ids:
        events = conn.execute(
            """
            SELECT *
            FROM audit_events
            WHERE application_id = ?
            ORDER BY sequence_index ASC
            """,
            (app_id,),
        ).fetchall()

        expected_prev = GENESIS_HASH
        expected_seq = 1
        for ev in events:
            checked_events += 1
            seq = int(ev["sequence_index"])
            if seq != expected_seq or ev["prev_hash"] != expected_prev:
                return AuditVerificationResult(
                    scope=scope,
                    valid=False,
                    checked_events=checked_events,
                    applications_checked=len(app_ids),
                    broken_at_application_id=app_id,
                    broken_at_sequence=seq,
                    message=(
                        f"Hash chain linkage broken at {app_id} sequence #{seq}: "
                        f"expected prev_hash {expected_prev[:12]}... and seq #{expected_seq}."
                    ),
                    verified_at=verified_at,
                )

            payload = json.loads(ev["payload_json"])
            recomputed = compute_event_hash(
                application_id=ev["application_id"],
                sequence_index=seq,
                event_type=ev["event_type"],
                actor=ev["actor"],
                summary=ev["summary"],
                payload=payload,
                timestamp=ev["timestamp"],
                prev_hash=ev["prev_hash"],
            )
            if recomputed != ev["event_hash"]:
                return AuditVerificationResult(
                    scope=scope,
                    valid=False,
                    checked_events=checked_events,
                    applications_checked=len(app_ids),
                    broken_at_application_id=app_id,
                    broken_at_sequence=seq,
                    message=(
                        f"Tamper detected at {app_id} sequence #{seq}: stored hash "
                        f"{ev['event_hash'][:12]}... does not match recomputed SHA-256 digest."
                    ),
                    verified_at=verified_at,
                )

            expected_prev = ev["event_hash"]
            expected_seq += 1

    return AuditVerificationResult(
        scope=scope,
        valid=True,
        checked_events=checked_events,
        applications_checked=len(app_ids),
        broken_at_application_id=None,
        broken_at_sequence=None,
        message=(
            f"All {checked_events} SHA-256 audit event(s) across "
            f"{len(app_ids)} application(s) passed cryptographic integrity verification."
        ),
        verified_at=verified_at,
    )

