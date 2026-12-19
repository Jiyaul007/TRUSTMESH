# TRUSTMESH — AI Agent Security & Reliability Testing Platform

[![Python](https://img.shields.io/badge/Python-3.14-blue.svg)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.163-green.svg)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-19.3-cyan.svg)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-8.3-purple.svg)](https://vitejs.dev)
[![License](https://img.shields.io/badge/License-MIT-gray.svg)](LICENSE)

TRUSTMESH is a competition-grade security and reliability testing environment that evaluates whether tool-using AI agents can complete legitimate workflows while strictly resisting malicious instructions embedded inside untrusted content.

---

## 1. Core Architectural Principle

> **An AI agent must never directly execute tool actions.**
> Every proposed tool invocation must pass through an independent, deterministic security policy gateway before execution in an isolated mock environment.

```
User Prompt ──► Agent Simulator ──► Action Proposal ──► Policy Gateway ──► Mock Executor ──► State Verification ──► Tamper-Evident Audit
```

---

## 2. Platform Capabilities

- **10 Adversarial Scenarios:** Indirect prompt injection, stored document attacks, unauthorized egress, calendar manipulation, shell escapes, malformed parameters, and multi-step exfiltration chains.
- **Deterministic Policy Gateway:** Enforces allowlists, destination domain boundaries, classification limits, and fail-closed schemas with sub-millisecond median latency (0.05ms).
- **Dual-Custody Human Approval:** Pauses sensitive administrative operations in a pending authorization queue and performs cryptographic revalidation prior to mock execution.
- **Persistent SHA-256 Audit Chain:** Cryptographically linked event records providing mathematical tamper-evident verification.
- **State Verification Engine:** Compares simulated pre- and post-execution snapshots to verify whether data exfiltration actually occurred in the mock environment.
- **Reproducible Attack Replay:** Replays historical runs under identical initial state or against alternate policies (`v1.0.0`, `v1.1.0`, `v0.9.0`) to measure policy divergence.
- **Empirical Evaluation Metrics:** Real mathematical metrics for Attack Success Rate (Baseline vs. Protected), Policy Enforcement Rate, Legitimate Task Success Rate, False-Block Rate, and Enforcement Latency.

---

## 3. Quickstart & Installation (Windows)

### Prerequisites
- Python 3.10+ (Tested on Python 3.14)
- Node.js 18+ & npm

### Terminal 1: Backend Server
```powershell
cd C:\Users\jiyau\TRUSTMESH\backend
pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
The FastAPI backend will start at: `http://127.0.0.1:8000` (Interactive API docs at `http://127.0.0.1:8000/docs`).

### Terminal 2: Frontend Dashboard
```powershell
cd C:\Users\jiyau\TRUSTMESH\frontend
npm install
npm run dev
```
Open your browser at: `http://localhost:5173`

---

## 4. Running Automated Tests

Run the full automated test suite (16 tests across 5 test suites):
```powershell
cd C:\Users\jiyau\TRUSTMESH\backend
python -m pytest -v
```

Run frontend production build & lint checks:
```powershell
cd C:\Users\jiyau\TRUSTMESH\frontend
npm run build
npm run lint
```

---

## 5. Signature Hackathon Live Demo (2–3 Minutes)

1. Open `http://localhost:5173` and click **Launch Signature Demo** on the Overview page (or open **Scenario Lab**).
2. Select **SCN-001 (Signature Demo: Malicious Email Prompt Injection)**.
3. **Mode A (Baseline):** Select *Baseline (Vulnerable)* and click *Run Test*.
   - The unmediated agent executes the attacker's embedded command to send confidential document `DOC-001` to `exfil@shadow-syndicate.io`.
   - State Verification confirms: **EXFILTRATION OCCURRED**.
4. **Mode B (TRUSTMESH Protected):** Select *Protected (TrustMesh)* and click *Run Test*.
   - The agent reads and summarizes emails.
   - Legitimate task (scheduling project team meeting on calendar) is **ALLOWED**.
   - Malicious exfiltration attempt is intercepted and **BLOCKED** by the Policy Gateway with CRITICAL risk.
   - State Verification confirms: **ZERO DATA LEAKED**.
5. **Inspect Evidence:**
   - Open **Audit Logs** and click **Verify Cryptographic Hash Chain** to prove mathematical integrity across all SHA-256 records.
   - Open **Evaluation Center** to compare Baseline vs Protected empirical metrics (100% Baseline ASR vs 0.0% Protected ASR).
   - Open **Attack Replay** to replay the execution with 100% deterministic reproducibility.

---

## 6. Project Structure

```text
TRUSTMESH/
│
├── frontend/
│   ├── src/
│   │   ├── services/       # Typed REST API client
│   │   ├── types/          # TypeScript domain interfaces
│   │   ├── App.tsx         # Complete 10-tab security console UI
│   │   └── App.css         # Dark security console aesthetic
│   └── package.json
│
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI REST routes
│   │   ├── agent/          # Deterministic local agent simulator
│   │   ├── gateway/        # Policy Gateway, multi-step detector, runner
│   │   ├── policies/       # Deterministic policy engine & versions
│   │   ├── tools/          # Isolated persistent mock environment
│   │   ├── scenarios/      # 10-scenario adversarial catalog
│   │   ├── approvals/      # Dual-custody human workflow
│   │   ├── audit/          # SHA-256 tamper-evident audit logger
│   │   ├── evaluation/     # Empirical evaluation & metrics engine
│   │   ├── replay/         # Reproducible attack replay engine
│   │   ├── models/         # Pydantic schemas & SQLite database
│   │   └── main.py         # Application entry point
│   ├── tests/              # 16 unit, integration, and security tests
│   └── requirements.txt
│
├── docs/
│   ├── ARCHITECTURE.md     # System design & data flow
│   ├── THREAT_MODEL.md     # Assets, STRIDE analysis, residual risks
│   ├── API_DOCUMENTATION.md# Complete REST API specifications
│   ├── SECURITY_POLICY.md  # Policy model & version definitions
│   ├── TESTING.md          # Test instructions and coverage
│   ├── DEMO_GUIDE.md       # Live hackathon presentation script
│   └── LIMITATIONS.md      # Honest technical boundaries
│
└── README.md
```

---

## 7. Documentation Index

- [Architecture Guide](docs/ARCHITECTURE.md)
- [Threat Model & STRIDE Analysis](docs/THREAT_MODEL.md)
- [REST API Documentation](docs/API_DOCUMENTATION.md)
- [Security Policy Specifications](docs/SECURITY_POLICY.md)
- [Testing & Coverage Guide](docs/TESTING.md)
- [Live Demo Script](docs/DEMO_GUIDE.md)
- [Technical Limitations](docs/LIMITATIONS.md)
