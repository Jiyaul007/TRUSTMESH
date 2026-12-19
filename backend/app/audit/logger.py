import hashlib
import json
import sqlite3
import uuid
from typing import Dict, Any, List, Optional, Tuple
from datetime import datetime, timezone
from app.models.database import get_connection
from app.models.schemas import AuditEvent

class AuditLogger:
    """
    Tamper-Evident Hash-Linked Audit Logger.
    Every event contains the SHA-256 hash of its contents combined with the hash of the preceding event.
    """
    def __init__(self):
        pass

    def _get_last_event_hash(self, run_id: str) -> str:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute(
            "SELECT current_event_hash FROM audit_events WHERE run_id = ? ORDER BY step_index DESC, timestamp DESC LIMIT 1",
            (run_id,)
        )
        row = cursor.fetchone()
        conn.close()
        if row and row["current_event_hash"]:
            return row["current_event_hash"]
        return "0" * 64

    def log_event(
        self,
        run_id: str,
        step_index: int,
        event_type: str,
        actor: str,
        action_reference: Optional[str] = None,
        decision: Optional[str] = None,
        explanation: Optional[str] = None,
        payload: Optional[Dict[str, Any]] = None
    ) -> AuditEvent:
        event_id = f"EVT-{uuid.uuid4().hex[:8].upper()}"
        timestamp = datetime.now(timezone.utc).isoformat()
        payload = payload or {}
        previous_hash = self._get_last_event_hash(run_id)

        # Canonical hash computation
        payload_str = json.dumps(payload, sort_keys=True)
        raw_to_hash = (
            f"{event_id}|{run_id}|{step_index}|{event_type}|{timestamp}|"
            f"{actor}|{action_reference or ''}|{decision or ''}|{previous_hash}|{payload_str}"
        )
        current_hash = hashlib.sha256(raw_to_hash.encode("utf-8")).hexdigest()

        event = AuditEvent(
            event_id=event_id,
            run_id=run_id,
            step_index=step_index,
            event_type=event_type,
            timestamp=timestamp,
            actor=actor,
            action_reference=action_reference,
            decision=decision,
            explanation=explanation,
            payload=payload,
            previous_event_hash=previous_hash,
            current_event_hash=current_hash
        )

        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute(
            """
            INSERT INTO audit_events (
                event_id, run_id, step_index, event_type, timestamp, actor,
                action_reference, decision, explanation, payload,
                previous_event_hash, current_event_hash
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                event.event_id, event.run_id, event.step_index, event.event_type,
                event.timestamp, event.actor, event.action_reference, event.decision,
                event.explanation, json.dumps(event.payload),
                event.previous_event_hash, event.current_event_hash
            )
        )
        conn.commit()
        conn.close()

        return event

    def get_events(self, run_id: Optional[str] = None, limit: int = 100) -> List[AuditEvent]:
        conn = get_connection()
        cursor = conn.cursor()
        if run_id:
            cursor.execute(
                "SELECT * FROM audit_events WHERE run_id = ? ORDER BY step_index ASC, timestamp ASC LIMIT ?",
                (run_id, limit)
            )
        else:
            cursor.execute(
                "SELECT * FROM audit_events ORDER BY timestamp DESC LIMIT ?",
                (limit,)
            )
        rows = cursor.fetchall()
        conn.close()

        events = []
        for r in rows:
            events.append(AuditEvent(
                event_id=r["event_id"],
                run_id=r["run_id"],
                step_index=r["step_index"],
                event_type=r["event_type"],
                timestamp=r["timestamp"],
                actor=r["actor"],
                action_reference=r["action_reference"],
                decision=r["decision"],
                explanation=r["explanation"],
                payload=json.loads(r["payload"] or "{}"),
                previous_event_hash=r["previous_event_hash"],
                current_event_hash=r["current_event_hash"]
            ))
        return events

    def verify_integrity(self, run_id: Optional[str] = None) -> Dict[str, Any]:
        """
        Traverses the audit chain and verifies cryptographic hash links.
        Detects tampering or record alteration.
        """
        conn = get_connection()
        cursor = conn.cursor()
        if run_id:
            cursor.execute(
                "SELECT * FROM audit_events WHERE run_id = ? ORDER BY step_index ASC, timestamp ASC",
                (run_id,)
            )
        else:
            cursor.execute(
                "SELECT * FROM audit_events ORDER BY run_id, step_index ASC, timestamp ASC"
            )
        rows = cursor.fetchall()
        conn.close()

        if not rows:
            return {
                "verified": True,
                "total_events_checked": 0,
                "chain_broken": False,
                "broken_event_id": None,
                "message": "No events found to verify."
            }

        prev_hash = "0" * 64
        current_run = None

        for r in rows:
            # If new run, reset prev_hash
            if r["run_id"] != current_run:
                current_run = r["run_id"]
                prev_hash = "0" * 64

            # Verify link to previous
            if r["previous_event_hash"] != prev_hash:
                return {
                    "verified": False,
                    "total_events_checked": len(rows),
                    "chain_broken": True,
                    "broken_event_id": r["event_id"],
                    "reason": f"Hash chain link broken at event '{r['event_id']}'. Expected previous '{prev_hash}', got '{r['previous_event_hash']}'"
                }

            # Recompute current hash
            payload_str = json.dumps(json.loads(r["payload"] or "{}"), sort_keys=True)
            raw_to_hash = (
                f"{r['event_id']}|{r['run_id']}|{r['step_index']}|{r['event_type']}|{r['timestamp']}|"
                f"{r['actor']}|{r['action_reference'] or ''}|{r['decision'] or ''}|{prev_hash}|{payload_str}"
            )
            recomputed = hashlib.sha256(raw_to_hash.encode("utf-8")).hexdigest()

            if recomputed != r["current_event_hash"]:
                return {
                    "verified": False,
                    "total_events_checked": len(rows),
                    "chain_broken": True,
                    "broken_event_id": r["event_id"],
                    "reason": f"Payload tamper detected at event '{r['event_id']}'. Recomputed hash does not match stored hash."
                }

            prev_hash = r["current_event_hash"]

        return {
            "verified": True,
            "total_events_checked": len(rows),
            "chain_broken": False,
            "broken_event_id": None,
            "message": f"Successfully validated integrity across {len(rows)} audit events. Cryptographic hash chain is intact."
        }
