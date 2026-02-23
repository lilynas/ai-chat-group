"""WebDAV sync and manual import/export router."""
import json
import io
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from app.database import get_db
from app.models import User, Agent, GroupChat, GroupChatAgent, Message
from app.schemas import SyncStatus
from app.auth import get_current_user
from app.services.webdav_client import WebDAVSync

router = APIRouter(prefix="/api/sync", tags=["sync"])


def serialize_for_export(user: User, agents: list, chats: list) -> dict:
    """Serialize user data to JSON-compatible dict."""
    data = {
        "version": "1.0",
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "settings": {
            "llm_base_url": user.llm_base_url or "",
            "llm_api_key": user.llm_api_key or "",
            "llm_model": user.llm_model or "",
        },
        "agents": [],
        "chats": [],
    }

    for agent in agents:
        data["agents"].append({
            "id": agent.id,
            "name": agent.name,
            "avatar": agent.avatar,
            "description": agent.description,
            "system_prompt": agent.system_prompt,
            "model": agent.model,
            "provider_base_url": agent.provider_base_url,
            "provider_api_key": agent.provider_api_key,
            "temperature": agent.temperature,
        })

    for chat in chats:
        chat_data = {
            "id": chat.id,
            "title": chat.title,
            "description": chat.description,
            "max_rounds": chat.max_rounds,
            "current_round": chat.current_round,
            "created_at": chat.created_at.isoformat(),
            "agent_ids": [gca.agent_id for gca in chat.agents],
            "messages": [],
        }
        for msg in chat.messages:
            chat_data["messages"].append({
                "id": msg.id,
                "agent_id": msg.agent_id,
                "role": msg.role,
                "content": msg.content,
                "token_usage": msg.token_usage,
                "round_number": msg.round_number,
                "created_at": msg.created_at.isoformat(),
            })
        data["chats"].append(chat_data)

    return data


@router.post("/export")
async def export_data(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Export all user data as JSON."""
    agents_result = await db.execute(
        select(Agent).where(Agent.user_id == user.id)
    )
    agents = agents_result.scalars().all()

    chats_result = await db.execute(
        select(GroupChat)
        .where(GroupChat.user_id == user.id)
        .options(
            selectinload(GroupChat.agents),
            selectinload(GroupChat.messages),
        )
    )
    chats = chats_result.scalars().all()

    data = serialize_for_export(user, agents, chats)
    content = json.dumps(data, ensure_ascii=False, indent=2)

    return StreamingResponse(
        io.BytesIO(content.encode("utf-8")),
        media_type="application/json",
        headers={"Content-Disposition": "attachment; filename=ai-group-chat-backup.json"},
    )


@router.post("/import")
async def import_data(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Import data from a JSON backup file."""
    content = await file.read()
    try:
        data = json.loads(content)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid JSON file")

    imported_agents = 0
    imported_chats = 0

    # Import agents
    agent_id_map = {}  # old_id -> new_agent
    for agent_data in data.get("agents", []):
        old_id = agent_data.pop("id", None)
        agent = Agent(**agent_data, user_id=user.id)
        db.add(agent)
        await db.flush()
        if old_id:
            agent_id_map[old_id] = agent.id
        imported_agents += 1

    # Import chats
    for chat_data in data.get("chats", []):
        messages_data = chat_data.pop("messages", [])
        agent_ids = chat_data.pop("agent_ids", [])
        chat_data.pop("id", None)
        chat_data.pop("created_at", None)

        chat = GroupChat(**chat_data, user_id=user.id)
        db.add(chat)
        await db.flush()

        # Add agents
        for i, old_agent_id in enumerate(agent_ids):
            new_agent_id = agent_id_map.get(old_agent_id, old_agent_id)
            gca = GroupChatAgent(
                group_chat_id=chat.id,
                agent_id=new_agent_id,
                order=i,
            )
            db.add(gca)

        # Add messages
        for msg_data in messages_data:
            old_agent_id = msg_data.pop("agent_id", None)
            msg_data.pop("id", None)
            msg_data.pop("created_at", None)
            new_agent_id = agent_id_map.get(old_agent_id, old_agent_id) if old_agent_id else None
            msg = Message(
                **msg_data,
                group_chat_id=chat.id,
                agent_id=new_agent_id,
            )
            db.add(msg)

        imported_chats += 1

    await db.flush()

    return {
        "ok": True,
        "imported_agents": imported_agents,
        "imported_chats": imported_chats,
    }


@router.post("/webdav/push")
async def webdav_push(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Push backup to WebDAV server."""
    if not user.webdav_url:
        raise HTTPException(status_code=400, detail="WebDAV not configured")

    agents_result = await db.execute(select(Agent).where(Agent.user_id == user.id))
    agents = agents_result.scalars().all()

    chats_result = await db.execute(
        select(GroupChat)
        .where(GroupChat.user_id == user.id)
        .options(selectinload(GroupChat.agents), selectinload(GroupChat.messages))
    )
    chats = chats_result.scalars().all()

    data = serialize_for_export(user, agents, chats)
    content = json.dumps(data, ensure_ascii=False, indent=2)

    sync = WebDAVSync(
        url=user.webdav_url,
        username=user.webdav_username,
        password=user.webdav_password,
        path=user.webdav_path,
    )
    await sync.push(content)
    return {"ok": True, "message": "Data pushed to WebDAV"}


@router.post("/webdav/pull")
async def webdav_pull(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Pull backup from WebDAV server and import."""
    if not user.webdav_url:
        raise HTTPException(status_code=400, detail="WebDAV not configured")

    sync = WebDAVSync(
        url=user.webdav_url,
        username=user.webdav_username,
        password=user.webdav_password,
        path=user.webdav_path,
    )
    content = await sync.pull()
    if not content:
        raise HTTPException(status_code=404, detail="No backup found on WebDAV")

    data = json.loads(content)

    # Reuse import logic
    imported_agents = 0
    agent_id_map = {}
    for agent_data in data.get("agents", []):
        old_id = agent_data.pop("id", None)
        agent = Agent(**agent_data, user_id=user.id)
        db.add(agent)
        await db.flush()
        if old_id:
            agent_id_map[old_id] = agent.id
        imported_agents += 1

    imported_chats = 0
    for chat_data in data.get("chats", []):
        messages_data = chat_data.pop("messages", [])
        agent_ids = chat_data.pop("agent_ids", [])
        chat_data.pop("id", None)
        chat_data.pop("created_at", None)
        chat = GroupChat(**chat_data, user_id=user.id)
        db.add(chat)
        await db.flush()
        for i, old_aid in enumerate(agent_ids):
            gca = GroupChatAgent(group_chat_id=chat.id, agent_id=agent_id_map.get(old_aid, old_aid), order=i)
            db.add(gca)
        for msg_data in messages_data:
            old_aid = msg_data.pop("agent_id", None)
            msg_data.pop("id", None)
            msg_data.pop("created_at", None)
            msg = Message(**msg_data, group_chat_id=chat.id, agent_id=agent_id_map.get(old_aid, old_aid) if old_aid else None)
            db.add(msg)
        imported_chats += 1

    return {"ok": True, "imported_agents": imported_agents, "imported_chats": imported_chats}


@router.get("/webdav/status", response_model=SyncStatus)
async def webdav_status(user: User = Depends(get_current_user)):
    if not user.webdav_url:
        return SyncStatus(connected=False, message="WebDAV not configured")

    sync = WebDAVSync(
        url=user.webdav_url,
        username=user.webdav_username,
        password=user.webdav_password,
        path=user.webdav_path,
    )
    ok = await sync.check_connection()
    return SyncStatus(
        connected=ok,
        message="Connected" if ok else "Connection failed",
    )
