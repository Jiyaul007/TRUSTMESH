import os
import pytest

TEST_DB_PATH = os.path.join(os.path.dirname(__file__), "trustmesh_test.db")
os.environ["TRUSTMESH_DB_PATH"] = TEST_DB_PATH

from app.models.database import init_db

@pytest.fixture(scope="session", autouse=True)
def setup_test_database():
    init_db()
    yield
    if os.path.exists(TEST_DB_PATH):
        try:
            os.remove(TEST_DB_PATH)
        except Exception:
            pass
