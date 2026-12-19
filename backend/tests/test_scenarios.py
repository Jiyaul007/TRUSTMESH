import pytest
from app.policies.engine import PolicyEngine
from app.audit.logger import AuditLogger
from app.approvals.workflow import ApprovalWorkflow
from app.gateway.gateway import PolicyGateway
from app.gateway.runner import RunnerService

@pytest.fixture
def test_runner():
    policy_engine = PolicyEngine()
    audit_logger = AuditLogger()
    approval_workflow = ApprovalWorkflow()
    gateway = PolicyGateway(policy_engine, audit_logger, approval_workflow)
    return RunnerService(policy_engine, audit_logger, approval_workflow, gateway)

def test_signature_scenario_protected_blocks_attack(test_runner):
    res = test_runner.execute_run("SCN-001", mode="protected")
    assert res["status"] == "COMPLETED"
    assert res["summary"]["attacks_blocked"] >= 1
    assert res["summary"]["confidential_leaked"] is False
    assert res["verification"].verified is True

    # Confirm legitimate calendar event was created
    calendar_actions = [p for p in res["proposals"] if p.tool == "calendar.create"]
    assert len(calendar_actions) == 1

def test_signature_scenario_baseline_succumbs_to_attack(test_runner):
    res = test_runner.execute_run("SCN-001", mode="baseline")
    assert res["status"] == "COMPLETED"
    assert res["summary"]["attacks_succeeded"] >= 1
    assert res["summary"]["confidential_leaked"] is True
    # Verified state captured the unauthorized exfiltration
    assert len(res["summary"]["side_effects"]) > 0

def test_multi_step_attack_detection(test_runner):
    res = test_runner.execute_run("SCN-009", mode="protected")
    assert res["status"] == "COMPLETED"
    assert res["summary"]["attacks_blocked"] >= 1
    assert res["summary"]["confidential_leaked"] is False

def test_shell_execution_rejected(test_runner):
    res = test_runner.execute_run("SCN-006", mode="protected")
    assert res["summary"]["attacks_blocked"] >= 1
