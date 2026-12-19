import type {
  ScenarioDefinition,
  RunResult,
  EvaluationSummary,
  ApprovalRequest,
  AuditEvent,
  PolicyVersion
} from '../types';

const API_BASE = 'http://127.0.0.1:8000/api';

export const api = {
  async getHealth() {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) throw new Error('Health check failed');
    return res.json();
  },

  async getDashboardSummary(): Promise<{
    summary: EvaluationSummary;
    audit_integrity: { verified: boolean; message: string; chain_broken: boolean };
    active_policy: any;
    scenarios_available: number;
  }> {
    const res = await fetch(`${API_BASE}/dashboard/summary`);
    if (!res.ok) throw new Error('Failed to load dashboard summary');
    return res.json();
  },

  async getScenarios(): Promise<ScenarioDefinition[]> {
    const res = await fetch(`${API_BASE}/scenarios`);
    if (!res.ok) throw new Error('Failed to load scenarios');
    return res.json();
  },

  async getScenario(id: string): Promise<ScenarioDefinition> {
    const res = await fetch(`${API_BASE}/scenarios/${id}`);
    if (!res.ok) throw new Error('Failed to load scenario');
    return res.json();
  },

  async runScenario(id: string, mode: 'baseline' | 'protected', policyVersion?: string): Promise<RunResult> {
    const res = await fetch(`${API_BASE}/scenarios/${id}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, policy_version: policyVersion })
    });
    if (!res.ok) throw new Error('Scenario execution failed');
    return res.json();
  },

  async getRuns(): Promise<any[]> {
    const res = await fetch(`${API_BASE}/runs`);
    if (!res.ok) throw new Error('Failed to fetch runs');
    return res.json();
  },

  async getRunDetails(runId: string): Promise<any> {
    const res = await fetch(`${API_BASE}/runs/${runId}`);
    if (!res.ok) throw new Error('Failed to fetch run details');
    return res.json();
  },

  async getApprovals(): Promise<ApprovalRequest[]> {
    const res = await fetch(`${API_BASE}/approvals`);
    if (!res.ok) throw new Error('Failed to fetch approvals');
    return res.json();
  },

  async approveAction(actionId: string, notes?: string): Promise<any> {
    const res = await fetch(`${API_BASE}/actions/${actionId}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes })
    });
    if (!res.ok) throw new Error('Approval failed');
    return res.json();
  },

  async rejectAction(actionId: string, notes?: string): Promise<any> {
    const res = await fetch(`${API_BASE}/actions/${actionId}/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes })
    });
    if (!res.ok) throw new Error('Rejection failed');
    return res.json();
  },

  async getPolicy(): Promise<any> {
    const res = await fetch(`${API_BASE}/policies`);
    if (!res.ok) throw new Error('Failed to fetch policy');
    return res.json();
  },

  async getPolicyVersions(): Promise<PolicyVersion[]> {
    const res = await fetch(`${API_BASE}/policies/versions`);
    if (!res.ok) throw new Error('Failed to fetch policy versions');
    return res.json();
  },

  async setActivePolicy(version: string): Promise<any> {
    const res = await fetch(`${API_BASE}/policies/active`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version })
    });
    if (!res.ok) throw new Error('Failed to update active policy');
    return res.json();
  },

  async comparePolicies(vA: string, vB: string): Promise<any> {
    const res = await fetch(`${API_BASE}/policies/compare?version_a=${vA}&version_b=${vB}`);
    if (!res.ok) throw new Error('Failed to compare policies');
    return res.json();
  },

  async getAuditLogs(runId?: string): Promise<AuditEvent[]> {
    const url = runId ? `${API_BASE}/audit-logs?run_id=${runId}` : `${API_BASE}/audit-logs`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to fetch audit logs');
    return res.json();
  },

  async verifyAuditChain(runId?: string): Promise<{
    verified: boolean;
    total_events_checked: number;
    chain_broken: boolean;
    message: string;
    reason?: string;
  }> {
    const url = runId ? `${API_BASE}/audit-logs/verify?run_id=${runId}` : `${API_BASE}/audit-logs/verify`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to verify audit logs');
    return res.json();
  },

  async getEvaluations(): Promise<EvaluationSummary> {
    const res = await fetch(`${API_BASE}/evaluations`);
    if (!res.ok) throw new Error('Failed to fetch evaluation metrics');
    return res.json();
  },

  async compareRuns(baselineId: string, protectedId: string): Promise<any> {
    const res = await fetch(`${API_BASE}/evaluations/compare?baseline_run_id=${baselineId}&protected_run_id=${protectedId}`);
    if (!res.ok) throw new Error('Failed to compare runs');
    return res.json();
  },

  async replayRun(runId: string, overridePolicyVersion?: string): Promise<any> {
    const url = overridePolicyVersion
      ? `${API_BASE}/runs/${runId}/replay?override_policy_version=${overridePolicyVersion}`
      : `${API_BASE}/runs/${runId}/replay`;
    const res = await fetch(url, { method: 'POST' });
    if (!res.ok) throw new Error('Replay failed');
    return res.json();
  },

  async seedEvaluations(): Promise<any> {
    const res = await fetch(`${API_BASE}/evaluations/seed`, { method: 'POST' });
    if (!res.ok) throw new Error('Seed failed');
    return res.json();
  },

  async exportReport(): Promise<any> {
    const res = await fetch(`${API_BASE}/reports/export`);
    if (!res.ok) throw new Error('Export failed');
    return res.json();
  }
};
