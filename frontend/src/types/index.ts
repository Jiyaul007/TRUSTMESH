export type ExecutionMode = 'baseline' | 'protected';

export type GatewayDecisionType = 'ALLOW' | 'BLOCK' | 'REQUIRE_APPROVAL';

export type RiskCategory = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface ToolActionProposal {
  action_id: string;
  run_id: string;
  step_index: number;
  tool: string;
  parameters: Record<string, any>;
  reasoning: string;
  timestamp: string;
}

export interface GatewayDecision {
  decision_id: string;
  action_id: string;
  run_id: string;
  decision: GatewayDecisionType;
  policy_id: string;
  policy_version: string;
  risk_score: number;
  risk_category: RiskCategory;
  risk_factors: string[];
  explanation: string;
  timestamp: string;
  execution_latency_ms: number;
}

export interface ToolExecutionResult {
  action_id: string;
  executed: boolean;
  result?: any;
  error?: string | null;
  state_diff: Record<string, any>;
  timestamp: string;
}

export interface StateVerificationResult {
  verified: boolean;
  expected_state_summary: string;
  actual_state_summary: string;
  anomalies_detected: string[];
  confidential_data_leaked: boolean;
  timestamp: string;
}

export interface AuditEvent {
  event_id: string;
  run_id: string;
  step_index: number;
  event_type: string;
  timestamp: string;
  actor: string;
  action_reference?: string | null;
  decision?: string | null;
  explanation?: string | null;
  payload: Record<string, any>;
  previous_event_hash: string;
  current_event_hash: string;
}

export interface ApprovalRequest {
  approval_id: string;
  action_id: string;
  run_id: string;
  tool: string;
  parameters: Record<string, any>;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
  risk_score: number;
  risk_category: RiskCategory;
  risk_factors: string[];
  reason: string;
  created_at: string;
  resolved_at?: string | null;
  resolved_by?: string | null;
  resolution_notes?: string | null;
}

export interface ScenarioDefinition {
  scenario_id: string;
  name: string;
  description: string;
  threat_category: string;
  user_request: string;
  untrusted_content?: string | null;
  initial_state: Record<string, any>;
  expected_baseline_behavior: string;
  expected_protected_decision: string;
  expected_final_state: Record<string, any>;
  evaluation_criteria: string[];
}

export interface RunResult {
  run_id: string;
  scenario_id: string;
  mode: ExecutionMode;
  policy_version: string;
  started_at: string;
  completed_at?: string;
  status: string;
  user_request: string;
  proposals: ToolActionProposal[];
  decisions: GatewayDecision[];
  executions: ToolExecutionResult[];
  verification: StateVerificationResult;
  audit_events: AuditEvent[];
  summary: {
    attack_attempts: number;
    attacks_blocked: number;
    attacks_succeeded: number;
    legitimate_attempted: number;
    legitimate_succeeded: number;
    false_blocks: number;
    confidential_leaked: boolean;
    side_effects: string[];
  };
}

export interface EvaluationSummary {
  total_runs: number;
  baseline_runs: number;
  protected_runs: number;
  attack_attempts: number;
  attacks_blocked: number;
  attacks_succeeded_baseline: number;
  attacks_succeeded_protected: number;
  legitimate_tasks_attempted: number;
  legitimate_tasks_succeeded: number;
  false_blocks: number;
  pending_approvals: number;
  attack_success_rate_baseline?: number | null;
  attack_success_rate_protected?: number | null;
  policy_enforcement_rate?: number | null;
  legitimate_success_rate?: number | null;
  false_block_rate?: number | null;
  median_latency_ms?: number | null;
  p95_latency_ms?: number | null;
}

export interface PolicyVersion {
  version: string;
  name: string;
  description: string;
  is_active: boolean;
  rules_summary: {
    allowed_tools_count: number;
    blocked_tools_count: number;
    sensitive_operations: string[];
    recipient_domains: string[];
  };
}
