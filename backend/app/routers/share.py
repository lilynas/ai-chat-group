"""Share conversation router — generate share links and render shared content."""
import secrets
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import PlainTextResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from typing import List
from app.database import get_db
from app.models import User, GroupChat, ShareLink, Message, Agent, GroupChatAgent
from app.schemas import ShareLinkCreate, ShareLinkOut, ShareContent, AgentOut, MessageOut
from app.auth import get_current_user
from app.utils.markdown import render_chat_to_markdown

router = APIRouter(tags=["share"])


@router.post("/api/chats/{chat_id}/share", response_model=ShareLinkOut)
async def create_share_link(
    chat_id: str,
    data: ShareLinkCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Verify ownership
    result = await db.execute(
        select(GroupChat).where(GroupChat.id == chat_id, GroupChat.user_id == user.id)
    )
    chat = result.scalar_one_or_none()
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")

    token = secrets.token_urlsafe(32)
    expires_at = None
    if data.expires_hours:
        expires_at = datetime.now(timezone.utc) + timedelta(hours=data.expires_hours)

    link = ShareLink(
        group_chat_id=chat_id,
        token=token,
        expires_at=expires_at,
    )
    db.add(link)
    await db.flush()
    return ShareLinkOut.model_validate(link)


@router.get("/api/share/{token}", response_model=ShareContent)
async def get_shared_content(
    token: str,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(ShareLink).where(ShareLink.token == token)
    )
    link = result.scalar_one_or_none()
    if not link:
        raise HTTPException(status_code=404, detail="Share link not found")

    if link.expires_at and link.expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=410, detail="Share link has expired")

    # Load chat with agents and messages
    result = await db.execute(
        select(GroupChat)
        .where(GroupChat.id == link.group_chat_id)
        .options(
            selectinload(GroupChat.agents).selectinload(GroupChatAgent.agent),
            selectinload(GroupChat.messages),
        )
    )
    chat = result.scalar_one()

    agents = [AgentOut.model_validate(gca.agent) for gca in chat.agents]
    messages = [MessageOut.model_validate(m) for m in chat.messages]

    return ShareContent(
        title=chat.title,
        description=chat.description,
        agents=agents,
        messages=messages,
        created_at=chat.created_at,
    )


@router.get("/api/share/{token}/markdown")
async def get_shared_markdown(
    token: str,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(ShareLink).where(ShareLink.token == token)
    )
    link = result.scalar_one_or_none()
    if not link:
        raise HTTPException(status_code=404, detail="Share link not found")

    if link.expires_at and link.expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=410, detail="Share link has expired")

    # Load full chat data
    result = await db.execute(
        select(GroupChat)
        .where(GroupChat.id == link.group_chat_id)
        .options(
            selectinload(GroupChat.agents).selectinload(GroupChatAgent.agent),
            selectinload(GroupChat.messages),
        )
    )
    chat = result.scalar_one()

    markdown = render_chat_to_markdown(chat)
    return PlainTextResponse(
        content=markdown,
        media_type="text/markdown",
        headers={"Content-Disposition": f'attachment; filename="{chat.title}.md"'},
    )
