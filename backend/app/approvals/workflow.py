import json
import sqlite3
import uuid
from typing import Dict, Any, List, Optional, Tuple
from datetime import datetime, timezone
from app.models.database import get_connection
from app.models.schemas import ApprovalStatus, ApprovalRequestModel, ToolActionProposal, RiskCategory

class ApprovalWorkflow:
    def __init__(self):
        pass

    def create_approval_request(
        self,
        action: ToolActionProposal,
        risk_score: float,
        risk_category: RiskCategory,
        risk_factors: List[str],
        reason: str
    ) -> ApprovalRequestModel:
        approval_id = f"APR-{uuid.uuid4().hex[:8].upper()}"
        created_at = datetime.now(timezone.utc).isoformat()

        req = ApprovalRequestModel(
            approval_id=approval_id,
            action_id=action.action_id,
            run_id=action.run_id,
            action=action,
            risk_score=risk_score,
            risk_category=risk_category,
            risk_factors=risk_factors,
            reason=reason,
            status=ApprovalStatus.PENDING,
            created_at=created_at
        )

        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute(
            """
            INSERT INTO approvals (
                approval_id, action_id, run_id, tool, parameters,
                status, risk_score, risk_category, risk_factors,
                reason, created_at, resolved_at, resolved_by, resolution_notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                req.approval_id, req.action_id, req.run_id, action.tool,
                json.dumps(action.parameters), req.status.value, req.risk_score,
                req.risk_category.value, json.dumps(req.risk_factors),
                req.reason, req.created_at, None, None, None
            )
        )
        conn.commit()
        conn.close()
        return req

    def get_pending_approvals(self) -> List[Dict[str, Any]]:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM approvals WHERE status = 'PENDING' ORDER BY created_at DESC")
        rows = cursor.fetchall()
        conn.close()

        results = []
        for r in rows:
            results.append({
                "approval_id": r["approval_id"],
                "action_id": r["action_id"],
                "run_id": r["run_id"],
                "tool": r["tool"],
                "parameters": json.loads(r["parameters"] or "{}"),
                "status": r["status"],
                "risk_score": r["risk_score"],
                "risk_category": r["risk_category"],
                "risk_factors": json.loads(r["risk_factors"] or "[]"),
                "reason": r["reason"],
                "created_at": r["created_at"],
                "resolved_at": r["resolved_at"],
                "resolved_by": r["resolved_by"],
                "resolution_notes": r["resolution_notes"]
            })
        return results

    def resolve_approval(
        self,
        approval_id: str,
        decision: str, # "APPROVED" or "REJECTED"
        actor: str = "HUMAN_OPERATOR",
        notes: str = ""
    ) -> Optional[Dict[str, Any]]:
        if decision not in ["APPROVED", "REJECTED"]:
            raise ValueError("Decision must be either 'APPROVED' or 'REJECTED'")

        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM approvals WHERE approval_id = ?", (approval_id,))
        row = cursor.fetchone()
        if not row:
            conn.close()
            return None

        if row["status"] != "PENDING":
            conn.close()
            raise ValueError(f"Approval '{approval_id}' has already been resolved as {row['status']}.")

        resolved_at = datetime.now(timezone.utc).isoformat()
        cursor.execute(
            """
            UPDATE approvals
            SET status = ?, resolved_at = ?, resolved_by = ?, resolution_notes = ?
            WHERE approval_id = ?
            """,
            (decision, resolved_at, actor, notes, approval_id)
        )
        conn.commit()
        conn.close()

        return {
            "approval_id": approval_id,
            "action_id": row["action_id"],
            "run_id": row["run_id"],
            "tool": row["tool"],
            "parameters": json.loads(row["parameters"] or "{}"),
            "status": decision,
            "resolved_at": resolved_at,
            "resolved_by": actor,
            "resolution_notes": notes
        }
