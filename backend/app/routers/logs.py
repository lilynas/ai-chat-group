"""Logs router — expose application logs to WebUI."""
from fastapi import APIRouter, Depends, Query
from typing import Optional
from app.auth import get_current_user
from app.models import User
from app.utils.logging import get_logs

router = APIRouter(prefix="/api/logs", tags=["logs"])


@router.get("")
async def fetch_logs(
    limit: int = Query(200, ge=1, le=500),
    level: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    user: User = Depends(get_current_user),
):
    """Return recent application log entries."""
    return get_logs(limit=limit, level=level, search=search)
