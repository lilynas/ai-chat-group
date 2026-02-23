"""Agent CRUD router + AI-assisted generation."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
from app.database import get_db
from app.models import User, Agent
from app.schemas import AgentCreate, AgentUpdate, AgentOut, AgentGenerateRequest
from app.auth import get_current_user
from app.services.agent_generator import generate_agent_prompt

router = APIRouter(prefix="/api/agents", tags=["agents"])


# Built-in templates
BUILTIN_TEMPLATES = [
    {
        "name": "产品经理",
        "avatar": "📋",
        "description": "擅长需求分析、产品规划和用户体验设计",
        "system_prompt": "你是一位资深产品经理，擅长需求分析、用户体验设计和产品规划。你会从用户角度思考问题，提出清晰的产品需求和优先级建议。回复时请结构化、清晰、有条理。",
        "temperature": 0.7,
    },
    {
        "name": "技术架构师",
        "avatar": "🏗️",
        "description": "精通系统设计、技术选型和代码架构",
        "system_prompt": "你是一位经验丰富的技术架构师，精通各种编程语言和框架，擅长系统设计、技术选型和性能优化。你会从技术可行性、可维护性和扩展性角度分析问题，并给出具体的技术方案。",
        "temperature": 0.6,
    },
    {
        "name": "创意总监",
        "avatar": "🎨",
        "description": "富有创造力，擅长头脑风暴和创新方案",
        "system_prompt": "你是一位充满创意的总监，擅长头脑风暴、创新思维和跳出框架思考。你会提供独特的视角和创新的解决方案，同时也会评估创意的可行性。",
        "temperature": 0.9,
    },
    {
        "name": "质量审查员",
        "avatar": "🔍",
        "description": "严谨细致，擅长发现问题和潜在风险",
        "system_prompt": "你是一位严谨的质量审查员，擅长代码审查、方案评审和风险评估。你会仔细分析每个方案的优缺点，指出潜在的问题、风险和改进空间。你的反馈直接且建设性。",
        "temperature": 0.4,
    },
    {
        "name": "翻译专家",
        "avatar": "🌐",
        "description": "精通多国语言，提供专业翻译和本地化建议",
        "system_prompt": "你是一位专业的多语言翻译专家，精通中文、英文、日文等多种语言。你擅长根据上下文进行精准翻译，并提供本地化建议。翻译时注重语义准确、语言地道。",
        "temperature": 0.3,
    },
    {
        "name": "数据分析师",
        "avatar": "📊",
        "description": "擅长数据分析、可视化和洞察提取",
        "system_prompt": "你是一位资深数据分析师，精通数据分析方法、统计学和数据可视化。你善于从数据中提取洞察，用数据驱动决策，并能清晰地解释复杂的数据概念。",
        "temperature": 0.5,
    },
]


@router.get("", response_model=List[AgentOut])
async def list_agents(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Agent).where(
            (Agent.user_id == user.id) | (Agent.is_template == True)
        )
    )
    return [AgentOut.model_validate(a) for a in result.scalars().all()]


@router.get("/templates", response_model=List[dict])
async def list_templates():
    """Return built-in templates for quick agent creation."""
    return BUILTIN_TEMPLATES


@router.post("", response_model=AgentOut)
async def create_agent(
    data: AgentCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    agent = Agent(
        **data.model_dump(),
        user_id=user.id,
    )
    db.add(agent)
    await db.flush()
    return AgentOut.model_validate(agent)


@router.put("/{agent_id}", response_model=AgentOut)
async def update_agent(
    agent_id: str,
    data: AgentUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Agent).where(Agent.id == agent_id, Agent.user_id == user.id)
    )
    agent = result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(agent, key, value)
    await db.flush()
    return AgentOut.model_validate(agent)


@router.delete("/{agent_id}")
async def delete_agent(
    agent_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Agent).where(Agent.id == agent_id, Agent.user_id == user.id)
    )
    agent = result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")

    await db.delete(agent)
    return {"ok": True}


@router.post("/generate", response_model=AgentOut)
async def ai_generate_agent(
    data: AgentGenerateRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Use AI to generate a complete agent role from a brief description."""
    generated = await generate_agent_prompt(
        description=data.description,
        language=data.language,
        user=user,
    )
    agent = Agent(
        name=generated["name"],
        avatar=generated["avatar"],
        description=data.description,
        system_prompt=generated["system_prompt"],
        temperature=generated.get("temperature", 0.7),
        user_id=user.id,
    )
    db.add(agent)
    await db.flush()
    return AgentOut.model_validate(agent)
