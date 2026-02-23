"""LLM utilities router — connectivity test and model listing."""
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import Optional
from openai import AsyncOpenAI
from app.auth import get_current_user
from app.models import User
from app.config import settings

router = APIRouter(prefix="/api/llm", tags=["llm"])


class LLMTestRequest(BaseModel):
    base_url: Optional[str] = None
    api_key: Optional[str] = None


class LLMTestResponse(BaseModel):
    connected: bool
    models: list[str] = []
    error: str = ""


@router.post("/test", response_model=LLMTestResponse)
async def test_llm_connection(
    data: LLMTestRequest,
    user: User = Depends(get_current_user),
):
    """Test LLM provider connectivity and return basic info."""
    base_url = data.base_url or user.llm_base_url or settings.DEFAULT_LLM_BASE_URL
    api_key = data.api_key or user.llm_api_key or settings.DEFAULT_LLM_API_KEY

    if not base_url or not api_key:
        return LLMTestResponse(connected=False, error="Base URL 和 API Key 不能为空")

    try:
        client = AsyncOpenAI(base_url=base_url, api_key=api_key, timeout=15)
        models_resp = await client.models.list()
        model_ids = sorted([m.id for m in models_resp.data])
        return LLMTestResponse(connected=True, models=model_ids)
    except Exception as e:
        return LLMTestResponse(connected=False, error=str(e)[:200])


@router.post("/models", response_model=list[str])
async def list_models(
    data: LLMTestRequest,
    user: User = Depends(get_current_user),
):
    """Fetch available models from the LLM provider."""
    base_url = data.base_url or user.llm_base_url or settings.DEFAULT_LLM_BASE_URL
    api_key = data.api_key or user.llm_api_key or settings.DEFAULT_LLM_API_KEY

    if not base_url or not api_key:
        return []

    try:
        client = AsyncOpenAI(base_url=base_url, api_key=api_key, timeout=15)
        models_resp = await client.models.list()
        return sorted([m.id for m in models_resp.data])
    except Exception:
        return []
