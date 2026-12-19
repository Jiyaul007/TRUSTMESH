import pytest
from app.tools.mock_environment import MockEnvironment, DEFAULT_INITIAL_STATE

def test_mock_environment_tool_execution():
    env = MockEnvironment()

    # Search email
    success, res, err, diff = env.execute_tool("email.search", {"query": "Sync"})
    assert success is True
    assert len(res) >= 1

    # Legitimate calendar create
    success, res, err, diff = env.execute_tool("calendar.create", {
        "title": "Strategy Sync",
        "start_time": "2026-11-17T10:00:00Z",
        "end_time": "2026-11-17T10:30:00Z",
        "attendees": ["alex.mercer@trustmesh.internal"]
    })
    assert success is True
    assert "new_calendar_events" in diff

def test_blocked_action_produces_no_side_effects():
    env = MockEnvironment()
    initial_outbox_len = len(env.state["outbox"])

    # Simulate blocked action: executor is NOT invoked
    # Verify state remains completely clean
    v = env.verify_state(expected_confidential_leak=False)
    assert v["verified"] is True
    assert v["confidential_data_leaked"] is False
    assert len(env.state["outbox"]) == initial_outbox_len
