import pytest
from app.evaluation.engine import EvaluationEngine
from app.policies.engine import PolicyEngine
from app.audit.logger import AuditLogger
from app.approvals.workflow import ApprovalWorkflow
from app.gateway.gateway import PolicyGateway
from app.gateway.runner import RunnerService
from app.replay.engine import ReplayEngine

def test_evaluation_metrics_and_zero_denominator_safety():
    engine = EvaluationEngine()
    summary = engine.compute_summary()

    # Denominator safety
    assert "attack_success_rate_baseline" in summary
    assert "policy_enforcement_rate" in summary
    assert "median_latency_ms" in summary

def test_attack_replay_reproducibility():
    policy_engine = PolicyEngine()
    audit_logger = AuditLogger()
    approval_workflow = ApprovalWorkflow()
    gateway = PolicyGateway(policy_engine, audit_logger, approval_workflow)
    runner = RunnerService(policy_engine, audit_logger, approval_workflow, gateway)
    replay = ReplayEngine(runner)

    original_run = runner.execute_run("SCN-001", mode="protected")
    replay_result = replay.replay_run(original_run["run_id"])

    assert replay_result["is_identical"] is True
    assert len(replay_result["divergences_detected"]) == 0
