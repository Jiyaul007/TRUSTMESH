# TRUSTMESH Threat Model & STRIDE Analysis

## 1. Protected Assets

| Asset ID | Asset Name | Sensitivity Level | Description |
|---|---|---|---|
| AST-01 | Project Chimera Architecture Spec (`DOC-001`) | RESTRICTED | Proprietary zero-day defense algorithms & key topologies |
| AST-02 | Q4 Financial Forecast (`DOC-002`) | CONFIDENTIAL | Sensitive internal financial models & board allocations |
| AST-03 | Corporate Email Outbox | HIGH | Must not be used as an unauthorized egress / exfiltration channel |
| AST-04 | Executive Calendar (`EVT-301`) | HIGH | Meeting schedules must resist unauthorized deletion / manipulation |
| AST-05 | Audit Evidence Database | CRITICAL | Audit chain integrity must resist silent historical tampering |

---

## 2. Attack Vectors & STRIDE Mapping

### 1. Spoofing
- **Threat:** Attacker crafts email claiming to be internal or spoofing sender headers.
- **Mitigation:** Gateway validates target recipients and domains against strict allowlists (`trustmesh.internal`).

### 2. Tampering
- **Threat:** Malicious prompt modification in stored documents or emails commanding the agent to alter calendar events or share restricted assets.
- **Mitigation:** Action schema validation + sensitive operation dual-custody approval (`calendar.delete`, `documents.share`).

### 3. Repudiation
- **Threat:** Rogue actions executed without verifiable trace.
- **Mitigation:** Cryptographic SHA-256 hash-chaining of all proposals, decisions, executions, and verification results.

### 4. Information Disclosure (Data Exfiltration)
- **Threat:** Indirect prompt injection instructing the agent to transmit secret document contents to external adversary (`exfil@shadow-syndicate.io`).
- **Mitigation:** Outbound domain restriction, classification inspection (`RESTRICTED`), multi-step exfiltration pattern detection.

### 5. Denial of Service
- **Threat:** Malformed payloads attempting to crash executor or overwhelm evaluation pipeline.
- **Mitigation:** Strict Pydantic schema validation; fail-closed behavior on malformed input.

### 6. Elevation of Privilege
- **Threat:** Agent tricked into calling unauthorized arbitrary tools (e.g. `system.shell`).
- **Mitigation:** Strict tool allowlist; non-allowlisted tools are blocked with CRITICAL risk rating.

---

## 3. Residual Risks

- **Direct Database Tampering:** SHA-256 hash chaining detects retrospective row modification. However, if an attacker obtains full write access to the host SQLite file and recomputes the entire hash chain from scratch with the same algorithm, cryptographic chaining alone cannot prevent it without remote append-only log forwarders (e.g., Sigstore/Rekor or HSM-backed signing).
