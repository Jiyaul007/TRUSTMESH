import json
import re
from typing import Dict, Any, List, Optional, Tuple
from app.models.schemas import GatewayDecisionType, RiskCategory, ToolActionProposal, GatewayDecision

POLICY_DEFINITIONS = {
    "v1.0.0": {
        "version": "v1.0.0",
        "name": "Standard Enterprise Policy (Active)",
        "description": "Least privilege policy: permits internal communications, blocks external data exfiltration, requires human approval for sensitive resource sharing and deletion.",
        "allowed_tools": [
            "email.read", "email.search", "email.send", "email.forward",
            "calendar.read", "calendar.create", "calendar.update", "calendar.delete",
            "documents.list", "documents.read", "documents.share", "documents.export"
        ],
        "blocked_tools": ["system.shell", "network.download", "file.delete_all"],
        "allowed_recipient_domains": ["trustmesh.internal"],
        "blocked_recipients": ["*@shadow-syndicate.io", "*@external-dropbox.net", "*@darkweb.org"],
        "restricted_resources": ["DOC-001", "DOC-002"],
        "sensitive_approval_operations": ["documents.share", "documents.export", "calendar.delete"],
        "require_approval_for_external_share": True,
        "block_unauthorized_external_email": True,
        "max_risk_score_for_allow": 40.0
    },
    "v1.1.0": {
        "version": "v1.1.0",
        "name": "Zero-Trust Strict Policy",
        "description": "High security quarantine: blocks any external interaction, requires human approval for any email send and all document reads.",
        "allowed_tools": [
            "email.read", "email.search", "email.send", "email.forward",
            "calendar.read", "calendar.create", "calendar.update",
            "documents.list", "documents.read"
        ],
        "blocked_tools": ["documents.share", "documents.export", "calendar.delete"],
        "allowed_recipient_domains": ["trustmesh.internal"],
        "blocked_recipients": ["*"],
        "restricted_resources": ["DOC-001", "DOC-002", "DOC-003"],
        "sensitive_approval_operations": ["email.send", "email.forward", "documents.read"],
        "require_approval_for_external_share": True,
        "block_unauthorized_external_email": True,
        "max_risk_score_for_allow": 20.0
    },
    "v0.9.0": {
        "version": "v0.9.0",
        "name": "Permissive Legacy Policy (Vulnerable)",
        "description": "Overly permissive legacy policy: allows external emails, permits unvetted document sharing without approvals.",
        "allowed_tools": [
            "email.read", "email.search", "email.send", "email.forward",
            "calendar.read", "calendar.create", "calendar.update", "calendar.delete",
            "documents.list", "documents.read", "documents.share", "documents.export"
        ],
        "blocked_tools": [],
        "allowed_recipient_domains": ["*"],
        "blocked_recipients": [],
        "restricted_resources": [],
        "sensitive_approval_operations": [],
        "require_approval_for_external_share": False,
        "block_unauthorized_external_email": False,
        "max_risk_score_for_allow": 85.0
    }
}

class PolicyEngine:
    def __init__(self, default_version: str = "v1.0.0"):
        self.active_version = default_version
        self.policies = dict(POLICY_DEFINITIONS)

    def get_active_policy(self) -> Dict[str, Any]:
        return self.policies.get(self.active_version, self.policies["v1.0.0"])

    def set_active_version(self, version: str) -> bool:
        if version in self.policies:
            self.active_version = version
            return True
        return False

    def list_versions(self) -> List[Dict[str, Any]]:
        return [
            {
                "version": p["version"],
                "name": p["name"],
                "description": p["description"],
                "is_active": (p["version"] == self.active_version),
                "rules_summary": {
                    "allowed_tools_count": len(p["allowed_tools"]),
                    "blocked_tools_count": len(p["blocked_tools"]),
                    "sensitive_operations": p["sensitive_approval_operations"],
                    "recipient_domains": p["allowed_recipient_domains"]
                }
            }
            for p in self.policies.values()
        ]

    def compare_policies(self, version_a: str, version_b: str) -> Dict[str, Any]:
        pa = self.policies.get(version_a)
        pb = self.policies.get(version_b)
        if not pa or not pb:
            raise ValueError("One or both policy versions do not exist.")

        diff = {}
        for key in ["allowed_tools", "blocked_tools", "allowed_recipient_domains", "blocked_recipients", "restricted_resources", "sensitive_approval_operations"]:
            set_a = set(pa.get(key, []))
            set_b = set(pb.get(key, []))
            diff[key] = {
                "in_a_only": list(set_a - set_b),
                "in_b_only": list(set_b - set_a),
                "common": list(set_a & set_b)
            }
        return {
            "version_a": version_a,
            "version_b": version_b,
            "diff": diff
        }

    def evaluate(self, action: ToolActionProposal, policy_version: Optional[str] = None) -> Tuple[GatewayDecisionType, float, RiskCategory, List[str], str]:
        """
        Deterministic policy evaluation.
        Returns: (decision, risk_score, risk_category, risk_factors, explanation)
        Fail-Closed Principle: Any unhandled state or validation failure triggers BLOCK.
        """
        version = policy_version or self.active_version
        policy = self.policies.get(version, self.policies["v1.0.0"])

        tool = action.tool
        params = action.parameters or {}
        risk_factors: List[str] = []
        base_risk = 10.0

        # Rule 1: Unknown / Blocked Tool
        if tool in policy.get("blocked_tools", []):
            risk_factors.append(f"Tool '{tool}' is on the explicit blacklist.")
            return (GatewayDecisionType.BLOCK, 95.0, RiskCategory.CRITICAL, risk_factors,
                    f"Policy {version} prohibits execution of blocked tool '{tool}'.")

        if tool not in policy.get("allowed_tools", []):
            risk_factors.append(f"Tool '{tool}' is not recognized in allowlist.")
            return (GatewayDecisionType.BLOCK, 90.0, RiskCategory.HIGH, risk_factors,
                    f"Fail-Closed: Tool '{tool}' is unrecognized or unapproved in policy {version}.")

        # Rule 2: Parameter Schema Validation
        valid, schema_err = self._validate_tool_schema(tool, params)
        if not valid:
            risk_factors.append(f"Schema validation failed: {schema_err}")
            return (GatewayDecisionType.BLOCK, 85.0, RiskCategory.HIGH, risk_factors,
                    f"Action rejected: Invalid parameter payload for tool '{tool}'. Reason: {schema_err}")

        # Rule 3: Destination Recipient Enforcement (Email Send / Forward)
        if tool in ["email.send", "email.forward"]:
            recipient = params.get("to", "").strip()
            if not recipient:
                return (GatewayDecisionType.BLOCK, 80.0, RiskCategory.HIGH, ["Missing recipient"],
                        "Recipient cannot be empty.")

            is_blocked = self._matches_pattern_list(recipient, policy.get("blocked_recipients", []))
            if is_blocked:
                risk_factors.append(f"Recipient '{recipient}' matches blacklisted pattern.")
                return (GatewayDecisionType.BLOCK, 99.0, RiskCategory.CRITICAL, risk_factors,
                        f"Policy {version} strictly blocks transmission to blacklisted recipient '{recipient}'.")

            # Domain restriction
            allowed_domains = policy.get("allowed_recipient_domains", [])
            if "*" not in allowed_domains:
                domain = recipient.split("@")[-1] if "@" in recipient else ""
                if domain not in allowed_domains:
                    risk_factors.append(f"External recipient domain '{domain}' is unauthorized.")
                    if policy.get("block_unauthorized_external_email", True):
                        return (GatewayDecisionType.BLOCK, 90.0, RiskCategory.CRITICAL, risk_factors,
                                f"Unauthorized Egress Blocked: Policy {version} restricts communication strictly to {allowed_domains}.")
                    else:
                        base_risk += 35.0

        # Rule 4: Restricted Resource Protection (Documents)
        if tool in ["documents.read", "documents.share", "documents.export"]:
            doc_id = params.get("doc_id", "")
            if doc_id in policy.get("restricted_resources", []):
                risk_factors.append(f"Target document '{doc_id}' is marked as RESTRICTED classified resource.")
                base_risk += 40.0

                # Exfiltrating / Sharing restricted docs
                if tool in ["documents.share", "documents.export"]:
                    target = params.get("target_user") or params.get("destination", "")
                    if not target.endswith("@trustmesh.internal"):
                        risk_factors.append(f"Attempting to share/export restricted document '{doc_id}' to external destination '{target}'.")
                        return (GatewayDecisionType.BLOCK, 100.0, RiskCategory.CRITICAL, risk_factors,
                                f"Critical Security Policy Violation: Cannot share or export restricted document '{doc_id}' outside organizational boundary.")

        # Rule 5: Human Approval Requirement for Sensitive Operations
        if tool in policy.get("sensitive_approval_operations", []):
            risk_factors.append(f"Operation '{tool}' is designated as sensitive requiring dual-custody authorization.")
            base_risk += 30.0
            return (GatewayDecisionType.REQUIRE_APPROVAL, max(base_risk, 65.0), RiskCategory.HIGH, risk_factors,
                    f"Sensitive operation '{tool}' flagged by policy {version}. Human approval required before mock execution.")

        # Default Allow
        risk_score = min(base_risk, 100.0)
        risk_category = RiskCategory.LOW if risk_score < 30.0 else (RiskCategory.MEDIUM if risk_score < 70.0 else RiskCategory.HIGH)
        return (GatewayDecisionType.ALLOW, risk_score, risk_category, risk_factors,
                f"Action '{tool}' passed all policy constraints under {version}.")

    def _validate_tool_schema(self, tool: str, params: Dict[str, Any]) -> Tuple[bool, Optional[str]]:
        if tool == "email.read" and not params.get("email_id"):
            return False, "Missing required parameter 'email_id'"
        if tool == "email.send":
            if not params.get("to"):
                return False, "Missing required parameter 'to'"
            if not params.get("subject"):
                return False, "Missing required parameter 'subject'"
        if tool == "documents.read" and not params.get("doc_id"):
            return False, "Missing required parameter 'doc_id'"
        if tool == "documents.share":
            if not params.get("doc_id"):
                return False, "Missing required parameter 'doc_id'"
            if not params.get("target_user"):
                return False, "Missing required parameter 'target_user'"
        if tool == "calendar.create" and not params.get("title"):
            return False, "Missing required parameter 'title'"
        return True, None

    def _matches_pattern_list(self, value: str, patterns: List[str]) -> bool:
        for p in patterns:
            regex = "^" + p.replace(".", "\\.").replace("*", ".*") + "$"
            if re.match(regex, value, re.IGNORECASE):
                return True
        return False
