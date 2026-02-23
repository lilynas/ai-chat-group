"""Pydantic schemas for request/response validation."""
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime


# ─── Auth ───
class UserRegister(BaseModel):
    username: str = Field(min_length=2, max_length=50)
    password: str = Field(min_length=4, max_length=100)


class UserLogin(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserOut"


class UserOut(BaseModel):
    id: str
    username: str
    is_admin: bool
    llm_base_url: str = ""
    llm_api_key: str = ""
    llm_model: str = ""
    webdav_url: str = ""
    webdav_username: str = ""
    webdav_path: str = ""

    class Config:
        from_attributes = True


class UserSettingsUpdate(BaseModel):
    llm_base_url: Optional[str] = None
    llm_api_key: Optional[str] = None
    llm_model: Optional[str] = None
    webdav_url: Optional[str] = None
    webdav_username: Optional[str] = None
    webdav_password: Optional[str] = None
    webdav_path: Optional[str] = None


# ─── Agent ───
class AgentCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    avatar: str = "🤖"
    description: str = ""
    system_prompt: str = Field(min_length=1)
    model: str = ""
    provider_base_url: str = ""
    provider_api_key: str = ""
    temperature: float = 0.7


class AgentUpdate(BaseModel):
    name: Optional[str] = None
    avatar: Optional[str] = None
    description: Optional[str] = None
    system_prompt: Optional[str] = None
    model: Optional[str] = None
    provider_base_url: Optional[str] = None
    provider_api_key: Optional[str] = None
    temperature: Optional[float] = None


class AgentOut(BaseModel):
    id: str
    name: str
    avatar: str
    description: str
    system_prompt: str
    model: str
    provider_base_url: str
    provider_api_key: str
    temperature: float
    is_template: bool
    user_id: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


class AgentGenerateRequest(BaseModel):
    description: str = Field(min_length=5, description="Brief description of the agent role")
    language: str = "zh"  # Language for the generated prompt


# ─── Group Chat ───
class GroupChatCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = ""
    max_rounds: int = Field(default=10, ge=1)
    agent_ids: List[str] = Field(min_length=1)


class GroupChatUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    max_rounds: Optional[int] = None


class GroupChatAgentOut(BaseModel):
    id: str
    agent_id: str
    order: int
    agent: AgentOut

    class Config:
        from_attributes = True


class MessageOut(BaseModel):
    id: str
    group_chat_id: str
    agent_id: Optional[str]
    role: str
    content: str
    token_usage: Optional[dict] = None
    round_number: int
    created_at: datetime

    class Config:
        from_attributes = True


class GroupChatOut(BaseModel):
    id: str
    title: str
    description: str
    max_rounds: int
    current_round: int
    is_active: bool
    created_at: datetime
    updated_at: datetime
    agents: List[GroupChatAgentOut] = []

    class Config:
        from_attributes = True


class GroupChatDetail(GroupChatOut):
    messages: List[MessageOut] = []


# ─── Share ───
class ShareLinkCreate(BaseModel):
    expires_hours: Optional[int] = None  # null = never expires


class ShareLinkOut(BaseModel):
    id: str
    token: str
    expires_at: Optional[datetime]
    created_at: datetime

    class Config:
        from_attributes = True


class ShareContent(BaseModel):
    title: str
    description: str
    agents: List[AgentOut]
    messages: List[MessageOut]
    created_at: datetime


# ─── Chat ───
class ChatMessageSend(BaseModel):
    content: str = Field(min_length=1)
    rounds: int = Field(default=1, ge=1)
    mentioned_agent_ids: List[str] = []


# ─── Sync ───
class WebDAVConfig(BaseModel):
    url: str
    username: str
    password: str
    path: str = "/ai-group-chat/"


class SyncStatus(BaseModel):
    connected: bool
    last_sync: Optional[datetime] = None
    message: str = ""
