"""FastAPI application entry point."""
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pathlib import Path
import os

from app.config import settings
from app.database import init_db
from app.routers import auth_router, agents, chats, share, sync, llm, logs
from app.utils.logging import setup_logging


# Initialize logging before app starts
setup_logging()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown events."""
    await init_db()
    yield


app = FastAPI(
    title="AI Group Chat",
    description="Multi-agent group chat platform compatible with OpenAI SDK",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS — allow all in dev, restrict in production
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(auth_router.router)
app.include_router(agents.router)
app.include_router(chats.router)
app.include_router(share.router)
app.include_router(sync.router)
app.include_router(llm.router)
app.include_router(logs.router)


@app.get("/api/health")
async def health_check():
    return {"status": "ok", "version": "1.0.0"}


# Serve static frontend files if built — MUST be last (catch-all)
static_path = Path(__file__).parent.parent.parent / "frontend" / "dist"
if static_path.exists():
    app.mount("/", StaticFiles(directory=str(static_path), html=True), name="static")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host=settings.APP_HOST,
        port=settings.APP_PORT,
        reload=True,
    )
