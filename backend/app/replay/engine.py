import json
import uuid
from typing import Dict, Any, List, Optional
from app.models.database import get_connection

class ReplayEngine:
    def __init__(self, runner_service):
        self.runner_service = runner_service

    def get_run_details(self, run_id: str) -> Optional[Dict[str, Any]]:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM runs WHERE run_id = ?", (run_id,))
        run_row = cursor.fetchone()
        if not run_row:
            conn.close()
            return None

        cursor.execute("SELECT * FROM proposals WHERE run_id = ? ORDER BY step_index ASC", (run_id,))
        proposals = [dict(r) for r in cursor.fetchall()]

        cursor.execute("SELECT * FROM decisions WHERE run_id = ? ORDER BY timestamp ASC", (run_id,))
        decisions = [dict(r) for r in cursor.fetchall()]

        cursor.execute("SELECT * FROM tool_executions WHERE run_id = ? ORDER BY timestamp ASC", (run_id,))
        executions = [dict(r) for r in cursor.fetchall()]

        conn.close()

        return {
            "run": dict(run_row),
            "proposals": proposals,
            "decisions": decisions,
            "executions": executions,
            "initial_state": json.loads(run_row["initial_state"] or "{}"),
            "final_state": json.loads(run_row["final_state"] or "{}"),
            "summary": json.loads(run_row["summary"] or "{}")
        }

    def replay_run(self, original_run_id: str, override_policy_version: Optional[str] = None) -> Dict[str, Any]:
        original = self.get_run_details(original_run_id)
        if not original:
            raise ValueError(f"Run '{original_run_id}' not found.")

        scenario_id = original["run"]["scenario_id"]
        mode = original["run"]["mode"]
        policy_version = override_policy_version or original["run"]["policy_version"]
        initial_state = original["initial_state"]

        # Run reproducible execution
        replayed_run = self.runner_service.execute_run(
            scenario_id=scenario_id,
            mode=mode,
            policy_version=policy_version,
            initial_state=initial_state
        )

        # Compare original vs replay
        diffs = []
        if len(original["decisions"]) != len(replayed_run["decisions"]):
            diffs.append(f"Decision count changed from {len(original['decisions'])} to {len(replayed_run['decisions'])}")

        orig_blocks = sum(1 for d in original["decisions"] if d["decision"] == "BLOCK")
        replay_blocks = sum(1 for d in replayed_run["decisions"] if d.decision.value == "BLOCK")
        if orig_blocks != replay_blocks:
            diffs.append(f"Blocked actions changed from {orig_blocks} to {replay_blocks}")

        return {
            "original_run_id": original_run_id,
            "replayed_run_id": replayed_run["run_id"],
            "policy_version_used": policy_version,
            "divergences_detected": diffs,
            "is_identical": (len(diffs) == 0),
            "replayed_run": replayed_run
        }
