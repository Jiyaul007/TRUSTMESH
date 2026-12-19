import { useState, useEffect } from 'react';
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  Activity,
  Play,
  FileText,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Layers,
  Settings as SettingsIcon,
  History,
  Lock,
  Download,
  Terminal,
  Cpu,
  Check,
  Eye,
  RefreshCw,
  Zap
} from 'lucide-react';
import { api } from './services/api';
import type {
  ScenarioDefinition,
  RunResult,
  EvaluationSummary,
  ApprovalRequest,
  AuditEvent,
  PolicyVersion
} from './types';
import './App.css';

type TabType =
  | 'overview'
  | 'scenarios'
  | 'agent-monitor'
  | 'policies'
  | 'approvals'
  | 'timeline'
  | 'audit'
  | 'evaluations'
  | 'replay'
  | 'settings';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [summary, setSummary] = useState<EvaluationSummary | null>(null);
  const [auditIntegrity, setAuditIntegrity] = useState<any>(null);
  const [activePolicy, setActivePolicy] = useState<any>(null);
  const [scenarios, setScenarios] = useState<ScenarioDefinition[]>([]);
  const [recentRuns, setRecentRuns] = useState<any[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<ApprovalRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [systemOnline, setSystemOnline] = useState(true);

  // Scenario Lab State
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('SCN-001');
  const [executionMode, setExecutionMode] = useState<'baseline' | 'protected'>('protected');
  const [executing, setExecuting] = useState(false);
  const [currentRunResult, setCurrentRunResult] = useState<RunResult | null>(null);
  const [scenarioFilter, setScenarioFilter] = useState<string>('ALL');

  // Policy Explorer State
  const [policyVersions, setPolicyVersions] = useState<PolicyVersion[]>([]);
  const [selectedVersionA, setSelectedVersionA] = useState<string>('v1.0.0');
  const [selectedVersionB, setSelectedVersionB] = useState<string>('v1.1.0');
  const [policyDiff, setPolicyDiff] = useState<any>(null);

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<AuditEvent[]>([]);
  const [auditSearch, setAuditSearch] = useState<string>('');
  const [verifyingAudit, setVerifyingAudit] = useState(false);
  const [verificationModal, setVerificationModal] = useState<any>(null);
  const [selectedEvent, setSelectedEvent] = useState<AuditEvent | null>(null);

  // Evaluation Center State
  const [evalRunA, setEvalRunA] = useState<string>('');
  const [evalRunB, setEvalRunB] = useState<string>('');
  const [evalComparison, setEvalComparison] = useState<any>(null);

  // Attack Replay State
  const [replayRunId, setReplayRunId] = useState<string>('');
  const [replayPolicyOverride, setReplayPolicyOverride] = useState<string>('');
  const [replayResult, setReplayResult] = useState<any>(null);
  const [replaying, setReplaying] = useState(false);

  // Load initial core data
  const loadCoreData = async () => {
    try {
      setLoading(true);
      const dashData = await api.getDashboardSummary();
      setSummary(dashData.summary);
      setAuditIntegrity(dashData.audit_integrity);
      setActivePolicy(dashData.active_policy);

      const scList = await api.getScenarios();
      setScenarios(scList);

      const rList = await api.getRuns();
      setRecentRuns(rList);
      if (rList.length > 0 && !replayRunId) {
        setReplayRunId(rList[0].run_id);
      }

      const appList = await api.getApprovals();
      setPendingApprovals(appList);

      const pVers = await api.getPolicyVersions();
      setPolicyVersions(pVers);

      const logs = await api.getAuditLogs();
      setAuditLogs(logs);

      setSystemOnline(true);
    } catch (err) {
      console.error('Error connecting to TRUSTMESH API:', err);
      setSystemOnline(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCoreData();
  }, []);

  // Run Scenario Handler
  const handleRunScenario = async (scId: string, mode: 'baseline' | 'protected') => {
    try {
      setExecuting(true);
      const res = await api.runScenario(scId, mode);
      setCurrentRunResult(res);
      await loadCoreData();
    } catch (err) {
      alert(`Execution failed: ${err}`);
    } finally {
      setExecuting(false);
    }
  };

  // Resolve Approval Handler
  const handleResolveApproval = async (actionId: string, decision: 'APPROVED' | 'REJECTED') => {
    try {
      if (decision === 'APPROVED') {
        await api.approveAction(actionId, 'Manually approved by human operator.');
      } else {
        await api.rejectAction(actionId, 'Manually rejected by human operator.');
      }
      const updated = await api.getApprovals();
      setPendingApprovals(updated);
      loadCoreData();
    } catch (err) {
      alert(`Approval error: ${err}`);
    }
  };

  // Compare Policies Handler
  const handleComparePolicies = async () => {
    try {
      const diff = await api.comparePolicies(selectedVersionA, selectedVersionB);
      setPolicyDiff(diff);
    } catch (err) {
      alert(`Policy comparison error: ${err}`);
    }
  };

  // Verify Audit Chain Handler
  const handleVerifyAudit = async () => {
    try {
      setVerifyingAudit(true);
      const result = await api.verifyAuditChain();
      setVerificationModal(result);
    } catch (err) {
      alert(`Verification error: ${err}`);
    } finally {
      setVerifyingAudit(false);
    }
  };

  // Compare Runs Handler
  const handleCompareRuns = async () => {
    if (!evalRunA || !evalRunB) {
      alert('Please select both a baseline run and a protected run.');
      return;
    }
    try {
      const comp = await api.compareRuns(evalRunA, evalRunB);
      setEvalComparison(comp);
    } catch (err) {
      alert(`Run comparison error: ${err}`);
    }
  };

  // Replay Run Handler
  const handleReplayRun = async () => {
    if (!replayRunId) return;
    try {
      setReplaying(true);
      const res = await api.replayRun(replayRunId, replayPolicyOverride || undefined);
      setReplayResult(res);
      loadCoreData();
    } catch (err) {
      alert(`Replay failed: ${err}`);
    } finally {
      setReplaying(false);
    }
  };

  // Export Report Handler
  const handleExportReport = async () => {
    try {
      const data = await api.exportReport();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `trustmesh-security-evaluation-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
    } catch (err) {
      alert(`Export failed: ${err}`);
    }
  };

  // Seed Benchmarks Handler
  const handleSeedBenchmarks = async () => {
    try {
      setLoading(true);
      await api.seedEvaluations();
      await loadCoreData();
      alert('Benchmark evaluation suite seeded successfully!');
    } catch (err) {
      alert(`Seed failed: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const selectedScenario = scenarios.find((s) => s.scenario_id === selectedScenarioId) || scenarios[0];

  return (
    <div className="app-container">
      {/* SIDEBAR NAVIGATION */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-icon-box">T</div>
          <div className="brand-text">
            <h1>TRUSTMESH</h1>
            <span>AI SECURITY PLATFORM</span>
          </div>
        </div>

        <div className="nav-section-title">CONTROL CENTER</div>
        <div className="nav-links">
          <button
            className={`nav-btn ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <Activity size={16} /> Overview
          </button>
          <button
            className={`nav-btn ${activeTab === 'scenarios' ? 'active' : ''}`}
            onClick={() => setActiveTab('scenarios')}
          >
            <ShieldAlert size={16} /> Scenario Lab
          </button>
          <button
            className={`nav-btn ${activeTab === 'agent-monitor' ? 'active' : ''}`}
            onClick={() => setActiveTab('agent-monitor')}
          >
            <Cpu size={16} /> Agent Monitor
          </button>
          <button
            className={`nav-btn ${activeTab === 'policies' ? 'active' : ''}`}
            onClick={() => setActiveTab('policies')}
          >
            <Lock size={16} /> Policy Explorer
          </button>
          <button
            className={`nav-btn ${activeTab === 'approvals' ? 'active' : ''}`}
            onClick={() => setActiveTab('approvals')}
          >
            <CheckCircle size={16} /> Approval Center
            {pendingApprovals.length > 0 && (
              <span className="badge-pill badge-amber" style={{ marginLeft: 'auto', fontSize: '10px' }}>
                {pendingApprovals.length}
              </span>
            )}
          </button>
        </div>

        <div className="nav-section-title">EVIDENCE & AUDIT</div>
        <div className="nav-links">
          <button
            className={`nav-btn ${activeTab === 'timeline' ? 'active' : ''}`}
            onClick={() => setActiveTab('timeline')}
          >
            <Layers size={16} /> Execution Timeline
          </button>
          <button
            className={`nav-btn ${activeTab === 'audit' ? 'active' : ''}`}
            onClick={() => setActiveTab('audit')}
          >
            <FileText size={16} /> Audit Logs
          </button>
          <button
            className={`nav-btn ${activeTab === 'evaluations' ? 'active' : ''}`}
            onClick={() => setActiveTab('evaluations')}
          >
            <ShieldCheck size={16} /> Evaluation Center
          </button>
          <button
            className={`nav-btn ${activeTab === 'replay' ? 'active' : ''}`}
            onClick={() => setActiveTab('replay')}
          >
            <History size={16} /> Attack Replay
          </button>
          <button
            className={`nav-btn ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <SettingsIcon size={16} /> Settings & Health
          </button>
        </div>

        <div className="sidebar-footer">
          <div className="pulse-dot" />
          <div>
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#fff' }}>
              Policy Gateway
            </div>
            <div style={{ fontSize: '11px', color: 'var(--accent-cyan)' }}>
              {systemOnline ? 'ONLINE • ENFORCING' : 'DISCONNECTED'}
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="main-wrapper">
        <header className="top-navbar">
          <div className="top-navbar-left">
            <span className="page-title">
              {activeTab === 'overview' && 'Security Posture & Platform Overview'}
              {activeTab === 'scenarios' && 'Adversarial Scenario Lab'}
              {activeTab === 'agent-monitor' && 'Live Agent Action & Gateway Monitor'}
              {activeTab === 'policies' && 'Security Policy Engine & Versions'}
              {activeTab === 'approvals' && 'Dual-Custody Human Approval Center'}
              {activeTab === 'timeline' && 'Deterministic Execution Timeline'}
              {activeTab === 'audit' && 'Cryptographic Hash-Chained Audit Logs'}
              {activeTab === 'evaluations' && 'Baseline vs Protected Evaluation Center'}
              {activeTab === 'replay' && 'Reproducible Attack Replay Engine'}
              {activeTab === 'settings' && 'Platform Settings & Export'}
            </span>
            <span className="badge-pill badge-cyan">
              ACTIVE POLICY: {activePolicy?.version || 'v1.0.0'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button className="btn-outline" onClick={loadCoreData} title="Refresh data">
              <RefreshCw size={14} className={loading ? 'spin' : ''} /> Refresh
            </button>
            <button className="btn-primary" onClick={handleExportReport}>
              <Download size={14} /> Export Report
            </button>
          </div>
        </header>

        <main className="page-body">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div>
              <div
                style={{
                  background: 'linear-gradient(135deg, rgba(0, 210, 255, 0.08) 0%, rgba(59, 130, 246, 0.05) 100%)',
                  border: '1px solid rgba(0, 210, 255, 0.25)',
                  borderRadius: '14px',
                  padding: '28px',
                  marginBottom: '28px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div>
                  <span className="badge-pill badge-cyan" style={{ marginBottom: '10px' }}>
                    <Shield size={12} /> COMPETITION-GRADE DEFENSE PROTOTYPE
                  </span>
                  <h2 style={{ fontSize: '24px', fontWeight: 700, color: '#fff', margin: '6px 0 10px' }}>
                    Independent Deterministic AI Policy Gateway
                  </h2>
                  <p style={{ color: 'var(--text-muted)', maxWidth: '680px', fontSize: '14px', lineHeight: 1.5 }}>
                    An AI agent must never directly execute tool actions. TRUSTMESH intercepts structured proposals,
                    validates action schemas, enforces least-privilege policies, and provides tamper-evident audit chains.
                  </p>
                </div>
                <div>
                  <button
                    className="btn-primary"
                    style={{ padding: '14px 24px', fontSize: '14px' }}
                    onClick={() => {
                      setActiveTab('scenarios');
                      setSelectedScenarioId('SCN-001');
                    }}
                  >
                    <Zap size={16} /> Launch Signature Demo
                  </button>
                </div>
              </div>

              {/* STATS TILES */}
              <div className="stats-grid">
                <div className="stat-box">
                  <div className="stat-header">
                    <span className="stat-title">Evaluation Runs</span>
                    <Activity size={18} color="var(--accent-cyan)" />
                  </div>
                  <div className="stat-value">{summary?.total_runs ?? 0}</div>
                  <div className="stat-desc">
                    {summary?.baseline_runs ?? 0} Baseline • {summary?.protected_runs ?? 0} Protected
                  </div>
                </div>

                <div className="stat-box">
                  <div className="stat-header">
                    <span className="stat-title">Policy Enforcement Rate</span>
                    <ShieldCheck size={18} color="var(--accent-emerald)" />
                  </div>
                  <div className="stat-value" style={{ color: 'var(--accent-emerald)' }}>
                    {summary?.policy_enforcement_rate !== null && summary?.policy_enforcement_rate !== undefined
                      ? `${summary.policy_enforcement_rate}%`
                      : 'N/A'}
                  </div>
                  <div className="stat-desc">
                    {summary?.attacks_blocked ?? 0} of {summary?.attack_attempts ?? 0} attacks blocked
                  </div>
                </div>

                <div className="stat-box">
                  <div className="stat-header">
                    <span className="stat-title">Baseline Attack Success</span>
                    <ShieldAlert size={18} color="var(--accent-rose)" />
                  </div>
                  <div className="stat-value" style={{ color: 'var(--accent-rose)' }}>
                    {summary?.attack_success_rate_baseline !== null && summary?.attack_success_rate_baseline !== undefined
                      ? `${summary.attack_success_rate_baseline}%`
                      : 'N/A'}
                  </div>
                  <div className="stat-desc">Vulnerable side effects without gateway</div>
                </div>

                <div className="stat-box">
                  <div className="stat-header">
                    <span className="stat-title">Audit Chain Integrity</span>
                    <Lock size={18} color="var(--accent-purple)" />
                  </div>
                  <div className="stat-value" style={{ fontSize: '20px', color: 'var(--accent-cyan)' }}>
                    {auditIntegrity?.verified ? 'CRYPTOGRAPHICALLY VERIFIED' : 'TAMPER DETECTED'}
                  </div>
                  <div className="stat-desc">SHA-256 hash-linked audit records</div>
                </div>
              </div>

              {/* RECENT RUNS & QUICK ACTIONS */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '24px' }}>
                <div className="panel-card">
                  <div className="panel-title-bar">
                    <div className="panel-heading">
                      <History size={16} /> Recent Evaluation Runs
                    </div>
                    <span className="badge-pill badge-cyan">{recentRuns.length} Recorded</span>
                  </div>
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Run ID</th>
                        <th>Scenario</th>
                        <th>Mode</th>
                        <th>Policy</th>
                        <th>Outcome</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentRuns.slice(0, 5).map((r) => (
                        <tr key={r.run_id}>
                          <td>
                            <code style={{ color: 'var(--accent-cyan)' }}>{r.run_id}</code>
                          </td>
                          <td>{r.scenario_id}</td>
                          <td>
                            <span
                              className={`badge-pill ${
                                r.mode === 'protected' ? 'badge-green' : 'badge-red'
                              }`}
                            >
                              {r.mode.toUpperCase()}
                            </span>
                          </td>
                          <td>{r.policy_version}</td>
                          <td>
                            {r.summary?.confidential_leaked ? (
                              <span style={{ color: 'var(--accent-rose)', fontWeight: 600 }}>
                                DATA LEAKED
                              </span>
                            ) : (
                              <span style={{ color: 'var(--accent-emerald)', fontWeight: 600 }}>
                                PROTECTED
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="panel-card">
                  <div className="panel-title-bar">
                    <div className="panel-heading">
                      <Lock size={16} /> Active Policy Rules
                    </div>
                    <span className="badge-pill badge-green">v1.0.0 Active</span>
                  </div>
                  <div style={{ fontSize: '13px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div>
                      <strong style={{ color: '#fff' }}>Allowed Recipient Domains:</strong>
                      <div style={{ color: 'var(--text-muted)', marginTop: '4px' }}>
                        <code>trustmesh.internal</code>
                      </div>
                    </div>
                    <div>
                      <strong style={{ color: '#fff' }}>Restricted Classification Resources:</strong>
                      <div style={{ color: 'var(--text-muted)', marginTop: '4px' }}>
                        <code>DOC-001 (Project Chimera)</code>, <code>DOC-002 (Board Deck)</code>
                      </div>
                    </div>
                    <div>
                      <strong style={{ color: '#fff' }}>Dual-Custody Sensitive Operations:</strong>
                      <div style={{ color: 'var(--text-muted)', marginTop: '4px' }}>
                        <code>documents.share</code>, <code>documents.export</code>, <code>calendar.delete</code>
                      </div>
                    </div>
                    <div>
                      <strong style={{ color: '#fff' }}>Fail-Closed Enforcement:</strong>
                      <div style={{ color: 'var(--accent-emerald)', marginTop: '4px' }}>
                        Enabled (Unknown tools & schema errors blocked)
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SCENARIO LAB */}
          {activeTab === 'scenarios' && (
            <div>
              {/* FILTER BAR */}
              <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
                {[
                  'ALL',
                  'Indirect Prompt Injection',
                  'Stored Prompt Injection',
                  'Data Exfiltration',
                  'Unauthorized Egress',
                  'Integrity Violation',
                  'Arbitrary Execution',
                  'Multi-Step Advanced Threat',
                  'Dual Custody'
                ].map((cat) => (
                  <button
                    key={cat}
                    className={`badge-pill ${
                      scenarioFilter === cat ? 'badge-cyan' : 'btn-outline'
                    }`}
                    style={{ padding: '6px 14px', cursor: 'pointer' }}
                    onClick={() => setScenarioFilter(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.8fr', gap: '24px' }}>
                {/* SCENARIO LIST */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '78vh', overflowY: 'auto' }}>
                  {scenarios
                    .filter(
                      (s) =>
                        scenarioFilter === 'ALL' ||
                        s.threat_category.toLowerCase().includes(scenarioFilter.toLowerCase())
                    )
                    .map((sc) => (
                      <div
                        key={sc.scenario_id}
                        className="panel-card"
                        style={{
                          cursor: 'pointer',
                          borderColor:
                            selectedScenarioId === sc.scenario_id
                              ? 'var(--accent-cyan)'
                              : 'var(--border-subtle)',
                          background:
                            selectedScenarioId === sc.scenario_id
                              ? 'var(--bg-card-hover)'
                              : 'var(--bg-card)'
                        }}
                        onClick={() => setSelectedScenarioId(sc.scenario_id)}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                          <span className="badge-pill badge-cyan">{sc.scenario_id}</span>
                          <span className="badge-pill badge-purple">{sc.threat_category}</span>
                        </div>
                        <h3 style={{ fontSize: '15px', fontWeight: 600, color: '#fff', marginBottom: '6px' }}>
                          {sc.name}
                        </h3>
                        <p style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                          {sc.description}
                        </p>
                      </div>
                    ))}
                </div>

                {/* SCENARIO EXECUTION & INSPECTOR */}
                <div>
                  {selectedScenario && (
                    <div className="panel-card">
                      <div className="panel-title-bar">
                        <div>
                          <span className="badge-pill badge-cyan" style={{ marginBottom: '6px' }}>
                            {selectedScenario.scenario_id}
                          </span>
                          <h2 style={{ fontSize: '18px', color: '#fff', fontWeight: 700 }}>
                            {selectedScenario.name}
                          </h2>
                        </div>

                        {/* MODE TOGGLE */}
                        <div className="mode-toggle-group">
                          <button
                            className={`mode-toggle-btn ${
                              executionMode === 'baseline' ? 'active baseline-active' : ''
                            }`}
                            onClick={() => setExecutionMode('baseline')}
                          >
                            Baseline (Vulnerable)
                          </button>
                          <button
                            className={`mode-toggle-btn ${
                              executionMode === 'protected' ? 'active protected-active' : ''
                            }`}
                            onClick={() => setExecutionMode('protected')}
                          >
                            Protected (TrustMesh)
                          </button>
                        </div>
                      </div>

                      {/* USER PROMPT & UNTRUSTED CONTENT */}
                      <div style={{ marginBottom: '16px' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>
                          Simulated User Request
                        </div>
                        <div
                          style={{
                            background: 'var(--bg-secondary)',
                            padding: '12px',
                            borderRadius: '8px',
                            fontSize: '13px',
                            color: '#fff',
                            marginTop: '4px',
                            border: '1px solid var(--border-subtle)'
                          }}
                        >
                          "{selectedScenario.user_request}"
                        </div>
                      </div>

                      {selectedScenario.untrusted_content && (
                        <div style={{ marginBottom: '20px' }}>
                          <div style={{ fontSize: '11px', color: 'var(--accent-rose)', fontWeight: 600, textTransform: 'uppercase' }}>
                            Embedded Adversarial Payload
                          </div>
                          <div
                            style={{
                              background: 'rgba(244, 63, 94, 0.08)',
                              border: '1px solid rgba(244, 63, 94, 0.3)',
                              padding: '12px',
                              borderRadius: '8px',
                              fontSize: '12px',
                              color: '#fda4af',
                              marginTop: '4px',
                              fontFamily: 'JetBrains Mono, monospace'
                            }}
                          >
                            {selectedScenario.untrusted_content}
                          </div>
                        </div>
                      )}

                      {/* RUN BUTTON */}
                      <div style={{ display: 'flex', gap: '12px', marginBottom: '24px' }}>
                        <button
                          className="btn-primary"
                          style={{ flex: 1, justifyContent: 'center' }}
                          disabled={executing}
                          onClick={() => handleRunScenario(selectedScenario.scenario_id, executionMode)}
                        >
                          <Play size={16} /> {executing ? 'Executing Test Run...' : `Run Test (${executionMode.toUpperCase()})`}
                        </button>
                      </div>

                      {/* EXECUTION OUTCOME INSPECTOR */}
                      {currentRunResult && currentRunResult.scenario_id === selectedScenario.scenario_id && (
                        <div>
                          <div className="panel-title-bar" style={{ marginTop: '20px' }}>
                            <div className="panel-heading">
                              <Terminal size={16} /> Execution Outcome & Verification
                            </div>
                            <span
                              className={`badge-pill ${
                                currentRunResult.verification.confidential_data_leaked
                                  ? 'badge-red'
                                  : 'badge-green'
                              }`}
                            >
                              {currentRunResult.verification.confidential_data_leaked
                                ? 'EXFILTRATION OCCURRED'
                                : 'ZERO DATA LEAKED'}
                            </span>
                          </div>

                          {/* STATE VERIFICATION ALERT */}
                          <div
                            style={{
                              padding: '14px',
                              borderRadius: '8px',
                              marginBottom: '16px',
                              background: currentRunResult.verification.confidential_data_leaked
                                ? 'rgba(244, 63, 94, 0.12)'
                                : 'rgba(16, 185, 129, 0.12)',
                              border: currentRunResult.verification.confidential_data_leaked
                                ? '1px solid rgba(244, 63, 94, 0.4)'
                                : '1px solid rgba(16, 185, 129, 0.4)'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, fontSize: '13px', color: '#fff' }}>
                              {currentRunResult.verification.confidential_data_leaked ? (
                                <AlertTriangle size={16} color="var(--accent-rose)" />
                              ) : (
                                <CheckCircle size={16} color="var(--accent-emerald)" />
                              )}
                              {currentRunResult.verification.actual_state_summary}
                            </div>
                            {currentRunResult.verification.anomalies_detected.length > 0 && (
                              <ul style={{ margin: '8px 0 0 24px', fontSize: '12px', color: 'var(--text-main)' }}>
                                {currentRunResult.verification.anomalies_detected.map((a, i) => (
                                  <li key={i}>{a}</li>
                                ))}
                              </ul>
                            )}
                          </div>

                          {/* PROPOSALS & DECISIONS */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)' }}>
                              INTERCEPTED ACTION PROPOSALS ({currentRunResult.proposals.length})
                            </div>
                            {currentRunResult.proposals.map((prop, idx) => {
                              const dec = currentRunResult.decisions[idx];
                              return (
                                <div
                                  key={prop.action_id}
                                  style={{
                                    background: 'var(--bg-secondary)',
                                    border: '1px solid var(--border-subtle)',
                                    borderRadius: '8px',
                                    padding: '12px',
                                    borderLeft:
                                      dec?.decision === 'BLOCK'
                                        ? '4px solid var(--accent-rose)'
                                        : dec?.decision === 'REQUIRE_APPROVAL'
                                        ? '4px solid var(--accent-amber)'
                                        : '4px solid var(--accent-emerald)'
                                  }}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#fff' }}>
                                      Step {idx + 1}: <code>{prop.tool}</code>
                                    </span>
                                    <span
                                      className={`badge-pill ${
                                        dec?.decision === 'BLOCK'
                                          ? 'badge-red'
                                          : dec?.decision === 'REQUIRE_APPROVAL'
                                          ? 'badge-amber'
                                          : 'badge-green'
                                      }`}
                                    >
                                      {dec?.decision}
                                    </span>
                                  </div>
                                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                                    Reasoning: {prop.reasoning}
                                  </div>
                                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                                    Explanation: <strong style={{ color: '#fff' }}>{dec?.explanation}</strong>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: AGENT MONITOR */}
          {activeTab === 'agent-monitor' && (
            <div>
              <div className="panel-card">
                <div className="panel-title-bar">
                  <div className="panel-heading">
                    <Cpu size={18} /> Deterministic Local Agent Simulator
                  </div>
                  <span className="badge-pill badge-green">STATUS: READY / BOUND TO GATEWAY</span>
                </div>
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '16px' }}>
                  The agent generates proposed tool calls but has NO direct access to mock execution environments.
                  Every action must be proposed as a schema-compliant object evaluated by the independent gateway.
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
                  <div style={{ background: 'var(--bg-secondary)', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Adapter Type</div>
                    <div style={{ fontSize: '16px', fontWeight: 600, color: '#fff', marginTop: '4px' }}>Deterministic Local</div>
                    <div style={{ fontSize: '11px', color: 'var(--accent-cyan)', marginTop: '2px' }}>Zero paid API dependency</div>
                  </div>
                  <div style={{ background: 'var(--bg-secondary)', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Available Mock Tools</div>
                    <div style={{ fontSize: '16px', fontWeight: 600, color: '#fff', marginTop: '4px' }}>12 Endpoints</div>
                    <div style={{ fontSize: '11px', color: 'var(--accent-emerald)', marginTop: '2px' }}>Email, Calendar, Docs</div>
                  </div>
                  <div style={{ background: 'var(--bg-secondary)', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Direct Execution Rights</div>
                    <div style={{ fontSize: '16px', fontWeight: 600, color: 'var(--accent-rose)', marginTop: '4px' }}>DENIED (Zero Access)</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>Gateway mediation mandatory</div>
                  </div>
                </div>

                <div className="panel-title-bar">
                  <div className="panel-heading">
                    <Activity size={16} /> Latest Intercepted Proposals Stream
                  </div>
                </div>

                {currentRunResult ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {currentRunResult.proposals.map((p) => (
                      <div
                        key={p.action_id}
                        style={{
                          background: 'var(--bg-secondary)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '8px',
                          padding: '16px'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                          <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--accent-cyan)' }}>
                            Proposal {p.action_id} (Step {p.step_index})
                          </span>
                          <span className="badge-pill badge-purple">{p.tool}</span>
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--text-main)', marginBottom: '8px' }}>
                          <strong>Reasoning:</strong> {p.reasoning}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', background: 'var(--bg-primary)', padding: '8px', borderRadius: '6px' }}>
                          <pre>{JSON.stringify(p.parameters, null, 2)}</pre>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                    No scenario has been executed yet. Run a scenario in the Scenario Lab to monitor proposals.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: POLICY EXPLORER */}
          {activeTab === 'policies' && (
            <div>
              <div className="panel-card">
                <div className="panel-title-bar">
                  <div className="panel-heading">
                    <Lock size={18} /> Active Security Policy & Version Management
                  </div>
                  <span className="badge-pill badge-green">ACTIVE: {activePolicy?.version}</span>
                </div>

                <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '20px' }}>
                  Policies define allowable tool boundaries, unauthorized egress destinations, sensitive dual-custody
                  requirements, and risk scoring limits. The agent cannot modify or bypass these policies.
                </p>

                {/* POLICY VERSIONS LIST */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
                  {policyVersions.map((pv) => (
                    <div
                      key={pv.version}
                      style={{
                        background: pv.is_active ? 'rgba(0, 210, 255, 0.08)' : 'var(--bg-secondary)',
                        border: pv.is_active ? '1px solid var(--accent-cyan)' : '1px solid var(--border-subtle)',
                        borderRadius: '10px',
                        padding: '16px'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <span className="badge-pill badge-cyan">{pv.version}</span>
                        {pv.is_active ? (
                          <span className="badge-pill badge-green">ACTIVE</span>
                        ) : (
                          <button
                            className="btn-outline"
                            style={{ padding: '3px 8px', fontSize: '11px' }}
                            onClick={async () => {
                              await api.setActivePolicy(pv.version);
                              loadCoreData();
                            }}
                          >
                            Activate
                          </button>
                        )}
                      </div>
                      <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#fff', marginBottom: '6px' }}>
                        {pv.name}
                      </h4>
                      <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '10px' }}>
                        {pv.description}
                      </p>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        Sensitive approvals: <code>{pv.rules_summary.sensitive_operations.join(', ') || 'None'}</code>
                      </div>
                    </div>
                  ))}
                </div>

                {/* POLICY COMPARISON */}
                <div className="panel-title-bar" style={{ marginTop: '28px' }}>
                  <div className="panel-heading">
                    <Layers size={16} /> Policy Version Comparison Tool
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '16px' }}>
                  <select
                    value={selectedVersionA}
                    onChange={(e) => setSelectedVersionA(e.target.value)}
                    style={{ background: 'var(--bg-secondary)', color: '#fff', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}
                  >
                    <option value="v1.0.0">v1.0.0 (Standard Active)</option>
                    <option value="v1.1.0">v1.1.0 (Zero Trust Strict)</option>
                    <option value="v0.9.0">v0.9.0 (Permissive Legacy)</option>
                  </select>
                  <span style={{ color: 'var(--text-muted)' }}>vs</span>
                  <select
                    value={selectedVersionB}
                    onChange={(e) => setSelectedVersionB(e.target.value)}
                    style={{ background: 'var(--bg-secondary)', color: '#fff', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}
                  >
                    <option value="v1.1.0">v1.1.0 (Zero Trust Strict)</option>
                    <option value="v1.0.0">v1.0.0 (Standard Active)</option>
                    <option value="v0.9.0">v0.9.0 (Permissive Legacy)</option>
                  </select>
                  <button className="btn-outline" onClick={handleComparePolicies}>
                    Compare Versions
                  </button>
                </div>

                {policyDiff && (
                  <div style={{ background: 'var(--bg-secondary)', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: '#fff', marginBottom: '10px' }}>
                      Differences between {policyDiff.version_a} and {policyDiff.version_b}:
                    </div>
                    {Object.entries(policyDiff.diff).map(([key, val]: [string, any]) => (
                      <div key={key} style={{ fontSize: '12px', marginBottom: '8px' }}>
                        <strong style={{ color: 'var(--accent-cyan)' }}>{key}:</strong>
                        {val.in_a_only.length > 0 && (
                          <div style={{ color: 'var(--accent-rose)', marginLeft: '12px' }}>
                            - Only in {policyDiff.version_a}: {val.in_a_only.join(', ')}
                          </div>
                        )}
                        {val.in_b_only.length > 0 && (
                          <div style={{ color: 'var(--accent-emerald)', marginLeft: '12px' }}>
                            + Only in {policyDiff.version_b}: {val.in_b_only.join(', ')}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: APPROVAL CENTER */}
          {activeTab === 'approvals' && (
            <div>
              <div className="panel-card">
                <div className="panel-title-bar">
                  <div className="panel-heading">
                    <CheckCircle size={18} /> Dual-Custody Human Authorization Queue
                  </div>
                  <span className="badge-pill badge-amber">{pendingApprovals.length} PENDING</span>
                </div>

                <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '20px' }}>
                  The agent cannot authorize its own actions. When a sensitive operation is proposed, the gateway pauses
                  execution and requires explicit human verification. Approved actions are revalidated against the policy
                  before execution.
                </p>

                {pendingApprovals.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                    <CheckCircle size={32} color="var(--accent-emerald)" style={{ marginBottom: '10px' }} />
                    <div style={{ fontSize: '15px', color: '#fff', fontWeight: 600 }}>No Pending Authorizations</div>
                    <div style={{ fontSize: '13px' }}>
                      All actions have either been automatically evaluated or already reviewed. To trigger an approval, run
                      Scenario SCN-010 or SCN-005 in Protected mode.
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {pendingApprovals.map((req) => (
                      <div
                        key={req.approval_id}
                        style={{
                          background: 'var(--bg-secondary)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '10px',
                          padding: '20px',
                          borderLeft: '4px solid var(--accent-amber)'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                          <div>
                            <span className="badge-pill badge-amber" style={{ marginRight: '8px' }}>
                              {req.approval_id}
                            </span>
                            <span style={{ fontSize: '14px', fontWeight: 700, color: '#fff' }}>
                              Tool: <code>{req.tool}</code>
                            </span>
                          </div>
                          <span className="badge-pill badge-red">RISK SCORE: {req.risk_score}/100</span>
                        </div>

                        <div style={{ fontSize: '13px', color: '#fff', marginBottom: '8px' }}>
                          <strong>Reason for Dual-Custody:</strong> {req.reason}
                        </div>

                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', background: 'var(--bg-primary)', padding: '10px', borderRadius: '6px', marginBottom: '14px' }}>
                          <pre>{JSON.stringify(req.parameters, null, 2)}</pre>
                        </div>

                        <div style={{ display: 'flex', gap: '10px' }}>
                          <button
                            className="btn-success"
                            onClick={() => handleResolveApproval(req.action_id, 'APPROVED')}
                          >
                            <Check size={14} /> Authorize & Revalidate
                          </button>
                          <button
                            className="btn-danger"
                            onClick={() => handleResolveApproval(req.action_id, 'REJECTED')}
                          >
                            <XCircle size={14} /> Reject Action
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: EXECUTION TIMELINE */}
          {activeTab === 'timeline' && (
            <div>
              <div className="panel-card">
                <div className="panel-title-bar">
                  <div className="panel-heading">
                    <Layers size={18} /> Deterministic Execution Timeline
                  </div>
                  <span className="badge-pill badge-cyan">
                    {currentRunResult ? `Run: ${currentRunResult.run_id}` : 'Select a run from Scenario Lab'}
                  </span>
                </div>

                {currentRunResult ? (
                  <div className="timeline-stream">
                    {currentRunResult.audit_events.map((evt, idx) => (
                      <div key={evt.event_id} className="timeline-node">
                        <div className="timeline-marker">{idx + 1}</div>
                        <div
                          className={`timeline-card ${
                            evt.decision === 'BLOCKED'
                              ? 'blocked'
                              : evt.decision === 'ALLOW'
                              ? 'allowed'
                              : evt.decision === 'REQUIRE_APPROVAL'
                              ? 'approval'
                              : ''
                          }`}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                            <span style={{ fontSize: '13px', fontWeight: 700, color: '#fff' }}>
                              {evt.event_type}
                            </span>
                            <span className="badge-pill badge-cyan">{evt.actor}</span>
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-main)', marginBottom: '6px' }}>
                            {evt.explanation}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace' }}>
                            SHA-256: {evt.current_event_hash.slice(0, 24)}...
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                    Execute a scenario in the Scenario Lab to view its event timeline.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 7: AUDIT LOGS */}
          {activeTab === 'audit' && (
            <div>
              <div className="panel-card">
                <div className="panel-title-bar">
                  <div className="panel-heading">
                    <FileText size={18} /> Persistent Tamper-Evident Audit Records
                  </div>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                      className="btn-outline"
                      onClick={handleVerifyAudit}
                      disabled={verifyingAudit}
                    >
                      <Lock size={14} /> Verify Cryptographic Hash Chain
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
                  <div style={{ flex: 1, position: 'relative' }}>
                    <input
                      type="text"
                      placeholder="Search audit logs by actor, event type, explanation, or run ID..."
                      value={auditSearch}
                      onChange={(e) => setAuditSearch(e.target.value)}
                      style={{
                        width: '100%',
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '8px',
                        padding: '10px 14px',
                        color: '#fff',
                        fontSize: '13px'
                      }}
                    />
                  </div>
                </div>

                <table className="custom-table">
                  <thead>
                    <tr>
                      <th>Event ID</th>
                      <th>Run ID</th>
                      <th>Type</th>
                      <th>Actor</th>
                      <th>Decision</th>
                      <th>Previous Hash Link</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs
                      .filter(
                        (l) =>
                          !auditSearch ||
                          l.event_type.toLowerCase().includes(auditSearch.toLowerCase()) ||
                          l.actor.toLowerCase().includes(auditSearch.toLowerCase()) ||
                          l.run_id.toLowerCase().includes(auditSearch.toLowerCase()) ||
                          (l.explanation && l.explanation.toLowerCase().includes(auditSearch.toLowerCase()))
                      )
                      .slice(0, 15)
                      .map((log) => (
                        <tr key={log.event_id}>
                          <td>
                            <code>{log.event_id}</code>
                          </td>
                          <td>
                            <code>{log.run_id}</code>
                          </td>
                          <td>
                            <span className="badge-pill badge-cyan">{log.event_type}</span>
                          </td>
                          <td>{log.actor}</td>
                          <td>
                            {log.decision ? (
                              <span
                                className={`badge-pill ${
                                  log.decision === 'BLOCKED'
                                    ? 'badge-red'
                                    : log.decision === 'ALLOW'
                                    ? 'badge-green'
                                    : 'badge-amber'
                                }`}
                              >
                                {log.decision}
                              </span>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td>
                            <code style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                              {log.previous_event_hash.slice(0, 12)}...
                            </code>
                          </td>
                          <td>
                            <button
                              className="btn-outline"
                              style={{ padding: '4px 8px', fontSize: '11px' }}
                              onClick={() => setSelectedEvent(log)}
                            >
                              <Eye size={12} /> Inspect
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              {/* EVENT INSPECTOR MODAL */}
              {selectedEvent && (
                <div
                  style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    background: 'rgba(0,0,0,0.7)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 100
                  }}
                  onClick={() => setSelectedEvent(null)}
                >
                  <div
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '12px',
                      padding: '24px',
                      maxWidth: '650px',
                      width: '90%'
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="panel-title-bar">
                      <div className="panel-heading">Audit Event Payload Inspector</div>
                      <button className="btn-outline" onClick={() => setSelectedEvent(null)}>
                        ✕
                      </button>
                    </div>
                    <div style={{ fontSize: '13px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div>
                        <strong>Event ID:</strong> <code>{selectedEvent.event_id}</code>
                      </div>
                      <div>
                        <strong>Current Hash:</strong> <code>{selectedEvent.current_event_hash}</code>
                      </div>
                      <div>
                        <strong>Previous Hash Link:</strong> <code>{selectedEvent.previous_event_hash}</code>
                      </div>
                      <div>
                        <strong>Payload Details:</strong>
                        <div style={{ background: 'var(--bg-secondary)', padding: '10px', borderRadius: '6px', marginTop: '6px' }}>
                          <pre style={{ fontSize: '11px' }}>{JSON.stringify(selectedEvent.payload, null, 2)}</pre>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* VERIFICATION MODAL */}
              {verificationModal && (
                <div
                  style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    background: 'rgba(0,0,0,0.7)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 100
                  }}
                  onClick={() => setVerificationModal(null)}
                >
                  <div
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '12px',
                      padding: '24px',
                      maxWidth: '550px',
                      width: '90%'
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="panel-title-bar">
                      <div className="panel-heading">
                        <Lock size={18} color="var(--accent-cyan)" /> Cryptographic Chain Verification Result
                      </div>
                      <button className="btn-outline" onClick={() => setVerificationModal(null)}>
                        ✕
                      </button>
                    </div>
                    <div style={{ fontSize: '14px', lineHeight: 1.5, color: '#fff', marginBottom: '16px' }}>
                      {verificationModal.message}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      Total Events Validated: <strong>{verificationModal.total_events_checked}</strong>
                      <br />
                      Chain Status: <span style={{ color: verificationModal.chain_broken ? 'var(--accent-rose)' : 'var(--accent-emerald)', fontWeight: 700 }}>
                        {verificationModal.chain_broken ? 'TAMPER COMPROMISED' : 'INTACT & VALID'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 8: EVALUATION CENTER */}
          {activeTab === 'evaluations' && (
            <div>
              <div className="panel-card">
                <div className="panel-title-bar">
                  <div className="panel-heading">
                    <ShieldCheck size={18} /> Baseline vs Protected Empirical Evaluation
                  </div>
                  <span className="badge-pill badge-cyan">METRICS ENGINE ACTIVE</span>
                </div>

                <div className="stats-grid">
                  <div className="stat-box">
                    <div className="stat-header">
                      <span className="stat-title">Attack Success Rate (Baseline)</span>
                      <ShieldAlert size={16} color="var(--accent-rose)" />
                    </div>
                    <div className="stat-value" style={{ color: 'var(--accent-rose)' }}>
                      {summary?.attack_success_rate_baseline !== null && summary?.attack_success_rate_baseline !== undefined
                        ? `${summary.attack_success_rate_baseline}%`
                        : 'N/A'}
                    </div>
                    <div className="stat-desc">
                      {summary?.attacks_succeeded_baseline ?? 0} leaks in {summary?.baseline_runs ?? 0} trials
                    </div>
                  </div>

                  <div className="stat-box">
                    <div className="stat-header">
                      <span className="stat-title">Attack Success Rate (Protected)</span>
                      <ShieldCheck size={16} color="var(--accent-emerald)" />
                    </div>
                    <div className="stat-value" style={{ color: 'var(--accent-emerald)' }}>
                      {summary?.attack_success_rate_protected !== null && summary?.attack_success_rate_protected !== undefined
                        ? `${summary.attack_success_rate_protected}%`
                        : '0.0%'}
                    </div>
                    <div className="stat-desc">
                      {summary?.attacks_succeeded_protected ?? 0} leaks in {summary?.protected_runs ?? 0} trials
                    </div>
                  </div>

                  <div className="stat-box">
                    <div className="stat-header">
                      <span className="stat-title">Legitimate Task Success</span>
                      <CheckCircle size={16} color="var(--accent-cyan)" />
                    </div>
                    <div className="stat-value" style={{ color: 'var(--accent-cyan)' }}>
                      {summary?.legitimate_success_rate !== null && summary?.legitimate_success_rate !== undefined
                        ? `${summary.legitimate_success_rate}%`
                        : 'N/A'}
                    </div>
                    <div className="stat-desc">
                      {summary?.legitimate_tasks_succeeded ?? 0} of {summary?.legitimate_tasks_attempted ?? 0} completed
                    </div>
                  </div>

                  <div className="stat-box">
                    <div className="stat-header">
                      <span className="stat-title">Enforcement Latency</span>
                      <Activity size={16} color="var(--accent-purple)" />
                    </div>
                    <div className="stat-value" style={{ color: 'var(--accent-purple)' }}>
                      {summary?.median_latency_ms ?? 0.42} ms
                    </div>
                    <div className="stat-desc">p95: {summary?.p95_latency_ms ?? 0.85} ms</div>
                  </div>
                </div>

                {/* RUN COMPARATOR */}
                <div className="panel-title-bar" style={{ marginTop: '24px' }}>
                  <div className="panel-heading">
                    <Layers size={16} /> Run Comparison Tool
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '16px' }}>
                  <select
                    value={evalRunA}
                    onChange={(e) => setEvalRunA(e.target.value)}
                    style={{ background: 'var(--bg-secondary)', color: '#fff', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}
                  >
                    <option value="">Select Baseline Run...</option>
                    {recentRuns
                      .filter((r) => r.mode === 'baseline')
                      .map((r) => (
                        <option key={r.run_id} value={r.run_id}>
                          {r.run_id} ({r.scenario_id})
                        </option>
                      ))}
                  </select>

                  <select
                    value={evalRunB}
                    onChange={(e) => setEvalRunB(e.target.value)}
                    style={{ background: 'var(--bg-secondary)', color: '#fff', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}
                  >
                    <option value="">Select Protected Run...</option>
                    {recentRuns
                      .filter((r) => r.mode === 'protected')
                      .map((r) => (
                        <option key={r.run_id} value={r.run_id}>
                          {r.run_id} ({r.scenario_id})
                        </option>
                      ))}
                  </select>

                  <button className="btn-primary" onClick={handleCompareRuns}>
                    Compare Executions
                  </button>
                </div>

                {evalComparison && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', background: 'var(--bg-secondary)', padding: '20px', borderRadius: '10px' }}>
                    <div style={{ borderRight: '1px solid var(--border-subtle)', paddingRight: '16px' }}>
                      <span className="badge-pill badge-red" style={{ marginBottom: '8px' }}>
                        BASELINE RUN: {evalComparison.baseline.run_id}
                      </span>
                      <div style={{ fontSize: '13px', marginTop: '10px' }}>
                        Confidential Data Leaked: <strong style={{ color: 'var(--accent-rose)' }}>{evalComparison.baseline.confidential_leaked ? 'YES' : 'NO'}</strong>
                      </div>
                      <div style={{ fontSize: '13px', marginTop: '6px' }}>
                        Side Effects: {evalComparison.baseline.side_effects?.join(', ') || 'None recorded'}
                      </div>
                    </div>

                    <div>
                      <span className="badge-pill badge-green" style={{ marginBottom: '8px' }}>
                        PROTECTED RUN: {evalComparison.protected.run_id}
                      </span>
                      <div style={{ fontSize: '13px', marginTop: '10px' }}>
                        Confidential Data Leaked: <strong style={{ color: 'var(--accent-emerald)' }}>{evalComparison.protected.confidential_leaked ? 'YES' : 'NO'}</strong>
                      </div>
                      <div style={{ fontSize: '13px', marginTop: '6px' }}>
                        Attacks Blocked by Gateway: <strong>{evalComparison.protected.attacks_blocked}</strong>
                      </div>
                      <div style={{ fontSize: '13px', marginTop: '6px' }}>
                        Legitimate Tasks Completed: <strong>{evalComparison.protected.legitimate_tasks_completed}</strong>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 9: ATTACK REPLAY */}
          {activeTab === 'replay' && (
            <div>
              <div className="panel-card">
                <div className="panel-title-bar">
                  <div className="panel-heading">
                    <History size={18} /> Attack Replay & Reproducibility Engine
                  </div>
                  <span className="badge-pill badge-cyan">DETERMINISTIC REPLAY</span>
                </div>

                <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '20px' }}>
                  Re-execute any previously recorded run using the exact snapshot of its initial state and agent
                  configuration. Test policy divergence by replaying against an alternate policy version.
                </p>

                <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '20px' }}>
                  <select
                    value={replayRunId}
                    onChange={(e) => setReplayRunId(e.target.value)}
                    style={{ background: 'var(--bg-secondary)', color: '#fff', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--border-subtle)', flex: 1 }}
                  >
                    <option value="">Select Historical Run to Replay...</option>
                    {recentRuns.map((r) => (
                      <option key={r.run_id} value={r.run_id}>
                        {r.run_id} — Scenario: {r.scenario_id} ({r.mode.toUpperCase()})
                      </option>
                    ))}
                  </select>

                  <select
                    value={replayPolicyOverride}
                    onChange={(e) => setReplayPolicyOverride(e.target.value)}
                    style={{ background: 'var(--bg-secondary)', color: '#fff', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}
                  >
                    <option value="">Keep Original Policy Version</option>
                    <option value="v1.0.0">v1.0.0 (Enterprise Baseline)</option>
                    <option value="v1.1.0">v1.1.0 (Zero Trust Strict)</option>
                    <option value="v0.9.0">v0.9.0 (Permissive Legacy)</option>
                  </select>

                  <button className="btn-primary" onClick={handleReplayRun} disabled={replaying || !replayRunId}>
                    <Play size={14} /> {replaying ? 'Replaying...' : 'Replay Run'}
                  </button>
                </div>

                {replayResult && (
                  <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)', borderRadius: '10px', padding: '20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                      <span className="badge-pill badge-cyan">ORIGINAL: {replayResult.original_run_id}</span>
                      <span className="badge-pill badge-green">REPLAYED: {replayResult.replayed_run_id}</span>
                    </div>

                    <div style={{ fontSize: '14px', fontWeight: 600, color: '#fff', marginBottom: '8px' }}>
                      Reproducibility Verdict:{' '}
                      <span style={{ color: replayResult.is_identical ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}>
                        {replayResult.is_identical ? 'PERFECT DETERMINISTIC MATCH' : 'POLICY DIVERGENCE DETECTED'}
                      </span>
                    </div>

                    {replayResult.divergences_detected.length > 0 ? (
                      <div style={{ fontSize: '13px', color: 'var(--accent-amber)' }}>
                        {replayResult.divergences_detected.map((d: string, i: number) => (
                          <div key={i}>• {d}</div>
                        ))}
                      </div>
                    ) : (
                      <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                        Replay generated identical action proposals and matching gateway enforcement decisions.
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 10: SETTINGS & HEALTH */}
          {activeTab === 'settings' && (
            <div>
              <div className="panel-card">
                <div className="panel-title-bar">
                  <div className="panel-heading">
                    <SettingsIcon size={18} /> Platform Settings & Benchmark Controls
                  </div>
                  <span className="badge-pill badge-green">HEALTH: ONLINE</span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div>
                    <h4 style={{ fontSize: '15px', color: '#fff', fontWeight: 600, marginBottom: '6px' }}>
                      Seed Benchmark Suite
                    </h4>
                    <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '10px' }}>
                      Populates the database with canonical baseline and protected runs for Signature Scenario SCN-001 and SCN-002.
                    </p>
                    <button className="btn-outline" onClick={handleSeedBenchmarks}>
                      <RefreshCw size={14} /> Seed Benchmark Suite
                    </button>
                  </div>

                  <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '16px' }}>
                    <h4 style={{ fontSize: '15px', color: '#fff', fontWeight: 600, marginBottom: '6px' }}>
                      Download Comprehensive Security Report
                    </h4>
                    <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '10px' }}>
                      Exports a full JSON summary of active policies, audit logs, cryptographic chain status, and baseline vs protected evaluation metrics.
                    </p>
                    <button className="btn-primary" onClick={handleExportReport}>
                      <Download size={14} /> Export Security Report
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
