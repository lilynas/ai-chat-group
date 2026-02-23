"""Group chat CRUD and WebSocket orchestration router."""
import json
from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from typing import List
from app.database import get_db, async_session
from app.models import User, GroupChat, GroupChatAgent, Message, Agent
from app.schemas import (
    GroupChatCreate, GroupChatUpdate, GroupChatOut, GroupChatDetail,
    MessageOut, ChatMessageSend,
)
from app.auth import get_current_user, decode_token
from app.services.chat_engine import run_chat, request_interrupt

router = APIRouter(prefix="/api/chats", tags=["chats"])


@router.get("", response_model=List[GroupChatOut])
async def list_chats(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(GroupChat)
        .where(GroupChat.user_id == user.id)
        .options(selectinload(GroupChat.agents).selectinload(GroupChatAgent.agent))
        .order_by(GroupChat.updated_at.desc())
    )
    chats = result.scalars().all()
    return [GroupChatOut.model_validate(c) for c in chats]


@router.post("", response_model=GroupChatOut)
async def create_chat(
    data: GroupChatCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Verify all agent IDs exist
    for i, agent_id in enumerate(data.agent_ids):
        result = await db.execute(select(Agent).where(Agent.id == agent_id))
        if not result.scalar_one_or_none():
            raise HTTPException(status_code=400, detail=f"Agent {agent_id} not found")

    chat = GroupChat(
        title=data.title,
        description=data.description,
        max_rounds=data.max_rounds,
        user_id=user.id,
    )
    db.add(chat)
    await db.flush()

    # Add agents to chat
    for i, agent_id in enumerate(data.agent_ids):
        gca = GroupChatAgent(
            group_chat_id=chat.id,
            agent_id=agent_id,
            order=i,
        )
        db.add(gca)

    await db.flush()

    # Reload with relationships
    result = await db.execute(
        select(GroupChat)
        .where(GroupChat.id == chat.id)
        .options(selectinload(GroupChat.agents).selectinload(GroupChatAgent.agent))
    )
    chat = result.scalar_one()
    return GroupChatOut.model_validate(chat)


@router.get("/{chat_id}", response_model=GroupChatDetail)
async def get_chat(
    chat_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(GroupChat)
        .where(GroupChat.id == chat_id, GroupChat.user_id == user.id)
        .options(
            selectinload(GroupChat.agents).selectinload(GroupChatAgent.agent),
            selectinload(GroupChat.messages),
        )
    )
    chat = result.scalar_one_or_none()
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")
    return GroupChatDetail.model_validate(chat)


@router.put("/{chat_id}", response_model=GroupChatOut)
async def update_chat(
    chat_id: str,
    data: GroupChatUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(GroupChat).where(GroupChat.id == chat_id, GroupChat.user_id == user.id)
    )
    chat = result.scalar_one_or_none()
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(chat, key, value)
    await db.flush()

    result = await db.execute(
        select(GroupChat)
        .where(GroupChat.id == chat.id)
        .options(selectinload(GroupChat.agents).selectinload(GroupChatAgent.agent))
    )
    chat = result.scalar_one()
    return GroupChatOut.model_validate(chat)


@router.delete("/{chat_id}")
async def delete_chat(
    chat_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(GroupChat).where(GroupChat.id == chat_id, GroupChat.user_id == user.id)
    )
    chat = result.scalar_one_or_none()
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")

    await db.delete(chat)
    return {"ok": True}


@router.post("/{chat_id}/interrupt")
async def interrupt_chat(
    chat_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Interrupt a running chat."""
    result = await db.execute(
        select(GroupChat).where(GroupChat.id == chat_id, GroupChat.user_id == user.id)
    )
    chat = result.scalar_one_or_none()
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")

    request_interrupt(chat_id)
    return {"ok": True}


@router.websocket("/{chat_id}/ws")
async def chat_websocket(
    websocket: WebSocket,
    chat_id: str,
    token: str = Query(...),
):
    """WebSocket endpoint for real-time chat streaming."""
    # Authenticate via query parameter token
    try:
        payload = decode_token(token)
        user_id = payload.get("sub")
    except Exception:
        await websocket.close(code=4001, reason="Unauthorized")
        return

    await websocket.accept()

    async with async_session() as db:
        try:
            # Verify user owns this chat
            result = await db.execute(
                select(GroupChat)
                .where(GroupChat.id == chat_id)
                .options(selectinload(GroupChat.agents).selectinload(GroupChatAgent.agent))
            )
            chat = result.scalar_one_or_none()
            if not chat or chat.user_id != user_id:
                await websocket.close(code=4004, reason="Chat not found")
                return

            # Get user
            result = await db.execute(select(User).where(User.id == user_id))
            user = result.scalar_one()

            # Listen for messages
            while True:
                try:
                    data = await websocket.receive_text()
                    msg_data = json.loads(data)

                    if msg_data.get("type") == "interrupt":
                        request_interrupt(chat_id)
                        continue

                    if msg_data.get("type") == "message":
                        content = msg_data.get("content", "")
                        rounds = msg_data.get("rounds", 1)
                        mentioned = msg_data.get("mentioned_agent_ids", [])

                        async def send_callback(payload):
                            try:
                                await websocket.send_json(payload)
                            except Exception:
                                pass

                        await run_chat(
                            db=db,
                            group_chat=chat,
                            user=user,
                            user_message=content,
                            rounds=rounds,
                            send_callback=send_callback,
                            mentioned_agent_ids=mentioned,
                        )
                        await db.commit()

                except WebSocketDisconnect:
                    request_interrupt(chat_id)
                    break
                except json.JSONDecodeError:
                    await websocket.send_json({"type": "error", "error": "Invalid JSON"})

        except Exception as e:
            try:
                await websocket.send_json({"type": "error", "error": str(e)})
            except Exception:
                pass
        finally:
            request_interrupt(chat_id)
