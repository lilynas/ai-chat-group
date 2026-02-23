"""SQLAlchemy ORM models."""
import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Text, Integer, Boolean, DateTime, ForeignKey, JSON, Float
)
from sqlalchemy.orm import relationship
from app.database import Base


def generate_uuid():
    return str(uuid.uuid4())


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=generate_uuid)
    username = Column(String(50), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    is_admin = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow)

    # LLM settings stored per user
    llm_base_url = Column(String(500), default="")
    llm_api_key = Column(String(500), default="")
    llm_model = Column(String(100), default="")

    # WebDAV settings
    webdav_url = Column(String(500), default="")
    webdav_username = Column(String(100), default="")
    webdav_password = Column(String(255), default="")
    webdav_path = Column(String(255), default="/ai-group-chat/")

    agents = relationship("Agent", back_populates="user", cascade="all, delete-orphan")
    group_chats = relationship("GroupChat", back_populates="user", cascade="all, delete-orphan")


class Agent(Base):
    __tablename__ = "agents"

    id = Column(String, primary_key=True, default=generate_uuid)
    name = Column(String(100), nullable=False)
    avatar = Column(String(10), default="🤖")  # emoji avatar
    description = Column(Text, default="")
    system_prompt = Column(Text, nullable=False)
    model = Column(String(100), default="")  # override user default
    provider_base_url = Column(String(500), default="")  # override user default
    provider_api_key = Column(String(500), default="")  # override user default
    temperature = Column(Float, default=0.7)
    is_template = Column(Boolean, default=False)
    user_id = Column(String, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=utcnow)

    user = relationship("User", back_populates="agents")
    group_chat_agents = relationship("GroupChatAgent", back_populates="agent", cascade="all, delete-orphan")


class GroupChat(Base):
    __tablename__ = "group_chats"

    id = Column(String, primary_key=True, default=generate_uuid)
    title = Column(String(200), nullable=False)
    description = Column(Text, default="")
    max_rounds = Column(Integer, default=10)
    current_round = Column(Integer, default=0)
    is_active = Column(Boolean, default=False)  # currently running
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    user = relationship("User", back_populates="group_chats")
    agents = relationship("GroupChatAgent", back_populates="group_chat", cascade="all, delete-orphan", order_by="GroupChatAgent.order")
    messages = relationship("Message", back_populates="group_chat", cascade="all, delete-orphan", order_by="Message.created_at")
    share_links = relationship("ShareLink", back_populates="group_chat", cascade="all, delete-orphan")


class GroupChatAgent(Base):
    __tablename__ = "group_chat_agents"

    id = Column(String, primary_key=True, default=generate_uuid)
    group_chat_id = Column(String, ForeignKey("group_chats.id"), nullable=False)
    agent_id = Column(String, ForeignKey("agents.id"), nullable=False)
    order = Column(Integer, default=0)

    group_chat = relationship("GroupChat", back_populates="agents")
    agent = relationship("Agent", back_populates="group_chat_agents")


class Message(Base):
    __tablename__ = "messages"

    id = Column(String, primary_key=True, default=generate_uuid)
    group_chat_id = Column(String, ForeignKey("group_chats.id"), nullable=False)
    agent_id = Column(String, ForeignKey("agents.id"), nullable=True)  # null = user message
    role = Column(String(20), nullable=False)  # user / assistant / system
    content = Column(Text, nullable=False)
    token_usage = Column(JSON, nullable=True)  # {"prompt_tokens": x, "completion_tokens": y}
    round_number = Column(Integer, default=0)
    created_at = Column(DateTime, default=utcnow)

    group_chat = relationship("GroupChat", back_populates="messages")
    agent = relationship("Agent")


class ShareLink(Base):
    __tablename__ = "share_links"

    id = Column(String, primary_key=True, default=generate_uuid)
    group_chat_id = Column(String, ForeignKey("group_chats.id"), nullable=False)
    token = Column(String(64), unique=True, nullable=False, index=True)
    expires_at = Column(DateTime, nullable=True)  # null = never expires
    created_at = Column(DateTime, default=utcnow)

    group_chat = relationship("GroupChat", back_populates="share_links")
