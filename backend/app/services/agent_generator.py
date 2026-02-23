"""AI-assisted agent role generation service."""
import json
from openai import AsyncOpenAI
from app.models import User
from app.config import settings


async def generate_agent_prompt(
    description: str,
    language: str,
    user: User,
) -> dict:
    """Generate a complete agent profile from a brief description."""
    base_url = user.llm_base_url or settings.DEFAULT_LLM_BASE_URL
    api_key = user.llm_api_key or settings.DEFAULT_LLM_API_KEY
    model = user.llm_model or settings.DEFAULT_LLM_MODEL

    client = AsyncOpenAI(base_url=base_url, api_key=api_key)

    lang_instruction = "请用中文回复。" if language == "zh" else "Please reply in English."

    response = await client.chat.completions.create(
        model=model,
        messages=[
            {
                "role": "system",
                "content": f"""你是一个AI角色设计专家。根据用户的简要描述，生成一个完整的AI角色配置。
{lang_instruction}

请严格返回以下JSON格式（不要包含其他文本）：
{{
    "name": "角色名称（简短，2-6个字）",
    "avatar": "一个最合适的emoji表情",
    "system_prompt": "详细的系统提示词，至少100字，描述角色的身份、专长、行为准则和回复风格",
    "temperature": 0.7
}}

注意：
- system_prompt 应该详细、专业且有针对性
- temperature 根据角色特点调整：创意类0.8-1.0，分析类0.3-0.5，通用0.6-0.8
- avatar 选择最贴合角色的单个emoji""",
            },
            {
                "role": "user",
                "content": f"请为以下角色描述生成完整配置：{description}",
            },
        ],
        temperature=0.7,
    )

    content = response.choices[0].message.content.strip()
    # Try to extract JSON from the response
    if "```json" in content:
        content = content.split("```json")[1].split("```")[0].strip()
    elif "```" in content:
        content = content.split("```")[1].split("```")[0].strip()

    try:
        result = json.loads(content)
    except json.JSONDecodeError:
        # Fallback if LLM doesn't return valid JSON
        result = {
            "name": description[:20],
            "avatar": "🤖",
            "system_prompt": f"你是一个{description}。请根据你的专业知识和角色定位来回答问题和参与讨论。",
            "temperature": 0.7,
        }

    return result
