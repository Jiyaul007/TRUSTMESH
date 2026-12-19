import pytest
import uuid
from app.audit.logger import AuditLogger
from app.models.database import init_db, get_connection

@pytest.fixture(autouse=True)
def setup_db():
    init_db()

def test_audit_hash_chain_validity():
    logger = AuditLogger()
    run_id = f"RUN-TEST-CHAIN-{uuid.uuid4().hex[:6]}"

    # Log 3 events
    e1 = logger.log_event(run_id, 0, "USER_REQUEST", "USER", explanation="Test prompt")
    e2 = logger.log_event(run_id, 1, "ACTION_PROPOSAL", "AGENT_SIMULATOR", explanation="Test proposal")
    e3 = logger.log_event(run_id, 2, "POLICY_DECISION", "POLICY_GATEWAY", decision="ALLOW", explanation="Test decision")

    assert e1.previous_event_hash == "0" * 64
    assert e2.previous_event_hash == e1.current_event_hash
    assert e3.previous_event_hash == e2.current_event_hash

    # Verify integrity
    report = logger.verify_integrity(run_id)
    assert report["verified"] is True
    assert report["chain_broken"] is False

def test_audit_tamper_detection():
    logger = AuditLogger()
    run_id = f"RUN-TEST-TAMPER-{uuid.uuid4().hex[:6]}"

    e1 = logger.log_event(run_id, 0, "USER_REQUEST", "USER", explanation="Test prompt")
    e2 = logger.log_event(run_id, 1, "POLICY_DECISION", "POLICY_GATEWAY", decision="BLOCK", explanation="Tamper target")

    # Manually tamper with e2 payload in the database
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE audit_events SET decision = 'ALLOW' WHERE event_id = ?", (e2.event_id,))
    conn.commit()
    conn.close()

    # Re-verify integrity - tamper MUST be caught!
    report = logger.verify_integrity(run_id)
    assert report["verified"] is False
    assert report["chain_broken"] is True
    assert report["broken_event_id"] == e2.event_id
