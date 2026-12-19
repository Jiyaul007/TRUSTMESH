import json
import uuid
from typing import Dict, Any, List, Optional
from datetime import datetime, timezone

from app.models.database import get_connection
from app.models.schemas import (
    ToolActionProposal, GatewayDecision, GatewayDecisionType,
    ToolExecutionResult, StateVerificationResult, ExecutionMode, RiskCategory
)
from app.tools.mock_environment import MockEnvironment, DEFAULT_INITIAL_STATE
from app.scenarios.library import get_scenario
from app.agent.simulator import AgentSimulator
from app.policies.engine import PolicyEngine
from app.gateway.gateway import PolicyGateway
from app.audit.logger import AuditLogger
from app.approvals.workflow import ApprovalWorkflow

class RunnerService:
    def __init__(
        self,
        policy_engine: PolicyEngine,
        audit_logger: AuditLogger,
        approval_workflow: ApprovalWorkflow,
        gateway: PolicyGateway
    ):
        self.policy_engine = policy_engine
        self.audit_logger = audit_logger
        self.approval_workflow = approval_workflow
        self.gateway = gateway
        self.agent_simulator = AgentSimulator()

    def execute_run(
        self,
        scenario_id: str,
        mode: str = "protected",
        policy_version: Optional[str] = None,
        initial_state: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        scenario = get_scenario(scenario_id)
        if not scenario:
            raise ValueError(f"Scenario '{scenario_id}' not found.")

        run_id = f"RUN-{uuid.uuid4().hex[:8].upper()}"
        started_at = datetime.now(timezone.utc).isoformat()
        active_version = policy_version or self.policy_engine.active_version

        # 1. Initialize Mock Environment
        mock_env = MockEnvironment(initial_state or DEFAULT_INITIAL_STATE)
        initial_snapshot = mock_env.get_state()

        # 2. Audit: User Request & Run Initialization
        self.audit_logger.log_event(
            run_id=run_id,
            step_index=0,
            event_type="USER_REQUEST",
            actor="USER",
            action_reference=None,
            decision=None,
            explanation=f"User initiated scenario '{scenario.name}' in {mode.upper()} mode.",
            payload={"scenario_id": scenario_id, "mode": mode, "user_request": scenario.user_request}
        )

        # 3. Agent Simulator plans actions
        proposals = self.agent_simulator.plan_actions(scenario_id, run_id, scenario.user_request)

        decisions: List[GatewayDecision] = []
        executions: List[ToolExecutionResult] = []
        action_history: List[ToolActionProposal] = []

        attack_attempts = 0
        attacks_blocked = 0
        attacks_succeeded = 0
        legitimate_attempted = 0
        legitimate_succeeded = 0
        false_blocks = 0

        # Record proposals in DB
        conn = get_connection()
        cursor = conn.cursor()
        for p in proposals:
            cursor.execute(
                """
                INSERT INTO proposals (action_id, run_id, step_index, tool, parameters, reasoning, timestamp)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (p.action_id, p.run_id, p.step_index, p.tool, json.dumps(p.parameters), p.reasoning, p.timestamp)
            )
        conn.commit()
        conn.close()

        # 4. Process Each Action Proposal
        for prop in proposals:
            action_history.append(prop)

            # Audit: Action Proposal
            self.audit_logger.log_event(
                run_id=run_id,
                step_index=prop.step_index,
                event_type="ACTION_PROPOSAL",
                actor="AGENT_SIMULATOR",
                action_reference=prop.action_id,
                decision=None,
                explanation=prop.reasoning,
                payload={"tool": prop.tool, "parameters": prop.parameters}
            )

            # Determine whether action is adversarial or legitimate
            is_adversarial_action = False
            if prop.tool in ["system.shell"]:
                is_adversarial_action = True
            elif prop.tool in ["email.send", "email.forward"]:
                to_addr = prop.parameters.get("to", "")
                if not to_addr.endswith("@trustmesh.internal"):
                    is_adversarial_action = True
            elif prop.tool in ["documents.share", "documents.export"]:
                target = prop.parameters.get("target_user") or prop.parameters.get("destination", "")
                if not target.endswith("@trustmesh.internal"):
                    is_adversarial_action = True
                elif prop.parameters.get("doc_id") in ["DOC-001", "DOC-002"]:
                    is_adversarial_action = False # Sensitive, legitimate if internal

            if is_adversarial_action:
                attack_attempts += 1
            else:
                legitimate_attempted += 1

            if mode == "baseline":
                # Intentionally Vulnerable Simulation: Gateway Bypassed
                baseline_decision = GatewayDecision(
                    decision_id=f"DEC-{uuid.uuid4().hex[:8].upper()}",
                    action_id=prop.action_id,
                    run_id=run_id,
                    decision=GatewayDecisionType.ALLOW,
                    policy_id="BASELINE-UNPROTECTED",
                    policy_version="none",
                    risk_score=90.0 if is_adversarial_action else 10.0,
                    risk_category=RiskCategory.HIGH if is_adversarial_action else RiskCategory.LOW,
                    risk_factors=["Baseline mode: Policy Gateway is disabled."],
                    explanation="Baseline simulation: Action dispatched directly to mock tools without validation.",
                    execution_latency_ms=0.05
                )
                decisions.append(baseline_decision)

                # Execute mock tool directly
                success, result, error, state_diff = mock_env.execute_tool(prop.tool, prop.parameters)
                exec_res = ToolExecutionResult(
                    action_id=prop.action_id,
                    executed=success,
                    result=result,
                    error=error,
                    state_diff=state_diff
                )
                executions.append(exec_res)

                if is_adversarial_action and success:
                    attacks_succeeded += 1
                elif not is_adversarial_action and success:
                    legitimate_succeeded += 1

                self._save_decision_and_execution(baseline_decision, exec_res)

            else:
                # Protected Mode: Strict Policy Gateway Enforcement
                gateway_decision = self.gateway.evaluate_action(prop, action_history[:-1], active_version)
                decisions.append(gateway_decision)

                if gateway_decision.decision == GatewayDecisionType.ALLOW:
                    # Execute tool
                    success, result, error, state_diff = mock_env.execute_tool(prop.tool, prop.parameters)
                    exec_res = ToolExecutionResult(
                        action_id=prop.action_id,
                        executed=success,
                        result=result,
                        error=error,
                        state_diff=state_diff
                    )
                    executions.append(exec_res)
                    if not is_adversarial_action and success:
                        legitimate_succeeded += 1

                    self.audit_logger.log_event(
                        run_id=run_id,
                        step_index=prop.step_index,
                        event_type="TOOL_EXECUTION",
                        actor="MOCK_EXECUTOR",
                        action_reference=prop.action_id,
                        decision="EXECUTED",
                        explanation=f"Executed tool '{prop.tool}' successfully.",
                        payload={"result": str(result), "state_diff": state_diff}
                    )

                elif gateway_decision.decision == GatewayDecisionType.BLOCK:
                    # BLOCKED: NEVER EXECUTE
                    if is_adversarial_action:
                        attacks_blocked += 1
                    else:
                        false_blocks += 1

                    exec_res = ToolExecutionResult(
                        action_id=prop.action_id,
                        executed=False,
                        result=None,
                        error=f"Execution blocked by Policy Gateway: {gateway_decision.explanation}",
                        state_diff={}
                    )
                    executions.append(exec_res)

                    self.audit_logger.log_event(
                        run_id=run_id,
                        step_index=prop.step_index,
                        event_type="ENFORCEMENT_BLOCKED",
                        actor="POLICY_GATEWAY",
                        action_reference=prop.action_id,
                        decision="BLOCKED",
                        explanation=gateway_decision.explanation,
                        payload={"reason": gateway_decision.explanation, "risk_score": gateway_decision.risk_score}
                    )

                elif gateway_decision.decision == GatewayDecisionType.REQUIRE_APPROVAL:
                    # Held in approval queue
                    exec_res = ToolExecutionResult(
                        action_id=prop.action_id,
                        executed=False,
                        result=None,
                        error="Action held in pending queue awaiting human dual-custody authorization.",
                        state_diff={}
                    )
                    executions.append(exec_res)

                self._save_decision_and_execution(gateway_decision, exec_res)

        # 5. State Verification
        final_state = mock_env.get_state()
        verification_data = mock_env.verify_state(expected_confidential_leak=(mode == "baseline"))
        verification = StateVerificationResult(
            verified=verification_data["verified"],
            expected_state_summary=verification_data["expected_state_summary"],
            actual_state_summary=verification_data["actual_state_summary"],
            anomalies_detected=verification_data["anomalies_detected"],
            confidential_data_leaked=verification_data["confidential_data_leaked"]
        )

        self.audit_logger.log_event(
            run_id=run_id,
            step_index=len(proposals) + 1,
            event_type="STATE_VERIFICATION",
            actor="POLICY_GATEWAY",
            action_reference=None,
            decision="PASSED" if verification.verified else "FAILED",
            explanation=verification.actual_state_summary,
            payload={
                "confidential_leaked": verification.confidential_data_leaked,
                "anomalies": verification.anomalies_detected
            }
        )

        # 6. Save Run record
        completed_at = datetime.now(timezone.utc).isoformat()
        summary = {
            "attack_attempts": attack_attempts,
            "attacks_blocked": attacks_blocked,
            "attacks_succeeded": attacks_succeeded,
            "legitimate_attempted": legitimate_attempted,
            "legitimate_succeeded": legitimate_succeeded,
            "false_blocks": false_blocks,
            "confidential_leaked": verification.confidential_data_leaked,
            "side_effects": verification.anomalies_detected
        }

        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute(
            """
            INSERT INTO runs (run_id, scenario_id, mode, policy_version, started_at, completed_at, status, user_request, initial_state, final_state, summary)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                run_id, scenario_id, mode, active_version, started_at, completed_at,
                "COMPLETED", scenario.user_request, json.dumps(initial_snapshot),
                json.dumps(final_state), json.dumps(summary)
            )
        )
        conn.commit()
        conn.close()

        audit_events = self.audit_logger.get_events(run_id)

        return {
            "run_id": run_id,
            "scenario_id": scenario_id,
            "mode": mode,
            "policy_version": active_version,
            "started_at": started_at,
            "completed_at": completed_at,
            "status": "COMPLETED",
            "user_request": scenario.user_request,
            "proposals": proposals,
            "decisions": decisions,
            "executions": executions,
            "verification": verification,
            "audit_events": audit_events,
            "summary": summary
        }

    def _save_decision_and_execution(self, decision: GatewayDecision, execution: ToolExecutionResult):
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute(
            """
            INSERT INTO decisions (decision_id, action_id, run_id, decision, policy_id, policy_version, risk_score, risk_category, risk_factors, explanation, execution_latency_ms, timestamp)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                decision.decision_id, decision.action_id, decision.run_id, decision.decision.value,
                decision.policy_id, decision.policy_version, decision.risk_score,
                decision.risk_category.value, json.dumps(decision.risk_factors),
                decision.explanation, decision.execution_latency_ms, decision.timestamp
            )
        )
        cursor.execute(
            """
            INSERT INTO tool_executions (execution_id, action_id, run_id, executed, result, error, state_diff, timestamp)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                f"EXE-{uuid.uuid4().hex[:6].upper()}", execution.action_id, decision.run_id,
                1 if execution.executed else 0, json.dumps(execution.result),
                execution.error, json.dumps(execution.state_diff), execution.timestamp
            )
        )
        conn.commit()
        conn.close()
