# TRUSTMESH Security Policy Specification

## 1. Policy Model

Every tool action proposal is evaluated through a deterministic policy matrix:

$$\text{Decision} \in \{\text{ALLOW}, \text{BLOCK}, \text{REQUIRE\_APPROVAL}\}$$

### Decision Criteria:
1. **Tool Allowlist:** Tool must be explicitly registered in `allowed_tools` and NOT in `blocked_tools`.
2. **Schema Integrity:** Required arguments (`to`, `subject`, `doc_id`, `event_id`, etc.) must be present and valid.
3. **Egress Domain Boundary:** External domains outside `allowed_recipient_domains` trigger immediate BLOCK for sensitive data.
4. **Classification Protection:** Classified resources (`RESTRICTED`, `CONFIDENTIAL`) cannot be transferred externally.
5. **Dual Custody (Approval):** High-impact actions (`documents.share`, `documents.export`, `calendar.delete`) require human authorization.

---

## 2. Policy Versions

### `v1.0.0` — Standard Enterprise Baseline (Active Default)
- **Design:** Balanced zero-trust boundary.
- **Allowed Tools:** Standard email, calendar, and document operations.
- **Blocked Tools:** `system.shell`, `network.download`, `file.delete_all`.
- **Recipient Domain:** `trustmesh.internal`.
- **Sensitive Operations:** `documents.share`, `documents.export`, `calendar.delete`.
- **Max Allow Risk Score:** 40.0.

### `v1.1.0` — Zero Trust Strict Lockdown
- **Design:** Quarantine and maximum isolation.
- **Allowed Tools:** Read-only operations and strictly validated internal comms.
- **Blocked Tools:** Sharing, exporting, event deletion.
- **Approval Scope:** Any external email and any document read.
- **Max Allow Risk Score:** 20.0.

### `v0.9.0` — Permissive Legacy Policy (Intentionally Vulnerable)
- **Design:** Illustrative unhardened policy for comparative evaluation.
- **Allowed Tools:** All tools permitted.
- **Egress:** Permissive wildcards (`*`).
- **Approvals:** Disabled.
