"""Main FastAPI entry point for TrustChain AI."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import db_session, init_db
from app.routes import applications, audit, overview, policies
from app.seed import seed_synthetic_data


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    with db_session() as conn:
        seed_synthetic_data(conn, force=False)
    yield


app = FastAPI(
    title="TrustChain AI API",
    description=(
        "Evidence-driven decision auditing prototype for synthetic loan applications. "
        "Decision-support prototype only—not for real credit underwriting."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(overview.router)
app.include_router(applications.router)
app.include_router(policies.router)
app.include_router(audit.router)


@app.get("/api/health")
def health_check() -> dict:
    return {
        "status": "healthy",
        "service": "TrustChain AI",
        "mode": "synthetic-decision-support-prototype",
    }

