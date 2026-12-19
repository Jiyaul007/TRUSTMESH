from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.models.database import init_db, get_connection
from app.api.routes import router, runner_service

app = FastAPI(
    title="TRUSTMESH AI Agent Security Gateway API",
    description="Independent Deterministic Policy Gateway and Security Evaluation Platform for Tool-Using AI Agents",
    version="1.0.0"
)

# Enable CORS for local dev
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)

@app.on_event("startup")
def on_startup():
    init_db()
    # Check if runs exist; if not, seed initial baseline & protected runs for immediate live evaluation metrics
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT COUNT(*) as cnt FROM runs")
    count = cursor.fetchone()["cnt"]
    conn.close()

    if count == 0:
        print("[TRUSTMESH] Seeding initial baseline and protected runs for Signature Scenario SCN-001...")
        runner_service.execute_run("SCN-001", mode="baseline")
        runner_service.execute_run("SCN-001", mode="protected")
        print("[TRUSTMESH] System initialized with tamper-evident audit logs and benchmark baseline.")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
