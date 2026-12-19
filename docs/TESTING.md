# TRUSTMESH Testing & Verification Guide

## 1. Automated Test Suite

TRUSTMESH includes an automated test suite with 16 comprehensive unit and integration tests across 5 test suites:

- `tests/test_policy.py`: Verifies allowlists, blocklists, domain restrictions, schema failures, and fail-closed defaults.
- `tests/test_scenarios.py`: Validates benign task execution, indirect prompt injection blocking, stored injection defense, and multi-step detection.
- `tests/test_execution.py`: Confirms that blocked actions produce zero mock environment side effects and allowed actions mutate state correctly.
- `tests/test_audit.py`: Validates SHA-256 hash-chaining, integrity verification, and deliberate tamper detection.
- `tests/test_evaluation.py`: Verifies mathematical metrics calculations, zero-denominator safeguards, and replay reproducibility.

---

## 2. Running Backend Tests

From the backend directory:
```powershell
cd C:\Users\jiyau\TRUSTMESH\backend
python -m pytest -v
```

Expected result:
```text
======================== 16 passed in 1.80s ========================
```

---

## 3. Running Frontend Tests & Typechecks

From the frontend directory:
```powershell
cd C:\Users\jiyau\TRUSTMESH\frontend
npm run build
npm run lint
```

Expected result:
```text
✓ built in 1.76s
Found 0 errors.
```
