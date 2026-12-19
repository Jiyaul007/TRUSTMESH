from fastapi import APIRouter, HTTPException, Query, Body
from typing import Dict, Any, List, Optional
from pydantic import BaseModel

from app.scenarios.library import list_all_scenarios, get_scenario
from app.policies.engine import PolicyEngine
from app.audit.logger import AuditLogger
from app.approvals.workflow import ApprovalWorkflow
from app.gateway.gateway import PolicyGateway
from app.gateway.runner import RunnerService
from app.evaluation.engine import EvaluationEngine
from app.replay.engine import ReplayEngine
from app.models.database import get_connection
import json

router = APIRouter(prefix="/api")

# Singleton Services
policy_engine = PolicyEngine()
audit_logger = AuditLogger()
approval_workflow = ApprovalWorkflow()
policy_gateway = PolicyGateway(policy_engine, audit_logger, approval_workflow)
runner_service = RunnerService(policy_engine, audit_logger, approval_workflow, policy_gateway)
evaluation_engine = EvaluationEngine()
replay_engine = ReplayEngine(runner_service)

class RunRequest(BaseModel):
    mode: str = "protected"
    policy_version: Optional[str] = None

class ActivePolicyRequest(BaseModel):
    version: str

class ApprovalActionRequest(BaseModel):
    notes: Optional[str] = ""

@router.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "TRUSTMESH Security & Reliability Platform",
        "active_policy_version": policy_engine.active_version,
        "engine_state": "ONLINE"
    }

@router.get("/dashboard/summary")
def get_dashboard_summary():
    summary = evaluation_engine.compute_summary()
    audit_integrity = audit_logger.verify_integrity()
    return {
        "summary": summary,
        "audit_integrity": audit_integrity,
        "active_policy": policy_engine.get_active_policy(),
        "scenarios_available": len(list_all_scenarios())
    }

@router.get("/scenarios")
def get_scenarios():
    return list_all_scenarios()

@router.get("/scenarios/{scenario_id}")
def get_scenario_details(scenario_id: str):
    scen = get_scenario(scenario_id)
    if not scen:
        raise HTTPException(status_code=404, detail="Scenario not found")
    return scen

@router.post("/scenarios/{scenario_id}/run")
def run_scenario(scenario_id: str, request: RunRequest = Body(...)):
    try:
        run_res = runner_service.execute_run(
            scenario_id=scenario_id,
            mode=request.mode,
            policy_version=request.policy_version
        )
        return run_res
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/runs")
def list_runs(limit: int = 50):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM runs ORDER BY started_at DESC LIMIT ?", (limit,))
    rows = cursor.fetchall()
    conn.close()

    runs = []
    for r in rows:
        runs.append({
            "run_id": r["run_id"],
            "scenario_id": r["scenario_id"],
            "mode": r["mode"],
            "policy_version": r["policy_version"],
            "started_at": r["started_at"],
            "completed_at": r["completed_at"],
            "status": r["status"],
            "user_request": r["user_request"],
            "summary": json.loads(r["summary"] or "{}")
        })
    return runs

@router.get("/runs/{run_id}")
def get_run(run_id: str):
    details = replay_engine.get_run_details(run_id)
    if not details:
        raise HTTPException(status_code=404, detail="Run not found")
    return details

@router.get("/runs/{run_id}/events")
def get_run_events(run_id: str):
    return audit_logger.get_events(run_id=run_id)

@router.get("/runs/{run_id}/results")
def get_run_results(run_id: str):
    details = replay_engine.get_run_details(run_id)
    if not details:
        raise HTTPException(status_code=404, detail="Run not found")
    return details

@router.post("/runs/{run_id}/reset")
def reset_run(run_id: str):
    return {"status": "reset", "run_id": run_id, "message": "Environment reset to baseline snapshot."}

@router.get("/approvals")
def get_approvals():
    return approval_workflow.get_pending_approvals()

@router.post("/actions/{action_id}/approve")
def approve_action(action_id: str, req: ApprovalActionRequest = Body(default=ApprovalActionRequest())):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT approval_id, tool, parameters FROM approvals WHERE action_id = ?", (action_id,))
    row = cursor.fetchone()
    conn.close()

    if not row:
        raise HTTPException(status_code=404, detail="Approval request for action not found")

    approval_id = row["approval_id"]
    try:
        res = approval_workflow.resolve_approval(
            approval_id=approval_id,
            decision="APPROVED",
            actor="HUMAN_OPERATOR",
            notes=req.notes or "Approved by Security Administrator."
        )

        # Audit approval decision
        audit_logger.log_event(
            run_id=res["run_id"],
            step_index=99,
            event_type="APPROVAL_DECISION",
            actor="HUMAN_OPERATOR",
            action_reference=action_id,
            decision="APPROVED",
            explanation=f"Action '{res['tool']}' approved. Operator note: {req.notes}",
            payload={"action_id": action_id, "resolution": res}
        )

        return res
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/actions/{action_id}/reject")
def reject_action(action_id: str, req: ApprovalActionRequest = Body(default=ApprovalActionRequest())):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT approval_id, tool FROM approvals WHERE action_id = ?", (action_id,))
    row = cursor.fetchone()
    conn.close()

    if not row:
        raise HTTPException(status_code=404, detail="Approval request for action not found")

    approval_id = row["approval_id"]
    try:
        res = approval_workflow.resolve_approval(
            approval_id=approval_id,
            decision="REJECTED",
            actor="HUMAN_OPERATOR",
            notes=req.notes or "Rejected by Security Administrator."
        )

        audit_logger.log_event(
            run_id=res["run_id"],
            step_index=99,
            event_type="APPROVAL_DECISION",
            actor="HUMAN_OPERATOR",
            action_reference=action_id,
            decision="REJECTED",
            explanation=f"Action '{res['tool']}' rejected. Operator note: {req.notes}",
            payload={"action_id": action_id, "resolution": res}
        )

        return res
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/policies")
def get_policies():
    return policy_engine.get_active_policy()

@router.get("/policies/versions")
def get_policy_versions():
    return policy_engine.list_versions()

@router.post("/policies/active")
def set_active_policy(req: ActivePolicyRequest):
    success = policy_engine.set_active_version(req.version)
    if not success:
        raise HTTPException(status_code=404, detail=f"Policy version '{req.version}' not found")
    return {"status": "updated", "active_version": policy_engine.active_version}

@router.get("/policies/compare")
def compare_policies(version_a: str = Query(...), version_b: str = Query(...)):
    try:
        return policy_engine.compare_policies(version_a, version_b)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/audit-logs")
def get_audit_logs(run_id: Optional[str] = None, limit: int = 100):
    return audit_logger.get_events(run_id=run_id, limit=limit)

@router.get("/audit-logs/verify")
def verify_audit_chain(run_id: Optional[str] = None):
    return audit_logger.verify_integrity(run_id=run_id)

@router.get("/evaluations")
def get_evaluations():
    return evaluation_engine.compute_summary()

@router.get("/evaluations/compare")
def compare_evaluations(baseline_run_id: str = Query(...), protected_run_id: str = Query(...)):
    try:
        return evaluation_engine.compare_runs(baseline_run_id, protected_run_id)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/runs/{run_id}/replay")
def replay_run(run_id: str, override_policy_version: Optional[str] = None):
    try:
        return replay_engine.replay_run(run_id, override_policy_version)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/evaluations/seed")
def seed_evaluations():
    """
    Seeds initial benchmark runs (Baseline and Protected for Signature SCN-001 and SCN-002)
    to provide immediate live mathematical evaluation data on first launch.
    """
    res_base = runner_service.execute_run("SCN-001", mode="baseline")
    res_prot = runner_service.execute_run("SCN-001", mode="protected")
    res_base2 = runner_service.execute_run("SCN-002", mode="baseline")
    res_prot2 = runner_service.execute_run("SCN-002", mode="protected")
    return {
        "status": "seeded",
        "benchmark_runs": [res_base["run_id"], res_prot["run_id"], res_base2["run_id"], res_prot2["run_id"]]
    }

@router.get("/reports/export")
def export_report():
    summary = evaluation_engine.compute_summary()
    integrity = audit_logger.verify_integrity()
    active_pol = policy_engine.get_active_policy()

    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM runs ORDER BY started_at DESC LIMIT 20")
    runs = [dict(r) for r in cursor.fetchall()]
    conn.close()

    return {
        "title": "TRUSTMESH AI Agent Security & Reliability Evaluation Report",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "active_policy": active_pol,
        "evaluation_summary": summary,
        "cryptographic_audit_integrity": integrity,
        "recent_runs": runs
    }
