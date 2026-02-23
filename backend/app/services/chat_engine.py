"""Core chat orchestration engine with streaming support."""
import asyncio
import json
from typing import Optional
from openai import AsyncOpenAI
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from app.models import GroupChat, GroupChatAgent, Message, Agent, User
from app.config import settings


# Global dict to track chat interruptions
_interrupt_flags: dict[str, bool] = {}


def request_interrupt(chat_id: str):
    """Signal a running chat to stop."""
    _interrupt_flags[chat_id] = True


def clear_interrupt(chat_id: str):
    """Clear the interrupt flag."""
    _interrupt_flags.pop(chat_id, None)


def is_interrupted(chat_id: str) -> bool:
    return _interrupt_flags.get(chat_id, False)


async def build_context(
    db: AsyncSession,
    group_chat_id: str,
    agent: Agent,
    max_context_messages: int = 50,
) -> list[dict]:
    """Build the message context for an agent's LLM call."""
    messages = []

    # System prompt
    messages.append({"role": "system", "content": agent.system_prompt})

    # Conversation history
    result = await db.execute(
        select(Message)
        .where(Message.group_chat_id == group_chat_id)
        .order_by(Message.created_at.desc())
        .limit(max_context_messages)
    )
    history = list(reversed(result.scalars().all()))

    for msg in history:
        if msg.role == "user":
            messages.append({"role": "user", "content": msg.content})
        elif msg.role == "assistant":
            # Include agent name prefix so each agent knows who said what
            if msg.agent_id == agent.id:
                messages.append({"role": "assistant", "content": msg.content})
            else:
                # Other agent's message is shown as user context
                # Load agent name for context
                agent_result = await db.execute(
                    select(Agent.name).where(Agent.id == msg.agent_id)
                )
                agent_name = agent_result.scalar() or "Unknown"
                messages.append({
                    "role": "user",
                    "content": f"[{agent_name}]: {msg.content}",
                })

    return messages


def get_llm_client(agent: Agent, user: User) -> tuple[AsyncOpenAI, str]:
    """Get the correct OpenAI client and model for an agent."""
    base_url = agent.provider_base_url or user.llm_base_url or settings.DEFAULT_LLM_BASE_URL
    api_key = agent.provider_api_key or user.llm_api_key or settings.DEFAULT_LLM_API_KEY
    model = agent.model or user.llm_model or settings.DEFAULT_LLM_MODEL

    client = AsyncOpenAI(base_url=base_url, api_key=api_key)
    return client, model


async def run_single_agent(
    db: AsyncSession,
    group_chat: GroupChat,
    agent: Agent,
    user: User,
    round_number: int,
    send_callback,
) -> Optional[Message]:
    """Run a single agent's response with streaming."""
    if is_interrupted(group_chat.id):
        return None

    # Notify frontend that this agent is starting
    await send_callback({
        "type": "agent_start",
        "agent_id": agent.id,
        "agent_name": agent.name,
        "agent_avatar": agent.avatar,
        "round": round_number,
    })

    try:
        context = await build_context(db, group_chat.id, agent)
        client, model = get_llm_client(agent, user)

        stream = await client.chat.completions.create(
            model=model,
            messages=context,
            stream=True,
            temperature=agent.temperature,
        )

        full_response = ""
        prompt_tokens = 0
        completion_tokens = 0

        async for chunk in stream:
            if is_interrupted(group_chat.id):
                await send_callback({
                    "type": "interrupted",
                    "agent_id": agent.id,
                })
                break

            if chunk.choices and chunk.choices[0].delta.content:
                token = chunk.choices[0].delta.content
                full_response += token
                await send_callback({
                    "type": "token",
                    "agent_id": agent.id,
                    "content": token,
                })

            if chunk.usage:
                prompt_tokens = chunk.usage.prompt_tokens
                completion_tokens = chunk.usage.completion_tokens

        if full_response:
            # Save message to database
            message = Message(
                group_chat_id=group_chat.id,
                agent_id=agent.id,
                role="assistant",
                content=full_response,
                token_usage={
                    "prompt_tokens": prompt_tokens,
                    "completion_tokens": completion_tokens,
                },
                round_number=round_number,
            )
            db.add(message)
            await db.flush()

            await send_callback({
                "type": "agent_done",
                "agent_id": agent.id,
                "message_id": message.id,
            })
            return message

    except Exception as e:
        await send_callback({
            "type": "error",
            "agent_id": agent.id,
            "error": str(e),
        })
        return None

    return None


async def run_chat_round(
    db: AsyncSession,
    group_chat: GroupChat,
    user: User,
    round_number: int,
    send_callback,
    mentioned_agent_ids: list[str] = None,
):
    """Run one round of group chat — each agent responds in order."""
    # Get ordered agents
    result = await db.execute(
        select(GroupChatAgent)
        .where(GroupChatAgent.group_chat_id == group_chat.id)
        .options(selectinload(GroupChatAgent.agent))
        .order_by(GroupChatAgent.order)
    )
    chat_agents = result.scalars().all()

    # If specific agents are mentioned, reorder them first
    if mentioned_agent_ids:
        mentioned = [ca for ca in chat_agents if ca.agent_id in mentioned_agent_ids]
        others = [ca for ca in chat_agents if ca.agent_id not in mentioned_agent_ids]
        chat_agents = mentioned + others

    await send_callback({
        "type": "round_start",
        "round": round_number,
    })

    for chat_agent in chat_agents:
        if is_interrupted(group_chat.id):
            break
        await run_single_agent(
            db=db,
            group_chat=group_chat,
            agent=chat_agent.agent,
            user=user,
            round_number=round_number,
            send_callback=send_callback,
        )

    await send_callback({
        "type": "round_done",
        "round": round_number,
    })


async def run_chat(
    db: AsyncSession,
    group_chat: GroupChat,
    user: User,
    user_message: str,
    rounds: int,
    send_callback,
    mentioned_agent_ids: list[str] = None,
):
    """Run multiple rounds of group chat starting from user's message."""
    clear_interrupt(group_chat.id)

    # Mark chat as active
    group_chat.is_active = True
    await db.flush()

    # Save user message
    user_msg = Message(
        group_chat_id=group_chat.id,
        agent_id=None,
        role="user",
        content=user_message,
        round_number=group_chat.current_round + 1,
    )
    db.add(user_msg)
    await db.flush()

    await send_callback({
        "type": "user_message",
        "message_id": user_msg.id,
        "content": user_message,
    })

    try:
        for i in range(rounds):
            if is_interrupted(group_chat.id):
                break

            current_round = group_chat.current_round + 1
            group_chat.current_round = current_round
            await db.flush()

            await run_chat_round(
                db=db,
                group_chat=group_chat,
                user=user,
                round_number=current_round,
                send_callback=send_callback,
                mentioned_agent_ids=mentioned_agent_ids if i == 0 else None,
            )
    finally:
        group_chat.is_active = False
        clear_interrupt(group_chat.id)
        await db.flush()

    await send_callback({"type": "chat_done"})
