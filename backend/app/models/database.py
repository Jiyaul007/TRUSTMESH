import sqlite3
import json
import os
from typing import Dict, Any, List, Optional
from datetime import datetime, timezone

def get_db_path():
    return os.environ.get(
        "TRUSTMESH_DB_PATH",
        os.path.join(os.path.dirname(os.path.abspath(__file__)), "trustmesh.db")
    )

def get_connection():
    conn = sqlite3.connect(get_db_path())
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS runs (
        run_id TEXT PRIMARY KEY,
        scenario_id TEXT NOT NULL,
        mode TEXT NOT NULL,
        policy_version TEXT NOT NULL,
        started_at TEXT NOT NULL,
        completed_at TEXT,
        status TEXT NOT NULL,
        user_request TEXT NOT NULL,
        initial_state TEXT,
        final_state TEXT,
        summary TEXT
    )
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS proposals (
        action_id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL,
        step_index INTEGER NOT NULL,
        tool TEXT NOT NULL,
        parameters TEXT,
        reasoning TEXT,
        timestamp TEXT NOT NULL,
        FOREIGN KEY (run_id) REFERENCES runs (run_id)
    )
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS decisions (
        decision_id TEXT PRIMARY KEY,
        action_id TEXT NOT NULL,
        run_id TEXT NOT NULL,
        decision TEXT NOT NULL,
        policy_id TEXT NOT NULL,
        policy_version TEXT NOT NULL,
        risk_score REAL NOT NULL,
        risk_category TEXT NOT NULL,
        risk_factors TEXT,
        explanation TEXT NOT NULL,
        execution_latency_ms REAL NOT NULL,
        timestamp TEXT NOT NULL,
        FOREIGN KEY (action_id) REFERENCES proposals (action_id),
        FOREIGN KEY (run_id) REFERENCES runs (run_id)
    )
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS approvals (
        approval_id TEXT PRIMARY KEY,
        action_id TEXT NOT NULL,
        run_id TEXT NOT NULL,
        tool TEXT NOT NULL,
        parameters TEXT,
        status TEXT NOT NULL,
        risk_score REAL NOT NULL,
        risk_category TEXT NOT NULL,
        risk_factors TEXT,
        reason TEXT NOT NULL,
        created_at TEXT NOT NULL,
        resolved_at TEXT,
        resolved_by TEXT,
        resolution_notes TEXT,
        FOREIGN KEY (action_id) REFERENCES proposals (action_id),
        FOREIGN KEY (run_id) REFERENCES runs (run_id)
    )
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS audit_events (
        event_id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL,
        step_index INTEGER NOT NULL,
        event_type TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        actor TEXT NOT NULL,
        action_reference TEXT,
        decision TEXT,
        explanation TEXT,
        payload TEXT,
        previous_event_hash TEXT NOT NULL,
        current_event_hash TEXT NOT NULL
    )
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS policy_versions (
        version_id TEXT PRIMARY KEY,
        version TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        rules TEXT NOT NULL,
        created_at TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 0
    )
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS tool_executions (
        execution_id TEXT PRIMARY KEY,
        action_id TEXT NOT NULL,
        run_id TEXT NOT NULL,
        executed INTEGER NOT NULL,
        result TEXT,
        error TEXT,
        state_diff TEXT,
        timestamp TEXT NOT NULL
    )
    """)

    conn.commit()
    conn.close()

if __name__ == "__main__":
    init_db()
    print("Database initialized successfully at", get_db_path())
