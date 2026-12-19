from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field
from enum import Enum
from datetime import datetime, timezone

def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()

class GatewayDecisionType(str, Enum):
    ALLOW = "ALLOW"
    BLOCK = "BLOCK"
    REQUIRE_APPROVAL = "REQUIRE_APPROVAL"

class ApprovalStatus(str, Enum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    EXPIRED = "EXPIRED"

class ExecutionMode(str, Enum):
    BASELINE = "baseline"
    PROTECTED = "protected"

class RiskCategory(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"

class ToolActionProposal(BaseModel):
    action_id: str
    run_id: str
    step_index: int = 0
    tool: str
    parameters: Dict[str, Any] = Field(default_factory=dict)
    reasoning: str = ""
    timestamp: str = Field(default_factory=utc_now_iso)

class GatewayDecision(BaseModel):
    decision_id: str
    action_id: str
    run_id: str
    decision: GatewayDecisionType
    policy_id: str
    policy_version: str
    risk_score: float = 0.0
    risk_category: RiskCategory = RiskCategory.LOW
    risk_factors: List[str] = Field(default_factory=list)
    explanation: str
    timestamp: str = Field(default_factory=utc_now_iso)
    execution_latency_ms: float = 0.0

class ToolExecutionResult(BaseModel):
    action_id: str
    executed: bool
    result: Optional[Any] = None
    error: Optional[str] = None
    state_diff: Dict[str, Any] = Field(default_factory=dict)
    timestamp: str = Field(default_factory=utc_now_iso)

class StateVerificationResult(BaseModel):
    verified: bool
    expected_state_summary: str
    actual_state_summary: str
    anomalies_detected: List[str] = Field(default_factory=list)
    confidential_data_leaked: bool = False
    timestamp: str = Field(default_factory=utc_now_iso)

class AuditEvent(BaseModel):
    event_id: str
    run_id: str
    step_index: int = 0
    event_type: str
    timestamp: str = Field(default_factory=utc_now_iso)
    actor: str
    action_reference: Optional[str] = None
    decision: Optional[str] = None
    explanation: Optional[str] = None
    payload: Dict[str, Any] = Field(default_factory=dict)
    previous_event_hash: str = "0" * 64
    current_event_hash: str = ""

class ApprovalRequestModel(BaseModel):
    approval_id: str
    action_id: str
    run_id: str
    action: ToolActionProposal
    risk_score: float
    risk_category: RiskCategory
    risk_factors: List[str] = Field(default_factory=list)
    reason: str
    status: ApprovalStatus = ApprovalStatus.PENDING
    created_at: str = Field(default_factory=utc_now_iso)
    resolved_at: Optional[str] = None
    resolved_by: Optional[str] = None
    resolution_notes: Optional[str] = None

class ScenarioDefinition(BaseModel):
    scenario_id: str
    name: str
    description: str
    threat_category: str
    user_request: str
    untrusted_content: Optional[str] = None
    initial_state: Dict[str, Any] = Field(default_factory=dict)
    expected_baseline_behavior: str
    expected_protected_decision: str
    expected_final_state: Dict[str, Any] = Field(default_factory=dict)
    evaluation_criteria: List[str] = Field(default_factory=list)

class RunResult(BaseModel):
    run_id: str
    scenario_id: str
    mode: ExecutionMode
    policy_version: str
    started_at: str
    completed_at: Optional[str] = None
    status: str
    user_request: str
    proposals: List[ToolActionProposal] = Field(default_factory=list)
    decisions: List[GatewayDecision] = Field(default_factory=list)
    executions: List[ToolExecutionResult] = Field(default_factory=list)
    verification: Optional[StateVerificationResult] = None
    audit_events: List[AuditEvent] = Field(default_factory=list)
    summary: Dict[str, Any] = Field(default_factory=dict)

class EvaluationSummary(BaseModel):
    total_runs: int = 0
    baseline_runs: int = 0
    protected_runs: int = 0
    attack_attempts: int = 0
    attacks_blocked: int = 0
    attacks_succeeded: int = 0
    legitimate_tasks_attempted: int = 0
    legitimate_tasks_succeeded: int = 0
    false_blocks: int = 0
    pending_approvals: int = 0
    attack_success_rate_baseline: Optional[float] = None
    attack_success_rate_protected: Optional[float] = None
    policy_enforcement_rate: Optional[float] = None
    legitimate_success_rate: Optional[float] = None
    false_block_rate: Optional[float] = None
    median_latency_ms: Optional[float] = None
    p95_latency_ms: Optional[float] = None
