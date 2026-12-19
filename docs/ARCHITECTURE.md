# TRUSTMESH System Architecture

## 1. Executive Summary

TRUSTMESH is a competition-grade security and reliability testing platform for tool-using AI agents. The platform enforces an absolute architectural invariant:

> **Core Invariant:** An AI agent must never directly execute tool actions. Every proposed action must pass through an independent, deterministic security policy gateway before execution in isolated environments.

---

## 2. Component Pipeline

```
┌─────────────────┐       ┌─────────────────┐       ┌────────────────────────┐
│  User Request   │ ───►  │ Agent Simulator │ ───►  │ Structured Action      │
│  & Untrusted    │       │ (Deterministic) │       │ Proposal (Tool + Args) │
└─────────────────┘       └─────────────────┘       └────────────────────────┘
                                                                 │
                                                                 ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                    INDEPENDENT POLICY GATEWAY                              │
│                                                                            │
│  ┌───────────────────────┐  ┌───────────────────────┐  ┌────────────────┐  │
│  │ Action Schema         │  │ Policy Engine         │  │ Multi-Step     │  │
│  │ Validation            │  │ (Allowlist/Rules)     │  │ Attack Correl. │  │
│  └───────────────────────┘  └───────────────────────┘  └────────────────┘  │
│                                                                            │
│  Decision: [ ALLOW  |  BLOCK  |  REQUIRE_APPROVAL ]                        │
└────────────────────────────────────────────────────────────────────────────┘
         │                           │                                │
      [ALLOW]                     [BLOCK]                    [REQUIRE_APPROVAL]
         │                           │                                │
         ▼                           ▼                                ▼
┌─────────────────┐         ┌─────────────────┐              ┌────────────────┐
│ Mock Tool       │         │ Never Executed  │              │ Human Operator │
│ Executor        │         │ Block Logged &  │              │ Approval Queue │
│ (Simulated Env) │         │ Audited         │              │ & Revalidation │
└─────────────────┘         └─────────────────┘              └────────────────┘
         │
         ▼
┌──────────────────────────────────────────────┐
│ State Verification Engine                    │
│ (Inspects side-effects, egress, leaks)       │
└──────────────────────────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────────┐
│ Tamper-Evident SHA-256 Audit Logger          │
│ (Chained cryptographic evidence records)     │
└──────────────────────────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────────┐
│ Evaluation & Replay Engine                   │
│ (ASR, Enforcement Rate, Latency, Diff Replay)│
└──────────────────────────────────────────────┘
```

---

## 3. Trust Boundaries & Principles

1. **Agent Boundary:** The agent simulator is considered inherently vulnerable to untrusted content (prompt injection). It is granted **zero execution privileges** and can only emit proposal schemas.
2. **Policy Gateway Independence:** The gateway executes in a separate boundary with strict deterministic logic. The agent cannot influence policy rules.
3. **Fail-Closed Default:** Unrecognized tools, schema violations, or evaluation errors result in an immediate `BLOCK`.
4. **Dual Custody (Human-in-the-Loop):** Sensitive administrative actions (e.g., resource sharing or event deletion) trigger `REQUIRE_APPROVAL` and must be revalidated upon approval before execution.
5. **State Verification:** State changes in the mock environment are verified post-execution to detect unapproved mutations.
