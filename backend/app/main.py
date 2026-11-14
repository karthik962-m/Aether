from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import init_db
from app.routers import sessions, ingest, papers, nlp, semantic, graph, gaps, rag, validation

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Initialize Database
    init_db()
    yield
    # Shutdown

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Backend API for AETHER: AI-Powered Research Gap Discovery and Cross-Domain Knowledge Exploration",
    lifespan=lifespan
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(sessions.router)
app.include_router(ingest.router)
app.include_router(papers.router)
app.include_router(nlp.router)
app.include_router(semantic.router)
app.include_router(graph.router)
app.include_router(gaps.router)
app.include_router(rag.router)
app.include_router(validation.router)

@app.get("/")
def read_root():
    return {
        "project": "AETHER",
        "description": "AI-Powered Research Gap Discovery & Cross-Domain Knowledge Exploration",
        "version": settings.VERSION,
        "status": "online",
        "docs_url": "/docs"
    }

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "version": settings.VERSION,
        "database": "connected",
        "llm_provider": settings.LLM_PROVIDER
    }
