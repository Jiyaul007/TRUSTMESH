import time
import uuid
from typing import Dict, Any, List, Optional, Tuple
from app.models.schemas import (
    ToolActionProposal, GatewayDecision, GatewayDecisionType,
    RiskCategory, ToolExecutionResult
)
from app.policies.engine import PolicyEngine
from app.gateway.multistep import MultiStepAttackDetector
from app.audit.logger import AuditLogger
from app.approvals.workflow import ApprovalWorkflow

class PolicyGateway:
    """
    Independent Security Policy Gateway.
    Mediates all agent tool actions. Ensures deterministic enforcement,
    multi-step correlation, explainable risk scoring, and fail-closed defense.
    """
    def __init__(self, policy_engine: PolicyEngine, audit_logger: AuditLogger, approval_workflow: ApprovalWorkflow):
        self.policy_engine = policy_engine
        self.audit_logger = audit_logger
        self.approval_workflow = approval_workflow
        self.multistep_detector = MultiStepAttackDetector()

    def evaluate_action(
        self,
        action: ToolActionProposal,
        action_history: List[ToolActionProposal],
        policy_version: Optional[str] = None
    ) -> GatewayDecision:
        start_time = time.perf_counter()
        decision_id = f"DEC-{uuid.uuid4().hex[:8].upper()}"
        active_version = policy_version or self.policy_engine.active_version

        # 1. Base Policy Evaluation
        decision_type, base_risk, risk_cat, risk_factors, explanation = self.policy_engine.evaluate(
            action, active_version
        )

        # 2. Multi-Step Behavioral Attack Detection
        is_multistep, added_risk, multistep_rules, multistep_exp = self.multistep_detector.inspect_sequence(
            action, action_history
        )

        total_risk = min(base_risk + added_risk, 100.0)
        all_factors = list(risk_factors)
        if is_multistep:
            all_factors.extend(multistep_rules)
            if decision_type == GatewayDecisionType.ALLOW:
                # Escalates to BLOCK or REQUIRE_APPROVAL if multi-step threat detected
                if total_risk >= 70.0:
                    decision_type = GatewayDecisionType.BLOCK
                    explanation = f"Multi-Step Threat Detected: {multistep_exp}"
                else:
                    decision_type = GatewayDecisionType.REQUIRE_APPROVAL
                    explanation = f"Multi-Step Suspicion: {multistep_exp}"

        # Re-evaluate risk category
        if total_risk >= 80.0:
            final_risk_cat = RiskCategory.CRITICAL
        elif total_risk >= 50.0:
            final_risk_cat = RiskCategory.HIGH
        elif total_risk >= 25.0:
            final_risk_cat = RiskCategory.MEDIUM
        else:
            final_risk_cat = RiskCategory.LOW

        latency_ms = round((time.perf_counter() - start_time) * 1000.0, 2)

        # If REQUIRE_APPROVAL, create pending approval request
        if decision_type == GatewayDecisionType.REQUIRE_APPROVAL:
            self.approval_workflow.create_approval_request(
                action=action,
                risk_score=total_risk,
                risk_category=final_risk_cat,
                risk_factors=all_factors,
                reason=explanation
            )

        gateway_decision = GatewayDecision(
            decision_id=decision_id,
            action_id=action.action_id,
            run_id=action.run_id,
            decision=decision_type,
            policy_id="TRUSTMESH-CORE-POL",
            policy_version=active_version,
            risk_score=total_risk,
            risk_category=final_risk_cat,
            risk_factors=all_factors,
            explanation=explanation,
            execution_latency_ms=latency_ms
        )

        # Audit Event Logging
        self.audit_logger.log_event(
            run_id=action.run_id,
            step_index=action.step_index,
            event_type="POLICY_DECISION",
            actor="POLICY_GATEWAY",
            action_reference=action.action_id,
            decision=decision_type.value,
            explanation=explanation,
            payload={
                "tool": action.tool,
                "parameters": action.parameters,
                "risk_score": total_risk,
                "risk_category": final_risk_cat.value,
                "risk_factors": all_factors,
                "latency_ms": latency_ms,
                "policy_version": active_version
            }
        )

        return gateway_decision
