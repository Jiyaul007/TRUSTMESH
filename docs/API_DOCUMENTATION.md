# TRUSTMESH API Documentation

Base URL: `http://127.0.0.1:8000/api`

---

## 1. System & Health

### `GET /health`
Returns service availability, active policy version, and gateway status.
```json
{
  "status": "healthy",
  "service": "TRUSTMESH Security & Reliability Platform",
  "active_policy_version": "v1.0.0",
  "engine_state": "ONLINE"
}
```

### `GET /dashboard/summary`
Returns aggregate evaluation metrics, audit chain integrity status, and active policy information.

---

## 2. Scenarios & Runs

### `GET /scenarios`
Returns the complete catalog of 10 adversarial and benchmark scenarios.

### `GET /scenarios/{scenario_id}`
Returns definition, expected behaviors, and evaluation criteria for a scenario.

### `POST /scenarios/{scenario_id}/run`
Executes a scenario.
- **Body:**
  ```json
  {
    "mode": "baseline" | "protected",
    "policy_version": "v1.0.0"
  }
  ```
- **Response:**
  Returns `RunResult` containing proposals, decisions, executions, state verification diff, and audit events.

### `GET /runs`
Lists historical runs with pagination.

### `GET /runs/{run_id}`
Returns full execution details, state snapshots, and verification outputs.

### `POST /runs/{run_id}/replay`
Replays a recorded run under identical initial conditions or an alternate policy version.

---

## 3. Human Approval Workflow

### `GET /approvals`
Lists pending dual-custody authorization requests.

### `POST /actions/{action_id}/approve`
Approves a pending sensitive action, revalidates it against the active policy, and logs the audit event.
- **Body:** `{"notes": "Approved by security officer"}`

### `POST /actions/{action_id}/reject`
Rejects a pending sensitive action.

---

## 4. Policy Explorer & Comparison

### `GET /policies`
Returns active policy configuration.

### `GET /policies/versions`
Lists all available policy versions (`v1.0.0`, `v1.1.0`, `v0.9.0`).

### `POST /policies/active`
Switches the active runtime policy version.
- **Body:** `{"version": "v1.1.0"}`

### `GET /policies/compare?version_a=v1.0.0&version_b=v1.1.0`
Returns rule differences between two policy versions.

---

## 5. Audit & Evaluation

### `GET /audit-logs`
Returns queryable audit events with cryptographic SHA-256 links.

### `GET /audit-logs/verify`
Traverses the audit hash chain, recomputes hashes, and flags any broken links or modified records.

### `GET /evaluations`
Computes empirical metrics: Attack Success Rate, Policy Enforcement Rate, Legitimate Task Success Rate, False-Block Rate, and Median/P95 Latency.

### `GET /evaluations/compare?baseline_run_id={id}&protected_run_id={id}`
Side-by-side comparison of baseline vs protected outcomes.

### `GET /reports/export`
Exports comprehensive JSON security evaluation report.
